import { currentLanguage, t } from './i18n.mjs';
import {
  $,
  element,
  busyModal,
  modal,
  button,
  closeModal,
  fileStem,
  label,
  toast,
  warn,
  saveBlob,
} from './ui.mjs';
import { lessonSteps, lessonOutcome, normalizedBox, timecode } from './model.mjs';
import { openThumbnails, fail } from './media.mjs';
import { maskLayer } from './render.mjs';

// Decode from a separate local source. The editor playhead and the source
// recording never become part of a guide. Both PNG/WebP images are derived
// solely from the flattened, masked still.
async function capture(reader, project, range) {
  const shot = await reader.at(range.time);
  if (!shot) throw fail('noFrames');
  const { width, height } = shot;
  const safe = element('canvas', '', { width, height });
  const ctx = safe.getContext('2d', { alpha: false });
  ctx.drawImage(shot, 0, 0);
  maskLayer(ctx, { source: { width, height }, masks: project.masks });
  const full = safe.toDataURL('image/webp', 0.94);
  if (full === 'data:,') throw fail('noFrames');
  if (range.result) {
    safe.width = 1;
    return { ...range, full };
  }
  const cue = project.cues[range.index];
  const box = normalizedBox(project, cue);
  const w = box.w * width,
    h = box.h * height;
  const scale = Math.min(1, 900 / Math.max(w, h));
  const detail = element('canvas', '', {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  });
  detail
    .getContext('2d')
    .drawImage(
      safe,
      (box.x - box.w / 2) * width,
      (box.y - box.h / 2) * height,
      w,
      h,
      0,
      0,
      detail.width,
      detail.height
    );
  const close = detail.toDataURL('image/png');
  safe.width = detail.width = 1;
  if (close === 'data:,') throw fail('noFrames');
  return { ...range, full, close, box, caption: project.captions ? cue.text.trim() : '' };
}
const span = (cls, textContent) => element('span', cls, { textContent });
const pageId = (i) => 'step-' + (i + 1);
function link(i, cls, caption = '') {
  const a = element('a', cls, { textContent: caption });
  a.setAttribute('href', '#' + pageId(i));
  return a;
}
function pageFor(guide, i, standalone = false) {
  const { slides, title, aspect } = guide;
  const n = slides.length;
  const page = element('section', 'lessonPage', { id: pageId(i), tabIndex: -1 });
  const heading = (caption) =>
    element(standalone ? 'h1' : 'h2', 'lessonPrompt', { textContent: caption });
  const nav = element('div', 'lessonNav');
  const indexLink = () => link(n + 1, 'lessonIndexLink', t('lessonIndex'));
  if (i === n + 1) {
    // One shared index, even for a 120-step guide. Its text and links
    // use neither duplicate screenshots nor JavaScript navigation.
    page.classList.add('lessonList');
    const list = element('ol', 'lessonItems');
    slides.forEach((slide, j) => {
      const item = element('li'),
        a = link(j, 'lessonItem');
      a.append(
        span('lessonNumber', String(j + 1).padStart(2, '0')),
        span('', slide.caption || t('stepNumber').replace('{n}', j + 1)),
        span('', '→')
      );
      item.append(a);
      list.append(item);
    });
    page.append(span('lessonTitle', title), heading(t('jumpToStep')), list);
    return page;
  }
  if (i === n) {
    page.classList.add('lessonDone');
    nav.append(
      link(i - 1, 'lessonBtn lessonPrev', t('lessonBack')),
      link(0, 'lessonBtn', t('lessonRestart'))
    );
    const banner = element('div', 'outcomeHead');
    banner.append(span('lessonTick', '✓'), heading(t('lessonDone').replace('{n}', n)));
    page.append(banner, span('lessonTitle', title));
    if (guide.outcome.full)
      page.append(element('img', 'outcome', { src: guide.outcome.full, alt: t('outcome') }));
    page.append(nav);
    if (n > 1) page.append(indexLink());
    return page;
  }
  const slide = slides[i],
    box = slide.box;
  const head = element('div', 'lessonHead');
  const count = t('lessonStep')
    .replace('{n}', i + 1)
    .replace('{count}', n);
  head.append(span('lessonTitle', title), span('lessonCount', count));
  if (n > 1) head.append(indexLink());
  const bar = element('div', 'lessonProgress'),
    fill = element('i');
  fill.style.width = ((i + 1) / n) * 100 + '%';
  bar.append(fill);
  const deck = element('div', 'lessonDeck');
  deck.append(head, bar);
  const body = element('div', 'lessonBody');
  const map = element('div', 'lessonMap');
  map.style.setProperty('--capture-ratio', aspect);
  map.style.setProperty('--viewWidth', Math.round(aspect * 495) + 'px');
  map.style.setProperty('--phoneWidth', Math.round(aspect * 313) + 'px');
  const spot = link(i + 1, 'lessonSpot');
  const next = t(i === n - 1 ? 'lessonFinish' : 'lessonNext');
  const caption = slide.caption || t('lessonFallback');
  spot.setAttribute('aria-label', caption + ' · ' + next);
  spot.style.left = (box.x - box.w / 2) * 100 + '%';
  spot.style.top = (box.y - box.h / 2) * 100 + '%';
  spot.style.width = box.w * 100 + '%';
  spot.style.height = box.h * 100 + '%';
  map.append(element('img', '', { src: slide.full, alt: t('source') }), spot);
  const aside = element('div', 'lessonAside');
  const crop = link(i + 1, 'lessonDetail');
  crop.append(
    element('img', '', { src: slide.close, alt: t('crop') }),
    span('', t(i === n - 1 ? 'lessonLast' : 'lessonHelp'))
  );
  aside.append(heading(caption), crop);
  body.append(map, aside);
  nav.append(
    i ? link(i - 1, 'lessonBtn lessonPrev', '←  ' + t('lessonPrev')) : span('', ''),
    link(i + 1, 'lessonBtn', next + '  →')
  );
  page.append(deck, body, nav);
  return page;
}

