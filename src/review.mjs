import { t } from './i18n.mjs';
import { contain, focusRect, setTarget, timecode } from './model.mjs';
import { $, element, button, label } from './ui.mjs';
import { bindSurface, copyFrame, showDrawing, showFrame } from './surface.mjs';
import { zoomLimits, replaceFrame, scaleBox, frameSize } from './framing.mjs';

// Only the proposed cues change here. The source stills have already been
// masked, and both the main view and the small crops are derived from them.
export function reviewFocus(proposed, shots, source) {
  const originals = proposed.map((c) => ({ ...c }));
  const project = { source, layout: 'duo' };
  const host = element('div', 'reviewFocus');
  const diagram = element('div', 'suggestMap');
  const surface = element('div', 'reviewSurface');
  const canvas = element('canvas', '', { id: 'reviewFrame', tabIndex: 0 });
  canvas.setAttribute('role', 'group');
  canvas.setAttribute('aria-label', t('reviewKeys'));
  const box = copyFrame($('focusBox'), 'reviewBox');
  const drawing = element('div', 'drawing', { hidden: true });
  drawing.setAttribute('aria-hidden', 'true');
  surface.append(canvas, box, drawing);
  const line = element('div', 'reviewInfo');
  const status = element('span');
  status.setAttribute('aria-live', 'polite');
  let current = 0;
  const reset = button(t('resetAim'), 'reset', 'mini', () => {
    replaceFrame(proposed[current], suggested(current));
    touched.delete(current);
    choose('move');
    render();
    canvas.focus({ preventScroll: true });
  });
  reset.id = 'resetAim';
  line.append(status, reset);
  host.append(diagram, line);

  const tools = element('div', 'reviewTools');
  const modes = element('div', 'modeSwitch');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', t('framing'));
  const move = button(t('adjustTool'), 'pointer', 'subtle', () => choose('move'));
  const draw = button(t('drawTool'), 'rect', 'subtle', () =>
    choose(surface.dataset.mode === 'draw' ? 'move' : 'draw')
  );
  label(move, t('pointHint'));
  label(draw, t('drawHint'));
  draw.id = 'reviewDraw';
  modes.append(move, draw);
  const resize = element('div', 'reviewSize');
  const minus = button('', 'minus', 'subtle icon', () => zoom(-0.1));
  const plus = button('', 'add', 'subtle icon', () => zoom(0.1));
  const scale = element('span', '', { id: 'reviewScale' });
  label(minus, t('zoomOut'));
  label(plus, t('zoomIn'));
  minus.id = 'reviewMinus';
  plus.id = 'reviewPlus';
  resize.append(minus, scale, plus);
  tools.append(modes, resize);
  function choose(mode) {
    surface.dataset.mode = mode;
    move.setAttribute('aria-pressed', String(mode === 'move'));
    draw.setAttribute('aria-pressed', String(mode === 'draw'));
  }
  choose('move');
  const autoFits = shots.filter((shot) => shot?.fit).length;
  let fitted = autoFits > 0;
  function suggested(i) {
    return (fitted && shots[i]?.fit) || originals[i];
  }
  for (let i = 0; i < proposed.length; i++) replaceFrame(proposed[i], suggested(i));
  const touched = new Set();
  const fitSwitch = element('label', 'fitSwitch');
  const fit = element('input', '', { id: 'fitTargets', type: 'checkbox', checked: fitted });
  fitSwitch.append(fit, document.createTextNode(t('fitTargets')));
  fitSwitch.hidden = !fitted;
  host.append(fitSwitch);
  fit.onchange = () => {
    controls.cancel();
    fitted = fit.checked;
    proposed.forEach((c, i) => {
      if (!shots[i] || touched.has(i)) return;
      replaceFrame(c, suggested(i));
      drawCrop(thumbs[i], shots[i].clean, c);
    });
    render();
  };
  const thumbs = proposed.map((c, i) => {
    const shot = shots[i];
    if (!shot) return null;
    const thumb = element('canvas', '', { width: 240, height: 130 });
    drawCrop(thumb, shot.clean, c);
    return thumb;
  });
  function drawCrop(thumb, frame, c) {
    const r = focusRect(c, frame.width, frame.height);
    const d = contain(r.w, r.h, { x: 0, y: 0, w: thumb.width, h: thumb.height });
    const ctx = thumb.getContext('2d');
    ctx.fillStyle = '#142b32';
    ctx.fillRect(0, 0, thumb.width, thumb.height);
    ctx.drawImage(frame, r.x, r.y, r.w, r.h, d.x, d.y, d.w, d.h);
  }
  function render() {
    const shot = shots[current];
    if (!shot) return;
    const c = proposed[current],
      orig = suggested(current);
    drawCrop(thumbs[current], shot.clean, c);
    showFrame(box, project, c, showDrawing(drawing, controls.active));
    reset.disabled =
      c.x === orig.x && c.y === orig.y && c.z === orig.z && c.w === orig.w && c.h === orig.h;
    const { min, max } = zoomLimits(c);
    minus.disabled = c.z <= min;
    plus.disabled = c.z >= max;
    scale.textContent = frameSize(c, source);
    const coordinates = t('boxPosition')
      .replace('{x}', String(Math.round(c.x * 100)))
      .replace('{y}', String(Math.round(c.y * 100)));
    canvas.setAttribute(
      'aria-label',
      [status.textContent, coordinates, scale.textContent, t('reviewKeys')].join('. ')
    );
    status.title = coordinates;
  }
  function select(i) {
    controls.cancel();
    controls.clearCandidate();
    current = i;
    const shot = shots[i];
    choose('move');
    move.disabled = draw.disabled = !shot;
    if (!shot) {
      diagram.replaceChildren();
      reset.disabled = minus.disabled = plus.disabled = true;
      status.textContent = t('noStill');
      scale.textContent = '—';
      return;
    }
    if (surface.parentNode !== diagram) diagram.replaceChildren(surface);
    const { clean, at } = shot;
    canvas.width = clean.width;
    canvas.height = clean.height;
    canvas.getContext('2d').drawImage(clean, 0, 0);
    status.textContent = t('stillNumber')
      .replace('{n}', String(i + 1))
      .replace('{time}', timecode(at, true));
    render();
  }
  function zoom(step) {
    if (!shots[current] || controls.active) return;
    const c = proposed[current];
    replaceFrame(c, scaleBox(c, c.z + step));
    touched.add(current);
    render();
  }
  const controls = bindSurface(surface, {
    getImage: () => canvas,
    smart: () => (fitted && surface.dataset.mode === 'move' ? shots[current]?.rects : null),
    enabled: () => !!shots[current],
    start() {
      canvas.focus({ preventScroll: true });
      return { mode: surface.dataset.mode, project, cue: proposed[current] };
    },
    update: render,
    cancel(drag) {
      replaceFrame(drag.cue, drag.initial);
      render();
    },
    finish(drag) {
      touched.add(current);
      if (drag.kind === 'draw') choose('move');
      render();
    },
  });
  canvas.onpointermove = (e) => {
    if (controls.active || surface.dataset.mode !== 'move') {
      canvas.style.cursor = '';
      return;
    }
    const r = box.getBoundingClientRect();
    canvas.style.cursor =
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
        ? 'grab'
        : '';
  };
  const observer = new ResizeObserver(render);
  observer.observe(surface);
  $('panel').addEventListener(
    'close',
    () => {
      observer.disconnect();
      // Release references to the masked stills when the review is dismissed.
      if (!$('panel').open && host.isConnected) $('content').replaceChildren();
    },
    { once: true }
  );
  canvas.onkeydown = (e) => {
    if (e.key === 'Escape' && (controls.active || surface.dataset.mode === 'draw')) {
      e.preventDefault();
      controls.cancel();
      choose('move');
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || controls.active) return;
    if (['+', '=', '-'].includes(e.key)) {
      e.preventDefault();
      zoom(e.key === '-' ? -0.1 : 0.1);
      return;
    }
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const c = proposed[current],
      d = e.shiftKey ? 0.05 : 0.005;
    touched.add(current);
    setTarget(
      c,
      c.x + (e.key === 'ArrowRight' ? d : e.key === 'ArrowLeft' ? -d : 0),
      c.y + (e.key === 'ArrowDown' ? d : e.key === 'ArrowUp' ? -d : 0)
    );
    render();
  };
  return { host, thumbs, select, tools };
}
