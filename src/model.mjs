// Coordinates are fractions of the displayed source. Times are seconds in the original clip.
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const round = (n, places = 3) => Number(n.toFixed(places));
export const MAX_CUES = 120;
export const MAX_MASKS = 24;
export const MAX_MISTAKES = 3;
export const MIN_GAP = 0.1;
// Free boxes are stored as fractions of the source, independent of the
// output template. Old point + zoom cues keep their original framing.
export const MIN_SIDE = 1 / 256;
export const boxScale = (w, h) => round(1 / Math.max(w, h), 1);
export const themes = {
  night: {
    bg: '#0d1d25',
    end: '#1c3442',
    fg: '#ffffff',
    secondary: '#c2dce5',
    edge: '#ffbd50',
    on: '#242216',
  },
  paper: {
    bg: '#f5f3e9',
    end: '#e6e7db',
    fg: '#142a34',
    secondary: '#495864',
    edge: '#00675f',
    on: '#ffffff',
  },
  sea: {
    bg: '#044e51',
    end: '#073536',
    fg: '#f4fffb',
    secondary: '#b9e4db',
    edge: '#baf2df',
    on: '#0e3431',
  },
  rose: {
    bg: '#461d3d',
    end: '#281732',
    fg: '#fff8f4',
    secondary: '#eac4db',
    edge: '#ffae9c',
    on: '#34122f',
  },
};
export function timecode(time, precise = false) {
  const units = Math.floor(Math.max(0, time) * 100 + 1e-6);
  const pad = (v) => String(v).padStart(2, '0');
  return (
    pad(Math.floor(units / 6000)) +
    ':' +
    pad(Math.floor(units / 100) % 60) +
    (precise ? '.' + pad(units % 100) : '')
  );
}
export function parseTime(value) {
  const match = /^(?:(\d+):)?(\d{1,6})(?:[.,](\d{1,3}))?$/.exec(String(value).trim());
  if (!match || (match[1] && Number(match[2]) >= 60)) return NaN;
  return Number(match[1] || 0) * 60 + Number(match[2]) + Number('0.' + (match[3] || 0));
}
export const cue = (t = 0, x = 0.5, y = 0.5, z = 3.2, text = '') => ({
  t: round(t),
  x,
  y,
  z,
  text,
});
export function makeProject(meta, sampleCopy, sampleLanguage) {
  const { width, height, duration } = meta;
  return {
    version: 2,
    source: { width, height, duration: round(duration, 5) },
    start: 0,
    end: round(duration, 5),
    title: sampleCopy?.[0] || '',
    ...(sampleCopy && duration > 8.5 ? { outcome: 8.5 } : {}),
    ...(sampleCopy && sampleLanguage ? { viewLabels: sampleLanguage } : {}),
    layout: sampleCopy ? 'duo' : 'overview',
    theme: 'night',
    smooth: true,
    captions: true,
    masks: [],
    cues: sampleCopy
      ? [
          { ...cue(0, 0.106, 0.477, 4.8, sampleCopy[1]), w: 0.208, h: 0.193 },
          { ...cue(3.32, 0.884, 0.486, 4.5, sampleCopy[2]), w: 0.222, h: 0.128 },
          { ...cue(6.25, 0.9125, 0.054, 6.7, sampleCopy[3]), w: 0.149, h: 0.086 },
        ]
      : [{ ...cue(), unframed: true }],
  };
}
// Save exists on the first screen, before the colors have changed.
export function posterProject(meta, copy, lang) {
  const p = makeProject(meta, copy, lang);
  const { x, y, w, h } = p.cues[2];
  p.cues[0].mistakes = [{ x: x - w / 2, y: y - h / 2, w, h, text: copy[4] }];
  return p;
}
// The two language versions of the signup recording share geometry and timing.
// Keep its hand-authored exercise separate from automatic step detection.
export function rosterProject(meta, copy, lang) {
  const project = makeProject(meta, copy, lang);
  project.practiceFirst = true;
  const frames = [
    [0, 543, 245, 236, 70],
    [3.32, 265, 379, 177, 54],
    [6.25, 1138, 107, 240, 74],
  ];
  project.cues = frames.map(([t, left, top, width, height], i) => {
    const w = width / meta.width,
      h = height / meta.height;
    return {
      ...cue(
        t,
        (left + width / 2) / meta.width,
        (top + height / 2) / meta.height,
        boxScale(w, h),
        copy[i + 1]
      ),
      w,
      h,
      clue: copy[i + 4],
    };
  });
  const wrong = (x, y, w, h, n) => ({
    x: x / meta.width,
    y: y / meta.height,
    w: w / meta.width,
    h: h / meta.height,
    text: copy[n],
  });
  project.cues[0].mistakes = [
    wrong(1138, 107, 240, 74, 7), // Export
    wrong(260, 374, 210, 66, 8), // Select all
    wrong(831, 245, 235, 70, 9), // Confirmed
  ];
  project.cues[1].mistakes = [
    wrong(1138, 107, 240, 74, 10),
    wrong(263, 511, 65, 272, 11), // Check one row
    wrong(543, 245, 236, 70, 12),
  ];
  project.cues[2].mistakes = [wrong(260, 374, 210, 66, 13)];
  return project;
}
export const activeIndex = (cues, time) =>
  Math.max(
    0,
    cues.findLastIndex((c) => c.t <= time + 0.0001)
  );
