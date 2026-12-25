// Build an interactive tutorial about creating hints. First use the real
// poster example, record the browser states, then edit the resulting MP4
// through exactly the controls an author uses. No hand-written answer file.
import { hostedGuide } from './hosted.mjs';
import { launch } from './browser.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const zh = process.argv.includes('--zh'),
  lang = zh ? 'zh' : 'en';
const dir = resolve('.qa/create-' + lang);
await mkdir(dir, { recursive: true });
const path = (name) => resolve(dir, name);
const url = pathToFileURL(resolve('docs/index.html')).href + '?lang=' + lang + '&step=2';
const b = await launch();
const errors = [],
  requests = [],
  shots = [],
  screens = [],
  report = { browser: b.version(), errors, requests, shots, screens };
const width = 1440,
  height = 850;
const watch = (p) => {
  p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url().slice(0, 100));
  });
};
const start = async () => {
  const p = await b.newPage({ viewport: { width, height }, locale: lang, acceptDownloads: true });
  watch(p);
  await p.context().setOffline(true);
  await p.goto(url);
  await p.locator('#film[data-ready]').waitFor();
  await p.locator('#answerImage[data-ready]').waitFor();
  return p;
};
const shot = (n) => path('frame-' + String(n).padStart(2, '0') + '.png');
const capture = async (p, n) => {
  await p.mouse.move(3, 3);
  await p.waitForTimeout(210);
  await p.screenshot({ path: shot(n), caret: 'hide' });
};
const rect = (p, s) => p.locator(s).boundingBox();
const click = (p, s) => p.locator(s).click();
async function drag(p, x, y, X, Y) {
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(X, Y, { steps: 12 });
  await p.mouse.up();
}
const center = async (p, s) => {
  const r = await rect(p, s);
  return [r.x + r.width / 2, r.y + r.height / 2];
};
const settled = async (p) =>
  p.waitForFunction(() => {
    const v = document.querySelector('#holder video');
    return v?.readyState >= 2 && !v.seeking;
  });
