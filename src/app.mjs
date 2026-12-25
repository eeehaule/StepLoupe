import { icon } from './icons.mjs';
import { t, applyStrings, toggleLanguage, currentLanguage } from './i18n.mjs';
import {
  $,
  label,
  text,
  on,
  toast,
  clearToast,
  element,
  button,
  ask,
  showGuide,
  workWithMe,
  warn,
} from './ui.mjs';
import {
  makeProject,
  rosterProject,
  posterProject,
  addCue,
  canAddCue,
  hasStepRoom,
  deleteCue,
  adjustTime,
  activeIndex,
  clamp,
  round,
  History,
  MAX_CUES,
  MAX_MASKS,
  viewAt,
  setTarget,
  timecode,
  maskFrom,
  parseTime,
  themes,
} from './model.mjs';
import { markerSlots, dragTime, guardFilmstrip } from './timeline.mjs';
import { bindSurface, showFrame, showDrawing } from './surface.mjs';
import { scaleBox, zoomLimits, replaceFrame, frameSize } from './framing.mjs';
import { createFilm, createStrip, paintCrop } from './strip.mjs';
import { makeRenderer, maskLayer } from './render.mjs';
import { inspect, fail } from './media.mjs';
import { projectFiles, exportDialog, suggestSteps, expandPreview } from './panels.mjs';
import { createInspector } from './inspector.mjs';
import { exampleFile, createWelcome, sampleGuide, firstExercise } from './welcome.mjs';
import { createPictures } from './pictures.mjs';
import { previewLesson } from './lesson.mjs';
import { findControls } from './controls.mjs';
import { editPixels } from './precision.mjs';

const render = makeRenderer($('output'));
const overlay = $('overlay'),
  ctx = overlay.getContext('2d');
let media = null,
  file = null,
  meta = null,
  p = null,
  isDemo = false,
  loading = false,
  savedState = '',
  dirty = false;
let selected = 0,
  maskMode = false,
  boxMode = false,
  smartMode = true,
  choosingTime = false,
  draft = null,
  insertionStart = 0,
  compare = false,
  markerDrag = null,
  edits = new History();
let pendingInput = null,
  raf = 0,
  largeRenderer = null;
const now = () => (media ? clamp(media.currentTime - meta.playbackOrigin, 0, meta.duration) : 0);
const canEdit = () => !!p && !loading;
const bySel = (sel) => document.querySelectorAll(sel);
const clone = () => structuredClone(p);
const strip = createStrip($('cues'), () => p);
const film = createFilm($('film'), () => p);
const mobile = window.matchMedia('(max-width:900px)');
function placeGuideEntry() {
  const guide = $('tryGuide');
  const parent = mobile.matches ? $('smallTabs') : document.querySelector('.steps');
  if (guide.parentElement !== parent) {
    if (mobile.matches) parent.insertBefore(guide, $('showPreview'));
    else parent.append(guide);
  }
  if (mobile.matches) $('monitor').after($('pinLine'));
  else $('routeInfo').after($('pinLine'));
  const title = guide.querySelector('b');
  title.dataset.i = mobile.matches ? 'guideTab' : 'tryGuide';
  title.textContent = t(title.dataset.i);
}
function showPreview(value) {
  if (value && choosingTime) cancelInsertion();
  $('editor').classList.toggle('isPreview', value);
  $('showEdit').setAttribute('aria-pressed', String(!value));
  $('showPreview').setAttribute('aria-pressed', String(value));
  requestAnimationFrame(() => {
    if (value) draw();
    else {
      resizeStage();
      if (p) revealStep(selected);
    }
  });
}
function showChange() {
  $('undo').disabled = !edits.undoStack.length;
  $('redo').disabled = !edits.redoStack.length;
  $('project').dataset.dirty = String(dirty);
}
function commit(before) {
  if (edits.push(before, p)) dirty = JSON.stringify(p) !== savedState;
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
  clearToast();
  if (choosingTime) cancelInsertion();
  finishInput();
  pause();
  const restored = redo ? edits.redo(p) : edits.undo(p);
  if (restored === p) return;
  // When undoing a retime from its new cut, follow that same step back.
  const followCut =
    p.cues.length === restored.cues.length &&
    Math.abs(now() - p.cues[selected].t) < 0.0001 &&
    p.cues[selected].t !== restored.cues[selected].t &&
    p.cues.every((c, i) => i === selected || c.t === restored.cues[i].t);
  p = restored;
  if (followCut) seek(p.cues[selected].t);
  dirty = JSON.stringify(p) !== savedState;
  selected = activeIndex(p.cues, now());
  syncAll();
}