// Plain links and CSS :target work from file:// and with scripting disabled.
// Use DOM text nodes throughout, including for captions, titles and alt text.
// Only styles, flattened images and visible text leave the editor.
function standalone(guide) {
  const doc = document.implementation.createHTMLDocument(guide.title);
  doc.documentElement.lang = currentLanguage() === 'zh' ? 'zh-CN' : 'en';
  doc.head.prepend(element('meta'));
  doc.head.firstChild.setAttribute('charset', 'utf-8');
  doc.head.append(
    element('meta', '', {
      httpEquiv: 'Content-Security-Policy',
      content:
        "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
    }),
    element('meta', '', { name: 'viewport', content: 'width=device-width, initial-scale=1' }),
    element('style', '', {
      textContent:
        'html{background:#eff4f2}body{margin:0;display:grid;min-height:100svh;padding:clamp(10px,3vw,46px);box-sizing:border-box}main{width:100%}@media print{html{background:white}body{display:block;padding:0}}' +
        $('lessonStyles').textContent,
    })
  );
  const wrapper = element('main', 'lesson');
  wrapper.setAttribute('aria-label', guide.title);
  doc.body.append(wrapper);
  const total = guide.slides.length;
  for (let i = 0; i <= total + (total > 1 ? 1 : 0); i++) wrapper.append(pageFor(guide, i, true));
  return new Blob(['<!doctype html>\n', doc.documentElement.outerHTML], {
    type: 'text/html;charset=UTF-8',
  });
}

