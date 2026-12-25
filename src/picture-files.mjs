import { MAX_CUES, MIN_SIDE, MAX_MISTAKES, boxScale, clamp } from './model.mjs';
import { maskLayer } from './render.mjs';
import { detailView } from './lesson.mjs';
import { locationClue } from './reader.mjs';
import { t } from './i18n.mjs';

export const isGuide = (file) => file.type === 'text/html' || /\.html?$/i.test(file.name);
export const isPicture = (file) =>
  /^image\/(png|jpeg|webp)$/i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
const check = (ok, code = 'badPictures') => {
  if (!ok) throw new Error(code);
};
const MIB = 1024 * 1024;

async function decoded(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const w = img.naturalWidth,
    h = img.naturalHeight;
  check(w > 0 && h > 0 && w * h <= 42000000 && Math.max(w / h, h / w) <= 30, 'pictureLarge');
  return img;
}
function bitmap(img, masks = []) {
  const k = Math.min(1, 2560 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  maskLayer(ctx, { source: canvas, masks });
  return canvas;
}
function captureImage(canvas) {
  let src = canvas.toDataURL('image/png');
  if (src.length > 1200000) src = canvas.toDataURL('image/webp', 0.96);
  check(src.length > 30, 'pictureLarge');
  return src;
}
async function readBlob(file) {
  check(file.size > 0 && file.size <= 36 * MIB, 'pictureLarge');
  // Only decode raster formats. Never trust the file extension or supplied MIME type.
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const head = String.fromCharCode(...bytes);
  const type = head.startsWith('\x89PNG\r\n\x1a\n')
    ? 'image/png'
    : head.startsWith('\xff\xd8\xff')
      ? 'image/jpeg'
      : head.startsWith('RIFF') && head.slice(8) === 'WEBP'
        ? 'image/webp'
        : null;
  check(type);
  const url = URL.createObjectURL(file.slice(0, file.size, type));
  try {
    const image = await decoded(url);
    // One flattened frame only. Exclude filenames, ancillary chunks and animations.
    const canvas = bitmap(image);
    const pic = { width: canvas.width, height: canvas.height, src: captureImage(canvas) };
    const thumb = document.createElement('canvas');
    const scale = Math.min(1, 220 / canvas.width, 126 / canvas.height);
    thumb.width = Math.max(1, Math.round(canvas.width * scale));
    thumb.height = Math.max(1, Math.round(canvas.height * scale));
    thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height);
    pic.thumb = thumb.toDataURL('image/png');
    canvas.width = thumb.width = 1;
    return pic;
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function readEmbedded(src) {
  check(
    typeof src === 'string' &&
      src.length <= 48 * MIB &&
      /^data:image\/(?:png|webp|jpeg);base64,/i.test(src),
    'badGuide'
  );
  const binary = atob(src.slice(src.indexOf(',') + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return readBlob(new Blob([bytes]));
}
function rectangle(node) {
  check(node, 'badGuide');
  const value = (k) => {
    const s = node.style[k];
    check(/^[\d.]+%$/.test(s), 'badGuide');
    return parseFloat(s) / 100;
  };
  const x = value('left'),
    y = value('top'),
    w = value('width'),
    h = value('height');
  check(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1.00002 && y + h <= 1.00002, 'badGuide');
  return { x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y) };
}
// Parse only inert content. Do not navigate, attach nodes, reuse markup,
// follow links or evaluate a string from a lesson, even if its origin is local.
function extract(html) {
  const inert = document.implementation.createHTMLDocument('');
  const template = inert.createElement('template');
  template.innerHTML = html;
  const root = template.content.querySelector('main.lesson');
  check(root, 'badGuide');
  const pages = Array.from(root.children).filter(
    (e) => e.classList.contains('lessonPage') && e.querySelector('.lessonMap')
  );
  check(pages.length && pages.length <= MAX_CUES, 'badGuide');
  const title = (root.getAttribute('aria-label') || '').slice(0, 60);
  const slides = pages.map((page) => {
    const map = page.querySelector('.lessonMap');
    const prompt = page.querySelector('.lessonPrompt');
    const r = rectangle(map.querySelector('.lessonSpot'));
    const box = { x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w, h: r.h };
    const caption =
      prompt && !prompt.hasAttribute('data-empty') ? prompt.textContent.trim().slice(0, 96) : '';
    const hint = page.querySelector('.defaultClue');
    const clue = (!hint || hint.hasAttribute('data-auto') ? '' : hint.textContent.trim()).slice(
      0,
      120
    );
    const choices = Array.from(map.querySelectorAll('.misTarget'));
    check(choices.length <= MAX_MISTAKES, 'badGuide');
    const mistakes = choices.map((a, i) => {
      const text = page
        .querySelector('.specificClue.reply' + (i + 1))
        ?.textContent.trim()
        .slice(0, 120);
      check(text, 'badGuide');
      return { ...rectangle(a), text };
    });
    return {
      full: map.querySelector('img')?.getAttribute('src'),
      box,
      caption,
      clue: clue === locationClue(box) ? '' : clue,
      mistakes,
    };
  });
  return {
    title,
    slides,
    practiceFirst: pages[0].classList.contains('exerciseFirst'),
    outcome: { full: root.querySelector('.lessonDone img.outcome')?.getAttribute('src') },
  };
}

function fromBox(box) {
  if (!box) return { x: 0.5, y: 0.5, w: 0.16, h: 0.105, z: boxScale(0.16, 0.105), unframed: true };
  const w = clamp(box.w, MIN_SIDE, 1),
    h = clamp(box.h, MIN_SIDE, 1);
  return {
    x: clamp(box.x, w / 2, 1 - w / 2),
    y: clamp(box.y, h / 2, 1 - h / 2),
    w,
    h,
    z: boxScale(w, h),
  };
}
export async function importScreens(files, add, job, guide = null) {
  const p = { title: '', captions: true, cues: [] };
  if (!guide && files.length === 1 && isGuide(files[0])) {
    check(files[0].size <= 160 * MIB, 'pictureLarge');
    guide = extract(await files[0].text());
  }
  if (guide) {
    p.title = guide.title;
    if (guide.practiceFirst) p.practiceFirst = true;
  } else check(files.length && files.length <= MAX_CUES && files.every(isPicture));
  const slides = guide?.slides || files.map((file) => ({ file }));
  const count = slides.length + Number(!!guide?.outcome.full);
  let size = 0;
  for (let i = 0; i < count; i++) {
    const s = slides[i] || guide.outcome;
    if (job.signal.aborted) throw new Error('canceled');
    const picture = guide ? await readEmbedded(s.full) : await readBlob(s.file);
    size += picture.src.length;
    check(size <= 132 * MIB, 'pictureLarge');
    const cue = { key: add(picture), masks: [], text: s.caption || '', ...fromBox(s.box) };
    if (s.clue) cue.clue = s.clue;
    if (s.mistakes?.length) cue.mistakes = s.mistakes.map((c) => ({ ...c }));
    if (i < slides.length) p.cues.push(cue);
    else p.result = cue;
    job.update((i + 1) / count);
  }
  return p;
}

export async function slideImage(cue, picture, index) {
  const img = await decoded(picture.src);
  const canvas = cue.masks.length ? bitmap(img, cue.masks) : null;
  const full = canvas ? captureImage(canvas) : picture.src;
  const aspect = picture.width / picture.height;
  if (index == null) return { full, aspect };
  const { x, y, w, h } = cue;
  const box = { x, y, w, h };
  const close = detailView(canvas || img, box);
  if (canvas) canvas.width = 1;
  return {
    full,
    aspect,
    close,
    index,
    box,
    caption: cue.text.trim(),
    clue: cue.clue || '',
    mistakes: cue.mistakes || [],
  };
}
export async function pictureLesson(p, pictures, job) {
  const guide = {
    title: p.title.trim() || t('lesson'),
    slides: [],
    outcome: {},
    practiceFirst: !!p.practiceFirst,
  };
  let size = 0;
  for (const [i, c] of p.cues.entries()) {
    if (job.signal.aborted) throw new Error('canceled');
    const slide = await slideImage(c, pictures.get(c.key), i);
    size += slide.full.length + slide.close.length;
    check(size <= 150 * MIB, 'pictureLarge');
    guide.slides.push(slide);
    job.update((i + 1) / (p.cues.length + Number(!!p.result)));
  }
  if (p.result) guide.outcome = await slideImage(p.result, pictures.get(p.result.key));
  check(size + (guide.outcome.full?.length || 0) <= 150 * MIB, 'pictureLarge');
  return guide;
}