function sampleCopy() {
  if (!isDemo) return null;
  if (isDemo === 'roster') return t('rosterCopy');
  return t(file.name === 'Fieldprint-zh.mp4' ? 'demoCopyZh' : 'demoCopy');
}
function freshProject() {
  if (!isDemo) return makeProject(meta);
  return (isDemo === 'roster' ? rosterProject : posterProject)(
    meta,
    sampleCopy(),
    currentLanguage()
  );
}
async function openExample(selection = false, entry = 1) {
  if (!globalThis.VideoDecoder && selection !== true)
    return openPictureSample(selection === 'roster', entry, true);
  if (document.readyState === 'loading') {
    $('loading').hidden = false;
    await new Promise((resolve) =>
      document.addEventListener('DOMContentLoaded', resolve, { once: true })
    );
    if (welcome.visible() || loading || pictures.pending()) return;
  }
  const sample = exampleFile(selection);
  const opened = await loadFile(sample, selection === 'roster' ? 'roster' : !selection);
  if (opened === false && !p && !pictures.has() && selection !== true)
    return openPictureSample(selection === 'roster', entry, true);
  if (
    selection !== true &&
    file === sample &&
    Number.isInteger(entry) &&
    entry > 1 &&
    entry <= p.cues.length
  )
    jump(entry - 1);
  // Only analyze this embedded recording. A canceled replacement must keep the user's edits.
  if (selection === true && file === sample && meta.canDecode && !$('panel').open)
    await suggestSteps(api());
}
async function openPictureSample(roster, step, fallback = false, first = false) {
  try {
    const guide = await sampleGuide(roster);
    if (loading || welcome.visible() || pictures.pending()) return;
    await pictures.fromGuide(
      first ? firstExercise(guide) : { ...guide, fallback },
      Number.isInteger(step) && step > 0 ? step - 1 : 0,
      false
    );
  } catch {
    welcome.show(false);
    warn('badPictures');
  }
}
function disposeVideo(video) {
  if (!video) return;
  video.pause();
  URL.revokeObjectURL(video.src);
  video.removeAttribute('src');
  video.load();
}
async function loadFile(source, demo = false) {
  if (loading || pictures.pending() || !source) return;
  clearToast();
  surface.cancel();
  cancelMarker();
  finishInput();
  pause();
  if (dirty && !(await ask(t(isDemo ? 'discardDemo' : 'discardFile'), source.name))) return;
  if (pictures.has() && !(await pictures.check(source.name))) return;
  loading = true;
  $('editor').inert = true;
  $('importFirst').disabled = $('editSample').disabled = $('home').disabled = true;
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
    welcome.leave();
    if (pictures.has()) {
      pictures.discard();
      document.body.classList.remove('exploring');
      $('editor').hidden = false;
    }
    disposeVideo(media);
    $('holder').replaceChildren(next);
    media = next;
    meta = details;
    file = source;
    strip.reset(file, meta);
    boxMode = choosingTime = false;
    isDemo = demo;
    p = freshProject();
    savedState = JSON.stringify(p);
    film.reset(file, meta);
    selected = 0;
    compare = false;
    maskMode = false;
    edits = new History();
    dirty = false;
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
    showPreview(false);
    resizeStage();
    syncAll();
    inspector.refresh(true);
    if (!demo && mobile.matches) window.scrollTo(0, 0);
    if (!meta.canDecode) warn('noDecode');
    return true;
  } catch (err) {
    if (media !== next) disposeVideo(next);
    warn(err.code === 'tooLarge' ? 'tooLarge' : 'badVideo');
    return false;
  } finally {
    loading = false;
    $('editor').inert = false;
    $('importFirst').disabled = $('editSample').disabled = $('home').disabled = false;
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
  if (choosingTime) setInsertion(false);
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
function drawSelection(time, interpolate, project) {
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
  const target = $('focusBox');
  const region = $('drawRect');
  const painting = showDrawing(region, surface.active);
  target.hidden = maskMode || project.layout === 'overview';
  if (maskMode) {
    const masks = p.masks.slice();
    if (surface.active?.kind === 'mask' && surface.active.area) masks.push(surface.active.area);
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
  if (target.hidden) return;
  showFrame(target, project, viewAt(project, time, interpolate), !media.paused || painting);
}
function previewProject(time) {
  // While placing a new step its target only exists in the preview. Undo,
  // autosave prompts, thumbnails, and the adjacent step never see a draft.
  const pending = surface.active?.inserting ? surface.active.cue : draft;
  if (!pending) return p;
  const cues = p.cues.slice();
  cues.splice(selected + 1, 0, { ...pending, t: time, text: '' });
  return { ...p, cues, layout: p.layout === 'overview' ? 'duo' : p.layout };
}
function draw() {
  if (!media || !p) return;
  if (!media.paused || media.seeking) surface.clearCandidate();
  const time = now(),
    idx = activeIndex(p.cues, time);
  if (selected !== idx) select(idx);
  // A paused drag handle must sit on the editable step, even near a cut.
  // Playback and full previews still use the same transitions as export.
  const phonePreview = mobile.matches && $('editor').classList.contains('isPreview');
  const interpolate = !media.paused || !!largeRenderer || phonePreview;
  const project = previewProject(time);
  if (media.readyState >= 2) {
    const opts = { layout: compare ? 'overview' : project.layout, interpolate };
    if (mobile.matches && !phonePreview) {
      paintCrop($('previewCrop'), media, project, viewAt(project, time, interpolate), opts.layout);
    }
    render(media, project, time, opts);
    if (largeRenderer) largeRenderer(media, p, time, opts);
  }
  inspector.refresh();
  drawSelection(time, interpolate, project);
  for (const id of ['seek', 'seekMobile', 'lightSeek']) if ($(id)) $(id).value = String(time);
  text('time', timecode(time, true));
  text('tMobile', timecode(time, true));
  $('progress').style.left = clamp((time / meta.duration) * 100, 0, 100) + '%';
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
  $('prevCue').disabled = selected === 0;
  $('nextCue').disabled = selected === p.cues.length - 1;
  text('count', selected + 1 + ' / ' + p.cues.length);
  text('boxStep', t('stepNumber').replace('{n}', selected + 1));
  updateRange();
  syncStepFields();
  revealStep(selected);
}
function updateRange() {
  const from = p.cues[selected].t;
  const to = p.cues[selected + 1]?.t ?? meta.duration;
  $('activeRange').style.left = (from / meta.duration) * 100 + '%';
  $('activeRange').style.width = ((to - from) / meta.duration) * 100 + '%';
  arrangeMarkers();
}
function arrangeMarkers() {
  if (!p) return;
  const time = now(),
    valid = canAddCue(p, time);
  syncPlacement(time, valid);
  if (!$('ruler').offsetWidth) return;
  const gap = p.cues.length >= 100 ? 40 : mobile.matches ? 29 : 30;
  const width = $('ruler').clientWidth;
  const slots = markerSlots(p.cues, selected, meta.duration, width, gap);
  for (const [index, mark] of Array.from($('marks').children).entries()) {
    const reserved =
      choosingTime && valid && (Math.abs(p.cues[index].t - time) / meta.duration) * width < gap;
    mark.hidden = !slots.has(index) || reserved;
    if ($('ticks').children[index]) $('ticks').children[index].style.left = mark.style.left;
  }
}
function syncZoom() {
  const frame = surface.active?.inserting ? surface.active.cue : draft || p.cues[selected];
  const { z } = frame,
    { min, max } = zoomLimits(frame);
  const value = frameSize(frame, meta);
  const disabled = (choosingTime && !draft) || maskMode;
  $('zoom').disabled = disabled || min === max;
  $('scale').disabled = disabled;
  $('zoom').min = min;
  // Keep the comfortable 1–12 range for normal work, expanding for small
  // targets. Don't move the slider bounds under a pointer while it drags.
  if (pendingInput?.id !== 'zoom' || z > +$('zoom').max)
    $('zoom').max = Math.min(max, Math.max(12, Math.ceil(z * 1.3)));
  $('zoom').value = z;
  $('zoomIn').disabled = disabled || z >= max;
  $('zoomOut').disabled = disabled || z <= min;
  $('zoom').setAttribute('aria-valuetext', value + (frame.w ? ' px' : ''));
  label($('scale'), t('fine') + ' ' + value + (frame.w ? ' px' : ''));
  $('scale').title = t('precise');
  text('dimensions', value);
}
function jump(i, toShot = false) {
  if (choosingTime) setInsertion(false);
  finishInput();
  const cue = p.cues[i];
  seek(toShot ? (cue.still ?? cue.t) : cue.t);
  revealStep(i);
}
function revealStep(i) {
  const host = $('cues'),
    node = host.children[i];
  if (node) {
    const a = host.getBoundingClientRect(),
      b = node.getBoundingClientRect();
    if (b.top < a.top || b.bottom > a.bottom) host.scrollTop += b.top - a.top - 6;
    if (b.left < a.left) host.scrollLeft += b.left - a.left - 8;
    else if (b.right > a.right) host.scrollLeft += b.right - a.right + 8;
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
function syncStepFields() {
  const step = p.cues[selected];
  const number = String(selected + 1).padStart(2, '0');
  text('editIndex', number);
  label($('caption'), t('cueText') + ' ' + number);
  label($('deleteStep'), t('del') + ' ' + number);
  $('deleteStep').disabled = p.cues.length < 2;
  const stamp = $('startTime');
  stamp.readOnly = !selected;
  label(stamp, selected ? t('at') + ' ' + number : t('first'));
  if (document.activeElement !== stamp) stamp.value = timecode(step.t, true);
  if (document.activeElement !== $('caption')) $('caption').value = step.text;
}
function updateStepLabel(row, step, i) {
  const name =
    step.text.trim() || (step.unframed ? t('blankStep') : t('unnamed').replace('{n}', i + 1));
  row.querySelector('.stepName').textContent = name;
  const shot = timecode(step.still ?? step.t, true);
  row.querySelector('.stepTime').textContent = shot;
  const timing =
    step.still != null && step.still !== step.t
      ? t('lessonTime') + ' ' + shot + ' · ' + t('at') + ' ' + timecode(step.t, true)
      : shot;
  label(row.firstElementChild, [t('go') + ' ' + (i + 1), name, timing].join(' · '));
}
function editStepFields() {
  const stamp = $('startTime'),
    field = $('caption');
  stamp.onfocus = () => {
    pause();
    stamp.select();
  };
  stamp.onchange = () => {
    const i = selected;
    const time = parseTime(stamp.value);
    if (i && time !== p.cues[i].t && retime(i, time)) {
      const mark = $('marks').children[i],
        step = p.cues[i];
      mark.style.left = (step.t / meta.duration) * 100 + '%';
      label(mark, t('go') + ' ' + String(i + 1).padStart(2, '0') + ' · ' + timecode(step.t, true));
      updateStepLabel($('cues').children[i], step, i);
      strip.refresh(i);
      updateStepLabel($('cues').children[i - 1], p.cues[i - 1], i - 1);
      strip.refresh(i - 1);
      updateRange();
    }
    stamp.value = timecode(p.cues[i].t, true);
  };
  stamp.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') stamp.blur();
    if (e.key === 'Escape') {
      e.preventDefault();
      stamp.value = timecode(p.cues[selected].t, true);
      stamp.blur();
    }
  };
  let originalCaption;
  field.onfocus = () => {
    pause();
    originalCaption = p.cues[selected].text;
  };
  field.oninput = () => {
    if (!canEdit()) return;
    startInput('caption' + selected);
    p.cues[selected].text = field.value;
    updateStepLabel($('cues').children[selected], p.cues[selected], selected);
    draw();
  };
  field.onblur = finishInput;
  field.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      field.value = p.cues[selected].text = originalCaption;
      updateStepLabel($('cues').children[selected], p.cues[selected], selected);
      draw();
      field.blur();
    } else if (e.key === 'Enter') field.blur();
  };
  on('deleteStep', () => {
    if (!canEdit() || choosingTime || p.cues.length < 2) return;
    pause();
    modify(() => {
      deleteCue(p, selected);
      selected = activeIndex(p.cues, now());
    }, true);
    $('cues').children[selected]?.firstChild.focus({ preventScroll: true });
  });
}

function drawList() {
  const items = document.createDocumentFragment(),
    markers = document.createDocumentFragment();
  p.cues.forEach((step, i) => {
    const row = element('li', 'row'),
      no = String(i + 1).padStart(2, '0');
    const num = button('', null, 'number', () => jump(i, true));
    const tile = element('canvas', 'cueImage', { width: 222, height: 120 });
    tile.dataset.index = String(i);
    tile.setAttribute('aria-hidden', 'true');
    const caption = element('span', 'stepName');
    const time = element('span', 'stepTime');
    num.append(element('span', 'ordinal', { textContent: no }), tile, time, caption);
    row.append(num);
    updateStepLabel(row, step, i);
    items.append(row);
    const mark = button(String(i + 1), null, 'mark');
    mark.style.left = (step.t / meta.duration) * 100 + '%';
    label(mark, t('go') + ' ' + no + ' · ' + timecode(step.t, true));
    mark.onclick = () => jump(i);
    if (i) bindMarker(mark, i);
    markers.append(mark);
  });
  $('cues').replaceChildren(items);
  $('cues').classList.toggle('single', p.cues.length === 1);
  $('marks').replaceChildren(markers);
  $('ticks').replaceChildren(...p.cues.map(() => element('i')));
  strip.mount();
  select(activeIndex(p.cues, now()));
}
function cancelMarker() {
  const drag = markerDrag;
  if (!drag) return;
  markerDrag = null;
  if (drag.mark.hasPointerCapture(drag.id)) drag.mark.releasePointerCapture(drag.id);
  if (!drag.moved) return;
  p = drag.before;
  syncAll();
  seek(drag.startTime);
}
function bindMarker(mark, i) {
  mark.onpointerdown = (e) => {
    if (e.button !== 0 || !canEdit() || markerDrag || surface.active || !e.isPrimary) return;
    if (choosingTime) setInsertion(false);
    pause();
    finishInput();
    mark.setPointerCapture(e.pointerId);
    markerDrag = {
      mark,
      id: e.pointerId,
      x: e.clientX,
      startTime: now(),
      width: $('ruler').clientWidth,
      before: clone(),
    };
  };
  mark.onpointermove = (e) => {
    const d = markerDrag;
    if (!d || d.id !== e.pointerId || d.mark !== mark) return;
    if (!d.moved && Math.abs(e.clientX - d.x) < 4) return;
    d.moved = true;
    mark.classList.add('retiming');
    const time = dragTime(d.before, i, (e.clientX - d.x) / d.width);
    const previousShot = p.cues[i - 1].still;
    if (time === p.cues[i].t || !adjustTime(p, i, time, d.before)) return;
    if (previousShot !== p.cues[i - 1].still) {
      updateStepLabel($('cues').children[i - 1], p.cues[i - 1], i - 1);
      strip.refresh(i - 1);
    }
    mark.style.left = (time / meta.duration) * 100 + '%';
    updateStepLabel($('cues').children[i], p.cues[i], i);
    seek(time);
    strip.refresh(i);
  };
  mark.onpointerup = (e) => {
    const d = markerDrag;
    if (!d || d.id !== e.pointerId || d.mark !== mark) return;
    mark.onpointermove(e);
    markerDrag = null;
    mark.classList.remove('retiming');
    commit(d.before);
    label(mark, t('go') + ' ' + (i + 1) + ' · ' + timecode(p.cues[i].t, true));
    if (d.moved) jump(i);
  };
  mark.onpointercancel = mark.onlostpointercapture = (e) => {
    if (markerDrag?.id === e.pointerId && markerDrag.mark === mark) cancelMarker();
  };
}
function syncPlacement(time, valid) {
  const ready = choosingTime && valid;
  const stepNumber = t('stepNumber').replace('{n}', selected + (ready ? 2 : 1));
  if ($('monitorStep').textContent !== stepNumber) text('monitorStep', stepNumber);
  if (!ready) draft = null;
  else if (!draft) draft = { ...p.cues[selected], text: '' };
  syncZoom();
  const single = !isDemo && p.cues.length === 1;
  const starting = !!p.cues[0].unframed && !maskMode && !choosingTime && !boxMode;
  $('editor').classList.toggle('starting', starting);
  $('newStep').disabled = choosingTime && !valid;
  $('placeStep').hidden = !ready;
  if (ready) $('placeStep').style.left = (time / meta.duration) * 100 + '%';
  $('editor').classList.toggle('readyToPlace', ready);
  const add = choosingTime
    ? 'confirmStep'
    : p.cues[0].unframed
      ? 'addFirst'
      : single
        ? 'firstAction'
        : 'add';
  $('newStep').querySelector('span').textContent = t(add);
  $('newStep').dataset.short = t(
    choosingTime ? 'hereShort' : p.cues[0].unframed ? 'firstShort' : 'addShort'
  );
  label($('newStep'), t(add === 'add' ? 'addTip' : add));
  $('captionsOffTag').hidden = choosingTime || p.captions;
  const action = maskMode
    ? 'hideStart'
    : boxMode
      ? 'drawHint'
      : choosingTime
        ? ready
          ? 'placeNow'
          : 'pickFrame'
        : compare
          ? 'viewComparison'
          : starting
            ? 'pointFirst'
            : p.layout === 'overview'
              ? 'viewFull'
              : 'moveBox';
  text('pickHelp', t(action));
  text(
    'touchTip',
    maskMode || compare || p.layout === 'overview'
      ? starting
        ? t('pointTouch')
        : ''
      : t(
          boxMode
            ? 'drawTouch'
            : choosingTime
              ? ready
                ? 'placeTouch'
                : 'chooseTouch'
              : single
                ? 'pointTouch'
                : 'moveTouch'
        )
  );
  let hint = t(maskMode ? 'maskPlace' : 'addNext');
  if (ready) hint = stepNumber + ' · ' + timecode(time, true);
  else if (choosingTime) {
    const moved = Math.abs(insertionStart - time) > 0.003;
    const key = moved
      ? time > meta.duration - 0.04
        ? 'atEnd'
        : 'nearCut'
      : mobile.matches
        ? 'selectTimeMobile'
        : 'selectTime';
    hint = t(key);
  }
  if ($('nextHint').textContent !== hint) text('nextHint', hint);
}
function syncGuidance() {
  if (!p) return;
  surface.clearCandidate();
  $('pointTool').setAttribute('aria-pressed', String(smartMode && !maskMode && !boxMode));
  $('drawTool').setAttribute('aria-pressed', String(boxMode));
  $('stage').dataset.mode = maskMode ? 'mask' : boxMode || choosingTime ? 'draw' : 'move';
  $('editor').classList.toggle('masking', maskMode);
  $('editor').classList.toggle('boxing', boxMode);
  $('editor').classList.toggle('inserting', choosingTime);
  $('placing').hidden = !choosingTime;
  $('stepFields').hidden = choosingTime;
  $('cancelInsert').hidden = !choosingTime;
  arrangeMarkers();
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
  $('monitor').classList.toggle('noZoom', compare || p.layout === 'overview');
  const testMode = !p.cues[0].unframed && !choosingTime && !maskMode;
  $('monitor').querySelector('.goFull span').textContent = t(testMode ? 'tryHere' : 'seeResult');
  label($('monitor'), t(testMode ? 'testStep' : 'preview'));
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
  $('filename').hidden = isDemo;
  $('filename').title = file.name;
  $('demo').hidden = !isDemo;
  text('compactSource', isDemo ? t('compactPurpose') : file.name);
  $('compactSource').title = isDemo ? '' : file.name;
  $('open').classList.toggle('primary', isDemo);
  $('export').classList.toggle('primary', !isDemo);
  $('open').querySelector('[data-i="open"]').textContent = t(isDemo ? 'useOwn' : 'open');
  label($('open'), t(isDemo ? 'useOwn' : 'open'));
  film.paint();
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
  // The first video cut always starts at zero. A user may have scrubbed
  // past the opening screen to mark their first action, so remember it.
  const first = p.cues[0];
  if (first.unframed) {
    const time = round(Math.min(now(), meta.duration - 0.001));
    if (time > 0 && time < meta.duration) first.still = time;
    delete first.unframed;
  }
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
  strip.refresh(selected);
  draw();
}
const stage = $('stage');
let smartCache;
function smartTargets() {
  if (
    !smartMode ||
    maskMode ||
    boxMode ||
    (choosingTime && !draft) ||
    !media?.paused ||
    media.seeking ||
    media.readyState < 2
  )
    return null;
  const time = now(),
    masks = JSON.stringify(p.masks);
  if (smartCache?.source !== p.source || smartCache.time !== time || smartCache.masks !== masks) {
    smartCache = { source: p.source, time, masks, rects: findControls(media, p) };
  }
  return smartCache.rects;
}
const surface = bindSurface(stage, {
  getImage: () => media,
  smart: smartTargets,
  enabled: () => canEdit() && !markerDrag,
  start(event, point) {
    finishInput();
    pause();
    stage.focus({ preventScroll: true });
    if ((event.shiftKey || choosingTime) && !maskMode) {
      if (!canAddCue(p, now())) {
        if (choosingTime) $('seek').focus({ preventScroll: true });
        else warn(p.cues.length >= MAX_CUES ? 'maxSteps' : 'duplicate');
        return null;
      }
      // A click places the focus; dragging draws the new step in one gesture.
      return {
        mode: 'draw',
        project: p,
        cue: { ...(draft || p.cues[selected]) },
        inserting: true,
        compare,
      };
    }
    return {
      mode: maskMode ? 'mask' : boxMode ? 'draw' : 'move',
      project: p,
      cue: p.cues[selected],
      before: clone(),
      compare,
    };
  },
  update(drag) {
    if (drag.inserting) {
      compare = false;
      syncZoom();
    } else if (drag.kind !== 'mask') {
      showTarget();
      syncZoom();
      strip.refresh(selected);
    }
    draw();
  },
  cancel(drag) {
    if (!drag.inserting) p = drag.before;
    compare = drag.compare;
    syncAll();
  },
  finish(drag) {
    if (drag.inserting) {
      boxMode = false;
      setInsertion(false);
      insertStep(drag.cue);
      return;
    }
    if (drag.kind === 'mask') {
      createMask(drag.area);
      return;
    }
    if (drag.kind === 'draw') boxMode = false;
    commit(drag.before);
    if (drag.before.layout !== p.layout) syncAll();
    else if (drag.kind === 'draw') syncMasks();
  },
});
function setTool(tool) {
  surface.cancel();
  pause();
  finishInput();
  if (tool === 'mask') choosingTime = false;
  maskMode = tool === 'mask';
  boxMode = tool === 'draw';
  syncMasks();
}
function setInsertion(active) {
  if (active && !choosingTime) insertionStart = now();
  choosingTime = active;
  syncGuidance();
  draw();
  if (active) $('seek').focus({ preventScroll: true });
}
function cancelInsertion() {
  setInsertion(false);
  seek(insertionStart);
}
function startStep() {
  if (!canEdit() || surface.active) return;
  if (p.cues[0].unframed) {
    setTool('move');
    modify(showTarget, true);
    stage.focus({ preventScroll: true });
    stage.scrollIntoView({ block: 'nearest' });
    return;
  }
  const pending = draft;
  const atShot = !choosingTime && Math.abs(p.cues[selected].still - now()) < 0.003;
  if (choosingTime) setInsertion(false);
  setTool('move');
  if ((!atShot && canAddCue(p, now())) || p.cues.length >= MAX_CUES) insertStep(pending);
  else if (!hasStepRoom(p)) warn('noRoom');
  else setInsertion(true);
}
function resizeZoom(value) {
  if (!canEdit() || surface.active) return;
  pause();
  if (choosingTime && !draft) return;
  const c = draft || p.cues[selected];
  replaceFrame(c, scaleBox(c, value));
  if (draft) {
    syncZoom();
    draw();
    return;
  }
  const changed = p.layout === 'overview';
  showTarget();
  if (changed) syncAll();
  else {
    syncZoom();
    strip.refresh(selected);
    draw();
  }
}
function nudgeZoom(step) {
  if (!canEdit() || surface.active || maskMode) return;
  if (draft) resizeZoom(draft.z + step);
  else modify(() => resizeZoom(p.cues[selected].z + step));
}
stage.onkeydown = (e) => {
  if (!canEdit() || maskMode || surface.active || e.ctrlKey || e.metaKey || e.altKey) return;
  if (['+', '=', '-'].includes(e.key)) {
    e.preventDefault();
    nudgeZoom(e.key === '-' ? -0.1 : 0.1);
    return;
  }
  if (!e.key.startsWith('Arrow')) return;
  e.preventDefault();
  pause();
  const c = p.cues[selected],
    k = e.shiftKey ? 0.05 : 0.005;
  const dx = e.key === 'ArrowLeft' ? -k : e.key === 'ArrowRight' ? k : 0;
  const dy = e.key === 'ArrowUp' ? -k : e.key === 'ArrowDown' ? k : 0;
  if (choosingTime) {
    if (draft) setTarget(draft, draft.x + dx, draft.y + dy);
    draw();
  } else modify(() => updateTarget(c.x + dx, c.y + dy), p.layout === 'overview');
};
function insertStep(frame) {
  if (!canEdit()) return;
  pause();
  finishInput();
  const before = clone(),
    idx = addCue(p, now());
  if (idx < 0) {
    warn(p.cues.length >= MAX_CUES ? 'maxSteps' : 'duplicate');
    return;
  }
  if (frame) {
    const { x, y, z, w, h } = frame;
    replaceFrame(p.cues[idx], { x, y, z, ...(w ? { w, h } : {}) });
    showTarget();
  }
  commit(before);
  if (p.layout !== before.layout) syncAll();
  else drawList();
  jump(idx);
}
function keydown(e) {
  if (welcome.visible() || pictures.shown()) return;
  if (e.key === 'Escape' && !$('panel').open && !e.isComposing && !e.defaultPrevented) {
    if (markerDrag) {
      cancelMarker();
      return;
    }
    if (surface.active) {
      surface.cancel();
      return;
    }
    if (choosingTime) {
      e.preventDefault();
      cancelInsertion();
      $('newStep').focus({ preventScroll: true });
      return;
    }
    if (boxMode && !e.target.closest('input')) {
      e.preventDefault();
      setTool('move');
      return;
    }
  }
  if (
    e.defaultPrevented ||
    $('panel').open ||
    !canEdit() ||
    e.isComposing ||
    surface.active ||
    markerDrag
  )
    return;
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
    startStep();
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
    freshProject,
    paintFilm: film.paint,
    now,
    seek,
    edit: (i, time) => {
      showPreview(false);
      setTool('move');
      seek(time ?? p.cues[i].t);
      stage.focus({ preventScroll: true });
      stage.scrollIntoView({ block: 'nearest' });
    },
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
      savedState = JSON.stringify(p);
      dirty = false;
      showChange();
    },
    isDirty: () => dirty,
    guideFirst: inspector.isGuide(),
    replace: (other) => {
      const before = clone();
      p = other;
      compare = false;
      maskMode = boxMode = choosingTime = false;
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
    if (choosingTime) setInsertion(false);
    finishInput();
    pause();
    fn(api());
  };
}
const inspector = createInspector({
  strip,
  mobile,
  draw,
  pause,
  finishInput,
  startInput,
  get: () => ({
    project: p,
    selected,
    inserting: choosingTime,
    masking: maskMode,
    time: now(),
    paused: !!media?.paused && !media.seeking && !surface.active,
  }),
  setStill: (range) => {
    if (!canEdit() || !media.paused || media.seeking) return;
    const time = round(now(), 5);
    if (time < range.from || time >= range.to || range.index !== selected) return;
    modify(() => {
      if (time === range.from) delete p.cues[selected].still;
      else p.cues[selected].still = time;
    }, true);
    toast(t('frameSet'));
  },
  returnToShot: (time) => seek(time),
  result: action((app) => previewLesson(app, 'result', 'step', true)),
  frame: action((app) => previewLesson(app, selected, 'step', true)),
  test: action((app) => previewLesson(app, selected, 'practice')),
  mistakes: action((app) => previewLesson(app, selected, 'practice', 'mistakes')),
  trim: action(exportDialog),
});
// An edited example is still the author's project after saving. Only
// untouched examples may follow the exercise they visit on the home page.
const resumeProject = () =>
  !!p && (!isDemo || dirty || edits.undoStack.length > 0 || edits.redoStack.length > 0);
