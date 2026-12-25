// Render the poster and the inline README animation from actual browser exports.
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from './browser.mjs';
const browser = await launch();
const zh = process.argv.includes('--zh');
const suffix = zh ? '-zh' : '';
let ff;
try {
  // Walk the same standalone download a reader gets. Keep the page's own
  // layout, masks and focus regions, even when the recording changes.
  const reader = await browser.newPage({
    viewport: { width: 1280, height: 850 },
    javaScriptEnabled: false,
  });
  await reader.goto(pathToFileURL(resolve('.qa/guides/' + (zh ? 'zh' : 'en') + '.html')).href);
  const slides = [];
  for (let i = 0; i < 4; i++) {
    const card = reader.locator('.lessonPage:visible');
    const spot = card.locator('.lessonSpot');
    await card.waitFor();
    const box = await card.boundingBox();
    const target = i < 3 ? await spot.boundingBox() : null;
    const png = await card.screenshot({ animations: 'disabled' });
    slides.push({
      image: 'data:image/png;base64,' + png.toString('base64'),
      x: target ? (target.x + target.width * 0.64 - box.x) / box.width : 0,
      y: target ? (target.y + target.height * 0.52 - box.y) / box.height : 0,
    });
    if (target) await spot.click();
  }
  await reader.close();
  const page = await browser.newPage();
  // Decode the actual exported video in presentation order. A first seek in
  // a background tab can resolve before a video frame is available to draw.
  const sheet = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      '.qa/demo-portrait' + suffix + '.mp4',
      '-vf',
      'fps=12,scale=320:568:flags=lanczos,tile=12x10',
      '-frames:v',
      '1',
      '-vcodec',
      'png',
      '-f',
      'image2pipe',
      'pipe:1',
    ],
    { windowsHide: true, maxBuffer: 32 * 1024 * 1024 }
  ).toString('base64');
  await page.setContent('<canvas width="1280" height="640"></canvas>');
  await page.evaluate(
    async ({ zh, slides, sheet }) => {
      for (const slide of slides) {
        const img = new Image();
        img.src = slide.image;
        await img.decode();
        slide.image = img;
      }
      const video = new Image();
      video.src = 'data:image/png;base64,' + sheet;
      await video.decode();
      const canvas = document.querySelector('canvas'),
        c = canvas.getContext('2d');
      const rect = (x, y, w, h, r, fill) => {
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fillStyle = fill;
        c.fill();
      };
      function label(x, y, text, size, weight, color, spacing = 0) {
        c.font = weight + ' ' + size + 'px "Segoe UI",system-ui,sans-serif';
        c.fillStyle = color;
        c.letterSpacing = spacing + 'px';
        c.fillText(text, x, y);
        c.letterSpacing = '0px';
      }
      function picture(video, x, y, w, h, r) {
        c.save();
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.clip();
        c.imageSmoothingQuality = 'high';
        c.drawImage(video, x, y, w, h);
        c.restore();
      }
      window.frame = (time) => {
        rect(0, 0, 1280, 640, 0, '#e9f1ef');
        for (let y = 15; y < 640; y += 20)
          for (let x = 790; x < 1280; x += 20) rect(x, y, 2, 2, 1, '#c2d7d2');
        rect(64, 44, 48, 48, 12, '#07534a');
        rect(72, 53, 28, 20, 4, '#fff');
        rect(76, 57, 20, 12, 2, '#07534a');
        rect(82, 65, 23, 18, 4, '#ffbf47');
        c.fillStyle = '#193435';
        c.beginPath();
        c.moveTo(91, 69);
        c.lineTo(99, 74);
        c.lineTo(91, 79);
        c.fill();
        label(127, 82, 'StepLoupe', 42, 760, '#113431', -1.6);
        label(
          62,
          148,
          zh ? '一段录屏，做成互动教程和竖屏视频' : 'One recording, a clickable guide and a video',
          zh ? 44 : 36,
          730,
          '#113431',
          zh ? 0 : -1.2
        );
        const clicks = [3.32, 6.25, 8.25];
        const index = clicks.filter((t) => time >= t).length;
        const { image, x, y } = slides[index];
        const ratio = Math.min(768 / image.width, 420 / image.height);
        const width = image.width * ratio,
          height = image.height * ratio;
        const left = 58 + (768 - width) / 2,
          top = 180 + (420 - height) / 2;
        picture(image, left, top, width, height, 12);
        if (index < 3) {
          const pulse = Math.min(1, (clicks[index] - time) / 0.45);
          const enter = Math.min(1, (time - (clicks[index - 1] || 0)) / 0.8);
          c.save();
          c.translate(
            left + x * width + 48 * (1 - enter) ** 2,
            top + y * height + 52 * (1 - enter) ** 2
          );
          if (pulse < 1) {
            c.beginPath();
            c.arc(0, 0, 8 + 25 * (1 - pulse), 0, Math.PI * 2);
            c.strokeStyle = '#ea8e18';
            c.lineWidth = 4;
            c.stroke();
          }
          c.scale(0.88 + 0.12 * pulse, 0.88 + 0.12 * pulse);
          const pointer = new Path2D('M0 0 4 28 10 22 17 36 24 32 17 19 29 18 Z');
          c.fillStyle = '#112b2c';
          c.strokeStyle = 'white';
          c.lineJoin = 'round';
          c.lineWidth = 2;
          c.fill(pointer);
          c.stroke(pointer);
          c.restore();
        }
        rect(891, 28, 338, 584, 24, '#0f3331');
        const frame = Math.round(time * 12);
        c.save();
        c.beginPath();
        c.roundRect(900, 36, 320, 568, 16);
        c.clip();
        c.drawImage(
          video,
          (frame % 12) * 320,
          Math.floor(frame / 12) * 568,
          320,
          568,
          900,
          36,
          320,
          568
        );
        c.restore();
        // The demo always includes a light desktop window in this region.
        if (!c.getImageData(930, 130, 260, 90).data.some((v, i) => i % 4 === 0 && v > 208)) {
          throw Error('Missing video in showcase frame at ' + time);
        }
        return canvas.toDataURL().split(',')[1];
      };
    },
    { zh, slides, sheet }
  );
  const frame = async (t) => Buffer.from(await page.evaluate((t) => window.frame(t), t), 'base64');
  ff = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      '12',
      '-f',
      'image2pipe',
      '-vcodec',
      'png',
      '-i',
      'pipe:0',
      '-an',
      '-filter_complex',
      'scale=1040:520:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
      '-loop',
      '0',
      'assets/preview' + suffix + '.gif',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true }
  );
  const exit = once(ff, 'close');
  for (let i = 0; i < 114; i++) {
    const picture = await frame(i / 12);
    if (!zh && i === 54) await writeFile('docs/social.png', picture);
    if (!ff.stdin.write(picture)) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  if ((await exit)[0]) throw Error('GIF render failed');
} finally {
  if (ff?.exitCode === null) ff.kill();
  await browser.close();
}
