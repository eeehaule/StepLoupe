import { icon } from './icons.mjs';
import { t, applyStrings, toggleLanguage, currentLanguage } from './i18n.mjs';
import {
  $,
  label,
  text,
  on,
  toast,
  element,
  button,
  ask,
  showGuide,
  workWithMe,
  warn,
} from './ui.mjs';
import {
  makeProject,
  addCue,
  deleteCue,
  adjustTime,
  activeIndex,
  clamp,
  round,
  History,
  MAX_CUES,
  MAX_MASKS,
  viewAt,
  visibleRegion,
  setTarget,
  timecode,
  maskFrom,
  parseTime,
  themes,
} from './model.mjs';
import { makeRenderer, maskLayer } from './render.mjs';
import { inspect, fail } from './media.mjs';
import { projectFiles, exportDialog, suggestSteps, expandPreview } from './panels.mjs';

const render = makeRenderer($('output'));
const overlay = $('overlay'),
  ctx = overlay.getContext('2d');
let media = null,
  file = null,
  meta = null,
  p = null,
  isDemo = false,
  loading = false,
  dirty = false;
let selected = 0,
  maskMode = false,
  compare = false,
  gesture = null,
  edits = new History();
let pendingInput = null,
  raf = 0,
  largeRenderer = null;
const now = () => (media ? clamp(media.currentTime - meta.playbackOrigin, 0, meta.duration) : 0);
const canEdit = () => !!p && !loading;
const bySel = (sel) => document.querySelectorAll(sel);
const clone = () => structuredClone(p);
const mobile = window.matchMedia('(max-width:900px)');
function showPreview(value) {
  $('editor').classList.toggle('isPreview', value);
  $('showEdit').setAttribute('aria-pressed', String(!value));
  $('showPreview').setAttribute('aria-pressed', String(value));
  requestAnimationFrame(resizeStage);
}
function showChange() {
  $('undo').disabled = !edits.undoStack.length;
  $('redo').disabled = !edits.redoStack.length;
  $('project').dataset.dirty = String(dirty);
}
function commit(before) {
  if (edits.push(before, p)) dirty = true;
  showChange();
}
function startInput(id) {
  if (pendingInput?.id !== id) {
    finishInput();
    pendingInput = { id, before: clone() };
  }
}
function finishInput() {
  if (pendingInput) {
    const edit = pendingInput;
    pendingInput = null;
    commit(edit.before);
  }
}
function modify(fn, rebuild = false) {
  finishInput();
  const before = clone();
  fn();
  commit(before);
  if (rebuild) syncAll();
  else draw();
}
function restore(redo = false) {
  if (!canEdit()) return;
  finishInput();
  pause();
  const restored = redo ? edits.redo(p) : edits.undo(p);
  if (restored === p) return;
  p = restored;
  dirty = true;
  selected = activeIndex(p.cues, now());
  syncAll();
}

