// Coordinates are fractions of the displayed source. Times are seconds in the original clip.
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const round = (n, places = 3) => Number(n.toFixed(places));
export const MAX_CUES = 120;
export const MAX_MASKS = 24;
export const MIN_GAP = 0.1;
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
    version: 1,
    source: { width, height, duration: round(duration, 5) },
    start: 0,
    end: round(duration, 5),
    title: sampleCopy?.[0] || '',
    ...(sampleCopy && sampleLanguage ? { viewLabels: sampleLanguage } : {}),
    layout: 'duo',
    theme: 'night',
    smooth: true,
    captions: true,
    masks: [],
    cues: sampleCopy
      ? [
          cue(0, 0.104, 0.477, 4.8, sampleCopy[1]),
          cue(3.32, 0.884, 0.478, 4.5, sampleCopy[2]),
          cue(6.25, 0.9125, 0.06, 6.7, sampleCopy[3]),
        ]
      : [cue()],
  };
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
  const w = Math.min(width / view.z, height * panelAspect);
  const h = w / panelAspect;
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
  if (layout !== 'detail') return region;
  const { top, bottom } = composition(project);
  const h = Math.min(height, (region.w * (bottom - top)) / 648);
  return { ...region, y: clamp(view.y * height - h / 2, 0, height - h), h };
}
export function contain(sourceW, sourceH, slot) {
  const scale = Math.min(slot.w / sourceW, slot.h / sourceH),
    w = sourceW * scale,
    h = sourceH * scale;
  return { x: slot.x + (slot.w - w) / 2, y: slot.y + (slot.h - h) / 2, w, h };
}
export function setTarget(c, ux, uy) {
  c.x = round(clamp(ux, 0, 1), 6);
  c.y = round(clamp(uy, 0, 1), 6);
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
  if (point) setTarget(c, point.x, point.y);
  p.cues.splice(j + 1, 0, c);
  return j + 1;
}
export function deleteCue(p, j) {
  if (p.cues.length === 1 || j < 0 || j >= p.cues.length) return false;
  p.cues.splice(j, 1);
  p.cues[0].t = 0;
  return true;
}
export function adjustTime(p, i, t) {
  if (i < 1 || !Number.isFinite(t) || i >= p.cues.length) return false;
  const lo = p.cues[i - 1].t + MIN_GAP,
    hi = p.cues[i + 1] ? p.cues[i + 1].t - MIN_GAP : p.source.duration - 0.04;
  if (t < lo - 0.0001 || t > hi + 0.0001) return false;
  p.cues[i].t = round(t);
  return true;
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
  expect(p && p.version === 1 && p.source && within(p.source.duration, 0.01, 1e7));
  if (
    p.source.width !== meta.width ||
    p.source.height !== meta.height ||
    Math.abs(p.source.duration - meta.duration) > 0.02
  )
    throw Error('wrongSource');
  expect(textOK(p.title, 60) && Object.hasOwn(themes, p.theme) && typeof p.theme === 'string');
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
    expect(
      c && textOK(c.text, 96) && within(c.z, 1.1, 9) && within(c.x, 0, 1) && within(c.y, 0, 1)
    );
    expect(!i ? c.t === 0 : within(c.t, p.cues[i - 1].t + MIN_GAP - 0.0001, meta.duration - 0.039));
    return cue(c.t, c.x, c.y, c.z, c.text);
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
    ...(p.viewLabels ? { viewLabels: p.viewLabels } : {}),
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
