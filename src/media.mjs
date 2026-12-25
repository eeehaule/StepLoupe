import {
  Input,
  BlobSource,
  MP4,
  WEBM,
  MATROSKA,
  QTFF,
  CanvasSink,
  Output,
  BufferTarget,
  Mp4OutputFormat,
  WebMOutputFormat,
  Conversion,
} from 'mediabunny';
import { analyzeChange, proposeCues } from './detect.mjs';
import { makeRenderer, maskLayer } from './render.mjs';
import { clamp } from './model.mjs';
import { findControls, controlAt, frameControl } from './controls.mjs';

// Intentionally exclude playlists and URL sources. A project never supplies URLs.
const openInput = (file) =>
  new Input({ source: new BlobSource(file), formats: [MP4, WEBM, MATROSKA, QTFF] });
export function fail(code) {
  const e = new Error(code);
  e.code = code;
  return e;
}
const yieldTask = () => new Promise((resolve) => setTimeout(resolve, 0));
const aborted = () => fail('canceled');
function check(signal) {
  if (signal?.aborted) throw aborted();
}
// The container timeline can start late. Expose seconds relative to the
// playable start everywhere, retaining the original phase between tracks.
// Negative timestamps are decoder pre-roll and must not extend an edit.
async function sourceOrigin(input, video, audio) {
  const first = await input.getFirstTimestamp(audio ? [video, audio] : [video]);
  return Math.max(0, first);
}
export async function inspect(file) {
  if (!file.size) throw fail('badVideo');
  const input = openInput(file);
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw fail('badVideo');
    const audio = await input.getPrimaryAudioTrack();
    const [width, height, codec, end, canDecode, origin, audioCodec] = await Promise.all([
      video.getDisplayWidth(),
      video.getDisplayHeight(),
      video.getCodec(),
      input.computeDuration(audio ? [video, audio] : [video]),
      video.canDecode(),
      sourceOrigin(input, video, audio),
      audio?.getCodec(),
    ]);
    const duration = end - origin;
    if (!Number.isFinite(duration) || duration < 0.05 || !width || !height) throw fail('badVideo');
    if (width * height > 35000000) throw fail('tooLarge');
    return { width, height, codec, duration, canDecode, origin, hasAudio: !!audio, audioCodec };
  } finally {
    input.dispose();
  }
}

// A separate, small decoder keeps thumbnail seeks off the playback element.
// Only the local Blob is opened. The caller owns the lifetime of the input.
export async function openThumbnails(file, meta, maxEdge = 960) {
  const input = openInput(file);
  try {
    const video = await input.getPrimaryVideoTrack();
    const k = Math.min(1, maxEdge / Math.max(meta.width, meta.height));
    const sink = new CanvasSink(video, {
      width: Math.max(1, Math.round(meta.width * k)),
      height: Math.max(1, Math.round(meta.height * k)),
      fit: 'fill',
      poolSize: 1,
    });
    return {
      async at(time) {
        const image = await sink.getCanvas(time + meta.origin);
        return image?.canvas;
      },
      close: () => input.dispose(),
    };
  } catch (error) {
    input.dispose();
    throw error;
  }
}