function sampleCopy() {
  if (!isDemo) return null;
  return t(file.name === 'Fieldprint-zh.mp4' ? 'demoCopyZh' : 'demoCopy');
}
async function openExample(selection = false) {
  const zh = currentLanguage() === 'zh';
  const str = atob(
    $(selection ? 'selectionSample' : zh ? 'sampleZh' : 'sample').textContent.trim()
  );
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i);
  const sample = new File(
    [bytes],
    selection ? 'Selection.mp4' : zh ? 'Fieldprint-zh.mp4' : 'Fieldprint.mp4',
    {
      type: 'video/mp4',
    }
  );
  await loadFile(sample, !selection);
  // Only analyze this embedded recording. A canceled replacement must keep the user's edits.
  if (selection && file === sample && meta.canDecode && !$('panel').open) await suggestSteps(api());
}
function disposeVideo(video) {
  if (!video) return;
  video.pause();
  URL.revokeObjectURL(video.src);
  video.removeAttribute('src');
  video.load();
}
async function loadFile(source, demo = false) {
  if (loading || !source) return;
  finishInput();
  pause();
  if (dirty && !(await ask(t('unsaved')))) return;
  loading = true;
  $('loading').hidden = false;
  $('startBlank').hidden = true;
  const next = document.createElement('video');
  next.muted = true;
  next.playsInline = true;
  next.preload = 'auto';
  next.disablePictureInPicture = true;
  next.setAttribute('aria-hidden', 'true');
  try {
    const details = await inspect(source);
    await new Promise((resolve, reject) => {
      const finish = (err) => {
        clearTimeout(timer);
        next.onloadeddata = next.onerror = null;
        err ? reject(err) : resolve();
      };
      const timer = setTimeout(() => finish(fail('badVideo')), 25000);
      next.onloadeddata = () => finish();
      next.onerror = () => finish(fail('badVideo'));
      next.src = URL.createObjectURL(source);
    });
    if (!next.videoWidth || !next.videoHeight) throw fail('badVideo');
    // Some native players expose timestamps, others already rebase playback.
    details.playbackOrigin = next.currentTime > 0 ? details.origin : 0;
    if (!Number.isFinite(next.duration)) {
      // Some MediaRecorder WebM files contain no duration header.
      next.currentTime = details.playbackOrigin + details.duration;
      await new Promise((r) => {
        const h = setTimeout(r, 900);
        next.onseeked = () => {
          clearTimeout(h);
          r();
        };
      });
      next.onseeked = null;
      next.currentTime = details.playbackOrigin;
    }
    details.width = next.videoWidth;
    details.height = next.videoHeight;
    details.duration = round(details.duration, 5);
    disposeVideo(media);
    $('holder').replaceChildren(next);
    media = next;
    meta = details;
    file = source;
    isDemo = demo;
    p = makeProject(meta, sampleCopy(), currentLanguage());
    selected = 0;
    compare = false;
    maskMode = false;
    edits = new History();
    dirty = false;
    gesture = null;
    next.addEventListener('seeked', () => {
      if (next === media) draw();
    });
    next.addEventListener('play', () => {
      if (next === media) {
        playerButtons();
        loop();
      }
    });
    next.addEventListener('pause', () => {
      if (next === media) {
        playerButtons();
        cancelAnimationFrame(raf);
        draw();
      }
    });
    next.addEventListener('ended', () => {
      if (next === media) {
        playerButtons();
        draw();
      }
    });
    next.addEventListener('error', () => {
      if (next === media) warn('playFail');
    });
    showPreview(isDemo && mobile.matches);
    resizeStage();
    syncAll();
    if (!meta.canDecode) warn('noDecode');
  } catch (err) {
    if (media !== next) disposeVideo(next);
    warn(err.code === 'tooLarge' ? 'tooLarge' : 'badVideo');
  } finally {
    loading = false;
    $('loading').hidden = true;
    $('startBlank').hidden = !!p;
    if (!p) $('open').focus();
  }
}
function pause() {
  media?.pause();
}
function togglePlay() {
  if (!canEdit()) return;
  finishInput();
  if (!media.paused) {
    pause();
    return;
  }
  if (media.ended || now() >= meta.duration - 0.01) seek(0);
  media.play().catch(() => warn('playFail'));
}
function loop() {
  cancelAnimationFrame(raf);
  draw();
  if (!media.paused) raf = requestAnimationFrame(loop);
}
function seek(time, stop = true) {
  if (!media || !Number.isFinite(time)) return;
  if (stop) pause();
  media.currentTime = meta.playbackOrigin + clamp(time, 0, meta.duration);
  select(activeIndex(p.cues, now()));
  draw();
}
function playerButtons() {
  for (const id of ['play', 'playMobile', 'screen', 'lightPlay']) {
    const node = $(id);
    if (!node) continue;
    const k = media?.paused !== false ? 'play' : 'pause';
    if (id !== 'screen') node.innerHTML = icon(k);
    const title = k === 'play' && isDemo ? t('playDemo') : t(k);
    if (id === 'play' || id === 'playMobile') {
      node.append(element('span', '', { textContent: title }));
    }
    label(node, title);
  }
  const m = $('mute');
  m.disabled = !meta?.hasAudio;
  m.innerHTML = icon(media?.muted ? 'mute' : 'speaker');
  label(m, t(m.disabled ? 'silent' : media?.muted ? 'unmute' : 'mute'));
}
function resizeStage() {
  if (!meta) return;
  const board = $('board'),
    w = board.clientWidth,
    h = board.clientHeight;
  const k = Math.min(w / meta.width, h / meta.height);
  if (!k) return;
  const stage = $('stage'),
    sw = Math.round(k * meta.width),
    sh = Math.round(k * meta.height);
  stage.style.width = sw + 'px';
  stage.style.height = sh + 'px';
  stage.style.left = (w - sw) / 2 + 'px';
  stage.style.top = (h - sh) / 2 + 'px';
  const dpr = Math.min(devicePixelRatio || 1, 2);
  overlay.width = Math.round(sw * dpr);
  overlay.height = Math.round(sh * dpr);
  draw();
}
function drawSelection(time) {
  const { width: w, height: h } = overlay;
  if (!w || !h) return;
  const kx = w / meta.width,
    ky = h / meta.height,
    dpr = Math.min(devicePixelRatio || 1, 2);
  ctx.resetTransform();
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.scale(kx, ky);
  maskLayer(ctx, p);
  ctx.restore();
  if (maskMode) {
    const masks = p.masks.slice();
    if (gesture?.kind === 'mask' && gesture.area) masks.push(gesture.area);
    masks.forEach((m, i) => {
      const x = m.x * w,
        y = m.y * h;
      ctx.fillStyle = '#09141b';
      ctx.fillRect(x, y, m.w * w, m.h * h);
      ctx.strokeStyle = '#ffbf47';
      ctx.lineWidth = 1.5 * dpr;
      ctx.setLineDash([4 * dpr, 4 * dpr]);
      ctx.strokeRect(x, y, m.w * w, m.h * h);
      if (m.w * w > 24 && m.h * h > 24) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold ' + 13 * dpr + 'px system-ui';
        ctx.fillText(String(i + 1), x + 6 * dpr, y + 16 * dpr);
      }
    });
    ctx.setLineDash([]);
    return;
  }
  if (p.layout === 'overview') return;
  const v = viewAt(p, time);
  const area = visibleRegion(p, v);
  const x = area.x * kx,
    y = area.y * ky,
    width = area.w * kx,
    height = area.h * ky;
  const pad = 2 * dpr;
  const ox = clamp(x, pad, Math.max(pad, w - width - pad)),
    oy = clamp(y, pad, Math.max(pad, h - height - pad));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.roundRect(ox, oy, width, height, 4 * dpr);
  ctx.fillStyle = '#08232a18';
  ctx.fill('evenodd');
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(ox, oy, width, height, 5 * dpr);
  ctx.lineWidth = 4.7 * dpr;
  ctx.strokeStyle = '#24332e';
  ctx.stroke();
  ctx.lineWidth = 2.6 * dpr;
  ctx.strokeStyle = '#ffbe42';
  ctx.stroke();
  const flagY = oy >= 25 * dpr ? oy - 22 * dpr : oy + height + 2 * dpr;
  if (flagY + 20 * dpr < h) {
    const str = t('focusTag');
    ctx.font = 'bold ' + 12 * dpr + 'px system-ui';
    const fw = Math.ceil(ctx.measureText(str).width + 16 * dpr);
    if (fw > w) return;
    const fx = clamp(ox, 0, w - fw);
    ctx.beginPath();
    ctx.roundRect(fx, flagY, fw, 20 * dpr, 4 * dpr);
    ctx.fillStyle = '#ffbf47';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1a291e';
    ctx.fillText(str, fx + fw / 2, flagY + 14 * dpr);
    ctx.textAlign = 'start';
  }
}
function draw() {
  if (!media || !p) return;
  const time = now(),
    idx = activeIndex(p.cues, time);
  if (selected !== idx) select(idx);
  if (media.readyState >= 2) {
    const opts = { layout: compare ? 'overview' : p.layout };
    render(media, p, time, opts);
    if (largeRenderer) largeRenderer(media, p, time, opts);
  }
  drawSelection(time);
  for (const id of ['seek', 'seekMobile', 'lightSeek']) if ($(id)) $(id).value = String(time);
  text('time', timecode(time, true));
  text('tMobile', timecode(time, true));
  $('progress').style.width = clamp((time / meta.duration) * 100, 0, 100) + '%';
}
function select(index) {
  selected = clamp(index, 0, p.cues.length - 1);
  const rows = $('cues').children,
    markers = $('marks').children;
  for (let i = 0; i < rows.length; i++) {
    const hit = i === selected;
    rows[i].classList.toggle('selected', hit);
    rows[i].firstElementChild.setAttribute('aria-current', String(hit));
    markers[i]?.setAttribute('aria-current', String(hit));
  }
  const v = p.cues[selected];
  $('zoom').value = v.z;
  text('scale', v.z.toFixed(1) + '×');
}
function jump(i) {
  finishInput();
  seek(p.cues[i].t);
  const host = $('cues'),
    node = host.children[i];
  if (node) {
    const a = host.getBoundingClientRect(),
      b = node.getBoundingClientRect();
    if (b.top < a.top || b.bottom > a.bottom) host.scrollTop += b.top - a.top - 6;
  }
}
function retime(i, time) {
  const prev = clone();
  if (!adjustTime(p, i, time)) {
    warn('badTime');
    return false;
  }
  commit(prev);
  jump(i);
  return true;
}
function drawList() {
  const items = document.createDocumentFragment(),
    markers = document.createDocumentFragment();
  p.cues.forEach((step, i) => {
    const row = element('li', 'row'),
      no = String(i + 1).padStart(2, '0');
    const num = button(no, null, 'number', () => jump(i));
    label(num, t('go') + ' ' + no);
    const stamp = element('input', 'stamp', {
      type: 'text',
      inputMode: 'decimal',
      readOnly: !i,
      value: timecode(step.t, true),
    });
    label(stamp, i ? t('at') + ' ' + no : t('first'));
    stamp.onfocus = () => {
      jump(i);
      stamp.select();
    };
    stamp.onchange = () => {
      const time = parseTime(stamp.value);
      if (i && retime(i, time)) {
        const mark = $('marks').children[i];
        mark.style.left = (step.t / meta.duration) * 100 + '%';
        label(mark, t('go') + ' ' + no + ' · ' + timecode(step.t, true));
      }
      stamp.value = timecode(step.t, true);
    };
    stamp.onkeydown = (e) => {
      if (e.key === 'Enter') stamp.blur();
      if (e.key === 'Escape') {
        stamp.value = timecode(step.t, true);
        stamp.blur();
      }
    };
    const field = element('input', 'cueText', {
      type: 'text',
      value: step.text,
      placeholder: t('cuePh'),
      maxLength: 96,
      autocomplete: 'off',
    });
    label(field, t('cueText') + ' ' + no);
    field.onfocus = () => {
      if (selected !== i) jump(i);
      else pause();
    };
    field.oninput = () => {
      startInput('caption' + i);
      step.text = field.value;
      draw();
    };
    field.onblur = finishInput;
    field.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) field.blur();
    };
    const power = element('span', 'x', { textContent: step.z.toFixed(1) + '×' });
    const remove = button('', 'trash', 'remove subtle icon', () => {
      pause();
      modify(() => {
        deleteCue(p, i);
        selected = activeIndex(p.cues, now());
      }, true);
      $('cues').children[Math.min(i, p.cues.length - 1)]?.firstChild.focus();
    });
    label(remove, t('del') + ' ' + no);
    remove.disabled = p.cues.length < 2;
    row.append(num, stamp, field, power, remove);
    items.append(row);
    const mark = button('', null, 'mark');
    mark.style.left = (step.t / meta.duration) * 100 + '%';
    label(mark, t('go') + ' ' + no + ' · ' + timecode(step.t, true));
    mark.onclick = () => jump(i);
    if (i) bindMarker(mark, i, stamp);
    markers.append(mark);
  });
  $('cues').replaceChildren(items);
  $('marks').replaceChildren(markers);
  text('count', String(p.cues.length));
  select(activeIndex(p.cues, now()));
}
function bindMarker(mark, i, stamp) {
  let drag;
  mark.onpointerdown = (e) => {
    if (e.button !== 0 || !canEdit()) return;
    pause();
    finishInput();
    mark.setPointerCapture(e.pointerId);
    drag = { start: e.clientX, before: clone() };
  };
  mark.onpointermove = (e) => {
    if (!drag || Math.abs(drag.start - e.clientX) < 3) return;
    const r = $('ruler').getBoundingClientRect();
    const time = round(((e.clientX - r.left) / r.width) * meta.duration, 2);
    if (!adjustTime(p, i, time)) return;
    mark.style.left = (time / meta.duration) * 100 + '%';
    stamp.value = timecode(time, true);
    seek(time);
  };
  mark.onlostpointercapture = () => {
    if (!drag) return;
    commit(drag.before);
    drag = null;
    label(mark, t('go') + ' ' + (i + 1) + ' · ' + stamp.value);
  };
}
function syncGuidance() {
  if (!p) return;
  text('pickHelp', t(maskMode ? 'hideStart' : mobile.matches ? 'touchPlace' : 'instruction'));
  text('nextHint', t(maskMode ? 'maskPlace' : mobile.matches ? 'touchHint' : 'shiftHint'));
  text(
    'viewHelp',
    t(
      compare
        ? 'viewComparison'
        : { duo: 'viewBoth', detail: 'viewDetail', overview: 'viewFull' }[p.layout]
    )
  );
  text('compareLabel', t(compare ? 'backToZoom' : 'compare'));
  $('compare').setAttribute('aria-label', $('compareLabel').textContent);
  $('compare').setAttribute('aria-pressed', String(compare));
  $('compareTag').hidden = !compare;
  $('viewLabelsField').hidden = p.layout !== 'duo';
  $('viewLabels').value = p.viewLabels || '';
}
function syncMasks() {
  syncGuidance();
  $('mask').setAttribute('aria-pressed', String(maskMode));
  $('maskTools').hidden = !maskMode;
  text('maskCount', p.masks.length ? String(p.masks.length) : '');
  $('maskList').replaceChildren(
    ...p.masks.map((m, i) => {
      return button(t('removeMask') + ' ' + (i + 1), 'close', '', () =>
        modify(() => p.masks.splice(i, 1), true)
      );
    })
  );
  draw();
}
function syncAll() {
  if (!p) return;
  text('filename', file.name);
  $('filename').title = file.name;
  $('demo').hidden = !isDemo;
  $('title').value = p.title;
  $('smooth').checked = p.smooth;
  $('captions').checked = p.captions;
  $('compare').disabled = p.layout === 'overview';
  if (p.layout === 'overview') compare = false;
  for (const el of bySel('[data-layout]'))
    el.setAttribute('aria-pressed', String(el.dataset.layout === p.layout));
  for (const el of bySel('[data-color]')) {
    const k = el.dataset.color,
      sel = p.theme === k;
    el.setAttribute('aria-pressed', String(sel));
    el.innerHTML = sel ? icon('check') : '';
    el.style.background = themes[k].end;
    el.style.color = themes[k].fg;
  }
  for (const id of ['seek', 'seekMobile']) $(id).max = String(meta.duration);
  text('duration', timecode(meta.duration, true));
  text(
    'meta',
    meta.width +
      ' × ' +
      meta.height +
      '  ·  ' +
      timecode(meta.duration, true) +
      '  ·  ' +
      (meta.codec || 'video').toUpperCase() +
      '  ·  ' +
      (meta.hasAudio ? (meta.audioCodec || t('kept')).toUpperCase() : t('silent'))
  );
  showChange();
  drawList();
  playerButtons();
  syncMasks();
}

