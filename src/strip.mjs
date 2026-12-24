import { contain, visibleRegion } from './model.mjs';
import { maskLayer } from './render.mjs';
import { openThumbnails } from './media.mjs';

// Fit the actual source crop into the requested tile. Painting the masks in
// source coordinates keeps preview and filmstrip in sync even for portrait input.
export function paintCrop(canvas, image, project, cue, layout = project.layout) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const { width, height } = project.source;
  const crop =
    layout === 'overview'
      ? { x: 0, y: 0, w: width, h: height }
      : visibleRegion(project, cue, layout);
  const rect = contain(crop.w, crop.h, { x: 0, y: 0, w: canvas.width, h: canvas.height });
  ctx.fillStyle = '#142b32';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  ctx.translate(rect.x, rect.y);
  ctx.scale(rect.w / crop.w, rect.h / crop.h);
  ctx.translate(-crop.x, -crop.y);
  ctx.drawImage(image, 0, 0, width, height);
  maskLayer(ctx, project);
  ctx.restore();
}

export function createStrip(host, getProject) {
  let current = null;
  const visible = new Set();
  const cache = new Map();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const node = entry.target;
        if (entry.isIntersecting && host.contains(node)) {
          visible.add(node);
          repaint(node);
        } else visible.delete(node);
      }
      schedule();
    },
    { root: host, rootMargin: '90px' }
  );

  function repaint(node) {
    const project = getProject();
    const cue = project?.cues[Number(node.dataset.index)];
    if (!cue) return;
    const image = cache.get(cue.t);
    if (image) {
      paintCrop(node, image, project, cue);
      node.dataset.ready = 'true';
    } else {
      // Never leave a previous frame or pre-mask image in a recycled tile.
      node.getContext('2d', { alpha: false }).clearRect(0, 0, node.width, node.height);
      delete node.dataset.ready;
    }
  }
  function refresh(index) {
    const node = host.children[index]?.querySelector('canvas');
    if (!node) return;
    repaint(node);
    schedule();
  }
  function schedule() {
    if (!current || current.busy || current.unavailable) return;
    const pending = [...visible].filter((node) => !node.dataset.ready && host.contains(node));
    if (!pending.length) return;
    clearTimeout(current.timer);
    current.timer = setTimeout(read, 55, current);
  }
  async function read(job) {
    if (job !== current || job.busy) return;
    job.busy = true;
    try {
      if (!job.reader) job.reader = await openThumbnails(job.file, job.meta);
      if (current !== job) return;
      for (const node of visible) {
        if (node.dataset.ready || !host.contains(node)) continue;
        const time = getProject().cues[Number(node.dataset.index)]?.t;
        if (time == null || job.failed.has(time)) continue;
        if (!cache.has(time)) {
          const frame = await job.reader.at(time);
          if (current !== job) return;
          if (!frame) {
            job.failed.add(time);
            continue;
          }
          const copy = document.createElement('canvas');
          copy.width = frame.width;
          copy.height = frame.height;
          copy.getContext('2d', { alpha: false }).drawImage(frame, 0, 0);
          if (cache.size >= 10) cache.delete(cache.keys().next().value);
          cache.set(time, copy);
        }
        if (visible.has(node) && host.contains(node)) repaint(node);
      }
    } catch {
      // Native playback can work on systems without a WebCodecs decoder.
      // The numbered buttons and time fields remain fully usable.
      job.unavailable = true;
    } finally {
      job.busy = false;
      if (job !== current) job.reader?.close();
      else if (
        [...visible].some(
          (node) =>
            !node.dataset.ready &&
            host.contains(node) &&
            !job.failed.has(getProject().cues[Number(node.dataset.index)]?.t)
        )
      )
        schedule();
    }
  }
  function reset(file, meta) {
    if (current) {
      clearTimeout(current.timer);
      if (!current.busy) current.reader?.close();
    }
    visible.clear();
    cache.clear();
    observer.disconnect();
    current = meta.canDecode ? { file, meta, failed: new Set() } : null;
  }
  function mount() {
    visible.clear();
    observer.disconnect();
    for (const node of host.querySelectorAll('canvas')) {
      repaint(node);
      observer.observe(node);
    }
  }
  return { reset, mount, refresh };
}
