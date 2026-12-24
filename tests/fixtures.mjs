// Extra end-to-end checks on locally generated media. No personal files or live microphone.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launch } from '../scripts/browser.mjs';
const folder = '.qa/fixtures';
await mkdir(folder, { recursive: true });
const source = 'assets/fieldprint.mp4';
function ff(command, args) {
  const run = spawnSync(command, ['-v', 'error', ...args], { windowsHide: true, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(run.stderr || 'Cannot run ' + command);
  return run.stdout;
}
function fixture(name, args) {
  const file = resolve(folder, name);
  ff('ffmpeg', ['-y', ...args, file]);
  return file;
}
const h264 = ['-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-threads', '3', '-crf', '23'];
const silent = fixture('silent-aac.mp4', [
  '-i',
  source,
  '-f',
  'lavfi',
  '-i',
  'anullsrc=sample_rate=48000:channel_layout=stereo',
  '-map',
  '0:v:0',
  '-map',
  '1:a:0',
  '-t',
  '9.5',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-metadata',
  'title=exclude_this',
  '-metadata',
  'artist=private_fixture',
]);
const still = fixture('unchanged.mp4', [
  '-f',
  'lavfi',
  '-i',
  'color=c=0x2d5064:s=1280x720:r=10:d=3',
  ...h264,
]);
const scroll = fixture('scroll.mp4', [
  '-i',
  source,
  '-vf',
  "crop=w=600:h=360:x=0:y='min(510,t*142)'",
  '-t',
  '3.4',
  ...h264,
]);
const portrait = fixture('portrait.mp4', [
  '-i',
  source,
  '-vf',
  'crop=504:896:548:2',
  '-t',
  '3.125',
  ...h264,
]);
const webm = fixture('browser.webm', [
  '-i',
  source,
  '-vf',
  'scale=832:-2',
  '-c:v',
  'libvpx-vp9',
  '-deadline',
  'realtime',
  '-cpu-used',
  '6',
  '-b:v',
  '0',
  '-crf',
  '29',
  '-an',
]);
const rotation = fixture('rotated.mp4', [
  '-display_rotation:v:0',
  '90',
  '-i',
  source,
  '-c',
  'copy',
  '-t',
  '3',
]);
const b = await launch();
try {
  const page = await b.newPage({
    viewport: { width: 1200, height: 820 },
    acceptDownloads: true,
    locale: 'zh-CN',
  });
  const errors = [],
    net = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('request', (r) => {
    if (r.url().startsWith('http')) net.push(r.url());
  });
  const at = (s) => page.locator(s);
  async function open(file) {
    await page.goto(pathToFileURL(resolve('docs/index.html')).href + '?lang=zh');
    await at('.row').first().waitFor();
    await at('#file').setInputFiles(file);
    const name = file.split(/[\\/]/).at(-1);
    await page.waitForFunction(
      (name) => document.querySelector('#filename').textContent === name,
      name,
      { timeout: 6000 }
    );
    assert.equal(await at('#cues li').count(), 1);
    console.log('open', name, await at('#meta').innerText());
  }
  async function exportFile(name, start, end, sound, format = 'mp4') {
    await at('#export').click();
    await at('#start').fill(String(start));
    await at('#end').fill(String(end));
    await at('#format').selectOption(format);
    if (!(await at('#audio').isDisabled())) await at('#audio').setChecked(sound);
    await at('#render').click();
    await page.waitForSelector('#downloadVideo,#content p.warning', { timeout: 40000 });
    if (!(await at('#downloadVideo').isVisible()))
      throw Error('Export failed: ' + (await at('#content').innerText()));
    const [d] = await Promise.all([page.waitForEvent('download'), at('#downloadVideo').click()]);
    const path = resolve(folder, name);
    await d.saveAs(path);
    const result = JSON.parse(
      ff('ffprobe', [
        '-of',
        'json',
        '-show_entries',
        'stream=codec_type,codec_name,width,height,duration:format=duration:format_tags=title,artist',
        path,
      ])
    );
    const video = result.streams.find((s) => s.codec_type === 'video'),
      audio = result.streams.find((s) => s.codec_type === 'audio');
    assert.equal(video.width, 720);
    assert.equal(video.height, 1280);
    assert.equal(!!audio, sound);
    if (audio && format === 'mp4') {
      assert.equal(audio.codec_name, 'aac');
      assert(Math.abs(audio.duration - video.duration) < 0.07);
    }
    assert(Math.abs(result.format.duration - (end - start)) < 0.13);
    assert(!result.format.tags?.title && !result.format.tags?.artist);
    ff('ffmpeg', ['-xerror', '-i', path, '-f', 'null', '-']);
    console.log('PASS', name, 'duration', result.format.duration, 'audio', audio?.codec_name || 'none');
    await page.keyboard.press('Escape');
  }
  for (const f of [still, scroll]) {
    await open(f);
    await at('#find').click();
    await page.waitForFunction(
      () =>
        document.getElementById('toast').textContent.includes('没找到') ||
        !!document.getElementById('applySuggestions'),
      null,
      { timeout: 6500 }
    );
    assert.equal(await at('#applySuggestions').count(), 0);
    assert.equal(await at('.row').count(), 1);
    console.log('PASS no spurious suggestions on this fixture');
  }
  await open(silent);
  assert(await at('#mute').isEnabled());
  await exportFile('cut-with-sound.mp4', 1.237, 4.841, true);
  await exportFile('cut-muted.mp4', 1.237, 4.841, false);
  await exportFile('cut-web.webm', 1.237, 4.841, true, 'webm');
  await open(portrait);
  await at('[data-layout="detail"]').click();
  await exportFile('portrait-reframed.mp4', 0, 2.7, false);
  await open(rotation);
  await exportFile('rotation-reframed.mp4', 0, 2.3, false);
  await open(webm);
  await at('#find').click();
  await at('#applySuggestions').waitFor();
  assert.equal(await at('.results li').count(), 3);
  await at('.results li:first-child input').uncheck();
  await at('#applySuggestions').click();
  assert.equal(await at('#cues .row').count(), 2);
  assert.equal(await at('.stamp').first().inputValue(), '00:00.00');
  await exportFile('webm-to-avc.mp4', 0.3, 7.2, false);
  assert.deepEqual(net, []);
  assert.deepEqual(errors, []);
  console.log('PASS fixture suite');
} finally {
  await b.close();
}
