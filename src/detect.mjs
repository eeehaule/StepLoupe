import { cue, clamp, round } from './model.mjs';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const chroma = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);

function aligned(a, b, extent, size) {
  // Variable-width labels in a sidebar can share an edge.
  return (
    Math.min(
      Math.abs(a[extent] - b[extent]),
      Math.abs(a[extent] + a[size] - b[extent] - b[size])
    ) <= 4
  );
}
// Look for two common causes of scattered changes before choosing the largest
// response. A selection can update a large toolbar far from the actual control.
function selection(groups, width, height) {
  const controls = groups.filter((g) => g.count >= 12 && g.density > 0.18 && Math.abs(g.gain) > 44);
  const boxes = controls.filter(
    (g) =>
      g.density > 0.22 && g.w <= 20 && g.h <= 20 && Math.max(g.w, g.h) <= 2 * Math.min(g.w, g.h)
  );
  // Repeated checkboxes changing together, with a select-all box above the rows.
  if (boxes.length >= 3) {
    for (const first of boxes.sort((a, b) => a.y - b.y)) {
      const column = boxes.filter(
        (g) =>
          Math.abs(first.x - g.x) * width < 4 &&
          Math.abs(first.gain - g.gain) < 48 &&
          Math.min(g.count, first.count) / Math.max(g.count, first.count) > 0.5 &&
          Math.abs(g.w - first.w) <= 4
      );
      if (column.length >= 3 && (column.at(-1).y - first.y) * height > first.h * 3) return first;
    }
  }
  // A row of tabs (or a vertical rail) exchanging active and inactive styles.
  // Require a matching loss of color, rather than a lone bright notification.
  return controls.find(
    (a) =>
      a.gain > 0 &&
      controls.some(
        (b) =>
          b.gain < 0 &&
          Math.min(a.count, b.count) / Math.max(a.count, b.count) > 0.55 &&
          Math.min(a.w, b.w) / Math.max(a.w, b.w) >= 0.6 &&
          Math.min(a.h, b.h) / Math.max(a.h, b.h) >= 0.6 &&
          (aligned(a, b, 'left', 'w') || aligned(a, b, 'top', 'h'))
      )
  );
}

