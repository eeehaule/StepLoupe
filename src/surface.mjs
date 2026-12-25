import { clamp, visibleRegion, setTarget, maskFrom } from './model.mjs';
import { dragCorner, fitBox, replaceFrame, scaleBox } from './framing.mjs';
import { createLoupe } from './loupe.mjs';
import { controlAt, frameControl } from './controls.mjs';

function locate(node, x, y, w, h) {
  node.style.left = x * 100 + '%';
  node.style.top = y * 100 + '%';
  node.style.width = w * 100 + '%';
  node.style.height = h * 100 + '%';
}
export function copyFrame(template, id) {
  const box = template.cloneNode(true);
  box.id = id;
  for (const child of box.querySelectorAll('[id]')) child.removeAttribute('id');
  box.querySelector('b').remove();
  box.hidden = false;
  return box;
}

export function showFrame(target, project, cue, moving = false) {
  const { width, height } = project.source;
  const r = visibleRegion(project, cue);
  const w = target.parentElement.clientWidth,
    h = target.parentElement.clientHeight;
  const kx = w / width,
    ky = h / height;
  locate(target, r.x / width, r.y / height, r.w / width, r.h / height);
  const tag = target.querySelector('.gripLabel span');
  const value = cue.w ? Math.round(r.w) + ' × ' + Math.round(r.h) : cue.z.toFixed(1) + '×';
  if (tag.textContent !== value) tag.textContent = value;
  target.classList.toggle('moving', moving);
  target.classList.toggle('below', r.y * ky < 31);
  target.classList.toggle('right', (r.x + r.w / 2) * kx > w / 2);
  target.classList.toggle('smallBox', r.h * ky < 49 || r.w * kx < 51);
  target.classList.toggle('shortBox', r.h * ky < 49);
  target.classList.toggle('thinBox', r.w * kx < 49);
  target.classList.toggle('tightBox', r.w * kx < 28 || r.h * ky < 28);
  target.classList.toggle('tallBox', r.y * ky < 31 && (r.y + r.h) * ky > h - 31);
  target.classList.toggle('edgeL', r.x * kx < 6);
  target.classList.toggle('edgeR', (r.x + r.w) * kx > w - 6);
  target.classList.toggle('edgeT', r.y * ky < 6);
  target.classList.toggle('edgeB', (r.y + r.h) * ky > h - 6);
}

export function showDrawing(region, drag) {
  const painting = drag?.kind === 'draw' && drag.moved;
  region.hidden = !painting;
  if (painting) {
    const { a, last } = drag;
    locate(
      region,
      Math.min(a.x, last.x),
      Math.min(a.y, last.y),
      Math.abs(a.x - last.x),
      Math.abs(a.y - last.y)
    );
  }
  return !!painting;
}

