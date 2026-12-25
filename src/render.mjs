import { viewAt, visibleRegion, composition, contain, themes, clamp } from './model.mjs';
const W = 720,
  H = 1280;
const font = 'system-ui,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
function tile(ctx, x, y, w, h, r, fill, stroke, sw = 1) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = sw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
function setFont(ctx, size, weight = 650) {
  ctx.font = weight + ' ' + size + 'px ' + font;
}
const breaker =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;
function wrap(ctx, text, width) {
  const units = breaker ? Array.from(breaker.segment(text), (g) => g.segment) : Array.from(text);
  let line = '',
    out = [];
  for (const u of units) {
    if (line && ctx.measureText(line + u).width > width) {
      // Prefer a recent word boundary, but never rely on spaces for CJK text.
      const cut = line.lastIndexOf(' ');
      if (cut > line.length * 0.55 && u !== ' ') {
        out.push(line.slice(0, cut));
        line = line.slice(cut + 1);
      } else {
        out.push(line.trimEnd());
        line = '';
      }
    }
    if (line || u !== ' ') line += u;
  }
  if (line) out.push(line);
  return out;
}
const typeCache = new Map();
function fitText(ctx, value, x, y, maxWidth, maxHeight, largest, color, weight) {
  const text = value.trim();
  if (!text) return;
  const key = [text, maxWidth, maxHeight, largest, weight].join('|');
  let fit = typeCache.get(key);
  if (!fit) {
    let size = largest,
      lines;
    for (; size >= 12; size -= 1) {
      setFont(ctx, size, weight);
      lines = wrap(ctx, text, maxWidth);
      if (lines.length * size * 1.23 <= maxHeight) break;
    }
    fit = { size, lines };
    if (typeCache.size > 160) typeCache.clear();
    typeCache.set(key, fit);
  }
  setFont(ctx, fit.size, weight);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  fit.lines.forEach((l, i) =>
    ctx.fillText(l, x, y + (i - (fit.lines.length - 1) / 2) * fit.size * 1.23, maxWidth)
  );
}
function drawFrame(c, image, src, dst) {
  const sx = src.x,
    sy = src.y,
    sw = src.w,
    sh = src.h;
  if (typeof image.draw === 'function') image.draw(c, sx, sy, sw, sh, dst.x, dst.y, dst.w, dst.h);
  else c.drawImage(image, sx, sy, sw, sh, dst.x, dst.y, dst.w, dst.h);
}
function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
export function maskLayer(ctx, project) {
  const { width, height } = project.source;
  ctx.fillStyle = '#09141b';
  for (const m of project.masks) {
    const x = Math.floor(m.x * width) - 2,
      y = Math.floor(m.y * height) - 2;
    ctx.fillRect(
      x,
      y,
      Math.ceil((m.x + m.w) * width) - x + 2,
      Math.ceil((m.y + m.h) * height) - y + 2
    );
  }
}
// Scale the same composition for playback, snapshots, and encoding.
export function makeRenderer(canvas) {
  const c = canvas.getContext('2d', { alpha: false });
  let safe = null;
  return function render(image, project, t, opts = {}) {
    const { width, height } = project.source,
      scale = canvas.width / W;
    const full = { x: 0, y: 0, w: width, h: height },
      theme = themes[project.theme];
    const layout = opts.layout ?? project.layout;
    const v = viewAt(project, t, opts.interpolate !== false),
      focus = visibleRegion(project, v, layout);
    let source = image;
    if (project.masks.length) {
      if (!safe || safe.width !== width || safe.height !== height) safe = surface(width, height);
      const sc = safe.getContext('2d', { alpha: false });
      sc.fillStyle = '#09141b';
      sc.fillRect(0, 0, width, height);
      drawFrame(sc, image, full, full);
      maskLayer(sc, project);
      source = safe;
    } else if (safe) {
      safe.width = 1;
      safe = null;
    }
    c.save();
    c.scale(scale, scale);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = opts.quality || 'medium';
    const bg = c.createLinearGradient(0, H, W, 0);
    bg.addColorStop(0, theme.bg);
    bg.addColorStop(1, theme.end);
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    const { hasTitle, hasNotes, top, bottom } = composition(project);
    const labels = layout === 'duo' && project.viewLabels;
    if (hasTitle)
      fitText(c, project.title, 360, labels ? 73 : 108, 606, labels ? 100 : 115, 48, theme.fg, 750);
    const pad = 36,
      slotW = W - 2 * pad;
    const frame = (src, dst, border = 0) => {
      c.save();
      tile(c, dst.x - 2, dst.y - 2, dst.w + 4, dst.h + 4, 4, theme.fg + '11', theme.fg + '33', 2);
      drawFrame(c, source, src, dst);
      if (border) tile(c, dst.x - 2, dst.y - 2, dst.w + 4, dst.h + 4, 4, null, theme.edge, border);
      c.restore();
    };
    if (layout === 'duo') {
      const { overview, detail, gap } = stackFrames(
        width,
        height,
        focus,
        top,
        bottom,
        !project.cues.some((cue) => cue.w)
      );
      const s = overview.w / width;
      const r = {
        x: overview.x + focus.x * s,
        y: overview.y + focus.y * s,
        w: focus.w * s,
        h: focus.h * s,
      };
      frame(full, overview);
      const ax = r.x + r.w / 2,
        ay = r.y + r.h,
        bx = W * 0.5,
        by = detail.y;
      const between = labels ? detail.y - 44 : overview.y + overview.h + gap * 0.5;
      const bend = labels ? 5 : 15;
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(ax, between - bend);
      c.bezierCurveTo(ax, between + bend * 0.6, bx, between - bend * 0.6, bx, between + bend);
      c.lineTo(bx, by);
      c.strokeStyle = '#0b1627aa';
      c.lineWidth = 6;
      c.stroke();
      c.strokeStyle = theme.edge;
      c.lineWidth = 3;
      c.stroke();
      tile(c, r.x, r.y, r.w, r.h, 4, null, '#0b1627d9', 8);
      tile(c, r.x, r.y, r.w, r.h, 4, null, theme.edge, 5);
      c.fillStyle = theme.edge;
      c.beginPath();
      c.arc(ax, ay, 7, 0, 2 * Math.PI);
      c.fill();
      frame(focus, detail, 5);
      // The labels are an explicit export setting. Both stay outside the footage.
      if (labels) {
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        setFont(c, 32, 700);
        c.fillStyle = theme.secondary;
        c.fillText(labels === 'zh' ? '原录屏' : 'Full view', overview.x, overview.y - 32);
        c.fillStyle = theme.edge;
        c.fillText(
          labels === 'zh' ? '框内放大' : 'Zoomed in',
          Math.min(detail.x, 170),
          detail.y - 22
        );
      }
    } else if (layout === 'detail') {
      frame(focus, contain(focus.w, focus.h, { x: pad, y: top, w: slotW, h: bottom - top }));
    } else {
      frame(full, contain(width, height, { x: pad, y: top, w: slotW, h: bottom - top }));
    }
    if (hasNotes && v.text.trim()) {
      const first = project.cues.findLastIndex((x) => x.t <= project.start + 0.0001);
      const last = project.cues.findLastIndex((x) => x.t < project.end);
      const count = last - first + 1;
      if (count > 1) {
        const n = clamp(v.index - first + 1, 1, count);
        const text =
          labels === 'zh'
            ? '第 ' + n + ' 步 / 共 ' + count + ' 步'
            : labels === 'en'
              ? 'Step ' + n + ' of ' + count
              : String(n).padStart(2, '0') + '  /  ' + String(count).padStart(2, '0');
        setFont(c, 22, 720);
        const w = c.measureText(text).width + 38;
        tile(c, 360 - w / 2, 982, w, 41, 21, theme.edge);
        c.fillStyle = theme.on;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, 360, 1002);
      }
      fitText(
        c,
        v.text,
        360,
        count > 1 ? 1090 : 1062,
        592,
        count > 1 ? 128 : 165,
        41,
        theme.fg,
        670
      );
    }
    c.restore();
  };
}

// Fit both images without stretching, cropping a selected edge or drawing
// padding into the lens. Tall menus borrow space from the overview, short
// rows bring the two panels closer together. Continuous through a transition.
export function stackFrames(width, height, focus, top, bottom, legacy = false) {
  const slot = { x: 36, y: 0, w: 648 };
  const available = bottom - top - 56;
  const ideal = (slot.w * focus.h) / focus.w;
  if (legacy) {
    return {
      overview: contain(width, height, { ...slot, y: top, h: available - ideal }),
      detail: { ...slot, y: bottom - ideal, h: ideal },
      gap: 56,
    };
  }
  const h = clamp(available - ideal, available * 0.34, available * 0.58);
  const overview = contain(width, height, { ...slot, h });
  const detail = contain(focus.w, focus.h, { ...slot, h: available - overview.h });
  const spare = Math.max(0, available - overview.h - detail.h);
  const gap = 56 + Math.min(spare * 0.22, 46);
  overview.y = top + (bottom - top - overview.h - detail.h - gap) / 2;
  detail.y = overview.y + overview.h + gap;
  return { overview, detail, gap };
}
