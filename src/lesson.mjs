import {
  pageFor,
  renderPage,
  readerPosition,
  locationClue,
  choiceIndex,
  isMiss,
} from './reader.mjs';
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
import { editMistakes, pointOnImage } from './mistakes.mjs';
import { MAX_MISTAKES, lessonSteps, lessonOutcome, normalizedBox, timecode } from './model.mjs';
import { openThumbnails, fail } from './media.mjs';
import { maskLayer } from './render.mjs';

// Decode from a separate local source. The editor playhead and the source
// recording never become part of a guide. Both PNG/WebP images are derived
// solely from the flattened, masked still.
export async function capture(reader, project, range) {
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
  const close = detailView(safe, box);
  safe.width = 1;
  return {
    ...range,
    full,
    close,
    box,
    caption: project.captions ? cue.text.trim() : '',
    clue: cue.clue?.trim() || '',
    mistakes: cue.mistakes || [],
  };
}
export function detailView(safe, box) {
  const width = safe.naturalWidth || safe.width,
    height = safe.naturalHeight || safe.height;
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
  detail.width = 1;
  if (close === 'data:,') throw fail('noFrames');
  return close;
}
const span = (cls, textContent) => element('span', cls, { textContent });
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

export async function previewLesson(
  app,
  startStep = 0,
  initialMode = app.p.practiceFirst ? 'practice' : 'step',
  pick = false
) {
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
      practiceFirst: !!app.p.practiceFirst,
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
    const start =
      startStep === 'result'
        ? ranges.length
        : Math.max(
            0,
            ranges.findIndex((r) => r.index === startStep)
          );
    openReader(app, guide, start, initialMode, pick);
  } catch (err) {
    closeModal();
    if (job.signal.aborted) toast(t('canceled'));
    else warn(err.code === 'noDecode' ? 'noDecode' : 'lessonProblem');
  } finally {
    reader?.close();
  }
}
export function openReader(app, guide, start, initialMode, pick, selectedWrong = -1) {
  const notice = t(app.onlyPreview ? 'partialGuide' : 'lessonPrivacy');
  const host = modal(t('lesson'), '');
  const opening = element('label', 'opening');
  const select = element('select', '', { id: 'firstMode' });
  select.setAttribute('aria-label', t('openAsLabel'));
  select.append(new Option(t('followMode'), 'step'), new Option(t('tryMode'), 'practice'));
  select.value = guide.practiceFirst ? 'practice' : 'step';
  opening.append(span('', t('openAs')), select);
  $('dlgTitle').after(opening);
  select.onchange = () => {
    guide.practiceFirst = select.value === 'practice';
    app.modify(() => {
      if (guide.practiceFirst) app.p.practiceFirst = true;
      else delete app.p.practiceFirst;
    });
    show(0, true, select.value);
    message.textContent = notice;
  };
  const preview = element('div', 'lesson', { id: 'lessonPreview' });
  preview.setAttribute('aria-live', 'polite');
  const controls = element('div', 'lessonControls');
  const step = element('div', 'lessonStepControls');
  const frame = button('', 'image', 'subtle', () => chooseFrame());
  frame.id = 'changeFrame';
  frame.hidden = !!app.pictures;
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
  const clue = button('', 'help', 'subtle', () => writeText(false, true));
  clue.id = 'editClue';
  const clueLabel = span('', '');
  clue.append(clueLabel);
  step.append(edit, frame, clue);
  const download = button(t('downloadLesson') + ' · HTML', 'export', 'btn primary', () => {
    const name = app.pictures ? fileStem(guide.title + '.html') : fileStem(app.file.name);
    saveBlob(standalone(guide), name + '-guide.html');
    app.didSave?.();
    message.textContent = t(guide.practiceFirst ? 'practiceSaving' : 'lessonSaving');
    if (app.startOwn) {
      // Keep the exercise open if the author cancels their file picker.
      const files = $('imageInput').cloneNode(false);
      files.removeAttribute('id');
      files.multiple = true;
      files.onchange = () => {
        if (!files.files.length) return;
        const picked = Array.from(files.files);
        closeModal();
        app.startOwn(picked);
      };
      const start = button(t('startOwn') + ' →', 'image', 'subtle', () => files.click());
      start.id = 'startOwn';
      message.append(files, start);
    }
  });
  download.id = 'downloadLesson';
  download.hidden = !!app.onlyPreview;
  const picker = element('div', 'framePicker', { hidden: true });
  const writer = element('form', 'guideWriter', { hidden: true });
  const message = element('p', 'note', { textContent: notice });
  message.setAttribute('role', 'status');
  controls.append(step, download);
  host.append(preview, message, controls, picker, writer);
  let index = start,
    mode = initialMode;
  function show(i, focus = false, nextMode = mode, point = null) {
    const keepZoom = index === i && isMiss(nextMode);
    index = i;
    mode = nextMode;
    renderPage(preview, guide, i, mode, keepZoom);
    const slide = guide.slides[i];
    const done = i === guide.slides.length;
    step.hidden = !slide && !done;
    edit.hidden = done && (!guide.outcome.full || !!app.pictures);
    clue.hidden = !slide;
    if (slide)
      clueLabel.textContent = t(
        slide.mistakes.length ? 'generalClue' : slide.clue ? 'editClue' : 'addClue'
      );
    if (done && !app.pictures) {
      editLabel.textContent = t('removeOutcome');
      timeLabel.textContent = guide.outcome.full
        ? t('lessonFrame') + ' · ' + timecode(guide.outcome.time, true)
        : t('addOutcome');
    }
    if (slide) {
      const selected = choiceIndex(mode);
      if (selected >= 0 || (['retry', 'miss'].includes(mode) && point)) {
        const full = slide.mistakes.length >= MAX_MISTAKES;
        const explain = button(
          t(selected >= 0 ? 'changeHere' : full ? 'mapMistakes' : 'explainHere'),
          'edit',
          'explainHere',
          () => openMistakes(full ? null : point, selected)
        );
        explain.id = 'explainHere';
        preview
          .querySelector(isGuided() ? '.guideTip .wrongTip' : '.trialMessage .wrongTip')
          .append(explain);
      }
      editable('.lessonTitle', true);
      if (app.p.captions) editable('.lessonPrompt', false);
      editLabel.textContent = t('lessonEdit').replace('{n}', slide.index + 1);
      if (!app.pictures)
        timeLabel.textContent = t('lessonFrame') + ' · ' + timecode(slide.time, true);
    }
    if (focus) {
      preview.firstChild.focus({ preventScroll: true });
      if (!keepZoom) $('panel').scrollTop = 0;
    }
  }
  preview.onclick = (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    if (!picker.hidden || !writer.hidden) return;
    const next = readerPosition(a, guide.slides.length);
    if (next) {
      const point =
        ['retry', 'miss'].includes(next.mode) && e.detail
          ? pointOnImage(a.closest('.lessonMap'), e)
          : null;
      show(next.index, true, next.mode, point);
    }
  };
  const dialog = $('panel');
  const keys = (e) => {
    if (
      !picker.hidden ||
      !writer.hidden ||
      select.disabled ||
      e.target === select ||
      index > guide.slides.length ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return;
    const guided = isGuided();
    if (e.key === 'ArrowRight' && guided && index < guide.slides.length)
      show(index + 1, true, 'step');
    else if (e.key === 'ArrowLeft' && index) show(index - 1, true, guided ? 'step' : 'practice');
    else return;
    e.preventDefault();
  };
  dialog.addEventListener('keydown', keys);
  dialog.addEventListener(
    'close',
    () => {
      opening.remove();
      dialog.removeEventListener('keydown', keys);
      if (host.contains(preview)) host.replaceChildren();
    },
    { once: true }
  );
  show(start);
  if (pick === 'mistakes') openMistakes(null, selectedWrong);
  else if (pick) chooseFrame();

  function isGuided() {
    return mode === 'step' || mode === 'miss' || mode.startsWith('why');
  }
  function openMistakes(point, selected = -1) {
    const slide = guide.slides[index];
    const source = app.p.cues[slide.index];
    controls.hidden = select.disabled = opening.hidden = message.hidden = true;
    editMistakes({
      host: preview,
      slide,
      aspect: slide.aspect || guide.aspect,
      point,
      selected,
      suggestion: pick === 'mistakes' && !point && selected < 0 ? app.suggestion : null,
      finish(next, active) {
        controls.hidden = select.disabled = opening.hidden = message.hidden = false;
        if (next) {
          app.modify(() => {
            if (next.length) source.mistakes = next;
            else delete source.mistakes;
          }, true);
          slide.mistakes = next;
          message.textContent = notice;
          const guided = isGuided();
          show(
            index,
            true,
            next[active] ? (guided ? 'why' : 'choice') + (active + 1) : guided ? 'step' : 'practice'
          );
        } else show(index, true, mode, point);
      },
    });
  }
  function editable(selector, isTitle) {
    const node = preview.querySelector(selector);
    if (isTitle && !app.p.title.trim()) node.textContent = t('addGuideTitle');
    const editor = button('', 'edit', 'guideEdit', () => writeText(isTitle));
    editor.id = isTitle ? 'editGuideTitle' : 'editGuideText';
    label(editor, t(isTitle ? 'guideTitleEdit' : 'guideTextEdit'));
    node.append(editor);
  }
  function writeText(isTitle, isClue = false) {
    const slide = guide.slides[index];
    const source = app.p.cues[slide.index];
    const value = isTitle ? app.p.title : isClue ? source.clue || '' : source.text;
    if (isClue) preview.replaceChildren(pageFor(guide, index, false, 'retry'));
    const prompt = preview.querySelector(
      isTitle ? '.lessonTitle' : isClue ? '.wrongClue' : '.lessonPrompt'
    );
    const input = element('input', '', {
      type: 'text',
      id: 'guideText',
      value,
      maxLength: isTitle ? 60 : isClue ? 120 : 96,
      placeholder: isClue ? locationClue(slide.box) : t(isTitle ? 'titlePh' : 'cuePh'),
      autocomplete: 'off',
      enterKeyHint: 'done',
    });
    input.setAttribute(
      'aria-label',
      t(isTitle ? 'guideTitleEdit' : isClue ? 'clueTitle' : 'guideTextEdit')
    );
    const save = button(t('done'), 'check', 'btn primary');
    save.id = 'saveGuideText';
    save.type = 'submit';
    const cancel = button(t('cancel'), null, 'btn', finish);
    cancel.type = 'button';
    const placeholder = isClue ? locationClue(slide.box) : t(isTitle ? 'lesson' : 'lessonFallback');
    input.oninput = () => {
      prompt.textContent = input.value.trim() || placeholder;
    };
    writer.onsubmit = (e) => {
      e.preventDefault();
      if (input.value !== value) {
        app.modify(() => {
          if (isTitle) app.p.title = input.value;
          else if (isClue) {
            if (input.value.trim()) source.clue = input.value.trim();
            else delete source.clue;
          } else source.text = input.value;
        }, true);
        if (isTitle) guide.title = app.p.title.trim() || t('lesson');
        else if (isClue) slide.clue = source.clue || '';
        else slide.caption = source.text.trim();
      }
      finish();
    };
    writer.replaceChildren(input, cancel, save);
    writer.hidden = false;
    controls.hidden = true;
    preview.inert = select.disabled = true;
    message.textContent = t(
      isClue
        ? 'clueNote'
        : app.pictures
          ? 'pictureSync'
          : isTitle
            ? 'guideTitleSync'
            : 'guideTextSync'
    );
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
      preview.inert = select.disabled = false;
      message.textContent = notice;
      show(index);
      $(isTitle ? 'editGuideTitle' : isClue ? 'editClue' : 'editGuideText').focus({
        preventScroll: true,
      });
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
    preview.inert = select.disabled = true;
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
      preview.inert = select.disabled = false;
      message.textContent = notice;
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
          preview.replaceChildren(pageFor(temporary, index, false, mode));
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
