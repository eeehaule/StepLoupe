import { clamp, round, MIN_GAP } from './model.mjs';

// A limited-width rail can still show every cut as a tick. Keep the current
// step and as many non-overlapping numbered targets as there is room for.
export function markerSlots(cues, selected, duration, width, space = 32) {
  const active = (cues[selected].t / duration) * width;
  const slots = new Set([selected]);
  let last = -Infinity;
  for (const [i, c] of cues.entries()) {
    const x = (c.t / duration) * width;
    if (Math.abs(x - active) < space || x - last < space) continue;
    last = x;
    slots.add(i);
  }
  return slots;
}

export function dragTime(project, index, fraction) {
  const { cues, source } = project;
  const t = cues[index].t;
  const lo = cues[index - 1].t + MIN_GAP;
  const hi = cues[index + 1] ? cues[index + 1].t - MIN_GAP : source.duration - 0.04;
  // Editing must not reorder steps or nudge a sub-centisecond timestamp on
  // a click. Rounding happens before the stop at each neighboring step.
  if (lo > hi || !fraction) return t;
  return round(clamp(round(t + fraction * source.duration, 2), lo, hi));
}
