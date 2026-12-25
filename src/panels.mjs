import { t, currentLanguage } from './i18n.mjs';
import { icon } from './icons.mjs';
import { trimTimeline } from './trim.mjs';
import {
  $,
  button,
  element,
  text,
  on,
  toast,
  warn,
  modal,
  busyModal,
  closeModal,
  saveBlob,
  publicLink,
  fileStem,
  identity,
  ask,
} from './ui.mjs';
import {
  timecode,
  round,
  parseTime,
  restoreProject,
  subtitles,
  makeProject,
  activeIndex,
} from './model.mjs';
import { makeRenderer } from './render.mjs';
import { reviewFocus } from './review.mjs';
import { previewLesson } from './lesson.mjs';
import { analyze, bitRate, encode, fail } from './media.mjs';

function name(app) {
  return fileStem(app.file.name) + '-steploupe';
}
function option(host, id, title, ic, action, suffix = '') {
  const b = button(t(title) + (suffix ? '  ·  ' + suffix : ''), ic, 'option', action);
  b.id = id;
  host.append(b);
  return b;
}
function panelNote(host, key) {
  host.append(element('p', 'note', { textContent: t(key) }));
}
function issue(error, fallback) {
  closeModal();
  if (error.code === 'canceled') toast(t('canceled'));
  else {
    const known = [
      'mp4Unsupported',
      'webmUnsupported',
      'audioUnsupported',
      'noFrames',
      'noEncode',
      'noDecode',
      'verification',
      'invalidProject',
      'wrongSource',
      'timelineConflict',
      'badVideo',
      'tooLarge',
    ];
    warn(known.includes(error.code) ? error.code : fallback);
  }
}
export function projectFiles(app) {
  const content = modal(t('projMenu'), '');
  $('panel').addEventListener(
    'close',
    () => {
      $('json').onchange = null;
    },
    { once: true }
  );
  panelNote(content, 'projectIntro');
  option(
    content,
    'saveEdits',
    'saveEdits',
    'save',
    async () => {
      try {
        const draft = { ...app.clone(), identity: await identity(app.file) };
        saveBlob(
          new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' }),
          name(app) + '.json'
        );
        app.saved();
        closeModal();
        toast(t('saved'));
      } catch {
        closeModal();
        warn('editFailed');
      }
    },
    'JSON'
  );
  option(content, 'loadEdits', 'loadEdits', 'load', () => $('json').click(), 'JSON');
  $('json').onchange = async (e) => {
    const data = e.target.files[0];
    e.target.value = '';
    if (!data) return;
    try {
      if (data.size > 200000) throw fail('invalidProject');
      const raw = await data.text();
      let project, rebased;
      try {
        ({ project, rebased } = restoreProject(raw, app.meta, await identity(app.file)));
      } catch (err) {
        throw fail(err.message);
      }
      if (!app.isDirty() || (await ask(t('unsaved')))) {
        app.replace(project);
        closeModal();
        app.saved();
        toast(t(rebased ? 'rebased' : 'restored'));
      }
    } catch (error) {
      issue(error, 'invalidProject');
    }
  };
  option(
    content,
    'png',
    'png',
    'image',
    () => {
      if (app.media.seeking || app.media.readyState < 2) {
        closeModal();
        warn('editFailed');
        return;
      }
      const el = document.createElement('canvas');
      el.width = 1080;
      el.height = 1920;
      makeRenderer(el)(app.media, app.p, app.now(), { quality: 'high' });
      el.toBlob((blob) => {
        if (blob) saveBlob(blob, name(app) + '.png');
        else warn('editFailed');
        el.width = 1;
      }, 'image/png');
      closeModal();
    },
    'PNG'
  );
  option(
    content,
    'srt',
    'srt',
    'text',
    () => {
      const srt = subtitles(app.p);
      closeModal();
      if (!srt) {
        warn('emptySrt');
        return;
      }
      saveBlob(new Blob(['\uFEFF', srt], { type: 'application/x-subrip' }), name(app) + '.srt');
    },
    'SRT'
  );
  option(content, 'reset', 'reset', 'reset', async () => {
    if (!app.isDirty() || (await ask(t('unsaved')))) {
      closeModal();
      app.replace(makeProject(app.meta, app.sampleCopy(), currentLanguage()));
    }
  });
  for (const key of ['exampleAgain', 'selectionExample']) {
    option(content, key, key, 'video', () => {
      $('panel').addEventListener('close', () => app.openExample(key === 'selectionExample'), {
        once: true,
      });
      closeModal();
    });
  }
  panelNote(content, 'remain');
}

