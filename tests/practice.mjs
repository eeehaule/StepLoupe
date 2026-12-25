import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from '../scripts/browser.mjs';

const browser = await launch(),
  errors = [],
  requests = [];
const out = resolve('.qa/practice');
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
try {
  const p = await open(editor + '?lang=zh');
  const $ = (s) => p.locator(s);
  const click = (s) => $(s).click();
  await $('#walkthrough .lessonSpot').waitFor();
  await p.addScriptTag({ path: axe });
  assert(await $('#editor').isHidden());
  await audit(p);
  await click('.exampleMiss');
  assert.match(await $('.guidedReason.reply1').innerText(), /蓝色/);
  assert(await $('.lessonSpot').isVisible());
  await click('.lessonSpot');
  assert.match(await $('.lessonPrompt').innerText(), /印章/);
  await click('.practiceStart');
  await click('.lessonOutside.trialOnly');
  assert(await $('.wrongClue').isVisible());
  assert(!(await $('.lessonSpot').isVisible()));
  assert(!(await $('.lessonDetail').isVisible()));
  await audit(p);
  await click('.getHint');
  assert(await $('.lessonDetail').isVisible());
  await click('#editSample');
  await $('#picFrame').waitFor();
  assert.match(await $('#picCaption').inputValue(), /印章/);
  await click('#picRecording');
  await $('#answerImage[data-ready]').waitFor();
  assert.match(await $('#caption').inputValue(), /印章/);
  assert.equal(await $('#guideMode').getAttribute('aria-pressed'), 'true');
  await audit(p);
  pass('live example, wrong click, reveal and edit the same step, including accessibility checks');

  const hint = '右侧的开关 <img src=x> & "设置"';
  await $('#readerClue').fill(hint);
  await p.keyboard.press('Enter');
  await click('#help');
  assert.equal(
    await $('#learnHints').getAttribute('href'),
    'https://eeehaule.github.io/StepLoupe/guide/create-zh.html'
  );
  await click('.helpActions button');
  await $('#walkthrough .lessonSpot').waitFor();
  assert.equal(
    await $('#walkthrough')
      .innerText()
      .then((s) => s.includes(hint)),
    false
  );
  await click('#editSample');
  assert.equal(await $('#readerClue').inputValue(), hint);
  await click('#testStep');
  await click('.lessonOutside.trialOnly');
  assert.equal(await $('.wrongClue').innerText(), hint);
  await click('#closePanel');
  await click('#undo');
  assert.equal(await $('#readerClue').inputValue(), '');
  await click('#redo');
  await $('#seek').fill('4.65');
  await click('#pinNow');
  await $('#pinLine').waitFor({ state: 'hidden' });
  assert.match(await $('#changeShot').innerText(), /04\.65/);
  assert.equal(await $('#startTime').inputValue(), '00:03.32');
  await click('#undo');
  await click('#backToShot');
  assert.equal(await $('#time').innerText(), '00:03.32');
  await click('#changeShot');
  await $('#frameTime').fill('4.65');
  await click('#useFrame:enabled');
  await click('#closePanel');
  await click('#nextCue');
  await click('#setOutcome');
  await $('#cancelFrame').click();
  assert(await $('.lessonDone .outcome').isVisible());
  await click('#closePanel');
  await click('#project');
  const project = await save(p, '#saveEdits', 'sample.json');
  const cues = JSON.parse(await readFile(project, 'utf8')).cues;
  assert.equal(cues[1].clue, hint);
  assert.equal(cues[1].still, 4.65);
  await $('#panel').waitFor({ state: 'hidden' });
  // Saving clears the dirty flag. It must not make a customized sample
  // disposable when the author visits another example.
  await click('#home');
  await click('#rosterTask');
  await $('.practiceHit').waitFor();
  assert.match(await $('#editSample').innerText(), /回到当前项目/);
  await click('#editSample');
  assert.match(await $('#caption').inputValue(), /保存海报/);
  await click('#prevCue');
  assert.equal(await $('#readerClue').inputValue(), hint);
  await click('#nextCue');
  pass(
    'hint history, return to work, still pin and rollback, video cut preserved, outcome and project file'
  );

  await click('#export');
  assert.equal(await $('#exportLesson').getAttribute('aria-pressed'), 'true');
  await click('#render');
  const path = await save(p, '#downloadLesson', 'practice.html');
  await $('#firstMode').selectOption('practice');
  await $('.practiceHit').waitFor();
  const exercise = await save(p, '#downloadLesson', 'no-spoilers.html');
  const preview = await open(local(exercise), { javaScriptEnabled: false });
  const first = (selector) => preview.locator('#step-1 ' + selector);
  await first('.practiceHit').waitFor();
  assert(await first('.lessonSpot').isHidden());
  assert(await first('.lessonDetail').isHidden());
  await first('.followStart').click();
  await first('.lessonSpot').waitFor();
  await first('.lessonOutside.guidedOnly').click();
  await first('.lessonSpot').waitFor();
  await first('.lessonSpot').click();
  await preview.locator('#step-2 .lessonPrev.guidedOnly').click();
  await first('.lessonSpot').waitFor();
  await first('.practiceStart').click();
  await first('.getHint').click();
  await first('.lessonDetail').waitFor();
  await preview.close();
  pass('practice-first download hides answers on initial open and still allows guided replay');
  const html = await readFile(path, 'utf8');
  assert(!/<script|<video|<audio|<img src=x|https?:|file:\/\/|blob:|Fieldprint/i.test(html));
  assert.equal(
    html.match(/src="data:image\//g)?.length,
    7,
    'one pair of images per action and one outcome'
  );
  await p.close();
  for (const [width, height] of [
    [1280, 760],
    [390, 844],
    [320, 568],
  ]) {
    const touch = width < 900;
    const reader = await open(local(path), {
      viewport: { width, height },
      javaScriptEnabled: false,
      isMobile: touch,
      hasTouch: touch,
    });
    const el = (s) => reader.locator(s);
    const tap = async (s) => (touch ? el(s).tap() : el(s).click());
    const page = async (hash) => {
      await reader.waitForURL((u) => u.hash === '#' + hash);
      assert.equal(await el('.lessonPage:visible').count(), 1);
      assert(await reader.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    await tap('#step-1 .lessonSpot');
    await tap('#step-2 .practiceStart');
    await page('practice-2');
    const map = await el('#step-2 .lessonMap').boundingBox();
    await tap('#step-2 .lessonOutside.trialOnly');
    await page('retry-2');
    assert.equal(await el('#step-2 .wrongClue').innerText(), hint);
    await tap('#step-2 .lessonOutside.trialOnly');
    await page('retry-2');
    await tap('#step-2 .getHint');
    await page('hint-2');
    const shown = await el('#step-2 .lessonMap').boundingBox();
    assert(Math.abs(shown.y - map.y) < 2, 'revealing assistance must not move the target');
    await tap('#step-2 .hideHint');
    assert(!(await el('#step-2 .lessonDetail').isVisible()));
    await tap('#step-2 .practiceHit');
    await page('practice-3');
    await tap('#step-3 .practiceIndexLink');
    await tap('.practiceItem[href="#practice-3"]');
    await page('practice-3');
    await tap('#step-3 .practiceHit');
    await page('practice-4');
    await tap('.runPractice');
    await page('practice-1');
    await reader.emulateMedia({ media: 'print' });
    assert.equal(await el('.lessonPage:visible').count(), 3);
    assert.equal(await el('.lessonSpot:visible').count(), 3);
    await reader.close();
  }
  pass(
    'downloaded guide with scripts disabled, repeated misses, literal text, hints, index, retry, print and touch'
  );
  const demo = await open(editor + '?lang=en&demo=roster', {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const tap = (s) => demo.locator(s).tap();
  await demo.locator('.practiceHit').waitFor();
  await demo.setViewportSize({ width: 320, height: 568 });
  await tap('#help');
  assert.equal(
    await demo.locator('#learnHints').getAttribute('href'),
    'https://eeehaule.github.io/StepLoupe/guide/create-en.html'
  );
  await tap('#closePanel');
  await demo.setViewportSize({ width: 390, height: 844 });
  assert(await demo.locator('.lessonSpot').isHidden());
  await tap('.lessonOutside.trialOnly');
  assert.match(await demo.locator('.wrongClue').innerText(), /18/);
  await tap('.practiceHit');
  await tap('.magnify summary');
  const viewport = demo.locator('.mapViewport');
  const left = await viewport.evaluate((e) => {
    e.scrollLeft = 63;
    return e.scrollLeft;
  });
  assert(left > 50);
  // A locator tap would auto-scroll the center of the magnified image into
  // view before the tap, moving the viewport independently of the reader.
  const viewportBox = await viewport.boundingBox();
  await demo.touchscreen.tap(viewportBox.x + 15, viewportBox.y + 35);
  await demo.locator('.wrongClue').waitFor();
  assert.equal(await viewport.evaluate((e) => e.scrollLeft), left);
  await tap('#editSample');
  await demo.locator('#picFrame').waitFor();
  assert.match(await demo.locator('#picCaption').inputValue(), /everyone/);
  await tap('#picRecording');
  await demo.locator('#film[data-ready]').waitFor();
  assert.match(await demo.locator('#caption').inputValue(), /everyone/);
  await tap('#tryGuide');
  assert.equal(await demo.locator('#firstMode').inputValue(), 'practice');
  await demo.close();
  pass(
    'touch signup exercise, magnification, retry without losing pan position, edit at the same step'
  );
  const creator = await open(editor + '?lang=en&edit=1');
  const view = (s) => creator.locator(s);
  await view('#answerImage[data-ready]').waitFor();
  // Remove the built-in early-Save explanation before adding our own.
  await view('#mapMistakes').click();
  assert.match(await view('#areaText').inputValue(), /blue poster/);
  await view('#removeArea').click();
  await view('#saveAreas').click();
  await view('#closePanel').click();
  await view('#mapMistakes').click();
  await view('#areaMap').waitFor();
  await creator.keyboard.press('ArrowRight');
  await view('#areaText').fill('discard');
  await creator.keyboard.press('Escape');
  await view('.practiceHit').waitFor();
  assert.equal(await view('.misTarget').count(), 0);
  const image = await view('.lessonMap').boundingBox();
  await creator.mouse.click(image.x + image.width * 0.882, image.y + image.height * 0.48);
  await view('#explainHere').click();
  await creator.addScriptTag({ path: axe });
  await audit(creator);
  assert(await view('#saveAreas').isDisabled());
  const why = 'Stamp adds decoration. Try another color. <test>';
  await view('#areaText').fill(why);
  await view('#saveAreas').click();
  assert.equal(await view('.wrongClue').innerText(), why);
  await view('#explainHere').click();
  await view('#removeArea').click();
  await view('#cancelAreas').click();
  assert.equal(await view('.wrongClue').innerText(), why);
  await view('#closePanel').click();
  await view('#undo').click();
  assert.match(await view('#mapMistakes').innerText(), /\+/);
  await view('#redo').click();
  await view('#tryGuide').click();
  await view('#firstMode').selectOption('practice');
  const directed = await save(creator, '#downloadLesson', 'feedback.html');
  await creator.close();
  const exercisePage = await open(local(directed), { javaScriptEnabled: false });
  const firstStep = (s) => exercisePage.locator('#step-1 ' + s);
  await firstStep('.misTarget').click();
  assert.equal(await firstStep('.wrongClue').innerText(), why);
  await firstStep('.lessonOutside.trialOnly').click();
  assert.notEqual(await firstStep('.wrongClue').innerText(), why);
  await firstStep('.misTarget').click();
  await firstStep('.practiceHit').click();
  await exercisePage.locator('#step-2 .practiceHit').waitFor();
  await exercisePage.close();
  pass(
    'mark a wrong choice, edit / cancel, undo / redo, verify specific and fallback hints in the scriptless download'
  );

  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
} finally {
  await browser.close();
}
