import { t } from './i18n.mjs';
import { element } from './ui.mjs';

const span = (cls, textContent = '') => element('span', cls, { textContent });
const address = (i, mode) => mode + '-' + (i + 1);
export const choiceIndex = (mode) =>
  /^(?:choice|why)[1-3]$/.test(mode) ? Number(mode.at(-1)) - 1 : -1;
export const isMiss = (mode) => mode === 'retry' || mode === 'miss' || choiceIndex(mode) !== -1;
function link(i, cls, caption = '', mode = 'step') {
  const a = element('a', cls, { textContent: caption });
  a.setAttribute('href', '#' + address(i, mode));
  return a;
}

// Keep a single copy of each image. In a downloaded guide the URL fragment
// selects both the page and the feedback. In the editor, use the same links
// without navigating away from the open project.
export function readerPosition(a, count) {
  const match = /^#(step|miss|practice|retry|hint|choice[1-3]|why[1-3])-(\d+)$/.exec(
    a.getAttribute('href')
  );
  if (!match) return;
  const index = Number(match[2]) - 1;
  if (index >= 0 && index <= count + Number(count > 1)) return { index, mode: match[1] };
}
function addStates(page, i, mode, standalone, slide) {
  const states = slide
    ? {
        practice: 'training',
        retry: 'training mistake',
        hint: 'training revealed',
        miss: 'mistake',
      }
    : { practice: 'training' };
  slide?.mistakes?.forEach((_, j) => {
    const name = 'choice' + (j + 1);
    states[name] = 'training mistake targeted ' + name;
    states['why' + (j + 1)] = 'mistake targeted ' + name;
  });
  for (const [key, cls] of Object.entries(states)) {
    const mark = span('readerAnchor ' + cls);
    if (standalone) {
      mark.id = address(i, key);
      mark.tabIndex = -1;
    } else if (mode === key) mark.setAttribute('data-current', '');
    page.append(mark);
  }
}
function modes(i) {
  const group = element('div', 'lessonModes');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', t('switchMode'));
  group.append(
    link(i, 'followStart', t('followMode')),
    link(i, 'practiceStart', t('tryMode'), 'practice')
  );
  return group;
}
function dual(i, cls, label) {
  return [
    link(i, cls + ' guidedOnly', label),
    link(i, cls.replace(/^lesson/, 'practice') + ' trialOnly', label, 'practice'),
  ];
}
export function locationClue(box) {
  const third = (v) => Math.min(2, Math.floor(v * 3));
  return t('positionClues')[third(box.y) * 3 + third(box.x)];
}
// Wrong attempts repeat the same page. Preserve the reader's view so the
// next tap or scroll still refers to the same place on that screenshot.
export function renderPage(host, guide, i, mode, keepZoom = false) {
  const viewport = keepZoom && host.querySelector('.mapViewport');
  const magnified = viewport && host.querySelector('.magnify')?.open;
  const [left, top] = magnified ? [viewport.scrollLeft, viewport.scrollTop] : [0, 0];
  const page = pageFor(guide, i, false, mode);
  if (magnified && page.querySelector('.magnify')) page.querySelector('.magnify').open = true;
  host.replaceChildren(page);
  if (magnified) page.querySelector('.mapViewport')?.scrollTo(left, top);
  const toggle = page.querySelector('.magnify');
  if (toggle)
    toggle.ontoggle = () => {
      if (!toggle.open || magnified || !page.isConnected) return;
      const rect = page.querySelector('.mapViewport').getBoundingClientRect();
      if (rect.bottom > innerHeight - 30) {
        const counter = page.querySelector('.lessonCount');
        counter.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    };
  return page;
}
function skin(guide, i, standalone, mode) {
  const page = element('section', 'lessonPage', { id: address(i, 'step'), tabIndex: -1 });
  addStates(page, i, mode, standalone, guide.slides[i]);
  if (standalone && i === 0 && guide.practiceFirst) page.classList.add('exerciseFirst');
  return page;
}

export function pageFor(guide, i, standalone = false, mode = 'step') {
  const { slides, title } = guide;
  const aspect = slides[i]?.aspect || guide.aspect;
  const n = slides.length;
  const page = skin(guide, i, standalone, mode);
  const heading = (caption) =>
    element(standalone ? 'h1' : 'h2', 'lessonPrompt', { textContent: caption });
  const nav = element('div', 'lessonNav');
  const indexLinks = () => dual(n + 1, 'lessonIndexLink', t('lessonIndex'));
  if (i === n + 1) {
    page.classList.add('lessonList');
    const list = element('ol', 'lessonItems');
    slides.forEach((slide, j) => {
      const item = element('li');
      for (const a of dual(j, 'lessonItem', '')) {
        a.append(
          span('lessonNumber', String(j + 1).padStart(2, '0')),
          span('', slide.caption || t('stepNumber').replace('{n}', j + 1)),
          span('', '→')
        );
        item.append(a);
      }
      list.append(item);
    });
    page.append(span('lessonTitle', title), heading(t('jumpToStep')), modes(i), list);
    return page;
  }
  if (i === n) {
    page.classList.add('lessonDone');
    const banner = element('div', 'outcomeHead');
    const text = heading('');
    text.append(
      span('guidedOnly', t('lessonDone').replace('{n}', n)),
      span('trialOnly', t('practiceDone'))
    );
    banner.append(span('lessonTick', '✓'), text);
    const summary = element('div', 'outcomeCopy');
    summary.append(
      span('lessonTitle', title),
      banner,
      span('guidedOnly recap', t('practiceRecall'))
    );
    const action = link(0, 'lessonBtn runPractice', '', 'practice');
    action.append(
      span('guidedOnly', t('practiceFromStart')),
      span('trialOnly', t('practiceAgain')),
      span('', '→')
    );
    summary.append(action);
    nav.append(
      ...dual(n - 1, 'lessonPrev', t('lessonBack')),
      link(0, 'restart', t('tryFromStart'))
    );
    summary.append(nav);
    if (n > 1) summary.append(...indexLinks());
    if (guide.outcome.full)
      page.append(element('img', 'outcome', { src: guide.outcome.full, alt: t('outcome') }));
    page.append(summary);
    return page;
  }
  const slide = slides[i],
    box = slide.box;
  const head = element('div', 'lessonHead');
  const count = t('lessonStep')
    .replace('{n}', i + 1)
    .replace('{count}', n);
  head.append(span('lessonTitle', title), modes(i));
  if (n > 1) head.append(...indexLinks());
  const bar = element('div', 'lessonProgress'),
    fill = element('i');
  fill.style.width = ((i + 1) / n) * 100 + '%';
  bar.append(fill);
  const deck = element('div', 'lessonDeck');
  deck.append(head, bar);
  const body = element('div', 'lessonBody');
  const map = element('div', 'lessonMap');
  map.style.setProperty('--capture-ratio', aspect);
  map.style.setProperty('--viewWidth', Math.round(aspect * 550) + 'px');
  map.style.setProperty('--phoneWidth', Math.round(aspect * 324) + 'px');
  map.style.setProperty('--expandedWidth', Math.round(Math.min(1.85, aspect) * 535) + 'px');
  const spot = link(i + 1, 'lessonSpot');
  const hit = link(i + 1, 'practiceHit trialOnly', '', 'practice');
  const next = t(i === n - 1 ? 'lessonFinish' : 'lessonNext');
  const caption = slide.caption || t('lessonFallback');
  for (const a of [spot, hit]) {
    a.style.left = (box.x - box.w / 2) * 100 + '%';
    a.style.top = (box.y - box.h / 2) * 100 + '%';
    a.style.width = box.w * 100 + '%';
    a.style.height = box.h * 100 + '%';
    a.setAttribute('aria-label', (slide.caption || t('hiddenAnswer')) + ' · ' + next);
  }
  const alert = span('mapAlert wrongTip', t('wrongPlace'));
  alert.setAttribute('aria-hidden', 'true');
  alert.style[box.y > 0.5 ? 'top' : 'bottom'] = '10px';
  const outside = (mode, cls) => {
    const a = link(i, 'lessonOutside ' + cls, '', mode);
    a.tabIndex = -1;
    a.setAttribute('aria-label', t('tapMap'));
    return a;
  };
  map.append(
    element('img', '', { src: slide.full, alt: t('source') }),
    outside('miss', 'guidedOnly'),
    outside('retry', 'trialOnly')
  );
  // These links are under the correct answer. Their individual fragments also
  // identify the explanation in an offline file, without a script or network.
  for (const [j, area] of (slide.mistakes || []).entries()) {
    const wrong = link(i, 'misTarget trialOnly reply' + (j + 1), '', 'choice' + (j + 1));
    wrong.tabIndex = -1;
    wrong.setAttribute('aria-label', t('tapMap'));
    Object.assign(wrong.style, {
      left: area.x * 100 + '%',
      top: area.y * 100 + '%',
      width: area.w * 100 + '%',
      height: area.h * 100 + '%',
    });
    const guided = wrong.cloneNode(false);
    guided.className = 'guidedTarget guidedOnly reply' + (j + 1);
    guided.setAttribute('href', '#why' + (j + 1) + '-' + (i + 1));
    map.append(wrong, guided);
  }
  map.append(spot, hit, alert);
  const aside = element('div', 'lessonAside');
  const prompt = heading(caption);
  if (!slide.caption) {
    prompt.dataset.empty = '';
    prompt.replaceChildren(span('guidedOnly', caption), span('trialOnly', t('tapMap')));
  }
  const counter = element('div', 'lessonCount');
  const magnify = element('details', 'magnify');
  const handle = element('summary');
  handle.append(span('zoomInText', t('zoomScreenshot')), span('zoomOutText', t('zoomFit')));
  magnify.append(handle);
  counter.append(span('', count), magnify);
  const viewport = element('div', 'mapViewport');
  viewport.append(map);
  const panNote = span('panNote', t('panScreenshot'));
  const help = element('div', 'guideTip guidedOnly');
  const guidedMiss = span('wrongTip');
  guidedMiss.append(span('guidedFallback', t('guidedMiss')));
  slide.mistakes?.forEach((area, j) =>
    guidedMiss.append(span('guidedReason reply' + (j + 1), area.text))
  );
  help.append(span('normalTip', t('followHelp')), guidedMiss);
  const trial = element('div', 'trialActions trialOnly');
  const message = element('div', 'trialMessage');
  const miss = span('wrongTip');
  const clue = span('wrongClue');
  const defaultClue = span('defaultClue', slide.clue || locationClue(box));
  if (!slide.clue) defaultClue.dataset.auto = '';
  clue.append(defaultClue);
  slide.mistakes?.forEach((area, j) =>
    clue.append(span('specificClue reply' + (j + 1), area.text))
  );
  miss.append(element('b', '', { textContent: t('wrongPlace') }), clue);
  message.append(
    span('normalTip', t(slide.caption ? 'practiceHelp' : 'practiceLocate')),
    miss,
    span('hintTip', t('tryNext'))
  );
  trial.append(
    message,
    link(i, 'hintAction getHint', t('showHint'), 'hint'),
    link(i, 'hintAction hideHint', t('hideHint'), 'practice')
  );
  const crop = element('div', 'lessonDetail');
  const zoomAction = link(i + 1, 'zoomAction guidedOnly', t('revealDetail') + '  →');
  const zoomHint = link(i + 1, 'zoomAction trialOnly', t('revealDetail') + '  →', 'practice');
  crop.append(element('img', '', { src: slide.close, alt: t('crop') }), zoomAction, zoomHint);
  const boxWrap = element('div', 'lessonZoom' + (slide.caption ? '' : ' noCaption'));
  // With no caption, the small crop is a visual question. In practice
  // a close-up only becomes actionable once the answer has been revealed.
  boxWrap.append(crop);
  aside.append(counter, prompt, help, trial, boxWrap);
  body.append(viewport, aside, panNote);
  if (i) nav.append(...dual(i - 1, 'lessonPrev', '←  ' + t('lessonPrev')));
  else nav.append(span('', ''));
  nav.append(link(i + 1, 'skipLink guidedOnly', t(i === n - 1 ? 'endGuide' : 'skipStep') + '  →'));
  page.append(deck, body, nav);
  return page;
}