export function expandPreview(app) {
  modal(
    t('largeTitle'),
    '<canvas id="large" width="720" height="1280" aria-hidden="true"></canvas><div class="line"><button id="lightPlay" class="play icon"></button><input id="lightSeek" type="range" min="0" step=".001" aria-label="' +
      t('seek') +
      '"></div>'
  );
  $('lightSeek').max = app.meta.duration;
  $('lightSeek').oninput = (e) => app.seek(Number(e.target.value));
  on('lightPlay', app.togglePlay);
  app.large(makeRenderer($('large')));
  $('panel').addEventListener(
    'close',
    () => {
      app.pause();
      app.large(null);
    },
    { once: true }
  );
}

export async function suggestSteps(app) {
  const job = busyModal(t('analyzing'), t('method'));
  try {
    const review = { masks: app.p.masks, shots: [] };
    const proposed = await analyze(app.file, 0, app.meta.duration, job.update, job.signal, review);
    if (!proposed.length) {
      closeModal();
      toast(t('noSuggestions'), false, 5500);
      return;
    }
    const content = modal(t('found'), '');
    const board = element('div', 'reviewBoard'),
      focus = reviewFocus(proposed, review.shots, app.p.source),
      list = element('ol', 'results');
    const reuse = element('input', '', {
      type: 'checkbox',
      checked: app.p.cues.length === proposed.length,
      id: 'reuse',
    });
    const keepLabel = element('label', 'line');
    keepLabel.append(reuse, document.createTextNode(t('keepCopy')));
    const selected = proposed.map(() => true);
    function reviewAt(i) {
      focus.select(i);
      for (const [j, li] of Array.from(list.children).entries())
        li.querySelector('button').setAttribute('aria-pressed', String(j === i));
    }
    proposed.forEach((c, i) => {
      const box = element('input', '', { type: 'checkbox', checked: true });
      const number = t('stepNumber').replace('{n}', String(i + 1));
      const start = t('startAt') + ' ' + timecode(c.t, true);
      box.setAttribute('aria-label', t('keep') + ' ' + number);
      const item = element('li', ''),
        preview = button('', null, 'shot', () => reviewAt(i));
      const reason = t('reason_' + (review.shots[i]?.kind || 'change'));
      preview.setAttribute('aria-label', [number, start, reason].join(' · '));
      preview.title = reason;
      const thumb = focus.thumbs[i];
      if (thumb) preview.append(thumb);
      const note = element('span', '', { textContent: number });
      note.append(element('small', '', { textContent: start }));
      preview.append(note);
      box.onchange = () => {
        selected[i] = box.checked;
        updateSummary();
        reviewAt(i);
      };
      item.append(box, preview);
      list.append(item);
    });
    board.append(focus.host, list);
    content.append(focus.tools, board);
    const hasText = app.p.cues.some((c) => c.text.trim());
    if (hasText) content.append(keepLabel);
    const summary = element('p', 'note', { id: 'reviewWarning' });
    summary.setAttribute('role', 'status');
    content.append(summary);
    reviewAt(0);
    const footer = element('div', 'dialogActions');
    const apply = button('', 'check', 'btn primary', () => {
      // Keep the original suggestion number when an intermediate shot is omitted.
      const cues = proposed
        .map((c, i) => {
          // The first cue often starts before the control is on screen.
          // Reuse the exact instant checked in the review when possible.
          const still = review.shots[i]?.at;
          const to = proposed[i + 1]?.t ?? app.p.source.duration;
          return {
            ...c,
            text: reuse.checked ? app.p.cues[i]?.text || '' : '',
            ...(still >= c.t && still < to ? { still } : {}),
          };
        })
        .filter((c, i) => selected[i]);
      if (!cues.length) return;
      cues[0].t = 0;
      app.replace({ ...app.p, cues, layout: 'duo' });
      closeModal();
      toast(t('applied'));
    });
    apply.id = 'applySuggestions';
    const actionName = element('span');
    apply.append(actionName);
    apply.setAttribute('aria-describedby', summary.id);
    function updateSummary() {
      const n = selected.filter(Boolean).length;
      apply.disabled = !n;
      actionName.textContent = n === 1 ? t('useSingle') : t('apply').replace('{n}', String(n));
      summary.textContent = !n
        ? t('onlyZero')
        : [
            !selected[0] ? t('moveFirst') : '',
            t(hasText && !reuse.checked ? 'clearWarning' : 'reviewWarning'),
          ]
            .filter(Boolean)
            .join(' ');
    }
    reuse.onchange = updateSummary;
    updateSummary();
    footer.append(button(t('cancel'), null, 'btn', closeModal), apply);
    content.append(footer);
  } catch (error) {
    issue(error, 'detectError');
  }
}