// Find compact clusters of changed pixels. Whole-window changes (scrolling,
// scene cuts) and single-pixel compression noise are poor evidence of attention.
export function analyzeChange(previous, current, width, height) {
  const cell = 4,
    nx = Math.ceil(width / cell),
    ny = Math.ceil(height / cell);
  const pixels = new Uint8Array(nx * ny);
  const gains = new Int16Array(nx * ny);
  const coverage = new Uint32Array(8 * 6);
  let total = 0;
  for (let y = 0, i = 0; y < height; y++) {
    const row = (y >> 2) * nx;
    for (let x = 0; x < width; x++, i += 4) {
      const dr = Math.abs(previous[i] - current[i]);
      const dg = Math.abs(previous[i + 1] - current[i + 1]);
      const db = Math.abs(previous[i + 2] - current[i + 2]);
      if (dr + dg + db > 93 && Math.max(dr, dg, db) > 38) {
        const pos = row + (x >> 2);
        pixels[pos]++;
        gains[pos] +=
          chroma(current[i], current[i + 1], current[i + 2]) -
          chroma(previous[i], previous[i + 1], previous[i + 2]);
        total++;
        coverage[Math.floor((y * 6) / height) * 8 + Math.floor((x * 8) / width)]++;
      }
    }
  }
  if (total < 5 || total > width * height * 0.14) return null;
  // A sparse page scroll can change relatively few pixels but many distant tiles.
  const tiles = coverage.filter((v) => v >= Math.max(5, (width * height) / 9500)).length;
  if (tiles > 20) return null;
  const groups = [];
  for (let start = 0; start < pixels.length; start++) {
    if (!pixels[start]) continue;
    const stack = [start];
    let count = 0,
      gain = 0,
      xSum = 0,
      ySum = 0,
      x1 = nx,
      y1 = ny,
      x2 = 0,
      y2 = 0;
    while (stack.length) {
      const pos = stack.pop(),
        n = pixels[pos];
      if (!n) continue;
      pixels[pos] = 0;
      const x = pos % nx,
        y = Math.floor(pos / nx);
      count += n;
      gain += gains[pos];
      xSum += n * x;
      ySum += n * y;
      x1 = Math.min(x1, x);
      x2 = Math.max(x2, x);
      y1 = Math.min(y1, y);
      y2 = Math.max(y2, y);
      for (let a = Math.max(y - 1, 0); a <= Math.min(y + 1, ny - 1); a++) {
        for (let b = Math.max(x - 1, 0); b <= Math.min(x + 1, nx - 1); b++) {
          const j = a * nx + b;
          if (pixels[j]) stack.push(j);
        }
      }
    }
    if (count < 5 || x2 - x1 > nx * 0.36 || y2 - y1 > ny * 0.4) continue;
    const x = clamp(((xSum / count + 0.5) * cell) / width, 0, 1),
      y = clamp(((ySum / count + 0.5) * cell) / height, 0, 1);
    const density = count / (cell * cell * (x2 - x1 + 1) * (y2 - y1 + 1));
    groups.push({
      x,
      y,
      count,
      density,
      gain: gain / count,
      left: x1 * cell,
      top: y1 * cell,
      w: (x2 - x1 + 1) * cell,
      h: (y2 - y1 + 1) * cell,
      score: Math.sqrt(count) * (0.5 + density),
    });
  }
  if (!groups.length || groups.length > 32) return null;
  groups.sort((a, b) => b.score - a.score);
  const point = pick(groups, width, height, tiles);
  // Keep small summaries, never the frames. A persistent animation may be
  // covering a weaker but more useful signal elsewhere in the same sample.
  return point && { ...point, regions: { groups, width, height, tiles } };
}
function pick(groups, width, height, tiles) {
  if (!groups.length) return null;
  const choice = selection(groups, width, height);
  if (choice) return { x: choice.x, y: choice.y, score: choice.score, kind: 'selection' };
  if (tiles > 12) return null;
  const a = groups[0],
    b = groups[1];
  // For a moving pointer both the old and the new position can change.
  if (b && b.score > a.score * 0.64 && Math.hypot(a.x - b.x, a.y - b.y) < 0.23) {
    const sum = a.score + b.score;
    return {
      x: (a.x * a.score + b.x * b.score) / sum,
      y: (a.y * a.score + b.y * b.score) / sum,
      score: sum,
    };
  }
  return { x: a.x, y: a.y, score: a.score };
}

// Mark regions that animate over many samples. Adjacent bins overlap so a
// spinner straddling a bin boundary is still recognized. Thin one-dimensional
// tracks also cover progress bars whose moving edge never stays in one cell.
function regionTimelines(points) {
  const bins = new Map();
  function record(key, t, g) {
    if (!bins.has(key)) bins.set(key, []);
    const list = bins.get(key);
    if (list.at(-1)?.t !== t) list.push({ t, groups: [] });
    list.at(-1).groups.push(g);
  }
  for (const p of points) {
    for (const g of p.regions?.groups || []) {
      const x = Math.floor(g.x * 24),
        y = Math.floor(g.y * 14);
      for (let i = x; i <= x + 1; i++) {
        for (let j = y; j <= y + 1; j++) record(i * 16 + j, p.t, g);
      }
      if (g.h <= 16) record('row' + Math.round(g.y * 60), p.t, g);
      if (g.w <= 16) record('col' + Math.round(g.x * 96), p.t, g);
      // Scene changes can hide some flashes of a thin text caret. Preserve
      // the geometry so missed samples need not break its cadence.
      if (g.w <= 8 && g.h >= 1.5 * g.w && g.h <= 24 && Math.abs(g.gain) < 28)
        record(['caret', g.left, g.top, g.w, g.h].join('-'), p.t, g);
    }
  }
  return bins;
}

