import { $, button, element, label } from './ui.mjs';
import { clamp, MIN_SIDE, MAX_MISTAKES } from './model.mjs';
import { findControls, controlAt } from './controls.mjs';
import { t } from './i18n.mjs';

export function pointOnImage(image, event) {
  const r = image.getBoundingClientRect();
  return {
    x: clamp((event.clientX - r.left) / r.width, 0, 1),
    y: clamp((event.clientY - r.top) / r.height, 0, 1),
  };
}
const boxAt = (point, w = 0.13, h = 0.09) => ({
  x: clamp(point.x - w / 2, 0, 1 - w),
  y: clamp(point.y - h / 2, 0, 1 - h),
  w,
  h,
});
function contains(a, b) {
  return a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h;
}
function outline(area, cls, caption = '') {
  const mark = element('span', cls);
  if (caption) {
    const badge = element('b', '', { textContent: caption });
    badge.style[area.x > 0.14 ? 'right' : 'left'] = 'calc(100% + 5px)';
    mark.append(badge);
  }
  Object.assign(mark.style, {
    left: area.x * 100 + '%',
    top: area.y * 100 + '%',
    width: area.w * 100 + '%',
    height: area.h * 100 + '%',
  });
  return mark;
}
// Only the already masked guide image is used for hit testing and editing.
// Keep every change local until Done so Escape / cancel is one operation.
export function editMistakes({ host, slide, aspect, point, selected, suggestion, finish }) {
  const areas = slide.mistakes.map((area) => ({ ...area }));
  if (suggestion && !areas.length) areas.push({ ...suggestion });
  const { x, y, w, h } = slide.box;
  const correct = { x: x - w / 2, y: y - h / 2, w, h };
  const dialog = $('panel');
  const form = element('div', 'mistakeEditor', { id: 'mistakeEditor' });
  const head = element('div', 'areaHeading');
  const heading = element('h2', '', { textContent: t('mapMistakes') });
  const tabs = element('div', 'areaTabs');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', t('areaNames'));
  head.append(heading, tabs);
  const help = element('p', 'areaHelp', {
    textContent: t(suggestion ? 'firstHintHelp' : 'areaHelp'),
  });
  const map = element('div', 'areaMap', { id: 'areaMap', tabIndex: 0 });
  map.setAttribute('role', 'group');
  label(map, t('areaNames') + ' ' + t('areaKeys'));
  map.style.setProperty('--aspect', aspect);
  const image = element('img', '', { src: slide.full, alt: t('source'), draggable: false });
  const overlays = element('div', 'areaMarks');
  map.append(image, overlays);
  const field = element('label', 'areaField', { htmlFor: 'areaText' });
  const input = element('textarea', '', {
    id: 'areaText',
    rows: 2,
    maxLength: 120,
    placeholder: t('areaExample'),
  });
  const name = element('span', '', { textContent: t('areaLabel') });
  field.append(name, input);
  const actions = element('div', 'areaButtons');
  const notice = element('span', 'areaNotice');
  notice.setAttribute('role', 'status');
  const remove = button(t('removeArea'), 'trash', 'subtle', () => {
    areas.splice(active, 1);
    pick(Math.min(active, areas.length - 1));
  });
  remove.id = 'removeArea';
  const cancel = button(t('cancel'), null, 'btn', () => close());
  cancel.id = 'cancelAreas';
  const save = button(t('done'), 'check', 'btn primary', () => {
    if (!invalid()) close(areas, active);
  });
  save.id = 'saveAreas';
  actions.append(remove, notice, cancel, save);
  form.append(head, help, map, field, actions);
  host.replaceChildren(form);
  let active =
    selected >= 0
      ? selected
      : (point || !areas.length) && areas.length < MAX_MISTAKES
        ? areas.length
        : 0;
  let start = null,
    controls;
  function invalid() {
    // An unused Add slot is not part of the project.
    if (!areas.length && !slide.mistakes.length) return 'areaPick';
    if (areas.some((a) => !a.text.trim())) return 'areaEmpty';
    if (
      areas.some(
        (a, i) => contains(correct, a) || areas.slice(i + 1).some((other) => contains(other, a))
      )
    )
      return 'areaOverlap';
    return '';
  }
  function update() {
    const error = invalid();
    save.disabled = !!error;
    notice.classList.toggle('problem', error === 'areaOverlap');
    notice.textContent = error === 'areaOverlap' ? t(error) : '';
    input.disabled = !areas[active];
    input.placeholder = t(input.disabled ? 'areaPick' : 'areaExample');
    const complete = !areas[active] || !!areas[active].text.trim();
    for (const tab of tabs.children)
      tab.disabled = !complete && tab.getAttribute('aria-pressed') !== 'true';
    remove.hidden = active >= areas.length;
  }
  function draw() {
    overlays.replaceChildren(
      ...areas.map((a, i) =>
        outline(a, 'areaWrong' + (i === active ? ' chosen' : ''), String(i + 1))
      ),
      outline(correct, 'areaRight')
    );
  }
  function rebuild() {
    tabs.replaceChildren();
    for (let i = 0; i < areas.length; i++) {
      const tab = button(String(i + 1), null, 'areaTab', () => pick(i));
      label(tab, t('areaNumber').replace('{n}', i + 1));
      tab.setAttribute('aria-pressed', String(i === active));
      tabs.append(tab);
    }
    if (areas.length < MAX_MISTAKES) {
      const add = button('+ ' + t('newArea'), null, 'areaTab', () => pick(areas.length));
      add.id = 'addArea';
      add.setAttribute('aria-pressed', String(active === areas.length));
      tabs.append(add);
    }
    update();
    draw();
  }
  function pick(i) {
    if (suggestion && (i || !areas.length)) help.textContent = t('areaHelp');
    active = Math.max(0, i);
    input.value = areas[active]?.text || '';
    rebuild();
    map.focus({ preventScroll: true });
  }
  function setArea({ x, y, w, h }) {
    const fresh = !areas[active];
    areas[active] = { x, y, w, h, text: input.value };
    if (fresh) rebuild();
    else {
      update();
      draw();
    }
  }
  function snap(pt) {
    if (image.naturalWidth && !controls) {
      controls = findControls(image, {
        source: { width: image.naturalWidth, height: image.naturalHeight },
      });
    }
    const area = controlAt(controls || [], pt);
    return area && area.w <= 0.45 && area.h <= 0.27 ? area : boxAt(pt);
  }
  input.oninput = () => {
    const line = input.value.replace(/[\u0000-\u001f]/g, ' ');
    if (line !== input.value) input.value = line;
    if (areas[active]) areas[active].text = input.value;
    update();
  };
  map.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    start = { ...pointOnImage(map, e), id: e.pointerId };
    map.setPointerCapture(e.pointerId);
  };
  function dragged(e) {
    const pt = pointOnImage(map, e);
    const w = Math.abs(start.x - pt.x),
      h = Math.abs(start.y - pt.y);
    if (w < MIN_SIDE || h < MIN_SIDE || Math.hypot(w * map.clientWidth, h * map.clientHeight) < 5)
      return;
    return { x: Math.min(start.x, pt.x), y: Math.min(start.y, pt.y), w, h };
  }
  map.onpointermove = (e) => {
    if (start?.id !== e.pointerId) return;
    const box = dragged(e);
    draw();
    if (box) overlays.append(outline(box, 'areaWrong chosen draftArea'));
  };
  map.onpointerup = (e) => {
    if (start?.id !== e.pointerId) return;
    const box = dragged(e);
    const pt = pointOnImage(map, e);
    start = null;
    const other = areas.findLastIndex((a) => contains(a, { ...pt, w: 0, h: 0 }));
    if (!box && other >= 0 && (!areas[active] || !!areas[active].text.trim())) pick(other);
    else setArea(box || snap(pt));
  };
  map.onlostpointercapture = map.onpointercancel = () => {
    start = null;
    draw();
  };
  map.onkeydown = (e) => {
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!Object.hasOwn(moves, e.key)) return;
    e.preventDefault();
    const [dx, dy] = moves[e.key].map((v) => v * 0.01);
    const area = { ...(areas[active] || boxAt({ x: 0.5, y: 0.5 })) };
    if (e.shiftKey) {
      area.w = clamp(area.w + dx, MIN_SIDE, 1 - area.x);
      area.h = clamp(area.h + dy, MIN_SIDE, 1 - area.y);
    } else {
      area.x = clamp(area.x + dx, 0, 1 - area.w);
      area.y = clamp(area.y + dy, 0, 1 - area.h);
    }
    setArea(area);
  };
  function abort(e) {
    e.preventDefault();
    close();
  }
  function cleanup() {
    dialog.removeEventListener('cancel', abort);
    dialog.removeEventListener('close', cleanup);
  }
  function close(next, index) {
    cleanup();
    finish(next, index);
  }
  dialog.addEventListener('cancel', abort);
  dialog.addEventListener('close', cleanup, { once: true });
  pick(active);
  if (point && selected < 0 && areas.length < MAX_MISTAKES) setArea(snap(point));
  dialog.scrollTop = 0;
}
