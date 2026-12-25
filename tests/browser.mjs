import { launch } from '../scripts/browser.mjs';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const base = pathToFileURL(resolve('docs/index.html')).href;
const out = resolve('.qa');
await mkdir(out, { recursive: true });
const browser = await launch();
const errors = [],
  requests = [],
  findings = [],
  files = [];
const page = await browser.newPage({
  viewport: { width: 1440, height: 960 },
  acceptDownloads: true,
  locale: 'en-US',
});
page.setDefaultTimeout(10000);
page.on('pageerror', (error) => errors.push(String(error)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 240));
});
page.on('request', (r) => {
  if (/^https?:/.test(r.url())) requests.push(r.url());
});
const check = (n) => console.log('PASS', n);
const $ = (s) => page.locator(s);
const click = (s) => $(s).click();
const audit = async (tag) => {
  const r = await page.evaluate(async () => {
    const report = await window.axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'],
    });
    return report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]);
  });
  if (r.length) findings.push([tag, r]);
};
async function snap(name) {
  await page.screenshot({ path: resolve(out, name + '.png'), fullPage: true });
}
async function download(selector, name) {
  const [job] = await Promise.all([page.waitForEvent('download'), click(selector)]);
  const path = resolve(out, name);
  await job.saveAs(path);
  assert.equal(await job.failure(), null);
  const size = (await stat(path)).size;
  assert(size > 64);
  files.push({ name, size });
  return path;
}
async function openFile(path, dirty = false) {
  await $('#file').setInputFiles(path);
  if (dirty) await click('#accept');
  await page.waitForFunction(() => document.querySelector('#loading').hidden);
}
async function pressEscape() {
  await page.keyboard.press('Escape');
  await $('#panel').waitFor({ state: 'hidden' });
}
async function seek(t) {
  await $('#seek').evaluate((input, t) => {
    input.value = t;
    input.dispatchEvent(new Event('input'));
  }, t);
  await page.waitForFunction(() => !document.querySelector('video').seeking);
}
async function aimAt(selector, x, y, modifiers = []) {
  const { width, height } = await $(selector).boundingBox();
  await $(selector).click({ position: { x: width * x, y: height * y }, modifiers });
}
async function pixel(selector, x, y) {
  return $(selector).evaluate(
    (canvas, [x, y]) =>
      Array.from(
        canvas.getContext('2d').getImageData(canvas.width * x, canvas.height * y, 1, 1).data
      ),
    [x, y]
  );
}
async function resize(w, h) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(75);
  const result = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    Array.from(document.querySelectorAll('button,.toolhead,.stepsBar,nav'))
      .filter((n) => n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 2)
      .map((n) => n.id || n.className),
  ]);
  assert.equal(result[0], w, 'Horizontal overflow at ' + w + 'px');
  assert.deepEqual(result[1], [], 'Clipped buttons at ' + w + 'px');
}
function probe(file) {
  const run = spawnSync(
    'ffprobe',
    [
      '-loglevel',
      'error',
      '-show_entries',
      'stream=codec_name,codec_type,width,height:format=duration:format_tags=artist,title',
      '-of',
      'json',
      file,
    ],
    { encoding: 'utf8', windowsHide: true }
  );
  if (run.status !== 0)
    throw Error(run.stderr || 'ffprobe is required to validate exported media.');
  return JSON.parse(run.stdout);
}
async function saveMovie(name, w = 720, format = 'mp4', start = 0, end = 9.5, sound = false) {
  await click('#export');
  await $('#format').selectOption(format);
  await $('#size').selectOption(String(w));
  await $('#start').fill(String(start));
  await $('#end').fill(String(end));
  if (!(await $('#audio').isDisabled())) await $('#audio').setChecked(sound);
  await click('#render');
  await page.waitForSelector('#downloadVideo, #content p.warning', { timeout: 85000 });
  if (!(await $('#downloadVideo').isVisible()))
    throw Error('Export failed: ' + (await $('#content').innerText()));
  assert.equal(await $('.feedback').evaluate((node) => node.open), false);
  assert.equal(
    await $('.feedback a').getAttribute('href'),
    'https://github.com/eeehaule/StepLoupe/issues/new?template=04-feedback.md'
  );
  const path = await download('#downloadVideo', name);
  const info = probe(path),
    video = info.streams.find((s) => s.codec_type === 'video');
  assert.equal(video.width, w);
  assert.equal(video.height, (w * 16) / 9);
  assert.equal(video.codec_name, format === 'mp4' ? 'h264' : 'vp9');
  assert.equal(
    sound,
    info.streams.some((s) => s.codec_type === 'audio')
  );
  assert(Math.abs(Number(info.format.duration) - (end - start)) < 0.13);
  assert(!info.format.tags?.artist && !info.format.tags?.title);
  await pressEscape();
  check(name + ' independent codec, dimensions, tracks and duration');
  return path;
}
async function projectDownload(key, file) {
  await click('#project');
  return download(key, file);
}
async function dragArea(x0, y0, x1, y1) {
  const r = await $('#stage').boundingBox();
  await page.mouse.move(r.x + x0 * r.width, r.y + y0 * r.height);
  await page.mouse.down();
  await page.mouse.move(r.x + x1 * r.width, r.y + y1 * r.height, { steps: 8 });
  await page.mouse.up();
}
try {
  console.log('Browser', browser.version());
  await page.goto(base + '?edit=video');
  await page.waitForSelector('#cues .row');
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
  assert.equal(await $('.row').count(), 3);
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  await snap('editor-en');
  await audit('desktop');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'home');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'A');
  await click('#work');
  await audit('work');
  assert((await $('#content').textContent()).includes('OpenAI Codex'));
  assert.deepEqual(await $('#content a').evaluateAll((a) => a.map((el) => el.href)), [
    'https://github.com/eeehaule',
    'https://github.com/eeehaule/StepLoupe/issues/new?template=03-role.md',
    'https://github.com/eeehaule/StepLoupe/issues/new?template=02-collaboration.md',
  ]);
  await pressEscape();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'work');
  await $('#help').focus();
  await page.keyboard.press('Enter');
  await $('#panel').waitFor();
  await pressEscape();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'help');
  await $('#stage').focus();
  await page.keyboard.press('ArrowRight');
  assert(!(await $('#undo').isDisabled()));
  await page.keyboard.press('Control+z');
  assert(await $('#undo').isDisabled());
  await click('#redo');
  await click('#undo');
  await click('#play');
  await page.waitForFunction(() => document.querySelector('video').currentTime > 0.14);
  await click('#play');
  assert(await page.evaluate(() => document.querySelector('video').paused));
  check('keyboard, focus return, playback, undo and redo');

  for (const lang of ['en', 'zh']) {
    if (lang === 'zh') await click('#locale');
    for (const w of [
      320, 360, 390, 480, 486, 680, 681, 768, 900, 901, 1024, 1140, 1141, 1279, 1280, 1366, 1440,
    ]) {
      await resize(w, w > 900 ? 900 : 830);
      for (const selector of ['.gh', '#work', w <= 900 ? '.entry strong' : '.purpose']) {
        const b = await $(selector).boundingBox();
        assert(
          b && b.y >= 0 && b.y + b.height < 100 && b.x >= 0 && b.x + b.width <= w + 1,
          selector + ' first view at ' + w
        );
      }
      if (w === 320) {
        await click('#work');
        await audit('work ' + lang);
        assert.equal(await $('#panel').evaluate((el) => el.scrollWidth <= el.clientWidth), true);
        await pressEscape();
      }
      if (w === 320) {
        await audit('mobile ' + lang);
        await snap('small-' + lang);
      }
      if (w === 390) {
        await click('#showPreview');
        await snap('preview-' + lang);
        await audit('preview ' + lang);
        await click('#showEdit');
      }
    }
  }
  await snap('editor-zh');
  check('responsive editing and preview in both languages');
  await click('#locale');
  await click('[data-layout=overview]');
  await seek(2);
  await aimAt('#stage', 0.51, 0.24, ['Shift']);
  assert.equal(await $('[data-layout=duo]').getAttribute('aria-pressed'), 'true');
  assert(await $('#compare').isEnabled());
  assert.equal(await $('.row').count(), 4);
  const targeted = JSON.parse(
    await readFile(await projectDownload('#saveEdits', 'shift-click.json'), 'utf8')
  );
  assert.equal(targeted.cues[1].t, 2);
  assert(
    Math.abs(targeted.cues[1].x - 0.51) < 0.005 && Math.abs(targeted.cues[1].y - 0.24) < 0.005
  );
  await aimAt('#stage', 0.31, 0.65, ['Shift']);
  assert.equal(await $('.row').count(), 4);
  await click('#undo');
  assert.equal(await $('.row').count(), 3);
  assert.equal(await $('[data-layout=overview]').getAttribute('aria-pressed'), 'true');
  await click('#undo');
  assert.equal(await $('[data-layout=duo]').getAttribute('aria-pressed'), 'true');
  await seek(0);
  check('Shift-click adds a focused cue in one undoable action, duplicate time rejected');
  await saveMovie('demo-portrait.mp4', 1080);
  const readCaptions = () => $('.stepName').allTextContents();
  const originalCaptions = await readCaptions();
  await click('#find');
  await $('#applySuggestions').waitFor();
  assert(await $('#reuse').isChecked());
  assert.equal(await $('#applySuggestions').innerText(), 'Use 3 steps');
  assert((await $('.reviewInfo span').innerText()).includes('Still at'));
  assert((await $('.results .shot small').first().innerText()).startsWith('Starts at 00:00'));
  await $('#reuse').uncheck();
  assert((await $('#reviewWarning').innerText()).includes('clears all captions'));
  await $('#reuse').check();
  assert(!(await $('#reviewWarning').innerText()).includes('clears all captions'));
  for (const b of await $('.results input').all()) await b.uncheck();
  assert(await $('#applySuggestions').isDisabled());
  assert((await $('#reviewWarning').innerText()).includes('at least one'));
  await $('.results li:nth-child(3) input').check();
  assert.equal(await $('#applySuggestions').innerText(), 'Use 1 step');
  assert((await $('#reviewWarning').innerText()).includes('00:00'));
  for (const b of await $('.results input').all()) await b.check();
  await $('.results li:nth-child(2) input').uncheck();
  assert.equal(await $('#applySuggestions').innerText(), 'Use 2 steps');
  await click('#applySuggestions');
  assert.deepEqual(await readCaptions(), [originalCaptions[0], originalCaptions[2]]);
  await click('#undo');
  assert.deepEqual(await readCaptions(), originalCaptions);
  check('skipping a suggested shot keeps the correct captions and is reversible');
  await click('#project');
  await audit('project');
  await pressEscape();
  await seek(2.15);
  await click('#newStep');
  assert.equal(await $('.row').count(), 4);
  await $('#caption').fill('Give it a name <clip>');
  await page.keyboard.press('Tab');
  await $('#startTime').fill('00:02.10');
  await page.keyboard.press('Enter');
  await click('#styleToggle');
  await $('#title').fill('Frame A 现场');
  await page.keyboard.press('Tab');
  await $('#zoom').focus();
  await page.keyboard.press('ArrowRight');
  await click('[data-color=paper]');
  await click('[data-layout=detail]');
  await click('#compare');
  await click('#compare');
  await click('#expand');
  await $('#lightSeek').focus();
  await page.keyboard.press('ArrowRight');
  await pressEscape();
  await click('[data-layout=duo]');
  await click('[data-color=night]');
  const edits = await projectDownload('#saveEdits', 'edits.json');
  const data = JSON.parse(await readFile(edits, 'utf8'));
  assert.equal(data.title, 'Frame A 现场');
  assert.equal(data.cues[1].t, 2.1);
  assert.equal(data.cues.length, 4);
  assert(!JSON.stringify(data).includes('Fieldprint.mp4'));
  const srt = await projectDownload('#srt', 'edits.srt');
  assert((await readFile(srt, 'utf8')).includes('Give it a name ‹clip›'));
  await seek(2.25);
  await projectDownload('#png', 'still.png');
  await click('#project');
  await $('#json').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"oops": 1}'),
  });
  await $('#toast.error').waitFor();
  assert.equal(await $('.row').count(), 4);
  await click('#project');
  await $('#json').setInputFiles(edits);
  await $('#panel').waitFor({ state: 'hidden' });
  assert.equal(await $('#title').inputValue(), 'Frame A 现场');
  check('time edits, SRT, PNG, saved project, invalid and restored JSON');
  await click('#export');
  await $('#start').fill('8');
  await $('#end').fill('1');
  assert(await $('#render').isDisabled());
  await pressEscape();
  await click('#export');
  await click('#render');
  await click('#abort');
  await $('#panel').waitFor({ state: 'hidden' });
  assert.equal(await $('.row').count(), 4);
  check('invalid time range and cancel without losing edits');
  await click('#find');
  await $('#applySuggestions').waitFor();
  await snap('suggestions');
  await audit('suggestions');
  assert.equal(await $('.results li').count(), 3);
  assert.equal(await $('.results canvas').count(), 3);
  const firstThumb = $('.results canvas').first();
  const initial = await firstThumb.evaluate((el) => el.toDataURL());
  assert(await $('#resetAim').isDisabled());
  await $('#reviewFrame').focus();
  await page.keyboard.press('Shift+ArrowRight');
  assert(!(await $('#resetAim').isDisabled()));
  assert.notEqual(await firstThumb.evaluate((el) => el.toDataURL()), initial);
  await click('#resetAim');
  assert.equal(await firstThumb.evaluate((el) => el.toDataURL()), initial);
  // Set a known crop in the review UI. The yellow border and projected location
  // of the mask must not depend on how automatic detection evolves.
  if (await $('#fitTargets').isChecked()) await $('#fitTargets').uncheck();
  await aimAt('#reviewFrame', 0.1, 460 / 900);
  assert(!(await $('#resetAim').isDisabled()));
  await click('.results li:nth-child(2) button');
  for (const box of await $('.results input').all()) await box.uncheck();
  assert(await $('#applySuggestions').isDisabled());
  for (const box of await $('.results input').all()) await box.check();
  await click('#applySuggestions');
  assert.equal(await $('.row').count(), 3);
  await click('#undo');
  assert.equal(await $('.row').count(), 4);
  await click('#redo');
  assert.equal(await $('.row').count(), 3);
  const applied = JSON.parse(
    await readFile(await projectDownload('#saveEdits', 'applied.json'), 'utf8')
  );
  assert(
    Math.abs(applied.cues[0].x - 0.1) < 0.005 && Math.abs(applied.cues[0].y - 460 / 900) < 0.005
  );
  assert.deepEqual(Object.keys(applied.cues[0]).sort(), ['still', 't', 'text', 'x', 'y', 'z']);
  for (const [i, c] of applied.cues.entries()) {
    assert(c.still >= c.t && c.still < (applied.cues[i + 1]?.t ?? applied.source.duration));
  }
  check('three suggested stops and restoration after applying them');
  const baseline = await saveMovie('unmasked.mp4', 720, 'mp4', 0.1, 1.5);
  await click('#mask');
  await dragArea(0.034, 0.395, 0.178, 0.547);
  await audit('masks');
  await snap('masks');
  assert.equal(await $('#maskCount').textContent(), '1');
  await click('#maskDone');
  await click('#find');
  await $('#reviewFrame').waitFor();
  // The source point is covered in both the overview and a re-aimed crop.
  if (await $('#fitTargets').isChecked()) await $('#fitTargets').uncheck();
  await aimAt('#reviewFrame', 0.11, 0.47);
  assert.deepEqual(await pixel('#reviewFrame', 0.11, 0.47), [9, 20, 27, 255]);
  assert.deepEqual(await pixel('.results li:first-child canvas', 0.39, 0.5), [9, 20, 27, 255]);
  await pressEscape();
  assert.equal(await $('#maskCount').textContent(), '1');
  check('suggestion correction, exact reset, both masked review surfaces, cancel');
  const hidden = await saveMovie('masked.mp4', 720, 'mp4', 0.1, 1.5);
  function extract(path, t) {
    const frame = spawnSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-ss',
        String(t),
        '-i',
        path,
        '-frames:v',
        '1',
        '-pix_fmt',
        'rgb24',
        '-f',
        'rawvideo',
        'pipe:1',
      ],
      { maxBuffer: 5000000, windowsHide: true }
    );
    assert.equal(frame.status, 0);
    assert.equal(frame.stdout.length, 720 * 1280 * 3);
    return frame.stdout;
  }
  // This fixture has a title and empty captions. Check the interiors of both
  // projected rectangles at the beginning, middle and end against an unmasked render.
  for (const t of [0, 0.68, 1.32]) {
    const clear = extract(baseline, t),
      covered = extract(hidden, t);
    for (const [x0, y0, x1, y1] of [
      [62, 414, 146, 460],
      [124, 803, 426, 971],
    ]) {
      let dark = 0,
        changed = 0,
        n = 0;
      for (let u = x0; u <= x1; u++)
        for (let v = y0; v <= y1; v++) {
          const k = 3 * (720 * v + u);
          if (Math.max(...covered.subarray(k, k + 3)) < 50) dark++;
          if (
            Math.abs(covered[k] - clear[k]) +
              Math.abs(covered[k + 1] - clear[k + 1]) +
              Math.abs(covered[k + 2] - clear[k + 2]) >
            60
          )
            changed++;
          n++;
        }
      assert.equal(dark, n, 'exposed mask pixels at ' + t + ' s, panel ' + y0);
      assert(changed / n > 0.6, 'test region must actually cover source content');
    }
  }
  check('full view and close-up both mask fixture pixels');
  const old = await $('#filename').textContent();
  await openFile(
    { name: 'damaged.mp4', mimeType: 'video/mp4', buffer: Buffer.from('broken') },
    true
  );
  await $('#toast.error').waitFor();
  assert.equal(await $('#filename').textContent(), old);
  await openFile('assets/fieldprint.mp4', true);
  assert.equal(await $('.row').count(), 1);
  assert.equal(await $('#viewLabels').inputValue(), '');
  assert.equal(await $('#play').innerText(), 'Play');
  await dragArea(0.15, 0.4, 0.73, 0.24);
  await seek(3);
  await $('#stage').focus();
  await page.keyboard.press('k');
  assert.equal(await $('.row').count(), 2);
  await saveMovie('hand-framed.webm', 720, 'webm', 1, 3.7);
  check('corrupt input preserved old work, local import, manual reframing and shortcut');
  await click('#project');
  await click('#selectionExample');
  await click('#decline');
  assert.equal(await $('#filename').textContent(), 'fieldprint.mp4');
  assert.equal(await $('.row').count(), 2);
  await click('#project');
  await click('#selectionExample');
  await click('#accept');
  await $('#applySuggestions').waitFor();
  assert.equal(await $('#filename').textContent(), 'Selection.mp4');
  assert.equal(await $('.results li').count(), 3);
  await pressEscape();
  assert.equal(await $('.row').count(), 1);
  await click('#project');
  await click('#exampleAgain');
  await page.waitForFunction(
    () => document.querySelector('#filename').textContent === 'Fieldprint.mp4'
  );
  assert.equal(await $('.row').count(), 3);
  await page.goto(base + '?edit=video&lang=zh');
  await page.waitForSelector('#cues .row');
  assert.equal(await $('#filename').textContent(), 'Fieldprint-zh.mp4');
  assert.equal(await $('#play').innerText(), '播放示例');
  assert.equal(await $('#viewLabels').inputValue(), 'zh');
  const sampleCaptions = await readCaptions();
  for (const [i, word] of ['日落', '印章', '保存海报'].entries())
    assert(sampleCaptions[i].includes(word));
  const still = () => $('#output').evaluate((el) => el.toDataURL());
  const original = await still();
  await click('#styleToggle');
  await $('#viewLabels').selectOption('');
  assert((await still()) !== original);
  await click('#undo');
  assert.equal(await $('#viewLabels').inputValue(), 'zh');
  assert.equal((await still()) === original, true);
  await click('#compare');
  assert((await $('#viewHelp').innerText()).includes('不影响导出'));
  await click('#compare');
  await click('[data-layout=detail]');
  assert(await $('#viewLabelsField').isHidden());
  assert((await $('#viewHelp').innerText()).includes('只显示框里'));
  await click('[data-layout=overview]');
  assert((await $('#viewHelp').innerText()).includes('不做局部放大'));
  await click('[data-layout=duo]');
  assert(await $('#viewLabelsField').isVisible());
  await click('#find');
  await $('#reviewFrame').waitFor();
  assert.equal(await $('.results li').count(), 3);
  assert.equal(await $('#applySuggestions').innerText(), '使用选中的 3 步');
  await $('.results li:nth-child(2) input').uncheck();
  assert.equal(await $('#applySuggestions').innerText(), '使用选中的 2 步');
  await $('.results li:nth-child(1) input').uncheck();
  assert.equal(await $('#applySuggestions').innerText(), '使用选中的 1 步');
  assert((await $('#reviewWarning').innerText()).includes('00:00'));
  await pressEscape();
  assert.deepEqual(await readCaptions(), sampleCaptions);
  await saveMovie('demo-portrait-zh.mp4', 1080);
  check('Chinese sample, labels, layout hints, live step count and caption warnings');
  await page.goto(base + '?example=selection&lang=zh');
  await $('#applySuggestions').waitFor();
  assert.equal(await $('.results li').count(), 3);
  assert.equal(await $('.row').count(), 1);
  await click('#applySuggestions');
  assert.equal(await $('.row').count(), 3);
  check('built-in sign-up example, canceled replacement, draft and direct link');
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  console.log('Accessibility findings', JSON.stringify(findings));
  assert.deepEqual(findings, []);
  check('no JS/console errors, external requests or axe findings in tested states');
  await writeFile(
    resolve(out, 'report.json'),
    JSON.stringify({ browser: browser.version(), files, findings, requests, errors }, null, 2)
  );
} catch (e) {
  console.error('Browser diagnostics', errors, findings);
  await snap('failure');
  throw e;
} finally {
  await browser.close();
}
