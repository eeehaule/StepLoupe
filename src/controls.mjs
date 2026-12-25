// Local button/row detection, independent of DOM or pointer metadata. Look
// for regions with a flat interior reaching most of four straight edges.
// Labels and icons can create holes; gradient artwork is not a rectangle.
import { clamp } from './model.mjs';
import { fitBox } from './framing.mjs';
import { maskLayer } from './render.mjs';

export function controlsIn({ data, width, height }) {
  const count = width * height;
  const seen = new Uint8Array(count),
    queue = new Int32Array(count);
  const rects = [];
  const min = Math.max(8, Math.round(Math.min(width, height) * 0.014));
  const maxArea = count * 0.22;
  const close = (a, b) => {
    return (
      Math.abs(data[a] - data[b]) <= 6 &&
      Math.abs(data[a + 1] - data[b + 1]) <= 6 &&
      Math.abs(data[a + 2] - data[b + 2]) <= 6
    );
  };
  let origin = 0,
    n = 0;
  function visit(i, j) {
    if (!seen[j] && close(origin * 4, j * 4) && close(i * 4, j * 4)) {
      seen[j] = 1;
      queue[n++] = j;
    }
  }
  for (let seed = 0; seed < count; seed++) {
    if (seen[seed]) continue;
    seen[seed] = 1;
    origin = queue[0] = seed;
    n = 1;
    let left = width,
      right = 0,
      top = height,
      bottom = 0;
    for (let head = 0; head < n; head++) {
      const i = queue[head],
        x = i % width,
        y = Math.floor(i / width);
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
      if (x) visit(i, i - 1);
      if (x < width - 1) visit(i, i + 1);
      if (y) visit(i, i - width);
      if (y < height - 1) visit(i, i + width);
    }
    const w = right - left + 1,
      h = bottom - top + 1,
      area = w * h;
    if (
      w < min ||
      h < min ||
      area > maxArea ||
      w > width * 0.87 ||
      h > height * 0.44 ||
      n < area * 0.23
    )
      continue;
    const xs = new Uint8Array(w),
      ys = new Uint8Array(h);
    const tol = Math.min(3, Math.floor(Math.min(w, h) * 0.12));
    let l = 0,
      r = 0,
      t = 0,
      b = 0;
    for (let k = 0; k < n; k++) {
      const x = (queue[k] % width) - left,
        y = Math.floor(queue[k] / width) - top;
      if (x <= tol && !(ys[y] & 1)) {
        l++;
        ys[y] |= 1;
      }
      if (x >= w - 1 - tol && !(ys[y] & 2)) {
        r++;
        ys[y] |= 2;
      }
      if (y <= tol && !(xs[x] & 1)) {
        t++;
        xs[x] |= 1;
      }
      if (y >= h - 1 - tol && !(xs[x] & 2)) {
        b++;
        xs[x] |= 2;
      }
    }
    const straight = Math.min(l / h, r / h, t / w, b / w);
    if (straight < 0.43) continue;
    // A settings row often has a checkbox and its label on one end. Keep
    // the entire label, not hundreds of pixels of unused row background.
    let x0 = left,
      x1 = right;
    if (w > width * 0.36 && w > h * 3 && n / area > 0.65) {
      const pad = Math.max(2, Math.floor(h * 0.11));
      let inkLeft = right,
        inkRight = left;
      const clusters = [];
      for (let x = left + pad; x <= right - pad; x++) {
        let ink = 0;
        for (let y = top + pad; y <= bottom - pad; y++) {
          const i = (y * width + x) * 4;
          if (
            Math.abs(data[i] - data[seed * 4]) +
              Math.abs(data[i + 1] - data[seed * 4 + 1]) +
              Math.abs(data[i + 2] - data[seed * 4 + 2]) >
            100
          )
            ink++;
        }
        if (ink >= 2) {
          const last = clusters.at(-1);
          if (!last || x - last.end > Math.max(5, h * 0.48)) clusters.push({ start: x, end: x });
          else last.end = x;
          inkLeft = Math.min(inkLeft, x);
          inkRight = Math.max(inkRight, x);
        }
      }
      // A shared background can be a row of independent choices. Never
      // make a whole group correct just because one tab was clicked.
      const labels = clusters.filter((c) => c.end - c.start >= Math.max(3, h * 0.26));
      if (labels.length >= 2 && inkRight - inkLeft > width * 0.28) {
        for (const [j, c] of labels.entries()) {
          const before = labels[j - 1],
            after = labels[j + 1];
          const l = Math.max(
            left,
            c.start - Math.min(h * 0.36, before ? (c.start - before.end) * 0.32 : h)
          );
          const r = Math.min(
            right,
            c.end + Math.min(h * 0.36, after ? (after.start - c.end) * 0.32 : h)
          );
          rects.push({
            x: l / width,
            y: (top + pad) / height,
            w: (r - l + 1) / width,
            h: (h - 2 * pad) / height,
            straight,
            fill: n / area,
          });
        }
        continue;
      }
      if (inkRight - inkLeft > h && inkRight - inkLeft < 0.75 * w) {
        x0 = Math.max(left, inkLeft - pad * 2);
        x1 = Math.min(right, inkRight + pad * 2);
      }
    }
    rects.push({
      x: x0 / width,
      y: top / height,
      w: (x1 - x0 + 1) / width,
      h: h / height,
      straight,
      fill: n / area,
    });
  }
  // An outlined middle card can merge into the surrounding background.
  // Neighboring controls provide a size hypothesis, never proof. Require
  // actual contrast along all four edges before offering that target.
  const cards = rects.filter((r) => r.w >= 0.05 && r.h >= 0.045 && r.straight >= 0.76);
  for (const a of cards) {
    for (const b of cards) {
      const pitch = (b.y - a.y) / 2;
      if (
        pitch < a.h ||
        pitch > 1.5 * a.h ||
        Math.abs(a.h - b.h) > a.h * 0.08 ||
        Math.abs(a.w - b.w) > a.w * 0.06 ||
        Math.abs(a.x - b.x) > 0.008
      )
        continue;
      const r = { x: (a.x + b.x) / 2, y: a.y + pitch, w: (a.w + b.w) / 2, h: (a.h + b.h) / 2 };
      if (
        rects.some(
          (c) =>
            Math.abs(c.x - r.x) < 0.01 &&
            Math.abs(c.y - r.y) < 0.012 &&
            Math.abs(c.w - r.w) < 0.012 &&
            Math.abs(c.h - r.h) < 0.012
        )
      )
        continue;
      const x = Math.round(r.x * width),
        y = Math.round(r.y * height);
      const w = Math.round(r.w * width),
        h = Math.round(r.h * height);
      if (x < 6 || y < 6 || x + w >= width - 6 || y + h >= height - 6) continue;
      function edge(from, length, step, across) {
        let best = 0;
        for (let offset = -4; offset <= 4; offset++) {
          let hits = 0;
          for (let i = 0; i < length; i++) {
            const left = (from + i * step + offset * across) * 4,
              right = left + 8 * across;
            const d =
              Math.abs(data[left] - data[right]) +
              Math.abs(data[left + 1] - data[right + 1]) +
              Math.abs(data[left + 2] - data[right + 2]);
            if (d >= 24) hits++;
          }
          best = Math.max(best, hits / length);
        }
        return best;
      }
      const start = y * width + x;
      const straight = Math.min(
        edge(start, h, width, 1),
        edge(start + w, h, width, 1),
        edge(start, w, 1, width),
        edge(start + h * width, w, 1, width)
      );
      if (straight >= 0.7) rects.push({ ...r, straight, fill: 0 });
    }
  }
  return rects.sort((a, b) => a.w * a.h - b.w * b.h);
}
export function controlAt(rects, point, strict = false) {
  const inside = (r) =>
    point.x >= r.x - 0.005 &&
    point.y >= r.y - 0.012 &&
    point.x <= r.x + r.w + 0.005 &&
    point.y <= r.y + r.h + 0.012;
  const candidates = rects.filter(
    (r) => inside(r) && r.straight >= 0.56 && r.h <= 0.32 && r.w <= 0.74
  );
  // Favor the complete control over a knob, glyph or checkmark inside it.
  return (
    candidates.find((r) => r.w >= 0.055 && r.h >= 0.035 && r.straight >= 0.7) ||
    (!strict ? candidates.find((r) => r.w >= 0.028 && r.h >= 0.026) : undefined)
  );
}

export function frameControl(project, cue, rect) {
  const { width, height } = project.source;
  const padding = clamp(
    Math.min(rect.w * width, rect.h * height) * 0.14,
    Math.min(width, height) * 0.008,
    Math.min(width, height) * 0.025
  );
  const dx = padding / width,
    dy = padding / height;
  return fitBox(
    project,
    cue,
    { x: Math.max(0, rect.x - dx), y: Math.max(0, rect.y - dy) },
    { x: Math.min(1, rect.x + rect.w + dx), y: Math.min(1, rect.y + rect.h + dy) }
  );
}

// Scan only a small frame, after applying the same fixed masks. This is
// also the resolution of the stills used by Find steps.
export function findControls(image, project) {
  const { width: w, height: h } = project.source;
  const s = Math.min(1, 896 / Math.max(w, h));
  const canvas = document.createElement('canvas');
  const width = (canvas.width = Math.max(1, Math.round(w * s)));
  const height = (canvas.height = Math.max(1, Math.round(h * s)));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  if (project.masks?.length) maskLayer(ctx, { source: { width, height }, masks: project.masks });
  const data = ctx.getImageData(0, 0, width, height);
  canvas.width = 1;
  return controlsIn(data);
}
