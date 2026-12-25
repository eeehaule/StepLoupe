import { $, element, on } from './ui.mjs';
import { t, currentLanguage } from './i18n.mjs';
import { makeProject, rosterProject, lessonOutcome, lessonSteps } from './model.mjs';
import { inspect, openThumbnails } from './media.mjs';
import { capture } from './lesson.mjs';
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

// Some browsers can play H.264 natively but don't expose it to WebCodecs.
// The fallback is limited to our embedded, silent 3-step example.
async function nativeFrames(file) {
  const video = element('video', '', { muted: true, playsInline: true, preload: 'auto' });
  const src = URL.createObjectURL(file);
  const close = () => {
    URL.revokeObjectURL(src);
    video.removeAttribute('src');
    video.load();
  };
  const wait = (event, start) =>
    new Promise((resolve, reject) => {
      const finish = (ok) => {
        clearTimeout(timer);
        video.removeEventListener(event, ready);
        video.removeEventListener('error', error);
        if (ok) resolve();
        else reject(Error('sample'));
      };
      const timer = setTimeout(() => finish(false), 5500);
      const ready = () => finish(true),
        error = () => finish(false);
      video.addEventListener(event, ready);
      video.addEventListener('error', error);
      start();
    });
  try {
    await wait('loadeddata', () => {
      video.src = src;
    });
    const canvas = element('canvas', '', { width: video.videoWidth, height: video.videoHeight });
    return {
      close,
      async at(time) {
        if (video.currentTime !== time)
          await wait('seeked', () => {
            video.currentTime = time;
          });
        canvas.getContext('2d').drawImage(video, 0, 0);
        return canvas;
      },
    };
  } catch (e) {
    close();
    throw e;
  }
}

async function sampleGuide(roster) {
  const file = exampleFile(roster ? 'roster' : false);
  const copy = t(roster ? 'rosterCopy' : currentLanguage() === 'zh' ? 'demoCopyZh' : 'demoCopy');
  const meta = await inspect(file);
  const project = roster ? rosterProject(meta, copy) : makeProject(meta, copy);
  const read = async (reader) => {
    try {
      const slides = [];
      for (const range of lessonSteps(project)) slides.push(await capture(reader, project, range));
      const outcome = await capture(reader, project, lessonOutcome(project));
      return { title: project.title, aspect: meta.width / meta.height, outcome, slides };
    } finally {
      reader.close();
    }
  };
  if (meta.canDecode) {
    try {
      return await read(await openThumbnails(file, meta, 1440));
    } catch {
      /* Try the browser's own decoder. */
    }
  }
  return read(await nativeFrames(file));
}

export function createWelcome({ resume, edit, pause }) {
  const host = $('walkthrough');
  const options = () => new URLSearchParams(location.search);
  const rosterURL = () =>
    options().get('demo') === 'roster' || options().get('example') === 'roster';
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
    if (index === guide.slides.length) {
      const other = element('button', 'otherTask', {
        id: 'otherTask',
        textContent: t(roster ? 'nextPoster' : 'nextRoster') + '  →',
      });
      other.onclick = () => chooseSample(!roster);
      page.querySelector('.outcomeCopy').append(other);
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
      for (const k of ['example', 'step', 'edit', 'demo']) url.searchParams.delete(k);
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
      if (token === generation) $('demoLoading').textContent = t('demoUnavailable');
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
    const step = guide && index < guide.slides.length ? index : 0;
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
    (location.hash !== '#edit' && !['edit', 'example', 'step'].some((k) => options().has(k)));
  window.addEventListener('popstate', () => {
    if ($('panel').open) return;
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
