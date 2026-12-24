// Render the poster and the inline README animation from actual browser exports.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import { launch } from './browser.mjs';
const browser = await launch();
const zh = process.argv.includes('--zh');
const suffix = zh ? '-zh' : '';
let ff;
try {
  const page = await browser.newPage();
  await page.setContent('<input multiple type="file"><canvas width="1280" height="640"></canvas>');
  await page
    .locator('input')
    .setInputFiles(['assets/fieldprint' + suffix + '.mp4', '.qa/demo-portrait' + suffix + '.mp4']);
  await page.evaluate(async (zh) => {
    const videos = await Promise.all(
      Array.from(
        document.querySelector('input').files,
        (file) =>
          new Promise((ok, no) => {
            const v = document.createElement('video');
            v.muted = true;
            v.onloadeddata = () => ok(v);
            v.onerror = no;
            v.src = URL.createObjectURL(file);
          })
      )
    );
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
    window.frame = async (time) => {
      await Promise.all(
        videos.map(
          (v) =>
            new Promise((r) => {
              if (v.currentTime === time && !v.seeking) {
                r();
                return;
              }
              v.onseeked = () => r();
              v.currentTime = time;
            })
        )
      );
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
        zh ? '把电脑录屏做成竖屏教程' : 'Turn recordings into phone tutorials',
        zh ? 48 : 40,
        730,
        '#113431',
        zh ? 0 : -1.2
      );
      rect(64, 187, 704, 396, 10, 'white');
      picture(videos[0], 64, 187, 704, 396, 10);
      rect(891, 28, 338, 584, 24, '#0f3331');
      picture(videos[1], 900, 36, 320, 568, 16);
      c.strokeStyle = '#0a6154';
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(799, 333);
      c.lineTo(853, 333);
      c.lineTo(833, 312);
      c.moveTo(853, 333);
      c.lineTo(833, 354);
      c.stroke();
      label(799, 389, '9:16', 22, 720, '#0a6154', 1);
      return canvas.toDataURL().split(',')[1];
    };
  }, zh);
  const frame = async (t) => Buffer.from(await page.evaluate((t) => window.frame(t), t), 'base64');
  if (!zh) await writeFile('docs/social.png', await frame(4.5));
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
  for (let i = 0; i < 114; i++)
    if (!ff.stdin.write(await frame(i / 12))) await once(ff.stdin, 'drain');
  ff.stdin.end();
  if ((await exit)[0]) throw Error('GIF render failed');
} finally {
  if (ff?.exitCode === null) ff.kill();
  await browser.close();
}