const pictures = createPictures({
  canStart: () => !loading,
  openRecording: async (kind, index) => {
    await openExample(kind === 'roster' ? 'roster' : false, index + 1);
    if (pictures.has() || !p || !isDemo) return;
    const url = new URL(location.href);
    if (/^https?:$/.test(url.protocol)) {
      url.hash = '';
      url.search = '';
      url.searchParams.set('lang', currentLanguage());
      if (kind === 'roster') url.searchParams.set('example', 'roster');
      url.searchParams.set('step', selected + 1);
    } else url.hash = '#edit';
    try {
      history.replaceState(null, '', url);
    } catch {
      /* Embedded file viewer */
    }
  },
  permit: async (name) => {
    finishInput();
    pause();
    if (dirty && !(await ask(t(isDemo ? 'discardDemo' : 'discardFile'), name))) return false;
    return pictures.check(name);
  },
  enter: () => {
    clearToast();
    welcome.leave(false);
    if (!p) return;
    pause();
    surface.cancel();
    cancelMarker();
    strip.reset(null, {});
    film.reset(null, {});
    const old = media;
    p = media = file = meta = null;
    disposeVideo(old);
    $('holder').replaceChildren();
    $('cues').replaceChildren();
    isDemo = dirty = choosingTime = false;
    edits = new History();
    savedState = '';
  },
});
const welcome = createWelcome({
  pictures,
  pause: () => {
    pictures.hide();
    finishInput();
    pause();
    if (choosingTime) cancelInsertion();
  },
  resume: () => pictures.resume() || resumeProject(),
  edit: (step, roster) => {
    const zhFile = ['Fieldprint-zh.mp4', 'Selection.mp4'].includes(file?.name);
    const sameDemo = (isDemo === 'roster') === roster && zhFile === (currentLanguage() === 'zh');
    if (!p || (!resumeProject() && !sameDemo)) {
      openExample(roster ? 'roster' : false, step + 1);
    } else {
      resizeStage();
      if (!resumeProject() && p.cues[step]) jump(step, true);
      else revealStep(selected);
    }
  },
});
function start() {
  for (const e of bySel('[data-icon]')) e.innerHTML = icon(e.dataset.icon);
  applyStrings();
  editStepFields();
  on('styleToggle', () => {
    const panel = $('styleOptions');
    panel.hidden = !panel.hidden;
    $('styleToggle').setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden && mobile.matches) panel.scrollIntoView({ block: 'nearest' });
  });
  document.addEventListener('keydown', keydown);
  new ResizeObserver(resizeStage).observe($('board'));
  new ResizeObserver(arrangeMarkers).observe($('ruler'));
  on('locale', () => {
    if (loading) return;
    finishInput();
    const old = sampleCopy();
    const oldLanguage = currentLanguage();
    toggleLanguage();
    applyStrings();
    if (welcome.visible()) welcome.show(false);
    if (pictures.shown()) pictures.render();
    if (p && isDemo) {
      const updated = sampleCopy();
      // Language changes aren't edits. Keep the sample's undo/redo history
      // and its clean baseline in the same language, preserving custom text.
      function localize(project) {
        if (project.viewLabels === oldLanguage) project.viewLabels = currentLanguage();
        if (project.title === old[0]) project.title = updated[0];
        for (const c of project.cues) {
          const i = old.indexOf(c.text);
          if (i > 0 && i < 4) c.text = updated[i];
          const note = old.indexOf(c.clue);
          if (note >= 4) c.clue = updated[note];
          for (const area of c.mistakes || []) {
            const slot = old.indexOf(area.text);
            if (slot >= 4) area.text = updated[slot];
          }
        }
        return project;
      }
      localize(p);
      edits.undoStack.forEach(localize);
      edits.redoStack.forEach(localize);
      savedState = JSON.stringify(localize(JSON.parse(savedState)));
      dirty = JSON.stringify(p) !== savedState;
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
  const rail = $('seek');
  guardFilmstrip($('ruler'), rail, (fraction) => {
    if (canEdit() && !markerDrag && !surface.active) seek(round(fraction * meta.duration));
  });
  const hover = $('hoverTime');
  rail.onpointermove = (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || !canEdit()) {
      hover.hidden = true;
      return;
    }
    const r = $('ruler').getBoundingClientRect();
    const x = clamp(e.clientX - r.left, 0, r.width);
    hover.textContent = timecode((x / r.width) * meta.duration, true);
    hover.style.left = clamp(x, 36, r.width - 36) + 'px';
    hover.hidden = false;
  };
  rail.onpointerleave = rail.onpointerdown = () => {
    hover.hidden = true;
  };
  for (const id of ['play', 'playMobile', 'screen']) on(id, togglePlay);
  for (const id of ['seek', 'seekMobile']) {
    $(id).oninput = (e) => {
      if (canEdit()) seek(Number(e.target.value));
    };
    $(id).onkeydown = (e) => {
      if (!canEdit()) return;
      if (e.key === 'Enter' && choosingTime && canAddCue(p, now())) {
        e.preventDefault();
        startStep();
        return;
      }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const direction = e.key === 'ArrowLeft' ? -1 : 1;
      seek(round(now() + direction * (e.shiftKey ? 0.01 : 0.1)));
    };
  }
  on('mute', () => {
    if (media) {
      media.muted = !media.muted;
      playerButtons();
    }
  });
  on('newStep', startStep);
  on('captionsOffTag', () => $('captions').click());
  on('placeStep', () => {
    if (choosingTime && canAddCue(p, now())) {
      startStep();
      $('cues').children[selected]?.firstElementChild.focus({ preventScroll: true });
    }
  });
  on('cancelInsert', () => {
    cancelInsertion();
    $('newStep').focus();
  });
  on('pointTool', () => {
    if (canEdit()) {
      smartMode = maskMode || boxMode || !smartMode;
      setTool('move');
    }
  });
  on('drawTool', () => {
    if (canEdit()) setTool(boxMode ? 'move' : 'draw');
  });
  on('monitor', () => {
    if (p && !p.cues[0].unframed && !choosingTime && !maskMode) {
      action((app) => previewLesson(app, selected, 'practice'))();
      return;
    }
    showPreview(true);
    $('showPreview').focus({ preventScroll: true });
    $('smallTabs').scrollIntoView({ block: 'nearest' });
  });
  on('prevCue', () => {
    if (canEdit() && selected > 0) jump(selected - 1, true);
  });
  on('nextCue', () => {
    if (canEdit() && selected < p.cues.length - 1) jump(selected + 1, true);
  });
  on('zoomIn', () => nudgeZoom(0.1));
  on('zoomOut', () => nudgeZoom(-0.1));
  on('scale', () => {
    if (!canEdit() || surface.active || media.readyState < 2) return;
    pause();
    finishInput();
    const current = draft || p.cues[selected];
    editPixels(p, current, media, (frame) => {
      if (draft) {
        draft = frame;
        syncZoom();
        draw();
      } else
        modify(() => {
          replaceFrame(current, frame);
          showTarget();
        }, true);
    });
  });
  on('undo', () => restore());
  on('redo', () => restore(true));
  on('project', action(projectFiles));
  on('export', action(exportDialog));
  on('tryGuide', action(previewLesson));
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
      setTool(maskMode ? 'move' : 'mask');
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
    if (!canEdit() || maskMode || surface.active) return;
    pause();
    if (!choosingTime) startInput('zoom');
    resizeZoom(Number(e.target.value));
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
      if (k === 'captions') syncGuidance();
    };
  for (const el of bySel('[data-layout]'))
    el.onclick = () => {
      if (canEdit())
        modify(() => {
          p.layout = el.dataset.layout;
          if (p.layout !== 'overview') delete p.cues[0].unframed;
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
    if (pictures.receive(Array.from(e.dataTransfer.files))) return;
    if (e.dataTransfer.files.length !== 1) {
      warn('fileLimit');
      return;
    }
    loadFile(e.dataTransfer.files[0]);
  });
  window.addEventListener('blur', surface.cancel);
  window.addEventListener('blur', cancelMarker);
  window.addEventListener('beforeunload', (e) => {
    if (dirty || pendingInput || pictures.dirty()) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  mobile.addEventListener('change', () => {
    placeGuideEntry();
    showPreview(false);
    syncGuidance();
  });
  placeGuideEntry();
  const options = new URLSearchParams(location.search);
  if (welcome.wantsSample()) welcome.show(false);
  else if (options.has('make')) openPictureSample(options.get('make') === 'roster', 1, false, true);
  else if (options.has('screens'))
    openPictureSample(options.get('screens') === 'roster', Number(options.get('step')));
  else {
    const name = options.get('example');
    openExample(name === 'roster' ? name : name === 'selection', Number(options.get('step')));
  }
}
start();
