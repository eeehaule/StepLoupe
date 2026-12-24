import { clamp, round, visibleRegion, setTarget } from './model.mjs';

// Gestures are expressed in source pixels, not CSS pixels. This keeps the same
// corner fixed on phones, rotated inputs and letterboxed recordings.
export const MIN_ZOOM = 1.1;
export const MAX_ZOOM = 9;
export function dragCorner(project, cue, corner, delta) {
  const { width, height } = project.source;
  const view = visibleRegion(project, cue);
  const sx = corner.endsWith('e') ? 1 : -1;
  const sy = corner.startsWith('s') ? 1 : -1;
  const ax = sx > 0 ? view.x : view.x + view.w;
  const ay = sy > 0 ? view.y : view.y + view.h;
  const dx = sx * delta.x * width;
  const dy = sy * delta.y * height;
  // The larger axis of a diagonal drag drives the size. Pure horizontal
  // and vertical drags both work. Saturated height can still grow sideways.
  const aspect = visibleRegion(project, { ...cue, z: MAX_ZOOM });
  const ratio = aspect.w / aspect.h;
  const change = Math.abs(dx) >= Math.abs(dy) ? dx : dy * ratio;
  const limitX = sx > 0 ? width - ax : ax;
  const limitY = sy > 0 ? height - ay : ay;
  const limit = Math.min(limitX, limitY >= height - 0.001 ? width : limitY * ratio);
  const target = clamp(view.w + change, width / MAX_ZOOM, Math.max(limit, view.w));
  // Very wide recordings can already occupy the full height at several zoom
  // values. A returned drag must keep the original value and off-center aim.
  if (Math.abs(target - view.w) < 0.0001) return { ...cue };
  const fit = Math.max(MIN_ZOOM, Math.ceil((width / limit - 1e-6) * 10) / 10);
  const z = clamp(round(width / target, 1), Math.min(cue.z, fit), MAX_ZOOM);
  if (Math.abs(z - cue.z) < 0.000001) return { ...cue };
  const size = visibleRegion(project, { ...cue, z });
  if (Math.abs(size.w - view.w) < 0.0001) return { ...cue };
  const out = { ...cue, z };
  setTarget(out, (ax + (sx * size.w) / 2) / width, (ay + (sy * size.h) / 2) / height);
  return out;
}

// Fit the rectangle drawn in either direction to the output's aspect ratio.
export function fitBox(project, cue, from, to) {
  const { width, height } = project.source;
  const aspect = visibleRegion(project, { ...cue, z: MAX_ZOOM });
  const w = Math.max(
    Math.abs(to.x - from.x) * width,
    Math.abs(to.y - from.y) * height * (aspect.w / aspect.h)
  );
  const z = clamp(Math.floor((width / w + 1e-6) * 10) / 10, MIN_ZOOM, MAX_ZOOM);
  const out = { ...cue, z };
  setTarget(out, (from.x + to.x) / 2, (from.y + to.y) / 2);
  return out;
}