// A steady cadence can reveal an idle indicator. A slower color change may
// be a user toggling a control, so keep it available for review.
function periodic(list, first, end, step) {
  const span = list[end - 1].t - list[first].t;
  if (end - first < 4 || span < 1.4) return false;
  const mean = span / (end - first - 1),
    tolerance = Math.min(0.15, step + 0.005);
  for (let i = first; i < end; i++) {
    if (mean >= 0.25 && list[i].groups.some((g) => Math.abs(g.gain) >= 32)) return false;
    if (i > first && Math.abs(list[i].t - list[i - 1].t - mean) > tolerance) return false;
  }
  return true;
}
function backgroundGroups(points, step) {
  const ignore = new Set();
  for (const [key, list] of regionTimelines(points)) {
    if (typeof key === 'string' && key.startsWith('caret-')) {
      const span = list.at(-1).t - list[0].t;
      if (list.length >= 6 && span >= 2 && span / (list.length - 1) < 1.1)
        for (const { groups } of list) for (const g of groups) ignore.add(g);
      continue;
    }
    const isArea = typeof key === 'number';
    const allowedGap = Math.max(isArea ? 1.25 : 0.75, 4 * step);
    let first = 0;
    for (let i = 1; i <= list.length; i++) {
      if (i < list.length && list[i].t - list[i - 1].t <= allowedGap) continue;
      const span = list[i - 1].t - list[first].t,
        count = i - first;
      const busy = count >= 10 && span >= 2.25 && (count - 1) * step >= span * 0.72;
      if (busy || (isArea && periodic(list, first, i, step))) {
        for (let k = first; k < i; k++) {
          for (const g of list[k].groups) {
            // A real control elsewhere in this row or column should survive.
            if (
              !isArea &&
              ![list[k - 1], list[k + 1]].some((f) =>
                f?.groups.some((other) => distance(g, other) < 0.06)
              )
            )
              continue;
            ignore.add(g);
          }
        }
      }
      first = i;
    }
  }
  return ignore;
}
function withoutBackground(points, step) {
  const ignore = backgroundGroups(points, step);
  if (!ignore.size) return points;
  return points
    .map((p) => {
      if (!p.regions) return p;
      const { groups, width, height, tiles } = p.regions;
      const background = groups.filter((g) => ignore.has(g));
      if (!background.length) return p;
      // A scrolling pane can break up into separate lines of text. Include
      // adjacent, overlapping fragments rather than selecting a stray glyph.
      const kept = groups.filter(
        (g) =>
          !ignore.has(g) &&
          !background.some(
            (b) =>
              Math.max(g.left, b.left) < Math.min(g.left + g.w, b.left + b.w) &&
              Math.max(g.top, b.top) - Math.min(g.top + g.h, b.top + b.h) <= 12
          )
      );
      const point = pick(kept, width, height, tiles);
      return point && { ...point, t: p.t };
    })
    .filter(Boolean);
}

// An isolated blinking caret or spinner can keep changing at exactly the same
// spot without any interaction. Discard repetitions, not the whole timeline.
function filterBlinks(points, step) {
  const omit = new Set();
  for (let i = 0; i < points.length - 2; i++) {
    const a = points[i],
      b = points[i + 1],
      c = points[i + 2];
    const interval = b.t - a.t;
    if (
      a.kind ||
      b.kind ||
      c.kind ||
      Math.max(a.score, b.score, c.score) > 12 ||
      interval < 0.24 ||
      interval > 1.1 ||
      Math.abs(c.t - b.t - interval) > Math.max(step, 0.08) + 0.001
    )
      continue;
    if (
      distance(a, b) < 0.016 &&
      distance(a, c) < 0.016 &&
      Math.max(a.score, b.score, c.score) < Math.min(a.score, b.score, c.score) * 1.6
    ) {
      omit.add(a);
      omit.add(b);
      omit.add(c);
    }
  }
  return points.filter((p) => !omit.has(p));
}

function landing(burst) {
  // A large jump to a bright second region just as the pointer slows down
  // often means a panel has changed in response to the action. Preserve the
  // last small movement before that jump, even in a low-frame-rate sample.
  for (let i = 3; i < burst.length; i++) {
    const here = burst[i],
      prior = burst[i - 1],
      earlier = burst[i - 2];
    const jump = distance(here, prior),
      speed = distance(earlier, prior);
    // A pointer accelerating along the same track is still in flight.
    const dot =
      (here.x - prior.x) * (prior.x - earlier.x) + (here.y - prior.y) * (prior.y - earlier.y);
    if (distance(burst[0], prior) < 0.075 || here.score < prior.score * 1.35) continue;
    const displaced =
      jump > Math.max(0.12, speed * 2.5) &&
      speed < 0.075 &&
      (here.score > 10 || jump > 0.2) &&
      (jump > 0.35 || dot < 0.75 * jump * speed);
    const returns = burst.slice(i + 1).findLast((point) => distance(point, prior) < 0.065);
    if (displaced || (returns && here.score > 10 && here.score > prior.score * 2.4))
      return returns ? { ...returns, t: prior.t } : prior;
  }
  return burst.at(-1);
}

