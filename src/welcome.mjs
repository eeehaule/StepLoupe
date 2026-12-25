import { $, element, on } from './ui.mjs';
import { t, currentLanguage } from './i18n.mjs';
import { posterProject, rosterProject, normalizedBox } from './model.mjs';
import { detailView } from './lesson.mjs';
import { renderPage, readerPosition, isMiss } from './reader.mjs';

// Never use the open project for the public example. Switching views must
// not discard edits or show the user's own recording on the welcome screen.
export function exampleFile(selection = false) {
  const zh = currentLanguage() === 'zh';
  const englishRoster = selection === 'roster' && !zh;
  const source = englishRoster
    ? 'rosterEn'
    : selection
      ? 'selectionSample'
      : zh
        ? 'sampleZh'
        : 'sample';
  const str = atob($(source).textContent.trim());
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i);
  return new File(
    [bytes],
    englishRoster
      ? 'Roster.mp4'
      : selection
        ? 'Selection.mp4'
        : zh
          ? 'Fieldprint-zh.mp4'
          : 'Fieldprint.mp4',
    { type: 'video/mp4' }
  );
}

// The recording is only needed for video editing. The first exercise also
// works without WebCodecs, native video playback or a server.
let stills;
export async function sampleGuide(roster) {
  stills ??= JSON.parse($('stills').textContent);
  const frames = stills[(roster ? 'roster-' : 'poster-') + currentLanguage()];
  const copy = t(roster ? 'rosterCopy' : currentLanguage() === 'zh' ? 'demoCopyZh' : 'demoCopy');
  const meta = { width: 1440, height: 810, duration: roster ? 9 : 9.5 };
  const project = roster ? rosterProject(meta, copy) : posterProject(meta, copy);
  const slides = await Promise.all(
    project.cues.map(async (cue, index) => {
      const image = new Image();
      image.src = frames[index];
      await image.decode();
      const box = normalizedBox(project, cue);
      return {
        index,
        caption: cue.text,
        full: image.src,
        box,
        close: detailView(image, box),
        clue: cue.clue || '',
        mistakes: cue.mistakes || [],
      };
    })
  );
  return {
    example: roster ? 'roster' : 'poster',
    title: project.title,
    practiceFirst: roster,
    aspect: 16 / 9,
    slides,
    outcome: { full: frames.at(-1) },
  };
}

// Two stills are enough to teach the authoring loop. The answer and the
// example feedback stay out of the download until the author sets them.
export function firstExercise(guide) {
  const [question, result] = guide.slides;
  const roster = guide.example === 'roster';
  return {
    example: guide.example,
    task: { target: question.box, suggestion: question.mistakes[roster ? 1 : 0] },
    title: t(roster ? 'oneRosterTitle' : 'onePosterTitle'),
    practiceFirst: true,
    slides: [{ full: question.full, caption: question.caption }],
    outcome: { full: result.full },
  };
}

