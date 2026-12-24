import { launch } from './browser.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const fps = 24;
const zh = process.argv.includes('--zh');
const marks = [
  [0, 319, 615],
  [1.45, 159, 460],
  [3.01, 159, 460],
  [4.4, 1500, 438],
  [6.13, 1500, 438],
  [7.26, 1521, 54],
  [9.5, 1521, 54],
];
const events = [1.68, 4.74, 7.63];
function pose(t) {
  let i = marks.findIndex(([cut]) => cut > t),
    [t0, x, y] = marks[i - 1],
    [t1, X, Y] = marks[i];
  const f = (t - t0) / (t1 - t0),
    k = f * f * (3 - 2 * f);
  const pulse = Math.min(...events.map((v) => (v <= t ? t - v : Infinity))) / 0.46;
  return [Math.round(x + (X - x) * k), Math.round(y + (Y - y) * k), pulse < 1 ? pulse : 0];
}
const browser = await launch();
let ff;
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    acceptDownloads: false,
  });
  await page.goto(new URL('../demo/index.html', import.meta.url).href + (zh ? '?lang=zh' : ''));
  await mkdir('assets', { recursive: true });
  ff = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      String(fps),
      '-f',
      'image2pipe',
      '-vcodec',
      'png',
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libx264',
      '-threads',
      '4',
      '-crf',
      '15',
      '-g',
      '24',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-map_metadata',
      '-1',
      fileURLToPath(
        new URL(zh ? '../assets/fieldprint-zh.mp4' : '../assets/fieldprint.mp4', import.meta.url)
      ),
    ],
    { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true }
  );
  const exit = once(ff, 'close');
  let prior = '',
    bytes;
  for (let i = 0; i < fps * 9.5; i++) {
    const time = i / fps,
      point = pose(time);
    if (events.some((t) => t <= time && t > time - 1 / fps))
      await page.mouse.click(point[0], point[1]);
    const key = JSON.stringify(point);
    if (key !== prior) {
      const b64 = await page.evaluate((args) => window.frame(...args), point);
      bytes = Buffer.from(b64, 'base64');
      prior = key;
    }
    if (!ff.stdin.write(bytes)) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  if ((await exit)[0] !== 0) throw Error('FFmpeg failed');
  console.log('Recorded a 9.5 s, 1600×900, silent demo in the local browser.');
} finally {
  if (ff?.exitCode === null) ff.kill();
  await browser.close();
}
