// Capture the actual exercise, authoring workflow and its scriptless output.
// Record in a fresh, offline browser context.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { launch } from './browser.mjs';
import { recorder } from './recorder.mjs';

const browser = await launch();
const touch = process.argv.includes('--touch');
const zh = process.argv.includes('--zh') || touch;
const lang = zh ? 'zh' : 'en',
  proof = process.argv.includes('--proof');
const dir = resolve('.qa/showcase-' + (touch ? 'touch' : lang) + (proof ? '-proof' : ''));
const errors = [];
const page = await browser.newPage({
  viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 },
  locale: lang,
  isMobile: touch,
  hasTouch: touch,
  deviceScaleFactor: touch ? 2 : 1,
  acceptDownloads: true,
  reducedMotion: 'reduce',
});
page.setDefaultTimeout(8000);
page.on('request', (r) => {
  if (/^https?:/.test(r.url())) errors.push(r.url());
});
page.on('pageerror', (e) => errors.push(e.message));
const $ = (s) => page.locator(s + ':visible');
const { mark, click, move, hold, end, gif } = await recorder(page, dir, { touch, proof });
try {
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(resolve('docs/index.html')).href + '?lang=' + lang);
  await $('.lessonSpot').waitFor();
  await mark('start');
  await hold(16);
  await click('.guidedTarget', 24);
  assert.match(await $('.guidedReason').innerText(), /blue poster|蓝色海报/);
  await mark('early-save');
  await click('#rosterTask', 14);
  await $('.practiceHit').waitFor();
  await mark('task');
  await click('.misTarget.reply2', 39);
  assert.match(await $('.wrongClue').innerText(), /110/);
  await mark('wrong');
  await click('.practiceHit', 19);
  await click('.misTarget.reply2', 31, 0.5, 0.1);
  assert.match(await $('.wrongClue').innerText(), /一人|one person/);
  await mark('one');
  await click('.getHint', 16);
  await mark('hint');
  await click('.practiceHit', 16);
  if (touch) {
    await click('.magnify summary', 15);
    const view = await $('.mapViewport').boundingBox();
    const c = await page.context().newCDPSession(page);
    for (let swipe = 0; swipe < 2; swipe++) {
      const pos = { x: view.x + view.width * 0.92, y: view.y + 68 };
      for (let i = 0; i <= 13; i++) {
        const pt = { ...pos, x: pos.x - i * view.width * 0.068 };
        await c.send('Input.dispatchTouchEvent', {
          type: !i ? 'touchStart' : i === 13 ? 'touchEnd' : 'touchMove',
          touchPoints: i === 13 ? [] : [{ ...pt, id: 1 }],
        });
        await move(pt, 1);
        if (proof) await page.waitForTimeout(40);
      }
      await page.waitForTimeout(290);
      await hold(7);
    }
    assert(await $('.mapViewport').evaluate((e) => e.scrollLeft > 300));
    await mark('pan');
  }
  await click('.practiceHit', 27);
  await $('.outcome').waitFor();
  await mark('done');
  await mark('edit');
  await click('#useExampleImages', 0);
  await $('#picPrompt').waitFor();
  await $('#picBase').evaluate((img) => img.decode());
  await hold(25);
  await mark('start-question');
  await click('#picSurface', 22, 0.46, 0.345);
  await $('#picMistakes.primary').waitFor();
  await mark('answer');
  await click('#picMistakes', 20);
  await $('#areaText').waitFor();
  assert.match(await $('#areaText').inputValue(), /110/);
  await click('#areaText', 4);
  const message = zh
    ? '先筛选，再全选。否则会多选 110 人。'
    : 'Filter first or you will select 110 extra people.';
  for (let i = 1; i <= message.length; i++) {
    await $('#areaText').fill(message.slice(0, i));
    await hold(zh ? 2 : 1);
  }
  await mark('explain');
  await click('#saveAreas', 24);
  assert.equal(await $('.wrongClue').innerText(), message);
  await mark('specific');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    click('#downloadLesson', 17),
  ]);
  const file = resolve(dir, 'guide.html');
  await download.saveAs(file);
  assert(!/<script|<video|https?:/i.test(await readFile(file, 'utf8')));
  await mark('download');
  await page.goto(pathToFileURL(file).href);
  await $('.practiceHit').waitFor();
  await hold(16);
  await click('.misTarget', 31);
  assert.equal(await $('.wrongClue').innerText(), message);
  await mark('replay');
  await click('.practiceHit', 25);
  await $('.outcome').waitFor();
  await mark('finished');
  await page.goto(pathToFileURL(resolve('docs/index.html')).href + '?lang=' + lang);
  await $('.lessonSpot').waitFor();
  await hold(11);
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), click('#reopenGuide', 8)]);
  await picker.setFiles(file);
  await $('.picNote').waitFor();
  await hold(20);
  await click('.picNote', 20);
  assert.equal(await $('#areaText').inputValue(), message);
  await mark('reopened');
  assert.deepEqual(errors, []);
} finally {
  await end();
  await browser.close();
}
if (!touch) {
  const suffix = zh ? '-zh' : '';
  gif('assets/preview' + suffix + '.gif', 'start', 'done');
  gif('assets/editor' + suffix + '.gif', 'edit', 'finished');
}