export async function previewLesson(app) {
  if (app.p.cues[0].unframed) {
    if ($('panel').open) closeModal();
    app.edit(0);
    toast(t('lessonFirst'));
    return;
  }
  const job = busyModal(t('lessonWait'), t('lessonPrivacy'));
  let reader;
  try {
    if (!app.meta.canDecode) throw fail('noDecode');
    const ranges = lessonSteps(app.p);
    const guide = {
      slides: [],
      title: app.p.title.trim() || t('lesson'),
      aspect: app.meta.width / app.meta.height,
      outcome: lessonOutcome(app.p),
    };
    reader = await openThumbnails(app.file, app.meta, 1680);
    for (const range of ranges) {
      if (job.signal.aborted) throw fail('canceled');
      guide.slides.push(await capture(reader, app.p, range));
      job.update(guide.slides.length / (ranges.length + Number(guide.outcome.time != null)));
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (job.signal.aborted) throw fail('canceled');
    if (guide.outcome.time != null) guide.outcome = await capture(reader, app.p, guide.outcome);
    if (job.signal.aborted) throw fail('canceled');
    openReader(app, guide);
  } catch (err) {
    closeModal();
    if (job.signal.aborted) toast(t('canceled'));
    else warn(err.code === 'noDecode' ? 'noDecode' : 'lessonProblem');
  } finally {
    reader?.close();
  }
}
function openReader(app, guide) {
  const host = modal(t('lesson'), '');
  const preview = element('div', 'lesson', { id: 'lessonPreview' });
  preview.setAttribute('aria-live', 'polite');
  const controls = element('div', 'lessonControls');
  const step = element('div', 'lessonStepControls');
  const frame = button('', 'image', 'subtle', () => chooseFrame());
  frame.id = 'changeFrame';
  const timeLabel = span('', '');
  frame.append(timeLabel);
  const edit = button('', 'edit', 'subtle', () => {
    if (index === guide.slides.length) {
      app.modify(() => {
        delete app.p.outcome;
      });
      guide.outcome = lessonOutcome(app.p);
      show(index);
      frame.focus({ preventScroll: true });
      return;
    }
    const next = guide.slides[index];
    closeModal();
    app.edit(next.index, next.time);
  });
  edit.id = 'editLessonStep';
  const editLabel = span('', '');
  edit.append(editLabel);
  step.append(edit, frame);
  const download = button(t('downloadLesson') + ' · HTML', 'export', 'btn primary', () => {
    saveBlob(standalone(guide), fileStem(app.file.name) + '-guide.html');
    message.textContent = t('lessonSaving');
  });
  download.id = 'downloadLesson';
  const picker = element('div', 'framePicker', { hidden: true });
  const writer = element('form', 'guideWriter', { hidden: true });
  const message = element('p', 'note', { textContent: t('lessonPrivacy') });
  message.setAttribute('role', 'status');
  controls.append(step, download);
  host.append(preview, message, controls, picker, writer);
  let index = 0;
  function show(i, focus = false) {
    index = i;
    preview.replaceChildren(pageFor(guide, i));
    const slide = guide.slides[i];
    const done = i === guide.slides.length;
    step.hidden = !slide && !done;
    edit.hidden = done && !guide.outcome.full;
    if (done) {
      editLabel.textContent = t('removeOutcome');
      timeLabel.textContent = guide.outcome.full
        ? t('lessonFrame') + ' · ' + timecode(guide.outcome.time, true)
        : t('addOutcome');
    }
    if (slide) {
      editable('.lessonTitle', true);
      if (app.p.captions) editable('.lessonPrompt', false);
      editLabel.textContent = t('lessonEdit').replace('{n}', slide.index + 1);
      timeLabel.textContent = t('lessonFrame') + ' · ' + timecode(slide.time, true);
    }
    if (focus) {
      preview.firstChild.focus({ preventScroll: true });
      $('panel').scrollTop = 0;
    }
  }
  preview.onclick = (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    if (!picker.hidden || !writer.hidden) return;
    const i = Number(a.getAttribute('href').slice(6)) - 1;
    if (Number.isInteger(i) && i >= 0 && i <= guide.slides.length + 1) show(i, true);
  };
  const dialog = $('panel');
  const keys = (e) => {
    if (
      !picker.hidden ||
      !writer.hidden ||
      index > guide.slides.length ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return;
    if (e.key === 'ArrowRight' && index < guide.slides.length) show(index + 1, true);
    else if (e.key === 'ArrowLeft' && index) show(index - 1, true);
    else return;
    e.preventDefault();
  };
  dialog.addEventListener('keydown', keys);
  dialog.addEventListener(
    'close',
    () => {
      dialog.removeEventListener('keydown', keys);
      if (host.contains(preview)) host.replaceChildren();
    },
    { once: true }
  );
  show(0);
  function editable(selector, isTitle) {
    const node = preview.querySelector(selector);
    if (isTitle && !app.p.title.trim()) node.textContent = t('addGuideTitle');
    const editor = button('', 'edit', 'guideEdit', () => writeText(isTitle));
    editor.id = isTitle ? 'editGuideTitle' : 'editGuideText';
    label(editor, t(isTitle ? 'guideTitleEdit' : 'guideTextEdit'));
    node.append(editor);
  }
  function writeText(isTitle) {
    const slide = guide.slides[index];
    const source = app.p.cues[slide.index];
    const value = isTitle ? app.p.title : source.text;
    const prompt = preview.querySelector(isTitle ? '.lessonTitle' : '.lessonPrompt');
    const input = element('input', '', {
      type: 'text',
      id: 'guideText',
      value,
      maxLength: isTitle ? 60 : 96,
      placeholder: t(isTitle ? 'titlePh' : 'cuePh'),
      autocomplete: 'off',
      enterKeyHint: 'done',
    });
    input.setAttribute('aria-label', t(isTitle ? 'guideTitleEdit' : 'guideTextEdit'));
    const save = button(t('done'), 'check', 'btn primary');
    save.id = 'saveGuideText';
    save.type = 'submit';
    const cancel = button(t('cancel'), null, 'btn', finish);
    cancel.type = 'button';
    const placeholder = t(isTitle ? 'lesson' : 'lessonFallback');
    input.oninput = () => {
      prompt.textContent = input.value.trim() || placeholder;
    };
    writer.onsubmit = (e) => {
      e.preventDefault();
      if (input.value !== value) {
        app.modify(() => {
          if (isTitle) app.p.title = input.value;
          else source.text = input.value;
        }, true);
        if (isTitle) guide.title = app.p.title.trim() || t('lesson');
        else slide.caption = source.text.trim();
      }
      finish();
    };
    writer.replaceChildren(input, cancel, save);
    writer.hidden = false;
    controls.hidden = true;
    preview.inert = true;
    message.textContent = t(isTitle ? 'guideTitleSync' : 'guideTextSync');
    dialog.addEventListener('cancel', abort);
    dialog.addEventListener('close', finish, { once: true });
    input.focus();
    input.select();
    writer.scrollIntoView({ block: 'nearest' });
    function abort(e) {
      e.preventDefault();
      finish();
    }
    function finish() {
      dialog.removeEventListener('cancel', abort);
      dialog.removeEventListener('close', finish);
      if (!dialog.open) return;
      writer.hidden = true;
      writer.replaceChildren();
      writer.onsubmit = null;
      controls.hidden = false;
      preview.inert = false;
      message.textContent = t('lessonPrivacy');
      show(index);
      $(isTitle ? 'editGuideTitle' : 'editGuideText').focus({ preventScroll: true });
    }
  }
  async function chooseFrame() {
    const result = index === guide.slides.length;
    const original = result ? { ...guide.outcome } : guide.slides[index];
    const help = t(result ? 'outcomeHelp' : 'lessonFrameHelp');
    if (result && !original.full) original.time = Math.max(original.from, original.to - 0.15);
    const source = app.p.cues[original.index];
    let candidate = original,
      requested = original.time,
      busy = false,
      closed = false,
      reader;
    const rail = element('input', '', {
      id: 'frameTime',
      type: 'range',
      step: '0.001',
      min: original.from,
      max: Math.max(original.from, original.to - 0.001),
      value: original.time,
    });
    rail.setAttribute('aria-label', t('lessonTime'));
    const when = span('clock', timecode(original.time, true));
    const save = button(t('lessonFrameUse'), 'check', 'btn primary', () => {
      if (!candidate || busy) return;
      app.modify(() => {
        if (result) app.p.outcome = candidate.time;
        else if (candidate.time === original.from) delete source.still;
        else source.still = candidate.time;
      });
      if (result) guide.outcome = candidate;
      else guide.slides[index] = candidate;
      finish();
    });
    save.id = 'useFrame';
    const cancel = button(t('cancel'), null, 'btn', finish);
    cancel.id = 'cancelFrame';
    const line = element('div', 'line');
    line.append(when, rail);
    picker.replaceChildren(line, cancel, save);
    picker.hidden = false;
    controls.hidden = true;
    preview.inert = true;
    message.textContent = help;
    rail.focus({ preventScroll: true });
    picker.scrollIntoView({ block: 'nearest' });
    function cancelKey(e) {
      e.preventDefault();
      finish();
    }
    dialog.addEventListener('cancel', cancelKey);
    dialog.addEventListener('close', finish, { once: true });
    function finish() {
      if (closed) return;
      closed = true;
      dialog.removeEventListener('cancel', cancelKey);
      dialog.removeEventListener('close', finish);
      if (!busy) reader?.close();
      if (!dialog.open) return;
      picker.hidden = true;
      picker.replaceChildren();
      controls.hidden = false;
      preview.inert = false;
      message.textContent = t('lessonPrivacy');
      show(index);
      frame.focus({ preventScroll: true });
    }
    rail.oninput = async () => {
      requested = Number(rail.value);
      when.textContent = timecode(requested, true);
      if (busy) return;
      busy = true;
      save.disabled = true;
      try {
        reader ??= await openThumbnails(app.file, app.meta, 1680);
        while (!closed) {
          const time = requested;
          const shot = await capture(reader, app.p, { ...original, time });
          if (closed) break;
          if (time !== requested) continue;
          candidate = shot;
          const temporary = { ...guide, slides: guide.slides.slice() };
          if (result) temporary.outcome = candidate;
          else temporary.slides[index] = candidate;
          preview.replaceChildren(pageFor(temporary, index));
          message.textContent = help;
          save.disabled = false;
          break;
        }
      } catch {
        if (!closed) message.textContent = t('lessonMissing');
      } finally {
        busy = false;
        if (closed) reader?.close();
      }
    };
    if (result && !original.full) await rail.oninput();
  }
}
