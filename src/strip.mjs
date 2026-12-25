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
  ctx.fillStyle = canvas.id === 'answerImage' ? '#e6eeeb' : '#142b32';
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

// A small, fixed budget of overview frames, independent of clip duration or
// step count. Only masked composites are ever attached to the page.
export function createFilm(canvas, getProject) {
  let job;
  function paint(target = canvas) {
    const project = getProject();
    if (!job || !project) return;
    const slots = Math.min(job.frames.length, Math.max(3, Math.round(target.clientWidth / 51)));
    target.width = slots * 106;
    const { width, height } = target;
    const ctx = target.getContext('2d', { alpha: false });
    ctx.fillStyle = '#dbe2e4';
    ctx.fillRect(0, 0, width, height);
    const tile = document.createElement('canvas');
    tile.width = Math.round(width / slots);
    tile.height = height;
    for (let i = 0; i < slots; i++) {
      const frame = job.frames[Math.floor(((i + 0.5) / slots) * job.frames.length)];
      if (!frame) continue;
      paintCrop(tile, frame, project, null, 'overview');
      ctx.drawImage(tile, Math.round((i * width) / slots), 0);
    }
  }
  async function reset(file, meta) {
    job = null;
    delete canvas.dataset.ready;
    canvas.getContext('2d', { alpha: false }).clearRect(0, 0, canvas.width, canvas.height);
    if (!meta.canDecode) return;
    const current = { frames: new Array(12) };
    job = current;
    let reader;
    try {
      reader = await openThumbnails(file, meta, 168);
      for (let i = 0; i < current.frames.length && job === current; i++) {
        const frame = await reader.at((meta.duration * (i + 0.5)) / current.frames.length);
        if (!frame || job !== current) return;
        const copy = document.createElement('canvas');
        copy.width = frame.width;
        copy.height = frame.height;
        copy.getContext('2d', { alpha: false }).drawImage(frame, 0, 0);
        current.frames[i] = copy;
      }
      if (current === job) {
        paint();
        canvas.dataset.ready = 'true';
        canvas.dispatchEvent(new Event('filmready'));
      }
    } catch {
      // Seeking and the active interval still work on native-only decoders.
    } finally {
      reader?.close();
    }
  }
  new ResizeObserver(() => {
    if (canvas.clientWidth && canvas.dataset.ready) paint();
  }).observe(canvas);
  return { reset, paint };
}

export function createStrip(host, getProject) {
  // The authoring panel displays the exact guide still even while the
  // playhead is elsewhere. Share the strip's bounded, off-DOM frame cache.
  let detail = null;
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
    { root: host, rootMargin: '110px 220px' }
  );

  function shotTime(node) {
    if (node === detail) return Number(node.dataset.time);
    const cue = getProject()?.cues[Number(node.dataset.index)];
    return cue?.still ?? cue?.t;
  }
  function repaint(node) {
    const project = getProject();
    const cue = project?.cues[Number(node.dataset.index)];
    if (!cue) return;
    const image = cache.get(shotTime(node));
    if (image) {
      paintCrop(
        node,
        image,
        project,
        cue,
        node === detail && project.layout === 'overview' ? 'duo' : project.layout
      );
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
        if (node.dataset.ready || (node !== detail && !host.contains(node))) continue;
        const time = shotTime(node);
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
        if (visible.has(node) && (node === detail || host.contains(node))) repaint(node);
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
          (node) => !node.dataset.ready && host.contains(node) && !job.failed.has(shotTime(node))
        )
      )
        schedule();
    }
  }
  function inspectFrame(canvas, index, time) {
    if (detail) visible.delete(detail);
    detail = canvas;
    if (!canvas) return;
    canvas.dataset.index = index;
    canvas.dataset.time = time;
    repaint(canvas);
    visible.add(canvas);
    schedule();
  }
  function reset(file, meta) {
    if (current) {
      clearTimeout(current.timer);
      if (!current.busy) current.reader?.close();
    }
    detail = null;
    visible.clear();
    cache.clear();
    observer.disconnect();
    current = meta.canDecode ? { file, meta, failed: new Set() } : null;
  }
  function mount() {
    visible.clear();
    if (detail) visible.add(detail);
    observer.disconnect();
    for (const node of host.querySelectorAll('canvas')) {
      repaint(node);
      observer.observe(node);
    }
  }
  return { reset, mount, refresh, inspectFrame };
}
