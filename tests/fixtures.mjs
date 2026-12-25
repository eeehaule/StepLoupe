// Extra end-to-end checks on locally generated media. No personal files or live microphone.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { mkdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launch } from '../scripts/browser.mjs';
import { selectionCoverage } from './coverage.mjs';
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
const shifted = fixture('shifted.mp4', ['-itsoffset', '2', '-i', source, '-c', 'copy']);
const selection = resolve('demo/selection.mp4');
const withActivity = fixture('selection-motion.mp4', [
  '-i',
  selection,
  '-f',
  'lavfi',
  '-i',
  'color=c=0xff7700:s=16x16:r=24:d=9',
  '-filter_complex',
  "[0:v][1:v]overlay=x='100+125*t':y=783:shortest=1",
  ...h264,
]);
const chapters = fixture('chapters.mp4', [
  '-f',
  'lavfi',
  '-i',
  "color=c=red:s=640x360:r=24:d=5,drawbox=color=green:t=fill:enable='gte(t,1)',drawbox=color=blue:t=fill:enable='gte(t,2)',drawbox=color=yellow:t=fill:enable='gte(t,3)',drawbox=color=purple:t=fill:enable='gte(t,4)'",
  ...h264,
]);
const offset = fixture('offset.mp4', ['-itsoffset', '2', '-i', chapters, '-c', 'copy']);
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
    await page.goto(pathToFileURL(resolve('docs/index.html')).href + '?edit=video&lang=zh');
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
    console.log(
      'PASS',
      name,
      'duration',
      result.format.duration,
      'audio',
      audio?.codec_name || 'none'
    );
    await page.keyboard.press('Escape');
    return path;
  }
  await open(offset);
  // New recordings start with the entire screen. Exercise both the overview
  // and the close-up pixel below using the same explicit layout as before.
  assert.equal(await at('[data-layout="overview"]').getAttribute('aria-pressed'), 'true');
  await at('[data-layout="duo"]').click();
  assert.equal(await at('#seek').getAttribute('max'), '5');
  assert.equal(await at('#time').textContent(), '00:00.00');
  await at('#seek').evaluate((s) => {
    s.value = '2.25';
    s.dispatchEvent(new Event('input'));
  });
  await page.waitForFunction(() => !document.querySelector('video').seeking);
  // Blue is the third second of the visible video. Red would mean the two
  // seconds of leading timestamps are still being counted by the playhead.
  assert(
    await at('#output').evaluate(
      (c) => c.getContext('2d').getImageData(350, 920, 1, 1).data[2] > 220
    )
  );
  const clip = await exportFile('offset-cut.mp4', 1.25, 3.75, false);
  const rgb = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-xerror',
      '-i',
      clip,
      '-vf',
      'crop=8:8:352:918,scale=1:1:flags=area,format=rgb24',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { windowsHide: true }
  );
  assert.equal(rgb.status, 0);
  assert.equal(rgb.stdout.length, 75 * 3);
  const [green, blue, yellow] = [4, 35, 69].map((n) => rgb.stdout.subarray(n * 3, n * 3 + 3));
  assert(green[1] > 84 && green[0] < 35 && green[2] < 35);
  assert(blue[2] > 220 && blue[0] < 35);
  assert(yellow[0] > 200 && yellow[1] > 200 && yellow[2] < 35);
  const verifyTimes = async (file) => {
    await open(file);
    await at('#find').click();
    await at('#applySuggestions').waitFor();
    const times = await at('.results .shot').evaluateAll((rows) => rows.map((r) => r.textContent));
    await page.keyboard.press('Escape');
    return times;
  };
  const regular = await verifyTimes(resolve(source));
  assert.equal(regular.length, 3);
  assert.deepEqual(await verifyTimes(shifted), regular);
  console.log('PASS positive timestamp offsets in preview, suggestions, trim and decoded pixels');
  // The targets are recorded separately from the unannotated 24 fps file.
  // The editor receives only the MP4. Use the exported edit data to check
  // the same lower-panel geometry, including smooth moves, before each change.
  for (const file of [selection, withActivity]) {
    await open(file);
    await at('#find').click();
    await at('#applySuggestions').waitFor();
    assert.equal(await at('.results li').count(), 3);
    await at('#applySuggestions').click();
    await at('#project').click();
    const [edit] = await Promise.all([page.waitForEvent('download'), at('#saveEdits').click()]);
    const json = await readFile(await edit.path(), 'utf8');
    assert.equal(JSON.parse(json).cues.length, 3);
    for (let before = 1; before <= 9; before++) {
      assert.deepEqual(
        selectionCoverage(json, before),
        [true, true, true],
        before + ' frames early'
      );
    }
    console.log('PASS three cursor-free targets in the close-up over nine preceding source frames');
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
