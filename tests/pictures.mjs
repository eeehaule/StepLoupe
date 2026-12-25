import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from '../scripts/browser.mjs';

const browser = await launch(),
  errors = [],
  requests = [];
const out = resolve('.qa/pictures');
await mkdir(out, { recursive: true });
const local = (path) => pathToFileURL(resolve(path)).href;
const editor = local('docs/index.html');
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const pass = (msg) => console.log('PASS', msg);
async function open(url, options = {}) {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    locale: 'zh-CN',
    acceptDownloads: true,
    ...options,
  });
  page.setDefaultTimeout(8500);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url().slice(0, 120));
  });
  await page.context().setOffline(true);
  await page.goto(url);
  return page;
}
async function audit(page) {
  const issues = await page.evaluate(async () => {
    const results = await window.axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'],
    });
    return results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]);
  });
  assert.deepEqual(issues, []);
}
async function save(page, selector, name) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
  const path = resolve(out, name);
  await file.saveAs(path);
  assert.equal(await file.failure(), null);
  return path;
}
async function point(page, selector, x, y) {
  const el = page.locator(selector);
  await el.scrollIntoViewIfNeeded();
  const r = await el.boundingBox();
  return [r.x + x * r.width, r.y + y * r.height];
}
async function drag(page, selector, from, to) {
  await page.mouse.move(...(await point(page, selector, ...from)));
  await page.mouse.down();
  await page.mouse.move(...(await point(page, selector, ...to)), { steps: 6 });
  await page.mouse.up();
}
async function pixel(el, x, y) {
  return el.evaluate(
    async (source, pos) => {
      if (source.decode) await source.decode();
      const w = source.naturalWidth || source.width,
        h = source.naturalHeight || source.height;
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const ctx = c.getContext('2d');
      ctx.drawImage(source, -Math.floor(w * pos.x), -Math.floor(h * pos.y));
      return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
    },
    { x, y }
  );
}
const covered = (rgb) => rgb.every((v) => v < 40);
const shot = (i) => resolve('assets/stills/roster-zh-' + i + '.webp');
const hint = '先筛选，再全选。<示例> & “18”';
try {
  const p = await open(editor + '?lang=zh');
  const $ = (s) => p.locator(s),
    click = (s) => $(s).click();
  await $('.lessonSpot').waitFor();
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), click('#imageFirst')]);
  await chooser.setFiles([shot(1), shot(2), shot(3)]);
  await $('#picPrompt').waitFor();
  assert.equal(await $('.picThumb').count(), 3);
  await p.addScriptTag({ path: axe });
  await audit(p);
  const step = '选择待确认的 18 人';
  await $('#picTitle').fill('只给待确认的人发提醒');
  await $('#picCaption').fill(step);
  await p.mouse.click(...(await point(p, '#picSurface', 0.458, 0.345)));
  await $('#picFrame').waitFor();
  assert(
    (await $('#picFrame').boundingBox()).width < (await $('#picSurface').boundingBox()).width * 0.26
  );
  await click('#picCrop');
  await $('.practiceHit').waitFor();
  assert(await $('#downloadLesson').isHidden());
  for (const x of [0.26, 0.655]) {
    await p.mouse.click(...(await point(p, '.lessonMap', x, 0.345)));
    await $('.wrongClue').waitFor();
  }
  await p.mouse.click(...(await point(p, '.lessonMap', 0.458, 0.345)));
  await $('.lessonDone').waitFor();
  await click('#closePanel');
  await click('#picMistakes');
  await drag(p, '#areaMap', [0.182, 0.46], [0.32, 0.54]);
  await $('#areaText').fill(hint);
  await click('#saveAreas');
  assert.equal(await $('.wrongClue').innerText(), hint);
  await click('#closePanel');
  assert.equal(await $('.picNote').count(), 1);
  await click('#picUndo');
  assert.equal(await $('.picNote').count(), 0);
  await click('#picRedo');
  assert.equal(await $('.picNote').count(), 1);
  await click('#picDuplicate');
  assert.equal(await $('.picThumb').count(), 4);
  await click('#picAfter');
  assert.equal(await $('.picThumb[aria-pressed="true"]').getAttribute('data-step'), '2');
  await click('#picDelete');
  assert.equal(await $('.picThumb').count(), 3);
  await click('[data-step="1"].picThumb');
  await drag(p, '#picSurface', [0.17, 0.45], [0.34, 0.55]);
  await $('#picCaption').fill('全选这 18 人');
  await p.mouse.click(...(await point(p, '#picSurface', 0.22, 0.5)));
  await click('#picMask');
  await drag(p, '#picSurface', [0.18, 0.43], [0.3, 0.57]);
  assert(covered(await pixel($('#picCrop canvas'), 0.5, 0.5)));
  await click('#picUndo');
  assert(!covered(await pixel($('#picCrop canvas'), 0.5, 0.5)));
  await click('#picRedo');
  await click('.picThumb[data-step="2"]');
  await click('#picResult');
  assert(await $('#picFields').isHidden());
  await click('.picThumb[data-step="0"]');
  await audit(p);
  await click('#picPreview');
  await $('#firstMode').selectOption('practice');
  assert(await $('#changeFrame').isHidden());
  const initial = await save(p, '#downloadLesson', 'initial.html');
  const raw = await readFile(initial, 'utf8');
  assert(!/<script|<video|<audio|file:\/\/|https?:\/\/|roster-zh-1/i.test(raw));
  await click('#closePanel');
  await click('#home');
  await $('.lessonSpot').waitFor();
  pass(
    'multi-image import, separate adjacent answers, a custom mistake, reorder, masking, undo and an outcome'
  );
  const check = async (path) => {
    const reader = await open(local(path), {
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const v = (s) => reader.locator(s + ':visible');
    await v('.misTarget').tap();
    assert.equal(await v('.wrongClue').innerText(), hint);
    await v('.practiceHit').tap();
    await v('.getHint').tap();
    assert(covered(await pixel(v('.lessonMap img'), 0.22, 0.5)));
    assert(covered(await pixel(v('.lessonDetail img'), 0.5, 0.5)));
    await v('.practiceHit').tap();
    await v('.outcome').waitFor();
    await reader.close();
  };
  await check(initial);
  const [reopen] = await Promise.all([p.waitForEvent('filechooser'), click('#reopenGuide')]);
  await reopen.setFiles(initial);
  await $('#picCaption').waitFor();
  assert.equal(await $('#picCaption').inputValue(), step);
  assert.equal(await $('.picNote span').innerText(), hint);
  await click('.picThumb[data-step="1"]');
  assert(await $('#picClear').isHidden());
  assert(covered(await pixel($('#picBase'), 0.22, 0.5)));
  await $('#picCaption').fill('改过的第二步');
  await click('#picPreview');
  assert.equal(await $('#firstMode').inputValue(), 'practice');
  const second = await save(p, '#downloadLesson', 'edited.html');
  assert((await readFile(second, 'utf8')).includes('改过的第二步'));
  await click('#closePanel');
  await check(second);
  pass(
    'script-free touch replay, reopen HTML, edit and download again without revealing masked pixels'
  );
  await $('#picTitle').fill('保留这份内容');
  await click('#home');
  await $('#guideInput').setInputFiles(initial);
  await click('#decline');
  await click('#editSample');
  assert.equal(await $('#picTitle').inputValue(), '保留这份内容');
  await click('#home');
  await $('#guideInput').setInputFiles({
    name: 'other.html',
    mimeType: 'text/html',
    buffer: Buffer.from('<p>Unrelated HTML document</p>'),
  });
  await click('#accept');
  await $('#toast').waitFor();
  await click('#editSample');
  assert.equal(await $('#picTitle').inputValue(), '保留这份内容');
  await p.close();
  pass('cancel and invalid guide leave previous edits intact');
  const phone = await open(editor + '?lang=en&screens=roster&step=2', {
    viewport: { width: 320, height: 590 },
    isMobile: true,
    hasTouch: true,
  });
  const q = (s) => phone.locator(s);
  await q('#picFrame').waitFor();
  assert.match(await q('#picCaption').inputValue(), /everyone/);
  await q('#picBox').tap();
  await phone.touchscreen.tap(...(await point(phone, '#picSurface', 0.86, 0.18)));
  await q('#picUndo').tap();
  await q('#picPreview').tap();
  await q('.practiceHit').waitFor();
  assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await q('.practiceHit').tap();
  await q('#editLessonStep').tap();
  assert.match(await q('#picCaption').inputValue(), /everyone/);
  await phone.close();
  pass('320 px screenshot editor, change target, undo and return to the same step');
  const maker = await open(editor + '?lang=en&demo=roster', {
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
  });
  const m = (s) => maker.locator(s);
  await m('#makeFirst').tap();
  await m('#picPrompt').waitFor();
  await m('#picBase').evaluate((e) => e.decode());
  // First pick the wrong row. A size badge used to intercept the next tap.
  await maker.touchscreen.tap(...(await point(maker, '#picSurface', 0.225, 0.5)));
  assert.match(await m('#picReturn').innerText(), /misses/);
  await maker.touchscreen.tap(...(await point(maker, '#picSurface', 0.46, 0.345)));
  await m('#picMistakes.primary').waitFor();
  await maker.addScriptTag({ path: axe });
  await audit(maker);
  await m('#picMistakes').tap();
  assert.match(await m('#areaText').inputValue(), /110/);
  await m('#areaText').fill('ignore this');
  await m('#cancelAreas').tap();
  await m('#closePanel').tap();
  assert.equal(await m('.picNote').count(), 0);
  await m('#picMistakes').tap();
  await m('#areaText').fill(hint);
  await m('#saveAreas').tap();
  assert.equal(await m('.wrongClue').innerText(), hint);
  const question = await save(maker, '#downloadLesson', 'question.html');
  const choose = async (list) => {
    const [file] = await Promise.all([maker.waitForEvent('filechooser'), m('#startOwn').tap()]);
    await file.setFiles(list);
  };
  await choose([]);
  assert.equal(await m('.wrongClue').innerText(), hint);
  await choose([shot(2), shot(3)]);
  await m('#picPrompt').waitFor();
  assert.equal(await m('.picThumb').count(), 2);
  assert.equal(await m('#picTitle').inputValue(), '');
  assert.equal(await m('.picNote').count(), 0);
  await m('#picCaption').fill('First instruction');
  await m('.picThumb[data-step="1"]').tap();
  assert.equal(await m('#picCaption').inputValue(), '');
  await m('.picThumb[data-step="0"]').tap();
  assert.equal(await m('#picCaption').inputValue(), 'First instruction');
  await maker.close();
  const offline = await open(local(question), { javaScriptEnabled: false });
  const a = (s) => offline.locator(s + ':visible');
  await a('.misTarget').click();
  assert.equal(await a('.wrongClue').innerText(), hint);
  await a('.followStart').click();
  await a('.guidedTarget').click();
  assert.equal(await a('.guidedReason').innerText(), hint);
  await a('.lessonSpot').click();
  await a('.outcome').waitFor();
  await offline.close();
  pass(
    'make a question, repick, cancel draft, change hint and use it in both modes without scripts'
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
} finally {
  await browser.close();
}