export function createWelcome({ resume, edit, pause, pictures }) {
  const host = $('walkthrough');
  const options = () => new URLSearchParams(location.search);
  const rosterURL = () =>
    ['demo', 'example', 'screens', 'make'].some((k) => options().get(k) === 'roster');
  let roster = rosterURL();
  let index = 0,
    mode = roster ? 'practice' : 'step',
    generation = 0,
    guide;
  const cache = new Map();
  const visible = () => !$('welcome').hidden;
  const updateAction = () => {
    const label = resume()
      ? 'resumeProject'
      : guide && index > 0 && index < guide.slides.length
        ? 'editSampleStep'
        : 'editSample';
    $('editSample').disabled = !guide && !resume();
    $('editSample').querySelector('span').textContent = t(label).replace('{n}', index + 1);
  };
  async function chooseSample(value) {
    roster = value;
    index = 0;
    mode = roster ? 'practice' : 'step';
    changeURL(true, true);
    await show(false, true);
    if (visible()) {
      $(roster ? 'rosterTask' : 'posterTask')?.focus({ preventScroll: true });
      if (host.getBoundingClientRect().top < -10) host.scrollIntoView({ block: 'start' });
    }
  }
  function draw(focus = false) {
    if (!guide || !visible()) return;
    const page = renderPage(host, guide, index, mode, isMiss(mode));
    // Do not leave duplicate reader IDs around when a real project opens.
    page.removeAttribute('id');
    const title = page.querySelector('.lessonTitle');
    if (title && index < guide.slides.length) {
      title.classList.add('sampleChoices');
      title.setAttribute('role', 'group');
      title.setAttribute('aria-label', t('taskPicker'));
      title.replaceChildren(element('span', 'sampleLabel', { textContent: t('liveTitle') }));
      for (const [key, value] of [
        ['posterTask', false],
        ['rosterTask', true],
      ]) {
        const btn = element('button', 'sampleChoice', { id: key, textContent: t(key) });
        btn.setAttribute('aria-pressed', String(roster === value));
        btn.onclick = () => {
          if (roster !== value || index) chooseSample(value);
        };
        title.append(btn);
      }
    }
    if (!index && !roster) {
      const link = element('a', 'exampleMiss', { textContent: t('tryMistake'), href: '#why1-1' });
      page.querySelector('.guideTip .normalTip').append(link);
    }
    if (!resume() && (index === 0 || index === guide.slides.length)) {
      const make = element('button', 'makeOne', {
        id: index ? 'useExampleImages' : 'makeFirst',
        textContent: t('firstExercise') + ' →',
      });
      make.onclick = () => pictures.fromGuide(firstExercise(guide));
      if (index) page.querySelector('.outcomeCopy').append(make);
      else page.querySelector('.lessonNav').firstChild.replaceWith(make);
    }
    if (index === guide.slides.length) {
      const other = element('button', 'otherTask', {
        id: 'otherTask',
        textContent: t(roster ? 'nextPoster' : 'nextRoster') + '  →',
      });
      other.onclick = () => chooseSample(!roster);
      const done = page.querySelector('.outcomeCopy');
      if (resume()) {
        const back = element('button', 'makeOne', { textContent: t('resumeProject') });
        back.onclick = () => openEditor(true);
        done.append(back);
      }
      done.append(other);
    }
    updateAction();
    if (focus) {
      page.focus({ preventScroll: true });
      const rect = page.getBoundingClientRect();
      if (!isMiss(mode) && (rect.top < -5 || rect.top > innerHeight * 0.55))
        page.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  // Public example links can be copied or reloaded. Local files use a
  // fragment only, and a private project never contributes any URL data.
  function changeURL(explore, replace = false, step) {
    const url = new URL(location.href);
    const remote = /^https?:$/.test(url.protocol);
    const method = replace ? 'replaceState' : 'pushState';
    url.hash = explore ? '#demo' : '#edit';
    if (remote && (explore || step != null)) {
      url.hash = '';
      for (const k of ['example', 'step', 'edit', 'demo', 'screens', 'make'])
        url.searchParams.delete(k);
      url.searchParams.set('lang', currentLanguage());
      if (roster) url.searchParams.set(explore ? 'demo' : 'example', 'roster');
      if (!explore) url.searchParams.set('step', step + 1);
    }
    if (!replace || remote) {
      try {
        history[method](null, '', url);
      } catch {
        /* embedded file viewer */
      }
    }
  }
  function leave(record = true, step) {
    if (!visible()) return;
    generation++;
    $('welcome').hidden = true;
    document.body.classList.remove('exploring');
    $('editor').hidden = false;
    host.replaceChildren();
    if (record) changeURL(false, false, step);
    window.scrollTo(0, 0);
  }
  async function show(record = true, switching = false) {
    pause();
    const token = ++generation;
    const lang = currentLanguage() + (roster ? '-roster' : '-poster');
    guide = null;
    host.replaceChildren();
    $('welcome').hidden = false;
    document.body.classList.add('exploring');
    $('editor').hidden = true;
    $('demoLoading').hidden = false;
    $('demoLoading').textContent = t('demoLoading');
    updateAction();
    if (record) changeURL(true);
    if (!switching) window.scrollTo(0, 0);
    try {
      if (!cache.has(lang)) cache.set(lang, sampleGuide(roster));
      const ready = await cache.get(lang);
      if (token !== generation) return;
      guide = ready;
      $('demoLoading').hidden = true;
      draw();
    } catch {
      cache.delete(lang);
      if (token === generation) {
        $('demoLoading').textContent = t('demoUnavailable');
        $('editSample').disabled = false;
      }
    }
  }
  host.onclick = (event) => {
    const link = event.target.closest('a');
    if (!link || !guide) return;
    event.preventDefault();
    const next = readerPosition(link, guide.slides.length);
    if (!next) return;
    index = next.index;
    mode = next.mode;
    draw(true);
  };
  on('importFirst', () => $('open').click());
  const openEditor = (remember) => {
    if (pictures.resume()) return pictures.show(remember);
    const step = guide && index < guide.slides.length ? index : 0;
    if (guide && remember && !resume()) return pictures.fromGuide(guide, step, remember);
    leave(remember, resume() ? undefined : step);
    edit(step, roster);
  };
  on('editSample', () => openEditor(true));
  on('home', () => {
    if (!visible()) {
      index = 0;
      mode = roster ? 'practice' : 'step';
      show();
    } else {
      index = 0;
      mode = roster ? 'practice' : 'step';
      draw();
      window.scrollTo(0, 0);
    }
  });
  const wantsSample = () =>
    location.hash === '#demo' ||
    (location.hash !== '#edit' &&
      !(location.hash === '#screens' && pictures.has()) &&
      !['edit', 'example', 'step', 'screens', 'make'].some((k) => options().has(k)));
  window.addEventListener('popstate', () => {
    if ($('panel').open) return;
    if (
      (location.hash === '#screens' ||
        ((options().has('screens') || options().has('make')) && location.hash !== '#demo')) &&
      pictures.has()
    ) {
      pictures.show(false);
      return;
    }
    if (wantsSample() && !visible()) {
      if (/^https?:$/.test(location.protocol) && rosterURL() !== roster) {
        roster = rosterURL();
        index = 0;
        mode = roster ? 'practice' : 'step';
      }
      show(false);
    } else if (!wantsSample() && visible()) {
      if (!resume() && options().has('step')) {
        roster = rosterURL();
        index = Math.max(0, Number(options().get('step')) - 1);
      }
      openEditor(false);
    }
  });
  return { show, leave, visible, wantsSample };
}
