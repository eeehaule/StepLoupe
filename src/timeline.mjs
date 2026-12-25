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

// Touch hit adjustment may dispatch a filmstrip tap to a nearby numbered
// marker or the insert button. Use the actual contact position so a seek
// below the button never changes a cut or commits a draft.
export function guardFilmstrip(ruler, rail, onSeek) {
  let redirected = null;
  function move(e) {
    if (e.pointerId !== redirected) return;
    const r = ruler.getBoundingClientRect();
    onSeek(clamp((e.clientX - r.left) / r.width, 0, 1));
  }
  ruler.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'touch' || !e.isPrimary || !e.target.closest('.mark,#placeStep'))
        return;
      const area = rail.getBoundingClientRect();
      if (
        e.clientY < area.top ||
        e.clientY > area.bottom ||
        e.clientX < area.left ||
        e.clientX > area.right
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      redirected = e.pointerId;
      ruler.setPointerCapture(redirected);
      rail.focus({ preventScroll: true });
      move(e);
    },
    true
  );
  ruler.addEventListener(
    'touchstart',
    (e) => {
      if (redirected !== null && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );
  ruler.addEventListener('pointermove', move);
  const finish = (e) => {
    if (e.pointerId === redirected) redirected = null;
  };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    ruler.addEventListener(event, finish);
}