// The editor and the suggestions dialog use identical pointer geometry. Each
// gesture has a single commit or rollback. The host owns the undo history.
export function bindSurface(node, hooks) {
  let active = null;
  const loupe = hooks.getImage && createLoupe(node, hooks.getImage);
  const candidate = document.createElement('div');
  candidate.className = 'candidate';
  candidate.hidden = true;
  candidate.setAttribute('aria-hidden', 'true');
  node.append(candidate);
  const clearCandidate = () => {
    candidate.hidden = true;
  };
  function pick(point, inserting = false) {
    if (!hooks.smart) return null;
    const hit = controlAt(hooks.smart() || [], point);
    if (!hit || inserting) return hit;
    // In the review dialog the frame's interior is transparent to pointer
    // events so the underlying canvas can also take keyboard focus.
    const frame = node.querySelector('.frameBox');
    if (!frame?.offsetWidth) return hit;
    const dx = point.x * node.clientWidth - frame.offsetLeft;
    const dy = point.y * node.clientHeight - frame.offsetTop;
    if (dx < 0 || dy < 0 || dx > frame.offsetWidth || dy > frame.offsetHeight) return hit;
    // A click inside a large selection can refine it to a smaller button.
    // Do not snap a hand-drawn detail back out to a surrounding panel.
    const w = frame.offsetWidth / node.clientWidth;
    const h = frame.offsetHeight / node.clientHeight;
    if (hit.w > w || hit.h > h || hit.w * hit.h > w * h * 0.65) return null;
    return hit;
  }
  function suggest(e) {
    if (
      active ||
      e.pointerType !== 'mouse' ||
      e.buttons ||
      !hooks.smart ||
      !hooks.enabled() ||
      e.shiftKey ||
      e.target.closest('.grip, .gripLabel')
    )
      return clearCandidate();
    const hit = pick(position(e), node.dataset.mode === 'draw');
    if (!hit) return clearCandidate();
    locate(candidate, hit.x, hit.y, hit.w, hit.h);
    candidate.hidden = false;
  }
  node.addEventListener('pointermove', suggest);
  node.addEventListener('pointerleave', clearCandidate);
  function position(event) {
    const bounds = node.getBoundingClientRect();
    const visible = hooks.clip?.getBoundingClientRect() || bounds;
    return {
      x: (clamp(event.clientX, visible.left, visible.right) - bounds.left) / bounds.width,
      y: (clamp(event.clientY, visible.top, visible.bottom) - bounds.top) / bounds.height,
    };
  }
  function end(drag, canceled) {
    active = null;
    loupe?.hide();
    node.classList.remove('dragging');
    for (const id of [drag.pointer, drag.second]) {
      if (id != null && node.hasPointerCapture(id)) node.releasePointerCapture(id);
    }
    if (canceled) hooks.cancel(drag);
    else hooks.finish(drag);
  }
  function span(g) {
    return Math.max(
      4,
      Math.hypot(
        (g.last.x - g.other.x) * node.clientWidth,
        (g.last.y - g.other.y) * node.clientHeight
      )
    );
  }
  function begin(event) {
    clearCandidate();
    if (event.button !== 0 || !hooks.enabled()) return;
    if (!event.isPrimary) {
      const g = active;
      if (
        !g?.touch ||
        event.pointerType !== 'touch' ||
        !['move', 'resize', 'draw'].includes(g.kind) ||
        g.inserting
      )
        return;
      node.setPointerCapture(event.pointerId);
      g.kind = 'pinch';
      g.second = event.pointerId;
      g.other = position(event);
      g.span = span(g);
      g.pinchStart = { ...g.cue };
      g.moved = false;
      return;
    }
    if (active) return;
    const a = position(event);
    const start = hooks.start(event, a);
    if (!start) return;
    const { project, cue, mode } = start;
    const { width, height } = project.source;
    const region = visibleRegion(project, cue);
    const onLabel = !!event.target.closest('.gripLabel');
    const inside =
      onLabel ||
      (project.layout !== 'overview' &&
        a.x * width >= region.x &&
        a.x * width <= region.x + region.w &&
        a.y * height >= region.y &&
        a.y * height <= region.y + region.h);
    const corner = event.target.dataset.corner;
    node.setPointerCapture(event.pointerId);
    active = {
      ...start,
      initial: { ...cue },
      corner,
      a,
      last: a,
      inside,
      onLabel,
      pointer: event.pointerId,
      touch: event.pointerType === 'touch',
      kind: mode !== 'move' ? mode : corner ? 'resize' : inside ? 'move' : 'draw',
      origin: { x: (region.x + region.w / 2) / width, y: (region.y + region.h / 2) / height },
    };
    node.classList.add('dragging');
  }
  function track(event) {
    const g = active;
    if (!g || (g.pointer !== event.pointerId && g.second !== event.pointerId)) return;
    const pos = position(event);
    if (g.pointer === event.pointerId) g.last = pos;
    else g.other = pos;
    if (g.kind === 'pinch') {
      const distance = span(g);
      if (!g.moved && Math.abs(distance - g.span) < 3) return;
      g.moved = true;
      replaceFrame(g.cue, scaleBox(g.pinchStart, (g.pinchStart.z * distance) / g.span));
      setTarget(g.cue, (g.last.x + g.other.x) / 2, (g.last.y + g.other.y) / 2);
    } else if (g.kind === 'mask') {
      g.area = maskFrom(g.a, pos);
    } else {
      const dx = pos.x - g.a.x,
        dy = pos.y - g.a.y;
      if (!g.moved && Math.hypot(dx * node.clientWidth, dy * node.clientHeight) < (g.touch ? 6 : 3))
        return;
      g.moved = true;
      if (g.kind === 'draw' || g.kind === 'resize') {
        const framed =
          g.kind === 'draw'
            ? fitBox(g.project, g.initial, g.a, pos)
            : dragCorner(g.project, g.initial, g.corner, { x: dx, y: dy });
        replaceFrame(g.cue, framed);
      } else
        setTarget(g.cue, g.inside ? g.origin.x + dx : pos.x, g.inside ? g.origin.y + dy : pos.y);
    }
    hooks.update(g);
    loupe?.paint(g);
  }
  function release(event) {
    const g = active;
    if (!g || (g.pointer !== event.pointerId && g.second !== event.pointerId)) return;
    track(event);
    if (!g.moved && (!g.onLabel || g.inserting) && ['move', 'draw'].includes(g.kind)) {
      const hit = !event.shiftKey && pick(g.a, g.inserting);
      if (hit) replaceFrame(g.cue, frameControl(g.project, g.cue, hit));
      else setTarget(g.cue, g.a.x, g.a.y);
      hooks.update(g);
    }
    end(g, g.kind === 'pinch' && !g.moved);
  }
  function cancel(event) {
    if (
      !active ||
      (event && active.pointer !== event.pointerId && active.second !== event.pointerId)
    )
      return;
    end(active, true);
  }
  // Pointer events own this surface. Suppress browser fling recognition after a
  // drag, otherwise a quick tap on Undo or Done can be lost.
  node.addEventListener(
    'touchstart',
    (e) => {
      if (hooks.enabled() && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );
  node.addEventListener('pointerdown', begin);
  node.addEventListener('pointermove', track);
  node.addEventListener('pointerup', release);
  node.addEventListener('pointercancel', cancel);
  node.addEventListener('lostpointercapture', cancel);
  return {
    get active() {
      return active;
    },
    cancel: () => cancel(),
    clearCandidate,
  };
}
