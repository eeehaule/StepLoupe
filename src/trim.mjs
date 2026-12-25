import { $, element } from './ui.mjs';
import { timecode, round, clamp } from './model.mjs';
import { t } from './i18n.mjs';

// Move either end without changing the project or the editor's playhead.
// Native ranges provide keyboard control. Text inputs keep millisecond precision.
export function trimTimeline(app, fields, refresh) {
  const rail = element('div', 'trimRail');
  const film = element('canvas', '', { height: 60 });
  const span = element('div', 'trimSpan');
  const { duration } = app.meta;
  const bed = element('div', 'trimBed');
  bed.append(film, span);
  rail.append(bed);
  for (const cue of app.p.cues.slice(1)) {
    const tick = element('i');
    tick.style.left = (cue.t / duration) * 100 + '%';
    rail.append(tick);
  }
  const controls = fields.map((field, i) => {
    const input = element('input', 'trimHandle', {
      type: 'range',
      id: i ? 'trimEnd' : 'trimStart',
      min: '0',
      max: String(duration),
      step: '0.001',
    });
    input.setAttribute('aria-label', t('trim') + ' · ' + t(field.id));
    input.oninput = () => {
      const gap = Math.min(duration, 0.05);
      const other = Number(controls[1 - i].value);
      const next = i ? Math.max(other + gap, +input.value) : Math.min(other - gap, +input.value);
      field.value = String(round(clamp(next, 0, duration)));
      refresh();
    };
    rail.append(input);
    return input;
  });
  const paint = () => app.paintFilm(film);
  if (!$('film').dataset.ready) {
    $('film').addEventListener('filmready', paint, { once: true });
    $('panel').addEventListener('close', () => $('film').removeEventListener('filmready', paint), {
      once: true,
    });
  }
  return {
    rail,
    paint,
    update(a, b, valid) {
      span.hidden = !valid;
      if (!valid) return;
      span.style.left = (a * 100) / duration + '%';
      span.style.right = Math.max(0, 100 - (b * 100) / duration) + '%';
      for (const [i, time] of [a, b].entries()) {
        controls[i].value = String(time);
        controls[i].setAttribute('aria-valuetext', timecode(time, true));
      }
    },
  };
}