export function viewAt(project, time, interpolate = true) {
  const { cues } = project;
  const index = activeIndex(cues, time);
  const next = cues[index + 1],
    c = cues[index];
  if (!next || !interpolate || !project.smooth) return { ...c, index };
  const transition = Math.min(0.42, (next.t - c.t) * 0.37);
  const linear = clamp(1 - (next.t - time) / transition, 0, 1);
  const k = linear * linear * (3 - 2 * linear);
  if (!k) return { ...c, index };
  // Interpolate the four visible edges. A saved aim can be closer to the
  // source boundary than the center of the actual legacy crop.
  if (c.w || next.w) {
    const a = normalizedBox(project, c);
    const b = normalizedBox(project, next);
    const mix = (name) => a[name] + (b[name] - a[name]) * k;
    const w = mix('w'),
      h = mix('h');
    return { ...c, index, x: mix('x'), y: mix('y'), w, h, z: boxScale(w, h) };
  }
  return {
    ...c,
    index,
    x: c.x + k * (next.x - c.x),
    y: c.y + k * (next.y - c.y),
    z: c.z + k * (next.z - c.z),
  };
}
// Match the crop to the actual output panel, never stretch the UI or sample beyond edges.
export function focusRect(view, width, height, panelAspect = 1.85) {
  const w = view.w ? width * view.w : Math.min(width / view.z, height * panelAspect);
  const h = view.h ? height * view.h : w / panelAspect;
  return {
    x: clamp(view.x * width - w / 2, 0, Math.max(0, width - w)),
    y: clamp(view.y * height - h / 2, 0, Math.max(0, height - h)),
    w,
    h,
  };
}
export const panelRatio = 1.85;
export function composition(project) {
  const hasTitle = Boolean(project.title.trim());
  const hasNotes = project.captions && project.cues.some((c) => c.text.trim());
  const top = hasTitle ? 185 : 104,
    bottom = hasNotes ? 951 : 1118;
  return { hasTitle, hasNotes, top, bottom };
}
export function visibleRegion(project, view, layout = project.layout) {
  const { width, height } = project.source;
  const region = focusRect(view, width, height, panelRatio);
  if (view.w || layout !== 'detail') return region;
  const { top, bottom } = composition(project);
  const h = Math.min(height, (region.w * (bottom - top)) / 648);
  return { ...region, y: clamp(view.y * height - h / 2, 0, height - h), h };
}
export function normalizedBox(project, view) {
  const { width, height } = project.source;
  const r = visibleRegion(project, view);
  return {
    x: (r.x + r.w / 2) / width,
    y: (r.y + r.h / 2) / height,
    w: r.w / width,
    h: r.h / height,
  };
}
export function contain(sourceW, sourceH, slot) {
  const scale = Math.min(slot.w / sourceW, slot.h / sourceH),
    w = sourceW * scale,
    h = sourceH * scale;
  return { x: slot.x + (slot.w - w) / 2, y: slot.y + (slot.h - h) / 2, w, h };
}
export function setTarget(c, ux, uy) {
  const rx = (c.w || 0) / 2,
    ry = (c.h || 0) / 2;
  c.x = round(clamp(ux, rx, 1 - rx), 8);
  c.y = round(clamp(uy, ry, 1 - ry), 8);
}
export function canAddCue(p, time) {
  const t = round(time);
  return (
    p.cues.length < MAX_CUES &&
    t >= 0 &&
    t <= p.source.duration - 0.04 &&
    !p.cues.some((c) => Math.abs(c.t - t) < MIN_GAP - 0.0001)
  );
}
// The earliest available instant after each cue is enough to test the gap.
export function hasStepRoom(p) {
  if (p.cues.length >= MAX_CUES) return false;
  return p.cues.some((c, i) => {
    const next = p.cues[i + 1];
    const time = round(c.t + MIN_GAP);
    return time <= p.source.duration - 0.04 && (!next || next.t - time >= MIN_GAP - 0.0001);
  });
}
export function addCue(p, t, point) {
  if (!canAddCue(p, t)) return -1;
  t = round(t);
  const j = activeIndex(p.cues, t);
  const prev = p.cues[j];
  const c = cue(t, prev.x, prev.y, prev.z);
  if (prev.w) Object.assign(c, { w: prev.w, h: prev.h });
  if (point) setTarget(c, point.x, point.y);
  delete prev.unframed;
  p.cues.splice(j + 1, 0, c);
  if (prev.still >= t) delete prev.still;
  return j + 1;
}
export function deleteCue(p, j) {
  if (p.cues.length === 1 || j < 0 || j >= p.cues.length) return false;
  p.cues.splice(j, 1);
  // The video must start at zero. Keep the first surviving action's
  // screenshot when deleting the step in front of it.
  if (j === 0) p.cues[0].still ??= p.cues[0].t;
  p.cues[0].t = 0;
  return true;
}
export function adjustTime(p, i, t, original = p) {
  if (i < 1 || !Number.isFinite(t) || i >= p.cues.length) return false;
  const lo = p.cues[i - 1].t + MIN_GAP,
    hi = p.cues[i + 1] ? p.cues[i + 1].t - MIN_GAP : p.source.duration - 0.04;
  if (t < lo - 0.0001 || t > hi + 0.0001) return false;
  p.cues[i].t = round(t);
  // A moved cut must not borrow a pinned screenshot from its neighbor.
  // Derive every drag update from the original pins. Crossing a pin and
  // dragging back before release must leave it intact.
  for (const j of [i - 1, i]) {
    const pin = original.cues[j].still;
    if (pin >= p.cues[j].t && pin < (p.cues[j + 1]?.t ?? p.source.duration)) p.cues[j].still = pin;
    else delete p.cues[j].still;
  }
  return true;
}
export function lessonSteps(p) {
  return p.cues.flatMap((c, index) => {
    const from = Math.max(p.start, c.t);
    const to = Math.min(p.end, p.cues[index + 1]?.t ?? p.end);
    if (to <= from) return [];
    const time = c.still >= from && c.still < to ? c.still : from;
    return [{ index, from, to, time }];
  });
}
// A result frame is opt-in for personal recordings. A trimmed guide never
// includes an extra image from outside its final step.
export function lessonOutcome(p) {
  const { from, to } = lessonSteps(p).at(-1);
  return { from, to, result: true, time: p.outcome >= from && p.outcome < to ? p.outcome : null };
}
export function maskFrom(a, b) {
  const x = clamp(Math.min(a.x, b.x), 0, 1),
    y = clamp(Math.min(a.y, b.y), 0, 1);
  const w = clamp(Math.max(a.x, b.x), 0, 1) - x,
    h = clamp(Math.max(a.y, b.y), 0, 1) - y;
  if (w < 0.003 || h < 0.003) return null;
  return { x, y, w, h };
}
export const within = (v, lo, hi) =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const textOK = (s, max) => typeof s === 'string' && s.length <= max && !/[\u0000-\u001f]/.test(s);
function expect(truth) {
  if (!truth) throw Error('invalidProject');
}
// Allowlist data fields: an edit file never controls file paths, markup or network requests.
export function parseProject(json, meta) {
  if (typeof json !== 'string' || json.length > 200000) throw Error('invalidProject');
  let p;
  try {
    p = JSON.parse(json);
  } catch {
    throw Error('invalidProject');
  }
  expect(p && [1, 2].includes(p.version) && p.source && within(p.source.duration, 0.01, 1e7));
  if (
    p.source.width !== meta.width ||
    p.source.height !== meta.height ||
    Math.abs(p.source.duration - meta.duration) > 0.02
  )
    throw Error('wrongSource');
  expect(textOK(p.title, 60) && Object.hasOwn(themes, p.theme) && typeof p.theme === 'string');
  if (p.outcome !== undefined)
    expect(p.version === 2 && within(p.outcome, 0, meta.duration) && p.outcome < meta.duration);
  if (p.practiceFirst !== undefined)
    expect(p.version === 2 && typeof p.practiceFirst === 'boolean');
  expect(p.viewLabels === undefined || ['zh', 'en'].includes(p.viewLabels));
  expect(
    ['duo', 'detail', 'overview'].includes(p.layout) &&
      typeof p.smooth === 'boolean' &&
      typeof p.captions === 'boolean'
  );
  expect(within(p.start, 0, meta.duration) && within(p.end, p.start + 0.01, meta.duration + 0.001));
  expect(Array.isArray(p.cues) && p.cues.length > 0 && p.cues.length <= MAX_CUES);
  expect(Array.isArray(p.masks) && p.masks.length <= MAX_MASKS);
  const cues = p.cues.map((c, i) => {
    expect(c && textOK(c.text, 96) && within(c.x, 0, 1) && within(c.y, 0, 1));
    expect(!i ? c.t === 0 : within(c.t, p.cues[i - 1].t + MIN_GAP - 0.0001, meta.duration - 0.039));
    const result = cue(c.t, c.x, c.y, c.z, c.text);
    if (c.w !== undefined || c.h !== undefined) {
      expect(p.version === 2 && within(c.w, MIN_SIDE, 1) && within(c.h, MIN_SIDE, 1));
      expect(within(c.x, c.w / 2 - 1e-7, 1 - c.w / 2 + 1e-7));
      expect(within(c.y, c.h / 2 - 1e-7, 1 - c.h / 2 + 1e-7));
      expect(c.z === boxScale(c.w, c.h));
      Object.assign(result, { w: c.w, h: c.h });
    } else expect(within(c.z, 1.1, 9));
    if (
      c.unframed === true &&
      !c.w &&
      p.version === 2 &&
      p.cues.length === 1 &&
      p.layout === 'overview'
    )
      result.unframed = true;
    if (c.clue !== undefined) {
      expect(p.version === 2 && textOK(c.clue, 120));
      if (c.clue.trim()) result.clue = c.clue;
    }
    if (c.mistakes !== undefined) {
      expect(
        p.version === 2 &&
          !result.unframed &&
          Array.isArray(c.mistakes) &&
          c.mistakes.length > 0 &&
          c.mistakes.length <= MAX_MISTAKES
      );
      result.mistakes = c.mistakes.map((area) => {
        expect(
          area &&
            textOK(area.text, 120) &&
            !!area.text.trim() &&
            within(area.x, 0, 1) &&
            within(area.y, 0, 1) &&
            within(area.w, MIN_SIDE, 1 - area.x + 1e-7) &&
            within(area.h, MIN_SIDE, 1 - area.y + 1e-7)
        );
        const { x, y, w, h, text } = area;
        return { x, y, w, h, text };
      });
    }
    if (c.still !== undefined) {
      expect(
        p.version === 2 &&
          within(c.still, result.t, meta.duration) &&
          c.still < (p.cues[i + 1]?.t ?? meta.duration)
      );
      result.still = c.still;
    }
    return result;
  });
  const masks = p.masks.map((m) => {
    expect(
      m &&
        within(m.x, 0, 1) &&
        within(m.y, 0, 1) &&
        within(m.w, 0.00299, 1 - m.x + 0.000001) &&
        within(m.h, 0.00299, 1 - m.y + 0.000001)
    );
    return { x: m.x, y: m.y, w: m.w, h: m.h };
  });
  return {
    ...makeProject(meta),
    start: p.start,
    end: Math.min(meta.duration, p.end),
    title: p.title,
    ...(p.outcome !== undefined ? { outcome: p.outcome } : {}),
    ...(p.viewLabels ? { viewLabels: p.viewLabels } : {}),
    ...(p.practiceFirst ? { practiceFirst: true } : {}),
    theme: p.theme,
    layout: p.layout,
    smooth: p.smooth,
    captions: p.captions,
    cues,
    masks,
  };
}
// 1.0 used container timestamps even if the first frame was several seconds
// into the file. Migrate only a matching recording and re-validate all fields.
// Reject an impossible edit instead of silently dropping or merging captions.
export function restoreProject(json, meta, fileIdentity) {
  if (typeof json !== 'string' || json.length > 200000) throw Error('invalidProject');
  let info;
  try {
    info = JSON.parse(json);
  } catch {
    throw Error('invalidProject');
  }
  if (info?.identity && info.identity !== fileIdentity) throw Error('wrongSource');
  const oldDuration = meta.duration + meta.origin;
  const rebase =
    !!fileIdentity &&
    info?.identity === fileIdentity &&
    meta.origin > 0.02 &&
    Math.abs(info.source?.duration - meta.duration) > 0.02 &&
    Math.abs(info.source?.duration - oldDuration) < 0.001;
  if (!rebase) return { project: parseProject(json, meta), rebased: false };
  const project = parseProject(json, { ...meta, duration: round(oldDuration, 5) });
  project.source.duration = meta.duration;
  project.start = Math.max(0, round(project.start - meta.origin, 5));
  project.end = Math.min(meta.duration, round(project.end - meta.origin, 5));
  for (const c of project.cues.slice(1)) c.t = round(c.t - meta.origin);
  for (const c of project.cues) if (c.still !== undefined) c.still = round(c.still - meta.origin);
  if (project.outcome !== undefined) project.outcome = round(project.outcome - meta.origin);
  try {
    return { project: parseProject(JSON.stringify(project), meta), rebased: true };
  } catch {
    throw Error('timelineConflict');
  }
}
export function subtitles(p) {
  const ts = (t) => {
    const time = Math.round(Math.max(0, t) * 1000),
      pad = (n) => String(n).padStart(2, '0');
    return (
      pad(Math.floor(time / 3600000)) +
      ':' +
      pad(Math.floor(time / 60000) % 60) +
      ':' +
      pad(Math.floor(time / 1000) % 60) +
      ',' +
      String(time % 1000).padStart(3, '0')
    );
  };
  const lines = [];
  p.cues.forEach((c, i) => {
    const from = Math.max(p.start, c.t),
      to = Math.min(p.end, p.cues[i + 1]?.t ?? p.end);
    const body = c.text.trim().replace(/[<>]/g, (c) => (c === '<' ? '‹' : '›'));
    if (to > from && body)
      lines.push(
        [String(lines.length + 1), ts(from - p.start) + ' --> ' + ts(to - p.start), body].join(
          '\r\n'
        )
      );
  });
  return lines.join('\r\n\r\n') + (lines.length ? '\r\n' : '');
}
export class History {
  constructor(limit = 60) {
    this.limit = limit;
    this.undoStack = [];
    this.redoStack = [];
  }
  push(oldState, state) {
    if (JSON.stringify(oldState) === JSON.stringify(state)) return false;
    this.undoStack.push(oldState);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack.length = 0;
    return true;
  }
  undo(current) {
    if (!this.undoStack.length) return current;
    this.redoStack.push(current);
    return this.undoStack.pop();
  }
  redo(current) {
    if (!this.redoStack.length) return current;
    this.undoStack.push(current);
    return this.redoStack.pop();
  }
}
