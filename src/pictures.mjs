import {
  $,
  on,
  text,
  element,
  button,
  label,
  toast,
  warn,
  ask,
  busyModal,
  closeModal,
} from './ui.mjs';
import { t, currentLanguage } from './i18n.mjs';
import { History, MAX_CUES, boxScale } from './model.mjs';
import { importScreens, pictureLesson, isGuide, isPicture } from './picture-files.mjs';
import { createBoard, pictureMasks } from './picture-board.mjs';
import { openReader } from './lesson.mjs';

export function createPictures({ canStart, permit, enter, openRecording }) {
  const view = $('pictures'),
    images = new Map();
  let example = null,
    task = null,
    fallback = false,
    p = null,
    pos = 0,
    saved = '',
    history = new History(),
    counter = 0,
    busy = false,
    typing,
    replace = false;
  const shown = () => !view.hidden;
  const current = () => p?.cues[pos] || p?.result;
  const image = () => images.get(current()?.key);
  const result = () => !!p && pos === p.cues.length;
  const state = () => JSON.stringify(p);
  const dirty = () => !!p && state() !== saved;
  const snapshot = () => ({ project: structuredClone(p), pos });
  const board = createBoard({
    current,
    image,
    ready: () => shown() && !!p && !busy,
    isResult: result,
    modify,
  });
  const all = (project) => (project.result ? [...project.cues, project.result] : project.cues);
  const add = (pic) => {
    images.set(++counter, pic);
    return counter;
  };
  function compact() {
    // History contains only geometry, text and immutable image IDs.
    const used = new Set();
    for (const project of [
      p,
      ...history.undoStack.map((s) => s.project),
      ...history.redoStack.map((s) => s.project),
    ]) {
      if (project) for (const c of all(project)) used.add(c.key);
    }
    for (const id of images.keys()) if (!used.has(id)) images.delete(id);
  }
  function syncHistory() {
    $('picUndo').disabled = !history.undoStack.length;
    $('picRedo').disabled = !history.redoStack.length;
  }
  function commit(before) {
    if (history.push(before, { project: p, pos })) compact();
    syncHistory();
  }
  function finishTyping() {
    if (!typing) return;
    const before = typing;
    typing = null;
    commit(before);
  }
  function modify(fn) {
    finishTyping();
    const before = snapshot();
    fn();
    commit(before);
    render();
  }
  function restore(redo) {
    if (!p || busy) return;
    board.surface.cancel();
    finishTyping();
    const now = snapshot(),
      next = redo ? history.redo(now) : history.undo(now);
    if (next === now) return;
    p = next.project;
    pos = next.pos;
    board.setMode();
    render();
  }
  function jump(index) {
    if (!p || busy) return;
    finishTyping();
    board.surface.cancel();
    pos = Math.max(0, Math.min(index, all(p).length - 1));
    board.setMode();
    render();
  }
  function arrange(from, to) {
    if (from === to || from < 0 || from >= p.cues.length || to < 0 || to >= p.cues.length) return;
    modify(() => {
      const [step] = p.cues.splice(from, 1);
      p.cues.splice(to, 0, step);
      pos = to;
    });
    board.setMode();
  }
  function thumbs() {
    const holder = $('picThumbs');
    const list = all(p).map((c, i) => {
      const last = i === p.cues.length;
      const tile = button('', null, 'picThumb', () => jump(i));
      tile.dataset.step = i;
      tile.setAttribute('aria-pressed', String(i === pos));
      label(tile, last ? t('outcome') : stepName(i) + (c.text ? ' · ' + c.text : ''));
      const masks = element('span', 'picMasks');
      const thumb = element('span', 'picSmall');
      const picture = images.get(c.key);
      thumb.style.setProperty('--ratio', picture.width / picture.height);
      pictureMasks(masks, c.masks);
      thumb.append(element('img', '', { src: picture.thumb, alt: '', draggable: false }), masks);
      tile.append(thumb, element('b', '', { textContent: last ? '✓' : String(i + 1) }));
      tile.classList.toggle('unmarked', !!c.unframed && !last);
      if (!last) {
        tile.draggable = true;
        tile.ondragstart = (e) => {
          e.dataTransfer.setData('application/x-steploupe-step', String(i));
          e.dataTransfer.effectAllowed = 'move';
        };
        tile.ondragover = (e) => {
          if (e.dataTransfer.types.includes('application/x-steploupe-step')) {
            e.preventDefault();
            tile.classList.add('target');
          }
        };
        tile.ondragleave = () => tile.classList.remove('target');
        tile.ondrop = (e) => {
          tile.classList.remove('target');
          const n = e.dataTransfer.getData('application/x-steploupe-step');
          if (/^\d+$/.test(n)) {
            e.preventDefault();
            arrange(Number(n), i);
          }
        };
      }
      return tile;
    });
    const active = holder.contains(document.activeElement);
    holder.replaceChildren(...list);
    const chosen = list[pos];
    if (active) chosen.focus({ preventScroll: true });
    const bounds = holder.getBoundingClientRect(),
      item = chosen.getBoundingClientRect();
    if (item.left < bounds.left) holder.scrollLeft += item.left - bounds.left - 4;
    else if (item.right > bounds.right) holder.scrollLeft += item.right - bounds.right + 4;
  }
  const stepName = (i) =>
    t('lessonStep')
      .replace('{n}', i + 1)
      .replace('{count}', p.cues.length);
  function exercise() {
    const c = current();
    if (
      !task ||
      p.cues.length !== 1 ||
      result() ||
      task.key !== c.key ||
      c.text !== task.caption ||
      c.masks.length ||
      c.mistakes?.length
    )
      return;
    if (c.unframed) return 'pick';
    const covers = ({ x, y }) => Math.abs(x - c.x) <= c.w / 2 && Math.abs(y - c.y) <= c.h / 2;
    const a = task.suggestion;
    return covers(task.target) && !covers({ x: a.x + a.w / 2, y: a.y + a.h / 2 })
      ? 'hint'
      : 'retry';
  }
  function syncActions() {
    const c = current();
    const stage = exercise(),
      roster = example === 'roster';
    $('picPrompt').hidden = !c.unframed;
    $('picPrompt').querySelector('span').textContent = t(
      stage === 'pick' ? (roster ? 'firstRoster' : 'firstPoster') : 'pictureFirst'
    );
    $('picCrop').hidden = !!c.unframed;
    $('picMistakes').disabled = !!c.unframed;
    const notes = c.mistakes || [];
    $('picMistakes').classList.toggle('primary', stage === 'hint');
    $('picMistakes').querySelector('span').textContent =
      stage === 'hint'
        ? t(roster ? 'firstRosterHint' : 'firstPosterHint')
        : notes.length
          ? t('pictureMistakesSet').replace('{n}', notes.length)
          : t('pictureMistakes');
    text(
      'picReturn',
      t(
        fallback
          ? 'pictureFallback'
          : stage === 'hint'
            ? 'firstNext'
            : stage === 'retry'
              ? 'firstOff'
              : 'pictureSame'
      )
    );
    $('picUseAnswer').hidden = stage !== 'retry';
    const missing = unmarked();
    const key = missing === -1 ? 'play' : missing === pos ? 'tap' : 'next';
    $('picPreview').querySelector('span').textContent = t(
      stage && key === 'tap'
        ? 'firstPick'
        : key === 'next'
          ? 'pictureNext'
          : key === 'tap'
            ? 'pictureHeading'
            : 'picturePreview'
    );
    for (const icon of $('picPreview').querySelectorAll('i'))
      icon.hidden = icon.dataset.icon !== key;
    $('picPreview').classList.toggle('pointFirst', key === 'tap' || stage === 'hint');
  }
  function render() {
    if (!shown() || !p) return;
    const c = current(),
      done = result(),
      last = pos === p.cues.length - 1;
    $('picTitle').value = p.title;
    $('picCaption').value = c.text;
    text('picStep', done ? t('outcome') : stepName(pos));
    $('picFields').hidden = done;
    const notes = c.mistakes || [];
    syncActions();
    $('picNotes').replaceChildren(
      ...notes.map((a, i) => {
        const b = button('', null, 'picNote', () => preview(pos, 'choice' + (i + 1), i));
        b.append(
          element('b', '', { textContent: String(i + 1) }),
          element('span', '', { textContent: a.text })
        );
        return b;
      })
    );
    $('picRecording').hidden = !example || !!task || fallback || !globalThis.VideoDecoder;
    $('picResult').hidden = !done && (!last || p.result || p.cues.length === 1);
    $('picResult').disabled = done && p.cues.length >= MAX_CUES;
    $('picResult').querySelector('span').textContent = t(done ? 'asStep' : 'asResult');
    $('picBefore').disabled = !pos || done;
    $('picAfter').disabled = last || done;
    $('picDuplicate').disabled = done || p.cues.length >= MAX_CUES;
    $('picDelete').disabled = p.cues.length === 1 && !done;
    $('picAdd').disabled = p.cues.length >= MAX_CUES;
    syncHistory();
    thumbs();
    board.paint();
  }
  const unmarked = () => p.cues.findIndex((c) => c.unframed);
  function discard() {
    board.surface.cancel();
    view.hidden = true;
    example = null;
    task = null;
    fallback = false;
    p = null;
    pos = 0;
    saved = '';
    typing = null;
    history = new History();
    images.clear();
    board.reset();
    $('picThumbs').replaceChildren();
    $('picNotes').replaceChildren();
    $('picTitle').value = $('picCaption').value = '';
  }
  function show(record = true) {
    if (!p) return;
    enter();
    if (record && location.hash !== '#screens') {
      try {
        historyPush();
      } catch {
        /* Embedded file view */
      }
    }
    $('editor').hidden = true;
    document.body.classList.add('exploring');
    view.hidden = false;
    render();
    window.scrollTo(0, 0);
  }
  function historyPush() {
    const url = new URL(location.href);
    url.hash = '#screens';
    if (/^https?:$/.test(url.protocol)) {
      url.search = '';
      url.searchParams.set('lang', currentLanguage());
      if (task) {
        url.hash = '';
        url.searchParams.set('make', example);
      } else if (example) {
        url.hash = '';
        url.searchParams.set('screens', example);
        url.searchParams.set('step', Math.min(pos + 1, 3));
      }
    }
    window.history[shown() ? 'replaceState' : 'pushState'](null, '', url);
  }
  function hide() {
    if (!shown()) return;
    board.surface.cancel();
    finishTyping();
    view.hidden = true;
  }
  async function load(files, change = 'open', guide = null, start = 0, record = true) {
    if (busy || !canStart() || $('panel').open || (!guide && !files.length)) return;
    board.surface.cancel();
    finishTyping();
    const name = files[0]?.name || t('example');
    if (change === 'open' && !(await permit(name))) return;
    if (change === 'replace' && files.length !== 1) {
      warn('badPictures');
      return;
    }
    if (change === 'add' && files.length + p.cues.length > MAX_CUES) {
      warn('pictureLarge');
      return;
    }
    busy = true;
    const job = busyModal(t('pictureImport'), t('picturePrivacy'));
    try {
      const next = await importScreens(files, add, job, guide);
      if (job.signal.aborted) throw new Error('canceled');
      if (change === 'open') {
        const previous = p;
        example = guide?.example || null;
        fallback = !!guide?.fallback;
        task = guide?.task
          ? { ...guide.task, key: next.cues[0].key, caption: next.cues[0].text }
          : null;
        p = next;
        pos = Math.min(p.cues.length - 1, Math.max(0, start));
        saved = state();
        history = new History();
        typing = null;
        if (previous) board.reset();
      } else {
        const before = snapshot();
        if (change === 'add') {
          pos = p.cues.length;
          p.cues.push(...next.cues);
        } else {
          const old = current(),
            replacement = next.cues[0];
          // Replacing the image preserves authored locations and redactions.
          old.key = replacement.key;
        }
        commit(before);
      }
      closeModal();
      busy = false;
      if (change === 'open') show(record);
      else {
        board.setMode();
        render();
      }
    } catch (e) {
      closeModal();
      if (job.signal.aborted) toast(t('canceled'));
      else
        warn(
          e.message === 'pictureLarge'
            ? 'pictureLarge'
            : isGuide(files[0] || { type: '', name: '' })
              ? 'badGuide'
              : 'badPictures'
        );
    } finally {
      compact();
      busy = false;
    }
  }
  function pick(change) {
    replace = change === 'replace';
    $('imageInput').multiple = !replace;
    $('imageInput').click();
  }
  function receive(files) {
    if (!files.length) return false;
    if (isGuide(files[0]) || isPicture(files[0]) || files[0].type.startsWith('image/')) {
      load(files, shown() && !isGuide(files[0]) ? 'add' : 'open');
      return true;
    }
    return false;
  }
  async function preview(index = 0, mode = p.practiceFirst ? 'practice' : 'step', mistake = null) {
    if (busy || !p) return;
    finishTyping();
    const one = unmarked() !== -1;
    if (one && (p.cues[index]?.unframed || !p.cues[index])) {
      jump(unmarked());
      $('picSurface').focus();
      toast(t('pictureFirst'));
      return;
    }
    const job = busyModal(t('pictureImport'), t('picturePrivacy'));
    busy = true;
    try {
      const guide = await pictureLesson(
        one ? { ...p, cues: [p.cues[index]], result: null } : p,
        images,
        job
      );
      if (job.signal.aborted) throw new Error('canceled');
      if (one) guide.slides[0].index = index;
      const app = {
        p,
        pictures: true,
        startOwn: example ? (files) => load(files) : null,
        suggestion: exercise() === 'hint' ? task.suggestion : null,
        onlyPreview: one,
        modify,
        edit: jump,
        didSave: () => {
          saved = state();
        },
      };
      busy = false;
      openReader(app, guide, one ? 0 : index, mode, mistake === null ? false : 'mistakes', mistake);
    } catch (e) {
      closeModal();
      if (job.signal.aborted) toast(t('canceled'));
      else warn(e.message === 'pictureLarge' ? 'pictureLarge' : 'badPictures');
    } finally {
      busy = false;
    }
  }
  on('picUndo', () => restore(false));
  on('picRedo', () => restore(true));
  on('picPreview', () => {
    if (exercise() === 'pick') return sampleAnswer();
    const i = unmarked();
    if (i < 0) return preview();
    jump(i);
    $('picSurface').focus();
    toast(t('pictureFirst'));
  });
  on('picUseAnswer', sampleAnswer);
  function sampleAnswer() {
    board.setMode();
    modify(() => {
      const { x, y, w, h } = task.target;
      Object.assign(current(), { x, y, w, h, z: boxScale(w, h) });
      delete current().unframed;
    });
  }
  on('picCrop', () => preview(pos, 'practice'));
  on('picMistakes', () => preview(pos, 'practice', -1));
  on('picBefore', () => arrange(pos, pos - 1));
  on('picAfter', () => arrange(pos, pos + 1));
  on('picDuplicate', () => {
    modify(() => {
      p.cues.splice(pos + 1, 0, structuredClone(current()));
      pos++;
    });
    board.setMode();
  });
  on('picDelete', () => {
    modify(() => {
      if (result()) delete p.result;
      else p.cues.splice(pos, 1);
      pos = Math.min(p.cues.length - 1, pos);
    });
    board.setMode();
  });
  on('picResult', () => {
    modify(() => {
      if (result()) {
        p.cues.push(p.result);
        delete p.result;
      } else p.result = p.cues.pop();
    });
    board.setMode();
  });
  on('picAdd', () => pick('add'));
  on('picReplace', () => pick('replace'));
  $('pasteShortcut').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ V' : 'Ctrl V';
  on('picRecording', () => {
    if (example && !busy) openRecording(example, Math.min(pos, 2));
  });
  on('imageFirst', () => pick('open'));
  on('reopenGuide', () => $('guideInput').click());
  $('imageInput').onchange = (e) => {
    const files = Array.from(e.target.files);
    e.target.value = '';
    load(files, replace ? 'replace' : shown() ? 'add' : 'open');
  };
  $('guideInput').onchange = (e) => {
    const files = Array.from(e.target.files);
    e.target.value = '';
    load(files);
  };
  for (const field of ['picTitle', 'picCaption']) {
    $(field).oninput = (e) => {
      typing ??= snapshot();
      if (field === 'picTitle') p.title = e.target.value;
      else {
        const c = current();
        c.text = e.target.value;
        // Keep the live button under the pointer. Replacing the thumbnail
        // rail on blur discards the click between pointerdown and pointerup.
        label($('picThumbs').children[pos], stepName(pos) + (c.text ? ' · ' + c.text : ''));
        if (task) syncActions();
      }
    };
    $(field).onblur = finishTyping;
  }
  document.addEventListener('paste', (e) => {
    if ($('panel').open || (!shown() && $('welcome').hidden) || busy || !canStart()) return;
    const files = Array.from(e.clipboardData?.files || []);
    if (files.length && files.every(isPicture)) {
      e.preventDefault();
      receive(files);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (
      !shown() ||
      busy ||
      $('panel').open ||
      e.target.closest?.('input,textarea,[contenteditable]')
    )
      return;
    if (e.key === 'Escape') {
      board.setMode();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      restore(e.shiftKey || e.key.toLowerCase() === 'y');
    }
  });
  window.addEventListener('blur', board.surface.cancel);
  return {
    receive,
    show,
    hide,
    discard,
    render,
    shown,
    dirty,
    has: () => !!p,
    pending: () => busy,
    resume: () =>
      !!p && (!example || dirty() || history.undoStack.length > 0 || history.redoStack.length > 0),
    check: async (name) => !dirty() || ask(t('pictureDiscard'), name),
    fromGuide: (guide, index = 0, record = true) => load([], 'open', guide, index, record),
  };
}