async function save(p, s, name) {
  const [dl] = await Promise.all([p.waitForEvent('download'), click(p, s)]);
  await dl.saveAs(path(name));
  assert(!(await dl.failure()));
}
try {
  {
    const p = await start();
    const $ = (s) => p.locator(s);
    async function scene(txt, s, px = 4, py = 4) {
      await capture(p, shots.length);
      const r = typeof s === 'string' ? await rect(p, s) : s;
      const window = {
        x: Math.round(r.x - px),
        y: Math.round(r.y - py),
        w: Math.round(r.width + 2 * px),
        h: Math.round(r.height + 2 * py),
      };
      assert(
        window.x >= 0 &&
          window.y >= 0 &&
          window.w + window.x <= width &&
          window.h + window.y <= height
      );
      shots.push({ txt, ...window });
      console.log(shots.length, txt);
    }
    const line = zh ? '先打开印章，再保存海报。' : 'Turn on the stamp before saving.';
    const stampMistake = zh
      ? '印章是原教程的正确答案。这里要试试提前保存。'
      : 'Stamp is the right answer in the poster guide. Here we want to test an early save.';
    await settled(p);
    await p.locator('.row:nth-child(2).selected').waitFor();
    await scene(
      zh ? '在海报的第 2 步，点「试做这一步」' : 'Select Practice this step in the poster editor',
      '#testStep'
    );
    await click(p, '#testStep');
    await $('.practiceHit').waitFor();
    const map = await rect(p, '.lessonMap');
    const button = {
      x: map.x + map.width * 0.838,
      y: map.y + map.height * 0.015,
      width: map.width * 0.145,
      height: map.height * 0.08,
    };
    await scene(
      zh
        ? '故意点错一次，先点「保存海报」'
        : 'Try the wrong control on purpose. Click Save PNG first.',
      button
    );
    const stampBox = await rect(p, '.practiceHit');
    shots.at(-1).wrong = {
      x: (stampBox.x + stampBox.width / 2) / width,
      y: (stampBox.y + stampBox.height / 2) / height,
      hint: stampMistake,
    };
    await p.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
    await $('#explainHere').waitFor();
    await scene(zh ? '点「给这里写提示」' : 'Choose Add a hint here', '#explainHere');
    await click(p, '#explainHere');
    await $('#areaMap img').waitFor();
    await scene(
      zh ? '点输入框，看看应该写什么' : 'Click the text field to see an example hint',
      '#areaText'
    );
    await $('#areaText').fill(line);
    await scene(
      zh
        ? '确认红框圈住保存按钮，再点「完成」'
        : 'Check that the red outline marks Save, then choose Done',
      '#saveAreas'
    );
    await click(p, '#saveAreas');
    assert.equal(await $('.wrongClue').innerText(), line);
    await scene(
      zh
        ? '点「下载互动网页」，看看读者打开的效果'
        : 'Choose Download HTML to see what readers will open',
      '#downloadLesson'
    );
    await save(p, '#downloadLesson', 'poster.html');
    await p.goto(pathToFileURL(path('poster.html')).href);
    await p.locator('#step-1 .lessonSpot').waitFor();
    await scene(
      zh ? '切到「自己试」，隐藏海报教程的黄框' : 'Switch the poster guide to Try yourself',
      '#step-1 .practiceStart'
    );
    await click(p, '#step-1 .practiceStart');
    await scene(
      zh ? '点左侧的日落，进入第 2 步' : 'Choose Sunset to get to the second step',
      '#step-1 .practiceHit'
    );
    await click(p, '#step-1 .practiceHit');
    await p.locator('#step-2 .misTarget').waitFor();
    await scene(
      zh ? '再点保存，检查你写的提示' : 'Click Save again to check the hint you wrote',
      '#step-2 .misTarget'
    );
    await click(p, '#step-2 .misTarget');
    assert.equal(await $('#step-2 .wrongClue').innerText(), line);
    await capture(p, shots.length);
    await p.close();
    await writeFile(path('shots.json'), JSON.stringify(shots, null, 2));
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-v',
        'error',
        '-framerate',
        '1/2',
        '-i',
        path('frame-%02d.png'),
        '-vf',
        'fps=24',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-g',
        '48',
        '-threads',
        '3',
        '-crf',
        '10',
        '-preset',
        'fast',
        '-an',
        '-map_metadata',
        '-1',
        '-movflags',
        '+faststart',
        path('StepLoupe-create.mp4'),
      ],
      { windowsHide: true }
    );
  }
  const q = await start();
  const $ = (s) => q.locator(s);
  await $('#file').setInputFiles(path('StepLoupe-create.mp4'));
  await $('#editor.starting').waitFor();
  await $('#film[data-ready]').waitFor();
  await settled(q);
  for (const [i, step] of shots.entries()) {
    const time = i === 0 ? 0 : 2 * i + 0.32;
    if (i) {
      await $('#seek').fill(String(time));
      await settled(q);
      await click(q, '#newStep');
      await settled(q);
    }
    assert.equal(await $('.row').count(), i + 1);
    await click(q, '#drawTool');
    const board = await rect(q, '#stage');
    const X = (x) => board.x + (board.width * x) / width,
      Y = (y) => board.y + (board.height * y) / height;
    await drag(q, X(step.x), Y(step.y), X(step.x + step.w), Y(step.y + step.h));
    await $('#caption').fill(step.txt);
    await q.keyboard.press('Enter');
    const selected = await rect(q, '#focusBox');
    assert(
      Math.abs(selected.x - X(step.x)) < 2 &&
        Math.abs(selected.y - Y(step.y)) < 2 &&
        Math.abs(selected.width - (step.w * board.width) / width) < 2
    );
    if (step.wrong) {
      await click(q, '#testStep');
      await $('.practiceHit').waitFor();
      const map = await rect(q, '.lessonMap');
      await q.mouse.click(map.x + step.wrong.x * map.width, map.y + step.wrong.y * map.height);
      await click(q, '#explainHere');
      await $('#areaText').fill(step.wrong.hint);
      await click(q, '#saveAreas');
      await click(q, '#closePanel');
    }
    console.log('framed', i + 1, await $('#dimensions').textContent());
  }
  await $('#guideName').fill(
    zh ? '用 StepLoupe 给误操作写提示' : 'Teach a common mistake in StepLoupe'
  );
  await q.keyboard.press('Tab');
  await click(q, '#tryGuide');
  await $('#lessonPreview').waitFor();
  for (let i = 0; i < shots.length; i++) await click(q, '#lessonPreview .lessonSpot');
  await click(q, '#changeFrame');
  await $('#useFrame:enabled').waitFor();
  await click(q, '#useFrame');
  await $('.lessonDone .outcome').waitFor();
  await save(q, '#downloadLesson', 'StepLoupe-create.html');
  await click(q, '#closePanel');
  await click(q, '#project');
  await save(q, '#saveEdits', 'StepLoupe-create.json');
  await q.close();
  const html = await readFile(path('StepLoupe-create.html'), 'utf8');
  assert(!/<script|<video|<audio|https?:|file:\/\/|blob:/i.test(html));
  assert.equal(html.match(/class="lessonSpot"/g)?.length, shots.length);
  for (const [w, h] of [
    [1366, 768],
    [390, 844],
    [320, 568],
  ]) {
    const phone = w < 800;
    const page = await b.newPage({
      viewport: { width: w, height: h },
      javaScriptEnabled: false,
      locale: lang,
      isMobile: phone,
      hasTouch: phone,
    });
    watch(page);
    await page.context().setOffline(true);
    await page.goto(pathToFileURL(path('StepLoupe-create.html')).href);
    for (const [i, step] of shots.entries()) {
      const section = page.locator('#step-' + (i + 1));
      await section.waitFor();
      assert.equal(await section.locator('.lessonPrompt').innerText(), step.txt);
      assert(
        await section
          .locator('.lessonDetail img')
          .evaluate((img) => img.complete && img.naturalWidth > 0)
      );
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (step.wrong) {
        const tap = (s) => (phone ? section.locator(s).tap() : section.locator(s).click());
        await tap('.practiceStart');
        await tap('.misTarget');
        assert.equal(await section.locator('.wrongClue').innerText(), step.wrong.hint);
        await tap('.followStart');
      }
      const anchor = section.locator(i % 2 ? '.lessonDetail' : '.lessonSpot');
      if (w >= 390) await page.screenshot({ path: path('read-' + w + '-' + i + '.png') });
      if (phone) await anchor.tap();
      else await anchor.click();
    }
    await page.locator('.lessonDone .outcome').waitFor();
    await page.screenshot({ path: path('done-' + w + '.png') });
    await page.close();
    screens.push([w, h]);
    console.log('Verified guide', w, h);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  const editor = await start();
  const publicCopy = await hostedGuide(editor, html, lang, 'create');
  await editor.close();
  assert(!/<script|file:\/\//i.test(publicCopy));
  assert.equal(publicCopy.match(/class="demoBar"/g)?.length, shots.length + 2);
  await writeFile(resolve('docs/guide', 'create-' + lang + '.html'), publicCopy);
  report.passed = true;
  report.bytes = Buffer.byteLength(html);
} finally {
  await b.close();
  await writeFile(path('result.json'), JSON.stringify(report, null, 2));
}
