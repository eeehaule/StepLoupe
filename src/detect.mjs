import { cue, clamp, round } from './model.mjs';

// Find compact clusters of changed pixels. Whole-window changes (scrolling,
// scene cuts) and single-pixel compression noise are poor evidence of attention.
export function analyzeChange(previous, current, width, height) {
  const cell = 4,
    nx = Math.ceil(width / cell),
    ny = Math.ceil(height / cell);
  const pixels = new Uint8Array(nx * ny);
  const coverage = new Uint32Array(8 * 6);
  let total = 0;
  for (let y = 0, i = 0; y < height; y++) {
    const row = (y >> 2) * nx;
    for (let x = 0; x < width; x++, i += 4) {
      const dr = Math.abs(previous[i] - current[i]);
      const dg = Math.abs(previous[i + 1] - current[i + 1]);
      const db = Math.abs(previous[i + 2] - current[i + 2]);
      if (dr + dg + db > 93 && Math.max(dr, dg, db) > 38) {
        pixels[row + (x >> 2)]++;
        total++;
        coverage[Math.floor((y * 6) / height) * 8 + Math.floor((x * 8) / width)]++;
      }
    }
  }
  if (total < 5 || total > width * height * 0.14) return null;
  // A sparse page scroll can change relatively few pixels but many distant tiles.
  if (coverage.filter((v) => v >= Math.max(5, (width * height) / 9500)).length > 12) return null;
  const groups = [];
  for (let start = 0; start < pixels.length; start++) {
    if (!pixels[start]) continue;
    const stack = [start];
    let count = 0,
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
    groups.push({ x, y, count, score: Math.sqrt(count) * (0.5 + density) });
  }
  if (!groups.length || groups.length > 32) return null;
  groups.sort((a, b) => b.score - a.score);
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

export function proposeCues(changes, start, end, step) {
  const points = changes.filter(Boolean);
  if (!points.length) return [];
  const pauses = [],
    maxGap = Math.max(0.32, step * 1.85);
  let burst = [];
  for (let i = 0; i < points.length; i++) {
    const item = points[i];
    burst.push(item);
    const next = points[i + 1];
    const gap = (next?.t ?? end) - item.t;
    if (gap < maxGap && next) continue;
    if (burst.length === 1 && item.score < 3.2) {
      burst = [];
      continue;
    }
    const tail = burst.filter((m) => item.t - m.t <= Math.max(0.42, step * 1.5));
    let best = tail.reduce((a, b) => (a.score > b.score ? a : b));
    if (Math.hypot(best.x - item.x, best.y - item.y) > 0.18) best = item;
    const target = { ...best, t: item.t, impact: Math.log1p(best.score) + Math.min(gap, 1) };
    const last = pauses.at(-1);
    if (
      last &&
      (Math.hypot(target.x - last.x, target.y - last.y) < 0.135 || target.t - last.t < 0.94)
    ) {
      if (target.impact >= last.impact - 0.65) Object.assign(last, target);
    } else pauses.push(target);
    burst = [];
  }
  const limit = Math.max(1, Math.min(24, Math.ceil((end - start) / 1.6)));
  const strong = pauses
    .sort((a, b) => b.impact - a.impact)
    .slice(0, limit)
    .sort((a, b) => a.t - b.t);
  const cues = [];
  for (const item of strong) {
    if (cues.length && Math.hypot(item.x - cues.at(-1).x, item.y - cues.at(-1).y) < 0.135) continue;
    const t = cues.length ? Math.max(start, round(item.t - 0.76)) : 0;
    if (t > end - 0.2 || t - (cues.at(-1)?.t ?? -2) < 0.72) continue;
    cues.push(cue(t, round(item.x, 5), round(item.y, 5), 3.5));
  }
  return cues;
}
