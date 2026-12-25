import { normalizedBox } from './model.mjs';
import { maskLayer } from './render.mjs';

// A transient precision view follows the actual dragged edge, including
// pointer offsets inside a handle. It never becomes part of the export.
export function createLoupe(stage, getImage) {
  const holder = document.createElement('div');
  holder.className = 'loupe';
  holder.setAttribute('aria-hidden', 'true');
  const zoom = document.createElement('canvas');
  const caption = document.createElement('span');
  holder.append(zoom, caption);
  holder.hidden = true;
  stage.append(holder);
  let right = false;
  const hide = () => {
    if (!holder.hidden) {
      holder.hidden = true;
      zoom.width = 1;
    }
  };
  function paint(drag) {
    const image = getImage?.();
    if (
      !image ||
      !drag?.moved ||
      !['draw', 'resize'].includes(drag.kind) ||
      (image.readyState !== undefined && image.readyState < 2)
    )
      return hide();
    const { width, height } = drag.project.source;
    const box = normalizedBox(drag.project, drag.cue),
      handle = drag.corner || '';
    const x =
      drag.kind === 'draw'
        ? drag.last.x
        : handle.includes('w')
          ? box.x - box.w / 2
          : handle.includes('e')
            ? box.x + box.w / 2
            : drag.last.x;
    const y =
      drag.kind === 'draw'
        ? drag.last.y
        : handle.includes('n')
          ? box.y - box.h / 2
          : handle.includes('s')
            ? box.y + box.h / 2
            : drag.last.y;
    const sw = stage.clientWidth,
      sh = stage.clientHeight;
    if (sw < 172 || sh < 95) return hide();
    const size = Math.round(Math.min(159, sw * 0.34, (sh - 44) * 1.6));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (holder.hidden || zoom.width !== Math.round(size * dpr)) {
      right = x < 0.5;
      holder.style.width = size + 'px';
      zoom.width = Math.round(size * dpr);
      zoom.height = Math.round(size * 0.61 * dpr);
      holder.hidden = false;
    }
    // A little hysteresis avoids flickering while crossing the center.
    if (x < 0.4) right = true;
    if (x > 0.6) right = false;
    holder.classList.toggle('opposite', right);
    caption.textContent = Math.round(box.w * width) + ' × ' + Math.round(box.h * height) + ' px';
    const ctx = zoom.getContext('2d', { alpha: false });
    ctx.resetTransform();
    ctx.fillStyle = '#183039';
    ctx.fillRect(0, 0, zoom.width, zoom.height);
    const k = dpr * (drag.touch ? 3.3 : 2.75);
    ctx.translate(zoom.width / 2, zoom.height / 2);
    ctx.scale((sw * k) / width, (sh * k) / height);
    ctx.translate(-x * width, -y * height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0, width, height);
    if (drag.project.masks?.length) maskLayer(ctx, drag.project);
    ctx.resetTransform();
    const ax = Math.floor(zoom.width / 2) + 0.5,
      ay = Math.floor(zoom.height / 2) + 0.5;
    ctx.beginPath();
    ctx.moveTo(ax, 0);
    ctx.lineTo(ax, ay - 2 * dpr);
    ctx.moveTo(ax, ay + 2 * dpr);
    ctx.lineTo(ax, zoom.height);
    ctx.moveTo(0, ay);
    ctx.lineTo(ax - 2 * dpr, ay);
    ctx.moveTo(ax + 2 * dpr, ay);
    ctx.lineTo(zoom.width, ay);
    ctx.strokeStyle = '#142122d8';
    ctx.lineWidth = 3 * dpr;
    ctx.stroke();
    ctx.strokeStyle = '#ffca53';
    ctx.lineWidth = 1.4 * dpr;
    ctx.stroke();
  }
  return { paint, hide };
}
