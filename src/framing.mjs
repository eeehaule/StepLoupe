import { clamp, round, normalizedBox, setTarget, boxScale, MIN_SIDE } from './model.mjs';

export function frameSize(cue, source) {
  return cue.w
    ? Math.round(cue.w * source.width) + '×' + Math.round(cue.h * source.height)
    : cue.z.toFixed(1) + '×';
}

// Geometry is normalized to the source so the box doesn't depend on zoom,
// letterboxing, a caption edit or the aspect ratio of an output template.
export function freeBox(cue, { x, y, w, h }) {
  w = clamp(round(w, 8), MIN_SIDE, 1);
  h = clamp(round(h, 8), MIN_SIDE, 1);
  const result = { ...cue, w, h, z: boxScale(w, h) };
  setTarget(result, x, y);
  return result;
}

// A side changes one dimension. A corner changes both. The opposite edge
// stays fixed even when the pointer runs past it or leaves the video.
export function dragCorner(project, cue, handle, delta) {
  const box = normalizedBox(project, cue);
  function span(center, size, start, end, shift) {
    let lo = Math.max(0, center - size / 2);
    let hi = Math.min(1, center + size / 2);
    if (handle.includes(start)) lo = clamp(lo + shift, 0, hi - MIN_SIDE);
    if (handle.includes(end)) hi = clamp(hi + shift, lo + MIN_SIDE, 1);
    return [(lo + hi) / 2, hi - lo];
  }
  const [x, w] = span(box.x, box.w, 'w', 'e', delta.x);
  const [y, h] = span(box.y, box.h, 'n', 's', delta.y);
  if (Math.abs(w - box.w) < 1e-8 && Math.abs(h - box.h) < 1e-8) return { ...cue };
  return freeBox(cue, { x, y, w, h });
}

export function fitBox(project, cue, a, b) {
  return freeBox(cue, {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  });
}

// Preserve shape while scaling, including rectangular selections near edges.
// Zoom is relative to the longest normalized side, not to the CSS preview.
export function zoomLimits(cue) {
  if (!cue.w) return { min: 1.1, max: 9 };
  const shortest = Math.min(cue.w, cue.h);
  const longest = Math.max(cue.w, cue.h);
  return { min: 1, max: round(shortest / longest / MIN_SIDE, 1) };
}
export function scaleBox(cue, scale) {
  const { min, max } = zoomLimits(cue);
  const z = clamp(round(scale, 1), min, max);
  if (!cue.w || z === cue.z) return { ...cue, z };
  const k =
    clamp(1 / z, MIN_SIDE * Math.max(cue.w / cue.h, cue.h / cue.w), 1) / Math.max(cue.w, cue.h);
  return freeBox(cue, { ...cue, w: cue.w * k, h: cue.h * k });
}
export function replaceFrame(cue, next) {
  // A canceled drag can cross the boundary from point cues to free boxes.
  if (!next.w) {
    delete cue.w;
    delete cue.h;
  }
  Object.assign(cue, next);
}
