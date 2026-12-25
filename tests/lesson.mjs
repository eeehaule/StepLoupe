import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { launch } from '../scripts/browser.mjs';

const browser = await launch();
const base = pathToFileURL(resolve('docs/index.html')).href;
const out = resolve('.qa', 'guides');
await mkdir(out, { recursive: true });
const errors = [],
  requests = [];
const pass = (msg) => console.log('PASS', msg);
const require = createRequire(import.meta.url);
async function pageWith(options = {}) {
  const page = await browser.newPage({
    locale: 'zh-CN',
    viewport: { width: 1366, height: 695 },
    ...options,
  });
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 200));
  });
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url());
  });
  await page.context().setOffline(true);
  return page;
}
async function audit(page) {
  const issues = await page.evaluate(async () =>
    (
      await window.axe.run(document, {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'],
      })
    ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)])
  );
  assert.deepEqual(issues, []);
}
async function pixel(locator, x, y) {
  return locator.evaluate(
    async (el, [x, y]) => {
      let canvas = el;
      if (el.tagName === 'IMG') {
        await el.decode();
        canvas = document.createElement('canvas');
        canvas.width = el.naturalWidth;
        canvas.height = el.naturalHeight;
        canvas.getContext('2d').drawImage(el, 0, 0);
      }
      return [
        ...canvas
          .getContext('2d')
          .getImageData(Math.floor(x * canvas.width), Math.floor(y * canvas.height), 1, 1).data,
      ].slice(0, 3);
    },
    [x, y]
  );
}
async function masked(locator, x, y) {
  const rgb = await pixel(locator, x, y);
  assert(
    rgb.every((n, i) => Math.abs(n - [9, 20, 27][i]) <= 5),
    'mask ' + rgb.join(',')
  );
}
const close = (a, b) => assert(Math.abs(a - b) < 1.15, a + ' vs ' + b);
try {
  const p = await pageWith();
  const $ = (s) => p.locator(s);
  const click = (s) => $(s).click();
  const shot = (key) => p.screenshot({ path: resolve(out, key + '.png') });
  const esc = () => p.keyboard.press('Escape');
  const drag = async (x1, y1, x2, y2) => {
    const a = await xy(x1, y1),
      b = await xy(x2, y2);
    await p.mouse.move(...a);
    await p.mouse.down();
    await p.mouse.move(...b, { steps: 6 });
  };
  const xy = async (x, y) => {
    const r = await $('#stage').boundingBox();
    return [r.x + x * r.width, r.y + y * r.height];
  };
  const download = async (selector) => {
    const [file] = await Promise.all([p.waitForEvent('download'), click(selector)]);
    assert.equal(await file.failure(), null);
    return file;
  };
  await p.goto(base + '?edit=video&lang=zh');
  await $('#film[data-ready]').waitFor();
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const original = await $('#focusBox').boundingBox();
  const toggle = await xy(0.934, 0.486);
  await p.mouse.move(...toggle);
  await $('#stage .candidate').waitFor();
  await p.mouse.click(...toggle);
  assert.match(await $('#dimensions').innerText(), /^\d+×\d+$/);
  const chosen = await $('#focusBox').boundingBox();
  assert(chosen.width > chosen.height * 2.5);
  await click('#locale');
  await click('#undo');
  assert.match(await $('#caption').inputValue(), /日落/);
  assert.match(await $('#caption').inputValue(), /Select/);
  assert.equal(await $('#project').getAttribute('data-dirty'), 'false');
  await click('#locale');
  await click('#redo');
  await click('#undo');
  assert.equal(await $('#caption').inputValue(), '选「日落」配色');
  pass('hover, click-to-fit, bilingual undo, redo and unmodified baseline');

  await click('#scale');
  await $('#pixelWidth').fill('1750');
  assert(await $('#applySize').isDisabled());
  await esc();
  assert(await $('#undo').isDisabled());
  await click('#scale');
  for (const [id, v] of [
    ['Width', 98],
    ['Height', 44],
    ['X', 1450],
    ['Y', 411],
  ])
    await $('#pixel' + id).fill(String(v));
  await shot('pixels');
  await audit(p);
  await click('#applySize');
  const r = await $('#stage').boundingBox();
  const d = await $('#focusBox').boundingBox();
  close(d.x, r.x + (r.width * 1450) / 1600);
  close(d.y, r.y + (r.height * 411) / 900);
  close(d.width, (r.width * 98) / 1600);
  close(d.height, (r.height * 44) / 900);
  await click('#scale');
  const large = await $('#sizeBox').boundingBox();
  assert(large.width > d.width * 3);
  const edge = await $('#sizeBox .grip.w').boundingBox();
  const sx = edge.x + edge.width / 2,
    sy = edge.y + edge.height / 2;
  await p.mouse.move(sx, sy);
  await p.mouse.down();
  await p.mouse.move(sx + 36, sy, { steps: 5 });
  await p.mouse.up();
  const number = async (id) => Number(await $('#pixel' + id).inputValue());
  const narrower = await number('Width');
  assert(narrower < 98);
  assert.equal(await number('Height'), 44);
  assert.equal((await number('X')) + narrower, 1548);
  await click('#seeAll');
  assert((await $('#sizeBox').boundingBox()).width < large.width / 2);
  await click('#zoomToBox');
  assert.equal(await number('Width'), narrower);
  await click('#applySize');
  assert((await $('#focusBox').boundingBox()).width < d.width);
  await click('#undo');
  close((await $('#focusBox').boundingBox()).width, d.width);
  pass('dragging a magnified edge preserves the opposite edge, full view and undo');
  await click('#undo');
  close((await $('#focusBox').boundingBox()).x, original.x);
  assert(await $('#undo').isDisabled());
  pass(
    'pixel dimensions reject invalid positions, Escape cancels, one undo restores all four coordinates'
  );

  await click('.row:nth-child(2) .number');
  const z = await $('#zoom').inputValue();
  await click('#newStep');
  await $('#seek').fill('4.77');
  await click('#zoomIn');
  assert.notEqual(await $('#zoom').inputValue(), z);
  await click('#cancelInsert');
  assert.equal(await $('#zoom').inputValue(), z);
  assert.equal(await $('#time').innerText(), '00:03.32');
  assert(await $('#undo').isDisabled());
  await click('#newStep');
  await $('#seek').fill('4.77');
  await drag(0.76, 0.08, 0.995, 0.81);
  await $('#stage .loupe').waitFor();
  await p.mouse.up();
  assert.equal(await $('.row').count(), 4);
  const panel = await $('#focusBox').boundingBox();
  close(panel.width, r.width * 0.235);
  close(panel.height, r.height * 0.73);
  await p.mouse.move(...toggle);
  assert(await $('#stage .candidate').isVisible());
  await p.mouse.click(...toggle);
  const nested = await $('#focusBox').boundingBox();
  assert(nested.height < panel.height * 0.35);
  await click('#undo');
  close((await $('#focusBox').boundingBox()).height, panel.height);
  await click('#undo');
  assert.equal(await $('.row').count(), 3);
  assert.equal(await $('#zoom').inputValue(), z);
  pass(
    'insertion zoom is a draft, tall drag places one new step, cancel and undo preserve the neighbor'
  );

  await click('.row:first-child .number');
  await click('#mask');
  for (const [key, val] of Object.entries({ mx: 3, my: 39, mw: 15, mh: 17 }))
    await $('#' + key).fill(String(val));
  await click('#addMask');
  await click('#maskDone');
  await click('#drawTool');
  await drag(0.7, 0.2, 0.1, 0.47);
  await masked($('#stage .loupe canvas'), 0.54, 0.54);
  await esc();
  await p.mouse.up();
  if ((await $('#drawTool').getAttribute('aria-pressed')) === 'true') await click('#drawTool');
  await click('#scale');
  await masked($('.sizeCrop'), 0.5, 0.5);
  await masked($('.sizeViewport canvas'), 0.5, 0.5);
  await esc();
  const title = 'A & B <img src=x> 你好';
  const caption = 'Use <b> & "</b>" 🎬';
  await click('#styleToggle');
  await $('#title').fill(title);
  await click('#styleToggle');
  await $('#caption').fill(caption);
  await p.keyboard.press('Enter');
  await click('#tryGuide');
  await $('#lessonPreview').waitFor();
  await masked($('.lessonMap img'), 0.1, 0.47);
  await masked($('.lessonDetail img'), 0.5, 0.5);
  await shot('reader');
  await audit(p);
  await click('.lessonIndexLink');
  assert.equal(await $('.lessonItem').count(), 3);
  await click('.lessonItem[href="#step-2"]');
  await click('#changeFrame');
  await $('#frameTime').fill('5.7');
  await esc();
  assert.match(await $('#changeFrame').innerText(), /03.32/);
  await click('#changeFrame');
  for (const t of ['4.5', '4.9', '5.7']) await $('#frameTime').fill(t);
  await $('#useFrame:enabled').waitFor();
  await click('#useFrame');
  assert.match(await $('#changeFrame').innerText(), /05.70/);
  await p.keyboard.press('ArrowRight');
  await $('#step-3').waitFor();
  await click('.lessonSpot');
  await masked($('.lessonDone .outcome'), 0.1, 0.47);
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('ArrowLeft');
  await $('#step-2').waitFor();
  const downloaded = await download('#downloadLesson');
  const dest = resolve(out, 'lesson.html');
  await downloaded.saveAs(dest);
  const html = await readFile(dest, 'utf8');
  assert(!/<script|<video|<audio|Fieldprint|file:\/\/|blob:|<img src=x/i.test(html));
  assert(html.includes("default-src 'none'"));
  await click('#editLessonStep');
  assert.equal(await $('#time').innerText(), '00:05.70');
  assert.equal(await $('#startTime').inputValue(), '00:03.32');
  await click('#project');
  const json = JSON.parse(await readFile(await (await download('#saveEdits')).path(), 'utf8'));
  assert.equal(json.cues[1].still, 5.7);
  assert.equal(json.cues[1].t, 3.32);
  if (await $('#panel').isVisible()) await esc();
  await click('#undo');
  await click('#export');
  await click('#exportLesson');
  await $('#start').fill('3.5');
  await $('#end').fill('6.24');
  await click('#render');
  await $('#lessonPreview').waitFor();
  assert.equal(await $('.lessonIndexLink').count(), 0);
  assert.match(await $('#changeFrame').innerText(), /03.50/);
  await click('.lessonSpot');
  await $('.lessonDone').waitFor();
  assert.equal(await $('.outcome').count(), 0, 'never export the end of a trimmed-out step');
  await click('#changeFrame');
  await $('#useFrame:enabled').waitFor();
  await click('#useFrame');
  await masked($('.outcome'), 0.1, 0.47);
  await click('#editLessonStep');
  assert.equal(await $('.outcome').count(), 0);
  await click('#closePanel');
  pass(
    'masked loupe, precision view and both guide images, frame scrubbing, undo, keyboard, single-step trim and download'
  );
  await p.close();

  const reader = await pageWith({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 568 },
    javaScriptEnabled: false,
  });
  const at = (s) => reader.locator(s);
  await reader.goto(pathToFileURL(dest).href);
  assert.equal(await at('#step-1 .lessonPrompt').innerText(), caption);
  assert.equal(await at('#step-1 .lessonTitle').innerText(), title);
  await masked(at('#step-1 .lessonMap img'), 0.1, 0.47);
  await masked(at('#step-1 .lessonDetail img'), 0.5, 0.5);
  await at('#step-1 .lessonSpot').tap();
  await at('#step-2 .lessonIndexLink').tap();
  await at('.lessonItem[href="#step-3"]').tap();
  await at('#step-3 .lessonPrev').tap();
  await at('#step-2 .lessonDetail').tap();
  await at('#step-3 .lessonSpot').tap();
  await masked(at('.lessonDone .outcome'), 0.1, 0.47);
  await at('.lessonDone .lessonNav a:last-child').tap();
  await at('#step-1').waitFor();
  assert.equal(await at('img:not([src^="data:image/"])').count(), 0);
  await at('#step-1 .lessonIndexLink').tap();
  await reader.emulateMedia({ media: 'print' });
  assert.equal(await at('.lessonPage:visible').count(), 3);
  await reader.close();
  pass(
    'offline HTML with scripts disabled at 320px, literal text, targets, index, back, finish, restart and print'
  );

  const phone = await pageWith({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    locale: 'en-US',
  });
  const l = (s) => phone.locator(s);
  await phone.goto(base + '?edit=video&lang=en');
  await l('#film[data-ready]').waitFor();
  await l('#file').setInputFiles('assets/fieldprint.mp4');
  await l('#editor.starting').waitFor();
  assert(await l('#focusBox').isHidden());
  await l('#tryGuide').tap();
  await l('#toast').waitFor();
  assert(await l('#panel').isHidden());
  await l('#seek').fill('5.3');
  await phone.waitForFunction(() => !document.querySelector('video').seeking);
  const scene = await l('#stage').boundingBox();
  await phone.touchscreen.tap(scene.x + scene.width * 0.93, scene.y + scene.height * 0.48);
  await l('#focusBox').waitFor();
  await l('#tryGuide').tap();
  await l('#lessonPreview').waitFor();
  assert.match(await l('#changeFrame').innerText(), /05\.30/);
  await l('#closePanel').tap();
  await l('#marks .mark').tap();
  assert.equal(await l('#time').innerText(), '00:00.00');
  await l('.row .number').tap();
  assert.equal(await l('#time').innerText(), '00:05.30');
  assert.equal(await l('#startTime').inputValue(), '00:00.00');
  pass(
    'first action uses the displayed screenshot, timeline cut and thumbnail have independent times'
  );
  await l('#undo').tap();
  await l('#editor.starting').waitFor();
  await l('#newStep').tap();
  await l('#focusBox').waitFor();
  await l('#scale').tap();
  await l('#pixelWidth').fill('62');
  await phone.screenshot({ path: resolve(out, 'pixels-390.png') });
  await l('#applySize').tap();
  await l('#monitor').tap();
  await l('#lessonPreview .practiceHit').waitFor();
  await l('#closePanel').tap();
  await l('#showPreview').tap();
  await l('[data-layout="overview"]').tap();
  await l('#showEdit').tap();
  await l('#tryGuide').tap();
  await l('#lessonPreview').waitFor();
  assert.equal(await l('.lessonSpot').count(), 1);
  await l('#editGuideText').tap();
  await l('#guideText').fill('Discard');
  await phone.keyboard.press('Escape');
  await l('#editGuideText').tap();
  assert.equal(await l('#guideText').inputValue(), '');
  await l('#guideText').fill('Click the small button');
  await l('#saveGuideText').tap();
  await l('#editGuideTitle').tap();
  await l('#guideText').fill('First screen');
  await phone.keyboard.press('Enter');
  assert.equal(await l('.lessonTitle').innerText(), 'First screen');
  await l('#closePanel').tap();
  assert.equal(await l('#caption').inputValue(), 'Click the small button');
  assert.equal(await l('#title').inputValue(), 'First screen');
  await l('#undo').tap();
  assert.equal(await l('#title').inputValue(), '');
  await l('#undo').tap();
  assert.equal(await l('#caption').inputValue(), '');
  await phone.close();
  pass(
    'import without bogus target, mobile pixel entry and single-step guide after choosing full video layout'
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
} finally {
  await browser.close();
}