export async function analyze(file, start, end, onProgress, signal, review = null) {
  const input = openInput(file);
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video || !(await video.canDecode())) throw fail('noDecode');
    const origin = await sourceOrigin(input, video, await input.getPrimaryAudioTrack());
    const w = await video.getDisplayWidth(),
      h = await video.getDisplayHeight();
    const size = Math.min(1, 416 / Math.max(w, h)),
      width = Math.max(1, Math.round(w * size)),
      height = Math.max(1, Math.round(h * size));
    const sink = new CanvasSink(video, { width, height, fit: 'fill', poolSize: 2 });
    const scratch = document.createElement('canvas');
    scratch.width = width;
    scratch.height = height;
    const sc = scratch.getContext('2d', { willReadFrequently: true });
    const n = Math.max(2, Math.min(900, Math.ceil((end - start) * 8))),
      step = (end - start) / n;
    const times = Array.from({ length: n }, (_, i) => start + i * step);
    const changes = [];
    let previous = null,
      i = 0;
    for await (const frame of sink.canvasesAtTimestamps(times.map((t) => t + origin))) {
      check(signal);
      if (frame) {
        sc.drawImage(frame.canvas, 0, 0, width, height);
        const data = sc.getImageData(0, 0, width, height).data;
        if (previous) {
          const found = analyzeChange(previous, data, width, height);
          if (found) changes.push({ ...found, t: times[i] });
        }
        previous = data;
      }
      i++;
      if (i % 6 === 0) {
        onProgress(i / n);
        await yieldTask();
      }
    }
    check(signal);
    const evidence = [];
    const proposals = proposeCues(changes, start, end, step, evidence);
    if (review && proposals.length) {
      const scale = Math.min(1, 896 / Math.max(w, h));
      const hi = new CanvasSink(video, {
        width: Math.max(1, Math.round(w * scale)),
        height: Math.max(1, Math.round(h * scale)),
        fit: 'fill',
        poolSize: 1,
      });
      // Camera lead-in and the moment that prompted a suggestion are different.
      // In particular the opening shot can start well before the first action.
      // Inspect the display just before activation. A button can change
      // size or disappear in the first frame of a confirmation.
      const times = evidence.flatMap((item, i) => [
        Math.max(proposals[i].t, item.at - 0.13) + origin,
        Math.min(end - 0.01, item.at + 0.06) + origin,
      ]);
      const project = { source: { width: w, height: h }, layout: 'duo' };
      let sample = 0;
      for await (const wrap of hi.canvasesAtTimestamps(times)) {
        check(signal);
        const i = Math.floor(sample / 2),
          after = sample++ % 2 === 1;
        if (!after) review.shots.push(null);
        if (!wrap) continue;
        const previous = review.shots[i];
        if (previous?.fit && previous.fit.w <= 0.4) continue;
        const { canvas } = wrap;
        const clean = document.createElement('canvas');
        clean.width = canvas.width;
        clean.height = canvas.height;
        const ctx = clean.getContext('2d');
        ctx.drawImage(canvas, 0, 0);
        maskLayer(ctx, {
          source: { width: clean.width, height: clean.height },
          masks: review.masks,
        });
        const rects = findControls(clean, project);
        const hit = controlAt(rects, proposals[i], true);
        const fit = hit ? frameControl(project, proposals[i], hit) : null;
        if (previous) {
          // A previously borderless tab may gain a background on activation.
          // Prefer the narrower control to the entire row, keeping the before still.
          if (fit && (!previous.fit || fit.w < previous.fit.w * 0.65)) previous.fit = fit;
        } else
          review.shots[i] = { clean, ...evidence[i], at: times[sample - 1] - origin, fit, rects };
      }
    }
    check(signal);
    onProgress(1);
    return proposals;
  } finally {
    input.dispose();
  }
}

export function bitRate(width) {
  return width === 1080 ? 9000000 : 4900000;
}
export async function encode(file, project, settings, onProgress, signal) {
  const { width, format, audio } = settings;
  const height = (width * 16) / 9;
  const mp4 = format === 'mp4';
  const input = openInput(file);
  let conv, cancel;
  try {
    check(signal);
    if (typeof VideoEncoder === 'undefined') throw fail('noEncode');
    const videoTrack = await input.getPrimaryVideoTrack();
    const audioTrack = await input.getPrimaryAudioTrack();
    if (!videoTrack || !(await videoTrack.canDecode())) throw fail('noDecode');
    const origin = await sourceOrigin(input, videoTrack, audioTrack);
    const target = new BufferTarget();
    const output = new Output({
      target,
      format: mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(),
    });
    const work = document.createElement('canvas');
    work.width = width;
    work.height = height;
    const render = makeRenderer(work);
    let frameCount = 0;
    conv = await Conversion.init({
      input,
      output,
      tracks: 'primary',
      tags: {},
      showWarnings: false,
      trim: { start: project.start + origin, end: project.end + origin },
      video: {
        codec: mp4 ? 'avc' : 'vp9',
        bitrate: bitRate(width),
        keyFrameInterval: 2,
        allowTransformationMetadata: false,
        processedWidth: width,
        processedHeight: height,
        frameRate: 30,
        process(sample) {
          check(signal);
          const t = clamp(project.start + sample.timestamp, project.start, project.end);
          render(sample, project, t, { quality: 'high' });
          frameCount++;
          return work;
        },
      },
      audio: audio && audioTrack ? { codec: mp4 ? 'aac' : 'opus' } : { discard: true },
    });
    if (!conv.isValid || !conv.utilizedTracks.some((t) => t.isVideoTrack()))
      throw fail(mp4 ? 'mp4Unsupported' : 'webmUnsupported');
    if (audio && audioTrack && !conv.utilizedTracks.some((t) => t.isAudioTrack()))
      throw fail('audioUnsupported');
    check(signal);
    cancel = () => {
      conv.cancel().catch(() => {});
    };
    signal.addEventListener('abort', cancel, { once: true });
    conv.onProgress = (p) => onProgress(clamp(p, 0, 0.995));
    await conv.execute();
    check(signal);
    if (!frameCount || !target.buffer?.byteLength) throw fail('noFrames');
    const blob = new Blob([target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' });
    const result = await inspect(blob);
    check(signal);
    if (
      result.width !== width ||
      result.height !== height ||
      !result.canDecode ||
      (audio && audioTrack && !result.hasAudio) ||
      Math.abs(result.duration - (project.end - project.start)) >
        Math.max(0.35, 0.015 * (project.end - project.start))
    ) {
      throw fail('verification');
    }
    onProgress(1);
    return { blob, result, frameCount };
  } catch (error) {
    if (conv && conv.state !== 'done') await conv.cancel().catch(() => {});
    if (signal?.aborted) throw aborted();
    throw error;
  } finally {
    if (cancel) signal.removeEventListener('abort', cancel);
    input.dispose();
  }
}
