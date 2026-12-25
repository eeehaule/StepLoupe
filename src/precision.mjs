import { visibleRegion, MIN_SIDE, clamp } from './model.mjs';
import { freeBox } from './framing.mjs';
import { t } from './i18n.mjs';
import { $, element, button, modal, closeModal } from './ui.mjs';
import { paintCrop } from './strip.mjs';
import { bindSurface, copyFrame, showFrame } from './surface.mjs';

// Fit the selection plus some context. The canvas only paints this window,
// while the drag surface keeps coordinates relative to the entire recording.
function workArea({ width, height }, r) {
  const ratio = clamp(r.w / r.h, 1, 2);
  const extent = Math.max(24, r.h, r.w / ratio) * 1.7;
  const w = Math.min(width, Math.ceil(extent * ratio));
  const h = Math.min(height, Math.ceil(extent));
  return {
    x: clamp(Math.round(r.x + (r.w - w) / 2), 0, width - w),
    y: clamp(Math.round(r.y + (r.h - h) / 2), 0, height - h),
    w,
    h,
  };
}

// A small target can be just a few screen pixels wide on a phone. Work in
// original pixels, with a separate candidate until the user presses Apply.
export function editPixels(project, cue, media, apply) {
  const { width, height } = project.source;
  const region = visibleRegion(project, cue);
  const minW = Math.ceil(width * MIN_SIDE),
    minH = Math.ceil(height * MIN_SIDE);
  const w = clamp(Math.round(region.w), minW, width);
  const h = clamp(Math.round(region.h), minH, height);
  const initial = [
    w,
    h,
    clamp(Math.round(region.x), 0, width - w),
    clamp(Math.round(region.y), 0, height - h),
  ];
  const content = modal(t('precise'), '');
  const form = element('form', '', { id: 'sizePanel', noValidate: true });
  const tools = element('div', 'sizeTools');
  const switcher = element('div', 'modeSwitch');
  const near = button(t('nearBox'), 'focus', 'subtle', () => setView(true));
  const all = button(t('allFrame'), null, 'subtle', () => setView(false));
  near.id = 'zoomToBox';
  all.id = 'seeAll';
  near.type = all.type = 'button';
  switcher.append(near, all);
  tools.append(switcher, element('span', 'note', { textContent: t('fineTip') }));
  const preview = element('div', 'sizeViews');
  const stage = element('div', 'sizeStage');
  const viewport = element('div', 'sizeViewport');
  const full = element('canvas');
  const plane = element('div', 'sizePlane');
  plane.dataset.mode = 'move';
  const box = copyFrame($('focusBox'), 'sizeBox');
  plane.append(box);
  viewport.append(full, plane);
  stage.append(viewport);
  const crop = element('canvas', 'sizeCrop', { width: 560, height: 360 });
  preview.append(stage, crop);
  const fields = element('div', 'sizeFields');
  const labels = ['pixelWidth', 'pixelHeight', 'pixelX', 'pixelY'];
  const inputs = labels.map((id, i) => {
    const row = element('label', '', { textContent: t(id) });
    const input = element('input', '', {
      id,
      type: 'number',
      value: initial[i],
      inputMode: 'numeric',
      step: 1,
      required: true,
    });
    input.onfocus = () => input.select();
    row.append(input);
    fields.append(row);
    return input;
  });
  const info = element('div', 'note', { id: 'sizeStatus' });
  info.setAttribute('role', 'status');
  const actions = element('div', 'dialogActions');
  const cancel = button(t('cancel'), null, 'btn', closeModal);
  cancel.type = 'button';
  const save = button(t('useBox'), 'check', 'btn primary');
  save.id = 'applySize';
  save.type = 'submit';
  actions.append(cancel, save);
  form.append(tools, preview, fields, info, actions);
  content.append(form);
  let candidate, view;
  let zoomed = true;
  const geometry = { source: project.source, layout: 'duo' };
  function setView(focus) {
    if (!candidate || controls.active) return;
    zoomed = focus;
    const area = visibleRegion(project, candidate);
    view = zoomed ? workArea(project.source, area) : { x: 0, y: 0, w: width, h: height };
    near.setAttribute('aria-pressed', String(focus));
    all.setAttribute('aria-pressed', String(!focus));
    const { x, y, w, h } = view;
    const scale = Math.min(1, 1200 / Math.max(w, h));
    full.width = Math.max(1, Math.round(w * scale));
    full.height = Math.max(1, Math.round(h * scale));
    viewport.style.setProperty('--windowRatio', w / h);
    Object.assign(plane.style, {
      width: (width / w) * 100 + '%',
      height: (height / h) * 100 + '%',
      left: (-x / w) * 100 + '%',
      top: (-y / h) * 100 + '%',
    });
    const frame = freeBox(
      {},
      { x: (x + w / 2) / width, y: (y + h / 2) / height, w: w / width, h: h / height }
    );
    paintCrop(full, media, project, frame, 'duo');
    showFrame(box, project, candidate);
  }
  const controls = bindSurface(plane, {
    clip: viewport,
    enabled: () => !!candidate,
    start() {
      const area = visibleRegion(project, candidate);
      return {
        mode: 'move',
        project: geometry,
        cue: freeBox(
          {},
          {
            x: (area.x + area.w / 2) / width,
            y: (area.y + area.h / 2) / height,
            w: area.w / width,
            h: area.h / height,
          }
        ),
        values: inputs.map((input) => input.value),
      };
    },
    update(drag) {
      const r = visibleRegion(geometry, drag.cue);
      const w = clamp(Math.round(r.w), minW, width);
      const h = clamp(Math.round(r.h), minH, height);
      const x = clamp(Math.round(r.x), 0, width - w);
      const y = clamp(Math.round(r.y), 0, height - h);
      [w, h, x, y].forEach((v, i) => (inputs[i].value = v));
      update();
    },
    cancel(drag) {
      drag.values.forEach((v, i) => (inputs[i].value = v));
      update();
    },
    finish() {
      update();
    },
  });
  function update() {
    const values = inputs.map((el) => el.valueAsNumber);
    const [w, h, x, y] = values;
    const max = [width - (x || 0), height - (y || 0), width - (w || minW), height - (h || minH)];
    const min = [minW, minH, 0, 0];
    inputs.forEach((input, i) => {
      input.min = min[i];
      input.max = Math.max(min[i], max[i]);
    });
    const invalid = inputs.findIndex((input) => !input.validity.valid);
    save.disabled = invalid !== -1;
    if (save.disabled) {
      const target =
        inputs.find((input) => input === document.activeElement && !input.validity.valid) ||
        inputs[invalid];
      info.textContent = t('pixelRange')
        .replace('{name}', t(target.id))
        .replace('{min}', target.min)
        .replace('{max}', target.max);
      return;
    }
    info.textContent = t('pixelBounds') + ' · ' + width + ' × ' + height + ' px';
    candidate = values.every((v, i) => v === initial[i])
      ? cue
      : freeBox(cue, {
          x: (x + w / 2) / width,
          y: (y + h / 2) / height,
          w: w / width,
          h: h / height,
        });
    const r = visibleRegion(project, candidate);
    const outside =
      !view ||
      r.x < view.x - 0.5 ||
      r.y < view.y - 0.5 ||
      r.x + r.w > view.x + view.w + 0.5 ||
      r.y + r.h > view.y + view.h + 0.5;
    if (outside && !controls.active) setView(zoomed);
    showFrame(box, project, candidate, !!controls.active?.moved);
    paintCrop(
      crop,
      media,
      project,
      candidate,
      project.layout === 'overview' ? 'duo' : project.layout
    );
  }
  form.oninput = update;
  form.onsubmit = (e) => {
    e.preventDefault();
    update();
    if (save.disabled) return;
    closeModal();
    if (candidate !== cue) apply(candidate);
  };
  update();
  const observer = new ResizeObserver(() => showFrame(box, project, candidate));
  observer.observe(viewport);
  (matchMedia('(pointer:coarse)').matches ? near : inputs[0]).focus({ preventScroll: true });
  $('panel').addEventListener(
    'close',
    () => {
      observer.disconnect();
      form.remove();
    },
    { once: true }
  );
}