function position(e) {
  const r = $('stage').getBoundingClientRect();
  return {
    x: clamp((e.clientX - r.left) / r.width, 0, 1),
    y: clamp((e.clientY - r.top) / r.height, 0, 1),
  };
}
function createMask(area) {
  if (!area) {
    warn('smallMask');
    draw();
    return;
  }
  if (p.masks.length >= MAX_MASKS) {
    warn('maskLimit');
    return;
  }
  modify(() => {
    p.masks.push(area);
  }, true);
}
function showTarget() {
  if (p.layout === 'overview') p.layout = 'duo';
  if (compare) {
    compare = false;
    syncGuidance();
  }
}
function updateTarget(x, y) {
  const point = p.cues[selected];
  setTarget(point, x, y);
  showTarget();
  draw();
}
const stage = $('stage');
stage.onpointerdown = (e) => {
  if (!canEdit() || e.button !== 0 || gesture) return;
  finishInput();
  pause();
  stage.focus({ preventScroll: true });
  if (e.shiftKey && !maskMode) {
    insertStep(position(e));
    return;
  }
  stage.setPointerCapture(e.pointerId);
  const a = position(e);
  const view = p.cues[selected];
  const box = visibleRegion(p, view);
  const inside =
    a.x * meta.width >= box.x &&
    a.x * meta.width <= box.x + box.w &&
    a.y * meta.height >= box.y &&
    a.y * meta.height <= box.y + box.h;
  gesture = {
    kind: maskMode ? 'mask' : 'move',
    a,
    pointer: e.pointerId,
    before: clone(),
    inside,
    origin: { x: (box.x + box.w / 2) / meta.width, y: (box.y + box.h / 2) / meta.height },
  };
  if (!maskMode && !inside) updateTarget(a.x, a.y);
};
stage.onpointermove = (e) => {
  const g = gesture;
  if (!g || g.pointer !== e.pointerId) return;
  const pos = position(e),
    dx = pos.x - g.a.x,
    dy = pos.y - g.a.y;
  if (g.kind === 'mask') {
    g.area = maskFrom(g.a, pos);
    draw();
    return;
  }
  if (!g.moved && Math.abs(dx) + Math.abs(dy) < 0.003) return;
  g.moved = true;
  updateTarget(g.inside ? g.origin.x + dx : pos.x, g.inside ? g.origin.y + dy : pos.y);
};
stage.onlostpointercapture = (e) => {
  if (!gesture || gesture.pointer !== e.pointerId) return;
  const g = gesture;
  gesture = null;
  if (g.kind === 'mask') createMask(g.area);
  else {
    if (!g.moved) updateTarget(g.a.x, g.a.y);
    commit(g.before);
    if (g.before.layout !== p.layout) syncAll();
  }
};
stage.onpointercancel = () => {
  if (gesture) {
    p = gesture.before;
    gesture = null;
    syncAll();
  }
};
stage.onkeydown = (e) => {
  if (!canEdit() || !e.key.startsWith('Arrow') || maskMode) return;
  e.preventDefault();
  pause();
  const c = p.cues[selected],
    k = e.shiftKey ? 0.05 : 0.005;
  const dx = e.key === 'ArrowLeft' ? -k : e.key === 'ArrowRight' ? k : 0;
  const dy = e.key === 'ArrowUp' ? -k : e.key === 'ArrowDown' ? k : 0;
  modify(() => updateTarget(c.x + dx, c.y + dy), p.layout === 'overview');
};
function insertStep(point) {
  if (!canEdit()) return;
  pause();
  finishInput();
  const before = clone(),
    idx = addCue(p, now(), point);
  if (idx < 0) {
    warn(p.cues.length >= MAX_CUES ? 'maxSteps' : 'duplicate');
    return;
  }
  if (point) showTarget();
  commit(before);
  if (p.layout !== before.layout) syncAll();
  else drawList();
  jump(idx);
  toast(t('added'));
}
function keydown(e) {
  if (e.defaultPrevented || $('panel').open || !canEdit() || e.isComposing || gesture) return;
  if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (key === 'z' || key === 'y') {
      e.preventDefault();
      restore(e.shiftKey || key === 'y');
    }
    return;
  }
  if (e.altKey) return;
  if (key === ' ' && !e.target.closest?.('button,a')) {
    e.preventDefault();
    togglePlay();
  }
  if (key === 'k') {
    e.preventDefault();
    insertStep();
  }
  if (key === 'escape' && maskMode) {
    maskMode = false;
    syncMasks();
  }
}
function api() {
  return {
    p,
    file,
    meta,
    media,
    sampleCopy,
    now,
    seek,
    togglePlay,
    openExample,
    pause,
    clone,
    modify,
    large: (render) => {
      largeRenderer = render;
      playerButtons();
      draw();
    },
    saved: () => {
      dirty = false;
      showChange();
    },
    isDirty: () => dirty,
    replace: (other) => {
      const before = clone();
      p = other;
      compare = false;
      maskMode = false;
      commit(before);
      syncAll();
      jump(0);
    },
  };
}
function action(fn) {
  return () => {
    if (!canEdit()) {
      if (!loading) warn('noVideo');
      return;
    }
    finishInput();
    pause();
    fn(api());
  };
}
function start() {
  for (const e of bySel('[data-icon]')) e.innerHTML = icon(e.dataset.icon);
  applyStrings();
  document.addEventListener('keydown', keydown);
  new ResizeObserver(resizeStage).observe($('board'));
  on('locale', () => {
    if (loading) return;
    finishInput();
    const old = sampleCopy();
    const oldLanguage = currentLanguage();
    toggleLanguage();
    applyStrings();
    if (p && isDemo) {
      const updated = sampleCopy();
      if (p.viewLabels === oldLanguage) p.viewLabels = currentLanguage();
      if (p.title === old[0]) p.title = updated[0];
      for (const c of p.cues) {
        const i = old.indexOf(c.text);
        if (i > 0) c.text = updated[i];
      }
    }
    syncAll();
  });
  on('open', () => {
    if (!loading) $('file').click();
  });
  on('tryOpen', () => $('open').click());
  $('file').onchange = (e) => {
    const next = e.target.files[0];
    e.target.value = '';
    if (next) loadFile(next);
  };
  on('help', () => {
    pause();
    showGuide();
  });
  on('work', () => {
    pause();
    workWithMe();
  });
  on('showEdit', () => showPreview(false));
  on('showPreview', () => showPreview(true));
  for (const id of ['play', 'playMobile', 'screen']) on(id, togglePlay);
  for (const id of ['seek', 'seekMobile'])
    $(id).oninput = (e) => {
      if (canEdit()) seek(Number(e.target.value));
    };
  on('mute', () => {
    if (media) {
      media.muted = !media.muted;
      playerButtons();
    }
  });
  on('newStep', () => insertStep());
  on('undo', () => restore());
  on('redo', () => restore(true));
  on('project', action(projectFiles));
  on('export', action(exportDialog));
  on('expand', action(expandPreview));
  on('find', action(suggestSteps));
  on('compare', () => {
    if (canEdit()) {
      compare = !compare;
      syncGuidance();
      draw();
    }
  });
  on(
    'mask',
    action(() => {
      maskMode = !maskMode;
      syncMasks();
    })
  );
  on('maskDone', () => {
    maskMode = false;
    syncMasks();
    $('mask').focus();
  });
  on('addMask', () => {
    const vals = ['mx', 'my', 'mw', 'mh'].map((k) => $(k));
    if (!vals.every((el) => el.value !== '' && el.reportValidity())) {
      warn('smallMask');
      return;
    }
    const [x, y, w, h] = vals.map((el) => Number(el.value) / 100);
    createMask(maskFrom({ x, y }, { x: x + w, y: y + h }));
  });
  $('zoom').oninput = (e) => {
    if (!canEdit()) return;
    pause();
    startInput('zoom');
    const c = p.cues[selected];
    c.z = Number(e.target.value);
    text('scale', c.z.toFixed(1) + '×');
    $('cues').children[selected].querySelector('.x').textContent = c.z.toFixed(1) + '×';
    draw();
  };
  $('zoom').onchange = finishInput;
  $('zoom').onblur = finishInput;
  $('title').oninput = (e) => {
    if (canEdit()) {
      startInput('title');
      p.title = e.target.value;
      draw();
    }
  };
  $('title').onblur = finishInput;
  $('viewLabels').onchange = (e) => {
    if (!canEdit()) return;
    modify(() => {
      if (e.target.value) p.viewLabels = e.target.value;
      else delete p.viewLabels;
    });
  };
  for (const k of ['smooth', 'captions'])
    $(k).onchange = (e) => {
      if (canEdit())
        modify(() => {
          p[k] = e.target.checked;
        });
    };
  for (const el of bySel('[data-layout]'))
    el.onclick = () => {
      if (canEdit())
        modify(() => {
          p.layout = el.dataset.layout;
          compare = false;
        }, true);
    };
  for (const el of bySel('[data-color]'))
    el.onclick = () => {
      if (canEdit())
        modify(() => {
          p.theme = el.dataset.color;
        }, true);
    };
  let depth = 0;
  const isDrop = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
  document.addEventListener('dragenter', (e) => {
    if (!isDrop(e)) return;
    e.preventDefault();
    depth++;
    if (!$('panel').open && !loading) $('drop').hidden = false;
  });
  document.addEventListener('dragover', (e) => {
    if (isDrop(e)) e.preventDefault();
  });
  document.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (!depth) $('drop').hidden = true;
  });
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    depth = 0;
    $('drop').hidden = true;
    if ($('panel').open || loading) return;
    if (e.dataTransfer.files.length !== 1) {
      warn('fileLimit');
      return;
    }
    loadFile(e.dataTransfer.files[0]);
  });
  window.addEventListener('beforeunload', (e) => {
    if (dirty || pendingInput) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  mobile.addEventListener('change', () => {
    showPreview(false);
    syncGuidance();
  });
  openExample(new URLSearchParams(location.search).get('example') === 'selection');
}
start();