const remembered = { width: 720, format: 'mp4' };
export function exportDialog(app) {
  const { p, meta } = app;
  const content = modal(t('clip'), '');
  const types = element('div', 'switch', { id: 'exportTypes' });
  const movie = button(t('movie'), 'phone', '', () => setType(false));
  const guide = button(t('lesson'), 'tap', '', () => setType(true));
  guide.id = 'exportLesson';
  movie.id = 'exportMovie';
  types.append(movie, guide);
  content.append(types);
  let interactive = false;
  const chooser = (id, label, choices, value) => {
    const row = element('label', 'field', { textContent: t(label) });
    const select = element('select', '', { id });
    for (const [key, caption] of choices) select.append(new Option(caption, key));
    select.value = String(value);
    row.append(select);
    content.append(row);
    return select;
  };
  const format = chooser(
    'format',
    'format',
    [
      ['mp4', 'MP4 · H.264'],
      ['webm', 'WebM · VP9'],
    ],
    remembered.format
  );
  const size = chooser(
    'size',
    'size',
    [
      [720, '720 × 1280'],
      [1080, '1080 × 1920'],
    ],
    remembered.width
  );
  const fields = element('div', 'rangeFields');
  const createTime = (id, value) => {
    const label = element('label', '', { textContent: t(id) });
    const field = element('input', '', {
      id,
      type: 'text',
      value: String(round(value)),
      inputMode: 'decimal',
    });
    const btn = button(t('setPlayhead'), null, 'mini', () => {
      field.value = String(round(app.now()));
      refresh();
    });
    btn.setAttribute('aria-label', t('setPlayhead') + ' · ' + t(id));
    label.append(field);
    const box = element('div');
    box.append(label, btn);
    fields.append(box);
    return field;
  };
  const start = createTime('start', p.start),
    end = createTime('end', p.end);
  const row = element('div', 'line rangeBar');
  const duration = element('b', 'clock', { id: 'trimSummary' });
  duration.setAttribute('role', 'status');
  row.append(
    element('strong', '', { textContent: t('trim') }),
    duration,
    button(t('whole'), null, 'mini', () => {
      start.value = '0';
      end.value = String(round(meta.duration));
      refresh();
    })
  );
  const trim = trimTimeline(app, [start, end], refresh);
  content.append(row, trim.rail, fields);
  trim.paint();
  panelNote(content, 'rangeHint');
  const withAudio = element('label', 'line');
  const sound = element('input', '', {
    type: 'checkbox',
    id: 'audio',
    disabled: !meta.hasAudio,
    checked: meta.hasAudio,
  });
  withAudio.append(sound, document.createTextNode(t(meta.hasAudio ? 'audio' : 'silent')));
  if (!meta.hasAudio) {
    sound.hidden = true;
    withAudio.prepend(element('i', '', { innerHTML: icon('mute') }));
  }
  content.append(withAudio);
  const warnPanel = element('p', 'warning', { role: 'alert' });
  content.append(warnPanel);
  const note = element('p', 'note', { textContent: t('privacyWarn') });
  content.append(note);
  const confirm = button(t('render'), 'export', 'btn primary save', async () => {
    const bounds = refresh();
    if (!bounds) return;
    remembered.width = Number(size.value);
    remembered.format = format.value;
    const settings = { ...remembered, audio: sound.checked };
    if (bounds.start !== p.start || bounds.end !== p.end)
      app.modify(() => Object.assign(p, bounds));
    if (interactive) await previewLesson(app);
    else await runExport(app, settings);
  });
  confirm.id = 'render';
  content.append(confirm);
  function refresh() {
    const a = parseTime(start.value),
      b = parseTime(end.value);
    const valid =
      Number.isFinite(a) &&
      Number.isFinite(b) &&
      b - a >= Math.min(meta.duration, 0.05) - 0.0001 &&
      a >= 0 &&
      b <= meta.duration + 0.001;
    confirm.disabled = !valid;
    trim.update(a, b, valid);
    duration.textContent = '—';
    if (valid) {
      const count = Math.max(1, p.cues.findLastIndex((c) => c.t < b) - activeIndex(p.cues, a) + 1);
      const steps = count === 1 ? t('stepCountOne') : t('stepCountMany').replace('{n}', count);
      duration.textContent = timecode(b - a, true) + ' · ' + steps;
    }
    const heavy = !interactive && ((b - a) * bitRate(Number(size.value))) / 8 > 230e6;
    warnPanel.hidden = valid && !heavy;
    warnPanel.textContent = valid ? t('heavy') : t('rangeInvalid');
    return valid
      ? { start: a, end: Math.abs(meta.duration - b) < 0.001 ? meta.duration : b }
      : null;
  }
  start.oninput = end.oninput = size.onchange = refresh;
  function setType(value) {
    interactive = value;
    movie.setAttribute('aria-pressed', String(!value));
    guide.setAttribute('aria-pressed', String(value));
    format.parentElement.hidden = size.parentElement.hidden = withAudio.hidden = value;
    confirm.innerHTML = icon(value ? 'tap' : 'export');
    confirm.append(document.createTextNode(t(value ? 'createLesson' : 'render')));
    note.textContent = t(value ? 'lessonFrames' : 'privacyWarn');
    refresh();
  }
  setType(false);
}
async function runExport(app, settings) {
  const job = busyModal(t('rendering'), t('localOnly'));
  try {
    const { blob, result } = await encode(app.file, app.clone(), settings, job.update, job.signal);
    const content = modal(
      t('ready'),
      '<video playsinline muted controls id="clipPreview"></video>'
    );
    const path = URL.createObjectURL(blob);
    $('clipPreview').src = path;
    const info =
      result.width +
      ' × ' +
      result.height +
      ' · ' +
      timecode(result.duration, true) +
      ' · ' +
      (blob.size / 1e6).toFixed(2) +
      ' MB · ' +
      t(result.hasAudio ? 'kept' : 'silent');
    content.append(element('p', 'note', { textContent: info }));
    const link = element('a', 'btn save primary', {
      download: name(app) + '.' + settings.format,
      href: path,
      id: 'downloadVideo',
      textContent: t('saveVideo') + ' · ' + settings.format.toUpperCase(),
    });
    content.append(link);
    panelNote(content, 'checkOutput');
    const feedback = element('details', 'feedback');
    feedback.append(element('summary', '', { textContent: t('useReport') }));
    panelNote(feedback, 'feedbackHint');
    panelNote(feedback, 'publicIssue');
    feedback.append(publicLink('shareFeedback', '04-feedback'));
    content.append(feedback);
    link.focus({ preventScroll: true });
    $('panel').addEventListener(
      'close',
      () => {
        $('clipPreview')?.pause();
        URL.revokeObjectURL(path);
        $('content').replaceChildren();
      },
      { once: true }
    );
  } catch (error) {
    if (error.code === 'canceled' || job.signal.aborted) {
      issue(fail('canceled'), 'encodeFail');
      return;
    }
    const code = [
      'noFrames',
      'verification',
      'noDecode',
      'noEncode',
      'audioUnsupported',
      'mp4Unsupported',
      'webmUnsupported',
    ].includes(error.code)
      ? error.code
      : 'encodeFail';
    const content = modal(t('clip'), '<p class="warning" role="alert">' + t(code) + '</p>');
    const actions = element('div', 'dialogActions');
    actions.append(button(t('back'), null, 'btn primary', () => exportDialog(app)));
    content.append(actions);
  }
}