export function proposeCues(changes, start, end, step, evidence = null) {
  const points = filterBlinks(withoutBackground(changes.filter(Boolean), step), step);
  if (!points.length) return [];
  const pauses = [],
    maxGap = Math.max(0.32, step * 1.75);
  let burst = [];
  for (let i = 0; i < points.length; i++) {
    const item = points[i];
    burst.push(item);
    const next = points[i + 1];
    const gap = (next?.t ?? end) - item.t;
    const shortStop =
      gap > step * 1.6 &&
      burst.length >= 3 &&
      distance(burst[0], item) > 0.065 &&
      distance(item, burst.at(-2)) < 0.09;
    if (gap < maxGap && next && !shortStop) continue;
    // A continuously updating pane, ticker or progress bar has no distinct
    // landing. Measure both time and samples so sparse sampling on long
    // recordings does not reject a pair of genuine changes.
    const duration = item.t - burst[0].t;
    const continuous =
      burst.length >= 8 &&
      (duration > 2.5 || (duration >= 1 && burst.every((p) => distance(p, item) < 0.1)));
    // A lone low-contrast trip with no follow-up could just be a hover.
    const travelOnly =
      points.length === burst.length &&
      burst.length >= 4 &&
      burst.every((p) => !p.kind && p.score < 12);
    if (continuous || travelOnly || (burst.length === 1 && item.score < 3.2)) {
      burst = [];
      continue;
    }
    // Use the landing point. Mid-flight motion and secondary UI effects can
    // change many more pixels than a pointer coming to rest.
    const point = landing(burst);
    const motion = burst.length >= 3 && burst.some((p) => distance(p, point) > 0.05);
    const target = {
      ...point,
      arrival: point.t,
      motion,
      impact: Math.log1p(point.score) + Math.min(gap, 1) + (motion || point.kind ? 1 : 0),
    };
    const last = pauses.at(-1);
    if (last && (distance(target, last) < 0.035 || target.t - last.arrival < 0.78)) {
      // The highlight or confirmation comes AFTER arrival. Preserve arrival
      // so a later pulse cannot push the camera past an earlier action.
      if (distance(target, last) < 0.135) {
        if (target.kind || target.motion || !last.motion) {
          last.x = target.x;
          last.y = target.y;
        }
        last.impact = Math.max(last.impact, target.impact);
        last.t = target.t;
        last.motion ||= target.motion;
        last.kind ||= target.kind;
      } else if (!last.motion && target.impact > last.impact) Object.assign(last, target);
    } else pauses.push(target);
    burst = [];
  }
  // Keep the review list bounded. A separate minimum dwell time below
  // enforces pacing even when a short recording has many real actions.
  const limit = 24;
  const strong = pauses
    .sort((a, b) => b.impact - a.impact)
    .slice(0, limit)
    .sort((a, b) => a.t - b.t);
  const cues = [];
  let previousArrival = start;
  for (const item of strong) {
    if (cues.length && distance(item, cues.at(-1)) < 0.035) continue;
    // Leave time for the preceding action before starting another pan.
    const lead = clamp((item.arrival - previousArrival - 0.7) * 0.74, 0.2, 0.76);
    const t = cues.length ? Math.max(start, round(item.arrival - lead)) : 0;
    if (t > end - 0.2 || t - (cues.at(-1)?.t ?? -2) < 0.72) continue;
    cues.push(cue(t, round(item.x, 5), round(item.y, 5), 3.5));
    previousArrival = item.arrival;
    evidence?.push({ at: item.arrival, kind: item.kind || (item.motion ? 'pause' : 'change') });
  }
  return cues;
}
