import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { launch } from '../scripts/browser.mjs';

const browser = await launch();
const base = pathToFileURL(resolve('docs/index.html')).href;
const errors = [],
  requests = [];
const pass = (title) => console.log('PASS', title);
const require = createRequire(import.meta.url);
async function editor(width, height, touch = false) {
  const page = await browser.newPage({
    locale: 'zh-CN',
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    acceptDownloads: true,
  });
  page.setDefaultTimeout(8500);
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url());
  });
  await page.goto(base + '?edit=video&lang=zh');
  await page.waitForFunction(() => document.querySelectorAll('.cueImage[data-ready]').length === 3);
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  return page;
}
async function audit(page) {
  const failures = await page.evaluate(async () =>
    (
      await window.axe.run(document, {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'],
      })
    ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)])
  );
  assert.deepEqual(failures, []);
}
async function area(page, selector = '#focusBox') {
  const rect = await page.locator(selector).boundingBox();
  assert(rect && rect.width > 1, selector);
  return rect;
}
async function drag(page, start, end) {
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 6 });
  await page.mouse.up();
}
async function point(page, selector, x, y) {
  const r = await area(page, selector);
  return { x: r.x + x * r.width, y: r.y + y * r.height };
}
async function pixels(page, selector) {
  return page.locator(selector).evaluate((canvas) => canvas.toDataURL());
}
function samePosition(a, b) {
  for (const k of ['x', 'y', 'width', 'height']) assert(Math.abs(a[k] - b[k]) < 1.5, k);
}
async function project(page) {
  await page.locator('#project').click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#saveEdits').click(),
  ]);
  const data = await readFile(await file.path());
  if (await page.locator('#panel').isVisible()) await page.keyboard.press('Escape');
  return { data, json: JSON.parse(data) };
}
try {
  const page = await editor(1366, 768);
  const $ = (s) => page.locator(s);
  const click = (s) => $(s).click();
  const scale = () => $('#zoom').inputValue();
  for (const key of ['#stage', '#zoom', '#screen', '#cues .row:last-child', '#seek']) {
    const r = await area(page, key);
    assert(r.y >= 0 && r.y + r.height <= 768, 'hidden at 1366×768 ' + key);
  }
  assert.equal(await page.evaluate(() => document.querySelector('video').currentTime), 0);
  const firstBox = await area(page);
  const setTime = async (t) => {
    await $('#seek').evaluate((el, t) => {
      el.value = t;
      el.dispatchEvent(new Event('input'));
    }, t);
    await page.waitForFunction(() => !document.querySelector('video').seeking);
  };
  await $('#film[data-ready]').waitFor();
  const originalFilm = await pixels(page, '#film');
  await click('#newStep');
  await setTime(5.47);
  assert((await $('#nextHint').innerText()).includes('05.47'));
  await click('#cancelInsert');
  assert.equal(await $('#time').textContent(), '00:00.00');
  await click('#newStep');
  await setTime(4.3);
  await click('.row:last-child .number');
  assert(await $('#cancelInsert').isHidden());
  await click('#newStep');
  await setTime(7.2);
  await page.keyboard.press('Escape');
  assert.equal(await $('#time').textContent(), '00:06.25');
  await click('#newStep');
  await setTime(7.2);
  const target = await point(page, '#stage', 0.35, 0.4);
  await page.mouse.click(target.x, target.y);
  assert.equal(await $('.selected .ordinal').innerText(), '04');
  await click('#undo');
  assert.equal(await $('#project').getAttribute('data-dirty'), 'false');
  assert(await $('#toast').isHidden());
  await click('#redo');
  assert.equal(await $('#project').getAttribute('data-dirty'), 'true');
  await click('#undo');
  await setTime(0);
  pass('cancel restores the playhead, switching exits placement, undo returns to the saved state');
  await click('#mask');
  await drag(page, await point(page, '#stage', 0.1, 0.1), await point(page, '#stage', 0.91, 0.91));
  await click('#maskDone');
  assert.notEqual(await pixels(page, '#film'), originalFilm);
  await click('#export');
  for (const id of ['#film', '.trimRail canvas']) {
    const masked = await $(id).evaluate((c) => {
      const ctx = c.getContext('2d');
      for (let x = 53; x < c.width; x += 106) {
        const [r, g, b] = ctx.getImageData(x, c.height / 2, 1, 1).data;
        if (r !== 9 || g !== 20 || b !== 27) return false;
      }
      return true;
    });
    assert(masked, id);
  }
  const bar = await area(page, '.trimRail');
  const y = bar.y + 20;
  await drag(page, { x: bar.x - 10, y }, { x: bar.x + bar.width * 0.36 - 10, y });
  await drag(page, { x: bar.x + bar.width + 10, y }, { x: bar.x + bar.width * 0.68 + 10, y });
  assert(Math.abs(+(await $('#start').inputValue()) - 3.42) < 0.04);
  assert(Math.abs(+(await $('#end').inputValue()) - 6.46) < 0.04);
  assert((await $('#trimSummary').innerText()).includes('2 步'));
  await $('#end').fill('6.25');
  assert((await $('#trimSummary').innerText()).includes('1 步'));
  await $('#trimEnd').press('ArrowRight');
  assert((await $('#trimSummary').innerText()).includes('2 步'));
  await audit(page);
  await page.keyboard.press('Escape');
  await click('#export');
  assert.equal(await $('#start').inputValue(), '0');
  assert.equal(await $('#end').inputValue(), '9.5');
  await page.keyboard.press('Escape');
  await click('#undo');
  assert.equal(await pixels(page, '#film'), originalFilm);
  pass(
    'masked frames in both timelines, range handles and fields stay in sync, cancel keeps the clip'
  );
  await setTime(3.29);
  samePosition(await area(page), firstBox);
  assert.equal(await $('#focusBox .gripLabel span').textContent(), '333 × 174');
  await click('#newStep');
  assert(await $('#placeStep').isHidden());
  await setTime(0.12);
  assert(await $('#placeStep').isVisible());
  const insert = await area(page, '#placeStep');
  const numbers = await $('.mark:visible').evaluateAll((nodes) =>
    nodes.map((n) => n.getBoundingClientRect().x)
  );
  assert(numbers.every((x) => x > insert.x + insert.width));
  await click('#placeStep');
  assert.equal(await $('.row').count(), 4);
  assert.equal(await $('#startTime').inputValue(), '00:00.12');
  await click('#undo');
  await setTime(0);
  await click('#newStep');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(await $('#startTime').inputValue(), '00:00.10');
  await click('#undo');
  pass('paused handles stay aligned near a transition, adjacent placement with a plus or Enter');
  await click('.row:nth-child(2) .number');
  await page.waitForFunction(() => !document.querySelector('video').seeking);
  assert.equal(await $('#time').innerText(), '00:03.32');
  assert.equal(await $('#marks .mark[aria-current=true]').innerText(), '2');
  assert.equal(await scale(), '4.5');
  await click('#nextCue');
  assert(await $('#nextCue').isDisabled());
  await click('#prevCue');
  assert.equal(await $('.row.selected .ordinal').textContent(), '02');
  pass('visible desktop filmstrip, independent thumbnails, numbered timeline and navigation');

  const beforeReview = await area(page);
  await click('#find');
  await $('#reviewFrame').waitFor();
  await click('.results li:nth-child(2) button');
  const originalScale = await $('#reviewScale').textContent();
  const proposed = await pixels(page, '.results li:nth-child(2) canvas');
  await click('#reviewPlus');
  assert.notEqual(await $('#reviewScale').textContent(), originalScale);
  await click('#resetAim');
  assert.equal(await $('#reviewScale').textContent(), originalScale);
  await click('#reviewDraw');
  await drag(
    page,
    await point(page, '#reviewFrame', 0.33, 0.36),
    await point(page, '#reviewFrame', 0.62, 0.58)
  );
  assert.notEqual(await pixels(page, '.results li:nth-child(2) canvas'), proposed);
  const rect = await area(page, '#reviewBox');
  const grip = await point(page, '#reviewBox .grip.se', 0.5, 0.5);
  await drag(page, grip, { x: grip.x + 21, y: grip.y + 9 });
  assert((await area(page, '#reviewBox')).width > rect.width);
  await click('.results li:first-child button');
  await click('.results li:nth-child(2) button');
  assert((await area(page, '#reviewBox')).width > rect.width);
  await click('#resetAim');
  assert.equal(await pixels(page, '.results li:nth-child(2) canvas'), proposed);
  await click('#reviewMinus');
  await page.keyboard.press('Escape');
  await $('#panel').waitFor({ state: 'hidden' });
  samePosition(await area(page), beforeReview);
  assert(await $('#undo').isDisabled());
  pass('suggestion review supports box drawing, resize, per-step reset, and cancel without edits');

  const center = await point(page, '#stage', 0.52, 0.44);
  await page.mouse.click(center.x, center.y);
  const original = await area(page);
  const oldImage = await pixels(page, '.selected .cueImage');
  for (const side of ['se', 'sw', 'ne', 'nw']) {
    const start = await point(page, '#focusBox .grip.' + side, 0.5, 0.5);
    const left = side.endsWith('w'),
      north = side.startsWith('n');
    await drag(page, start, { x: start.x + (left ? -43 : 43), y: start.y + (north ? -23 : 23) });
    const next = await area(page);
    assert(next.width > original.width + 20, 'handle ' + side + ' did not resize');
    assert(Math.abs(next.x - original.x + (left ? next.width - original.width : 0)) < 1.5);
    assert(Math.abs(next.y - original.y + (north ? next.height - original.height : 0)) < 1.5);
    assert.notEqual(await pixels(page, '.selected .cueImage'), oldImage);
    await click('#undo');
    samePosition(await area(page), original);
    assert.equal(await pixels(page, '.selected .cueImage'), oldImage);
  }
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + 60, center.y - 35, { steps: 4 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  samePosition(await area(page), original);
  assert(await $('#redo').isEnabled());
  pass('all four handles, opposite anchor, live tile, one undo per drag and Escape rollback');

  await click('#drawTool');
  await audit(page);
  const from = await point(page, '#stage', 0.89, 0.8);
  const to = await point(page, '#stage', 0.59, 0.42);
  await drag(page, from, to);
  assert.equal(await $('#drawTool').getAttribute('aria-pressed'), 'false');
  const drawn = await area(page);
  assert(drawn.x <= to.x + 1 && drawn.y <= to.y + 1);
  assert(drawn.x + drawn.width >= from.x - 1 && drawn.y + drawn.height >= from.y - 1);
  const after = await project(page);
  assert.equal(after.json.cues[0].z, 4.8);
  assert.equal(after.json.cues[2].z, 6.7);
  assert(after.json.cues[1].z < 3);
  await click('#undo');
  samePosition(await area(page), original);
  await click('#redo');
  samePosition(await area(page), drawn);
  await click('#zoomIn');
  assert.equal(Number(await scale()), Number((after.json.cues[1].z + 0.1).toFixed(1)));
  await click('#zoomOut');
  await $('#stage').focus();
  await page.keyboard.press('-');
  assert(Number(await scale()) < after.json.cues[1].z);
  await $('#project').click();
  await $('#json').setInputFiles({
    name: 'frame.json',
    mimeType: 'application/json',
    buffer: after.data,
  });
  await click('#accept');
  await $('#panel').waitFor({ state: 'hidden' });
  await click('#nextCue');
  samePosition(await area(page), drawn);
  pass('reverse box selection, automatic move mode, button and keyboard zoom, project round trip');
  await click('#newStep');
  assert(await $('#newStep').isDisabled());
  assert.equal(await page.evaluate(() => document.activeElement.id), 'seek');
  await audit(page);
  await page.keyboard.press('Escape');
  assert(await $('#cancelInsert').isHidden());
  assert.equal(await $('.row').count(), 3);
  await click('#newStep');
  await $('#seek').evaluate((el) => {
    el.value = '4.24';
    el.dispatchEvent(new Event('input'));
  });
  assert(await $('#newStep').isEnabled());
  await click('#newStep');
  assert.equal(await $('.row').count(), 4);
  assert.equal(await $('#startTime').inputValue(), '00:04.24');
  await $('#caption').fill('标出下一处操作');
  await page.keyboard.press('Tab');
  await click('#nextCue');
  const end = await area(page, '.selected');
  const strip = await area(page, '#cues');
  assert(end.x + end.width <= strip.x + strip.width + 1);
  await click('#prevCue');
  assert.equal(await $('#caption').inputValue(), '标出下一处操作');
  await click('#deleteStep');
  assert.equal(await $('.row').count(), 3);
  await click('#undo');
  assert.equal(await $('.row').count(), 4);
  pass(
    'duplicate marker guides the next placement, cancel, confirm, follow active tile and undo delete'
  );
  const marker = await point(page, '.mark[aria-current=true]', 0.5, 0.5);
  const stamp = await $('#startTime').inputValue();
  await page.mouse.move(marker.x, marker.y);
  await page.mouse.down();
  await page.mouse.move(marker.x + 38, marker.y, { steps: 7 });
  assert.notEqual(await $('#startTime').inputValue(), stamp);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.equal(await $('#startTime').inputValue(), stamp);
  await drag(page, marker, { x: marker.x + 31, y: marker.y });
  assert.notEqual(await $('#startTime').inputValue(), stamp);
  await click('#undo');
  assert.equal(await $('.row:nth-child(3) .stepTime').innerText(), stamp);
  assert.equal(await $('#time').textContent(), stamp);
  await drag(page, marker, { x: marker.x - 22, y: marker.y });
  const movedStamp = await $('.row:nth-child(3) .stepTime').innerText();
  assert.notEqual(movedStamp, stamp);
  await click('#undo');
  assert.equal(await $('#startTime').inputValue(), stamp);
  assert.equal(await $('#time').textContent(), stamp);
  await click('#redo');
  assert.equal(await $('#startTime').inputValue(), movedStamp);
  assert.equal(await $('#time').textContent(), movedStamp);
  await click('#undo');
  pass('undo and redo follow a cut moved earlier or later on the timeline');
  const saved = (await project(page)).json;
  saved.cues = Array.from({ length: 90 }, (_, i) => ({
    ...saved.cues[0],
    t: i / 10,
    text: 'Step ' + (i + 1),
  }));
  await click('#project');
  await $('#json').setInputFiles({
    name: 'dense.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(saved)),
  });
  await $('#panel').waitFor({ state: 'hidden' });
  assert.equal(await $('.row').count(), 90);
  for (const time of [0.12, 3.8, 7.9, 8.92]) {
    await $('#seek').evaluate((el, t) => {
      el.value = t;
      el.dispatchEvent(new Event('input'));
    }, time);
    assert(await $('.mark[aria-current=true]').isVisible());
    assert(
      await $('.mark:visible').evaluateAll((nodes) =>
        nodes.every(
          (node, i) =>
            i === 0 ||
            node.getBoundingClientRect().left > nodes[i - 1].getBoundingClientRect().right
        )
      )
    );
  }
  assert.equal(await $('#caption').inputValue(), 'Step 90');
  await $('.selected .cueImage[data-ready]').waitFor();
  pass('retime, cancel and undo, 90 closely spaced steps without overlapping number targets');
  await page.close();

  const phone = await editor(390, 844, true);
  const tap = (s) => phone.locator(s).tap();
  const cdp = await phone.context().newCDPSession(phone);
  const touch = (type, ...touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const track = async (from, to) => {
    await touch('touchStart', from);
    for (let n = 1; n <= 6; n++)
      await touch('touchMove', {
        x: from.x + ((to.x - from.x) * n) / 6,
        y: from.y + ((to.y - from.y) * n) / 6,
      });
    await touch('touchEnd');
  };
  const frame = await area(phone, '#previewCrop');
  assert(frame.y + frame.height < 844);
  await tap('.row:nth-child(2) .number');
  await tap('#newStep');
  const filmstrip = await area(phone, '#ruler');
  // On touch browsers this can be targeted at the nearby step 2 button.
  await phone.touchscreen.tap(filmstrip.x + filmstrip.width * 0.465, filmstrip.y + 28.5);
  assert(await phone.locator('#placeStep').isVisible());
  assert.match(await phone.locator('#nextHint').innerText(), /3.*04\.4/);
  assert.match(await phone.locator('#monitorStep').innerText(), /3/);
  await phone.touchscreen.tap(filmstrip.x + filmstrip.width * 0.66, filmstrip.y + 29);
  assert(await phone.locator('#cancelInsert').isVisible());
  assert(await phone.locator('#newStep').isDisabled());
  assert.match(await phone.locator('#nextHint').innerText(), /0\.1/);
  await tap('#cancelInsert');
  assert.match(await phone.locator('#monitorStep').innerText(), /2/);
  await tap('.row:first-child .number');
  pass(
    'taps on the filmstrip do not activate adjacent step buttons, overlapping cuts are explained'
  );
  const old = await pixels(phone, '#previewCrop');
  await tap('#drawTool');
  await track(await point(phone, '#stage', 0.76, 0.4), await point(phone, '#stage', 0.97, 0.57));
  assert.notEqual(await pixels(phone, '#previewCrop'), old);
  const framed = await area(phone);
  const start = await point(phone, '#focusBox .grip.nw', 0.5, 0.5);
  await track(start, { x: start.x - 34, y: start.y - 20 });
  assert((await area(phone)).width > framed.width);
  await tap('#undo');
  samePosition(await area(phone), framed);
  const pinch = async (cancel = false) => {
    const mid = await point(phone, '#stage', 0.5, 0.5);
    const pair = (r) => [
      { x: mid.x - r, y: mid.y, id: 11 },
      { x: mid.x + r, y: mid.y, id: 12 },
    ];
    await touch('touchStart', ...pair(36));
    for (const r of [42, 48, 57, 64]) await touch('touchMove', ...pair(r));
    await touch(cancel ? 'touchCancel' : 'touchEnd');
  };
  await pinch(true);
  samePosition(await area(phone), framed);
  await pinch();
  const pinched = await area(phone);
  assert(pinched.width < framed.width * 0.7, 'spread to zoom in');
  await tap('#undo');
  samePosition(await area(phone), framed);
  pass('two-finger zoom, pointer cancellation and one-tap undo');
  await tap('#monitor');
  await phone.locator('#lessonPreview .practiceHit').waitFor();
  await tap('#closePanel');
  await tap('#showPreview');
  assert(await phone.locator('#screen').isVisible());
  await tap('#showEdit');
  samePosition(await area(phone), framed);
  await tap('#find');
  await phone.locator('#reviewFrame').waitFor();
  await tap('#reviewDraw');
  await track(
    await point(phone, '#reviewFrame', 0.15, 0.08),
    await point(phone, '#reviewFrame', 0.65, 0.45)
  );
  assert(await phone.locator('#resetAim').isEnabled());
  const proposedZoom = await phone.locator('#reviewScale').textContent();
  await tap('#applySuggestions');
  assert.equal((await phone.locator('#boxScale').innerText()).replaceAll(' ', ''), proposedZoom);
  assert((await phone.locator('#scale').getAttribute('aria-label')).includes(proposedZoom));
  await tap('#undo');
  samePosition(await area(phone), framed);
  pass('phone review uses the same box gesture and applies or undoes as one edit');
  await tap('#mask');
  await track(await point(phone, '#stage', 0.7, 0.27), await point(phone, '#stage', 0.997, 0.73));
  await tap('#maskDone');
  assert(await phone.locator('#maskTools').isHidden());
  for (const selector of ['#previewCrop', '.selected .cueImage']) {
    const rgb = await phone
      .locator(selector)
      .evaluate((c) =>
        [...c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data].slice(0, 3)
      );
    assert.deepEqual(rgb, [9, 20, 27], selector);
  }
  await audit(phone);
  pass(
    'touch drawing, corner resizing, mobile close-up, preview return and masks on both new surfaces'
  );
  await phone.setViewportSize({ width: 320, height: 655 });
  await tap('#locale');
  await phone.waitForFunction(() => document.documentElement.lang === 'en');
  await tap('.row:nth-child(2) .stepName');
  assert.equal(await phone.locator('.selected .ordinal').innerText(), '02');
  assert.notEqual(await phone.evaluate(() => document.activeElement.tagName), 'INPUT');
  const compact = phone.locator('#caption');
  const initial = await compact.inputValue();
  const captionArea = await area(phone, '#caption');
  const itemArea = await area(phone, '#stepFields');
  assert(captionArea.width > itemArea.width - 62);
  assert(await compact.evaluate((n) => n.scrollWidth <= n.clientWidth + 1));
  await compact.tap();
  await compact.fill('Cancel this change');
  await phone.keyboard.press('Escape');
  assert.equal(await compact.inputValue(), initial);
  await compact.fill('Make this the next caption');
  await phone.keyboard.press('Enter');
  assert.equal(await compact.inputValue(), 'Make this the next caption');
  await tap('#undo');
  assert.equal(await compact.inputValue(), initial);
  pass('full caption row at 320px, Escape to discard, Enter to finish, one undo');
  await phone.close();
  const local = await editor(390, 844, true);
  const name = 'New clip with a long title 12345678901234567890.mp4';
  const sample = { name, mimeType: 'video/mp4', buffer: await readFile('assets/fieldprint.mp4') };
  await local.locator('#zoomIn').tap();
  await local.locator('#file').setInputFiles(sample);
  assert.equal(await local.locator('.nextFile').textContent(), name);
  await local.locator('#decline').tap();
  assert.equal(await local.locator('#zoom').inputValue(), '4.9');
  await local.locator('#undo').tap();
  await local.locator('#file').setInputFiles(sample);
  await local.waitForFunction((n) => document.querySelector('#filename').textContent === n, name);
  await local.locator('#film[data-ready]').waitFor();
  assert.equal(await local.locator('#compactSource').innerText(), name);
  assert(await local.locator('#toast').isHidden());
  assert.equal(await local.locator('.row').count(), 1);
  assert(await local.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  await local.locator('#showPreview').tap();
  await local.locator('#styleToggle').tap();
  await local.locator('#captions').uncheck();
  await local.locator('#showEdit').tap();
  await local.locator('#captionsOffTag').tap();
  assert(await local.locator('#captions').isChecked());
  await local.close();
  pass('local import after cancel and undo, narrow filename, caption switch from the step list');
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  pass('interaction suite completes offline without uncaught errors');
} finally {
  await browser.close();
}
