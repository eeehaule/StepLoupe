import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { launch } from '../scripts/browser.mjs';

const require = createRequire(import.meta.url);
const source = pathToFileURL(resolve('docs/selection/index.html')).href;
const browser = await launch();
const errors = [];
try {
  for (const lang of ['zh', 'en']) {
    const mobile = lang === 'zh';
    const page = await browser.newPage({
      isMobile: mobile,
      hasTouch: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      locale: mobile ? 'zh-CN' : 'en-US',
    });
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    const l = (s) => page.locator(s);
    const click = (el) => (mobile ? el.tap() : el.click());
    const at = async (time) =>
      page.waitForFunction((t) => {
        const video = document.querySelector('video');
        return (
          video.readyState >= 2 &&
          !video.seeking &&
          video.paused &&
          Math.abs(video.currentTime - t) < 0.004
        );
      }, time);
    await page.goto(source + '?edit=video&lang=' + lang);
    await at(4.6);
    // Measure the displayed control. Local file origins keep canvas readback isolated.
    const checkboxBlue = async () => {
      const shot = await l('video').screenshot();
      const bytes = execFileSync(
        'ffmpeg',
        [
          '-v',
          'error',
          '-i',
          'pipe:0',
          '-vf',
          'scale=1080:960,crop=20:20:800:696',
          '-pix_fmt',
          'rgb24',
          '-frames:v',
          '1',
          '-f',
          'rawvideo',
          'pipe:1',
        ],
        { input: shot, windowsHide: true }
      );
      assert.equal(bytes.length, 1200);
      let value = 0;
      for (let i = 0; i < bytes.length; i += 3) value += bytes[i + 2] - bytes[i];
      return value / 400;
    };
    assert((await checkboxBlue()) < 25, 'The checkbox must still be empty at the pause point');
    await l('video').evaluate((v) => {
      v.currentTime = 5;
    });
    await at(5);
    assert((await checkboxBlue()) > 80, 'The checkbox must visibly change after Select all');
    assert.equal(await l('html').getAttribute('lang'), mobile ? 'zh-CN' : 'en');
    assert.equal(await l('#video').evaluate((v) => v.duration), 9);
    const title = await l('h1').innerText();
    await click(l('#language'));
    assert.notEqual(await l('h1').innerText(), title);
    await click(l('#language'));
    assert.equal(await l('h1').innerText(), title);
    for (const width of [
      320, 360, 375, 390, 430, 540, 768, 850, 851, 900, 1024, 1230, 1366, 1440,
    ]) {
      await page.setViewportSize({ width, height: width < 500 ? 750 : 880 });
      const issues = await page.evaluate(() => {
        const list = [...document.querySelectorAll('button,a,h1,h2,.scores div,.controls')];
        return [
          document.documentElement.scrollWidth,
          ...list
            .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.id || el.textContent),
        ];
      });
      assert.deepEqual(issues, [width]);
    }
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await page.evaluate(async () => {
      const r = await window.axe.run(document, {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'],
      });
      return r.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]);
    });
    assert.deepEqual(violations, []);
    for (const i of [0, 2, 1]) {
      const jump = l('.jumps button').nth(i);
      await click(jump);
      await at(1.6 + i * 3);
      assert.equal(await jump.getAttribute('aria-pressed'), 'true');
    }
    await l('#seek').press('ArrowRight');
    await at(139 / 30);
    await click(l('#restart'));
    await page.waitForFunction(
      () =>
        !document.querySelector('video').paused &&
        document.querySelector('video').currentTime > 0.08
    );
    await click(l('#play'));
    assert(await l('video').evaluate((v) => v.paused && v.currentTime < 3));
    await click(l('.trial').first());
    await l('#applySuggestions').waitFor();
    assert.equal(await l('#filename').textContent(), 'Selection.mp4');
    assert.equal(await l('.results li').count(), 3);
    assert.equal(await l('html').getAttribute('lang'), mobile ? 'zh-CN' : 'en');
    await page.close();
    console.log(
      'PASS',
      lang,
      'comparison layout, jumps, scrub, playback, accessibility and live analysis'
    );
  }
  const fallback = await browser.newPage();
  await fallback.goto(source + '?edit=video&lang=zh');
  await fallback.evaluate(() => {
    document.querySelector('video').src = 'data:video/mp4;base64,YmFk';
  });
  await fallback.locator('#fallback').waitFor({ timeout: 5000 });
  await fallback.waitForFunction(() => document.querySelector('#fallback').naturalWidth === 1080);
  assert(await fallback.locator('#error').isVisible());
  assert(await fallback.locator('.jumps button').first().isDisabled());
  assert.deepEqual(errors, []);
  console.log('PASS still image on decode failure, no page errors or network requests');
} finally {
  await browser.close();
}
