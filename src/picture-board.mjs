import { $, on, text, element, toast, warn } from './ui.mjs';
import { t } from './i18n.mjs';
import { MAX_MASKS, setTarget, clamp } from './model.mjs';
import { findControls } from './controls.mjs';
import { freeBox } from './framing.mjs';
import { bindSurface, copyFrame, showFrame, showDrawing } from './surface.mjs';
import { editPixels } from './precision.mjs';
import { maskLayer } from './render.mjs';

function shade(area) {
  const node = element('span');
  Object.assign(node.style, {
    left: area.x * 100 + '%',
    top: area.y * 100 + '%',
    width: area.w * 100 + '%',
    height: area.h * 100 + '%',
  });
  return node;
}
export function pictureMasks(host, areas) {
  host.replaceChildren(...areas.map(shade));
}

export function createBoard({ current, image, ready, isResult, modify }) {
  const node = $('picSurface'),
    base = $('picBase'),
    draft = $('picDraft');
  const frame = copyFrame($('focusBox'), 'picFrame');
  node.append(frame);
  let action = 'move',
    controls,
    key = null;
  const project = () => ({ source: image(), masks: current().masks, layout: 'duo' });
  const enabled = () => ready() && base.complete && base.naturalWidth > 0;
  const surface = bindSurface(node, {
    getImage: () => base,
    enabled: () => enabled() && (!isResult() || action === 'mask'),
    smart: () => (action === 'mask' ? null : (controls ??= findControls(base, project()))),
    start() {
      if (document.activeElement?.matches('input')) document.activeElement.blur();
      return {
        project: project(),
        cue: { ...current() },
        mode: action === 'mask' ? 'mask' : current().unframed ? 'draw' : action,
      };
    },
    update(g) {
      if (g.kind === 'mask') {
        const preview = $('picMasks');
        pictureMasks(preview, current().masks);
        if (g.area) preview.append(shade(g.area));
      } else render(g);
    },
    finish(g) {
      if (g.kind === 'mask') {
        if (g.area) {
          modify(() => current().masks.push(g.area));
          setMode('move');
        } else {
          paint();
          toast(t('pictureMaskTip'));
        }
      } else {
        modify(() => {
          Object.assign(current(), g.cue);
          delete current().unframed;
        });
        setMode('move');
      }
    },
    cancel() {
      paint();
    },
  });
  function render(g) {
    const c = g?.cue || current();
    frame.hidden = showDrawing(draft, g) || isResult() || (!g && c.unframed) || action === 'mask';
    $('picSize').hidden = frame.hidden;
    if (!frame.hidden) {
      showFrame(frame, project(), c, !!g?.moved);
      text('picSize', frame.querySelector('.gripLabel span').textContent);
    }
    if (!enabled() || isResult() || (!g && c.unframed)) return;
    const canvas = $('picCrop').querySelector('canvas');
    const { width, height } = image();
    const w = width * c.w,
      h = height * c.h,
      s = Math.min(1, 560 / w, 190 / h);
    canvas.width = Math.max(1, Math.round(w * s));
    canvas.height = Math.max(1, Math.round(h * s));
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width / w, canvas.height / h);
    ctx.translate((c.w / 2 - c.x) * width, (c.h / 2 - c.y) * height);
    ctx.drawImage(base, 0, 0, width, height);
    maskLayer(ctx, project());
  }
  function paint() {
    if (!current() || !ready()) return;
    const item = current(),
      pic = image(),
      result = isResult();
    if (key !== pic) {
      key = pic;
      controls = null;
      base.src = pic.src;
      node.style.setProperty('--ratio', pic.width / pic.height);
    }
    const tag = pic.src.length + '-' + JSON.stringify(item.masks);
    if (node.dataset.mask !== tag) {
      controls = null;
      node.dataset.mask = tag;
    }
    node.dataset.mode = action;
    frame.hidden = true;
    $('picBox').hidden = result;
    $('picFine').hidden = result || !!item.unframed;
    $('picBox').setAttribute('aria-pressed', String(action === 'draw'));
    $('picMask').setAttribute('aria-pressed', String(action === 'mask'));
    $('picClear').hidden = !item.masks.length;
    text(
      'picHelp',
      t(
        action === 'mask'
          ? 'pictureMaskTip'
          : result
            ? 'pictureReveal'
            : action === 'draw' || item.unframed
              ? 'picturePick'
              : 'pictureAdjust'
      )
    );
    pictureMasks($('picMasks'), item.masks);
    render(surface.active);
  }
  function setMode(next = 'move') {
    surface.cancel();
    surface.clearCandidate();
    action = next;
    paint();
  }
  on('picBox', () => setMode(action === 'draw' ? 'move' : 'draw'));
  on('picFine', () => {
    if (!enabled() || surface.active || current().unframed || isResult()) return;
    setMode();
    editPixels(project(), current(), base, (next) => modify(() => Object.assign(current(), next)));
  });
  on('picMask', () => {
    if (current().masks.length >= MAX_MASKS) {
      warn('maskLimit');
      return;
    }
    setMode(action === 'mask' ? 'move' : 'mask');
  });
  on('picClear', () => modify(() => current().masks.pop()));
  base.onload = () => {
    if (ready()) render();
  };
  const observer = new ResizeObserver(() => {
    if (enabled()) render(surface.active);
  });
  observer.observe(node);
  node.onkeydown = (e) => {
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!enabled() || surface.active || isResult() || action === 'mask') return;
    if (!Object.hasOwn(delta, e.key) && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    const [dx, dy] = delta[e.key] || [0, 0];
    modify(() => {
      const c = current();
      if (e.shiftKey)
        Object.assign(
          c,
          freeBox(c, {
            x: c.x,
            y: c.y,
            w: clamp(c.w + dx * 0.01, 0.005, 1),
            h: clamp(c.h + dy * 0.01, 0.005, 1),
          })
        );
      else setTarget(c, c.x + dx * 0.005, c.y + dy * 0.005);
      delete c.unframed;
    });
  };
  return {
    surface,
    paint,
    setMode,
    reset: () => {
      key = controls = null;
      base.removeAttribute('src');
      $('picMasks').replaceChildren();
      $('picCrop').querySelector('canvas').width = 1;
      action = 'move';
    },
  };
}
