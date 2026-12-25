// Build both localized examples using the editor's actual download path.
// Only the GitHub Pages copies have a demo header with a link back to
// the matching step. Exported guides never include promotional links.
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hostedGuide } from './hosted.mjs';
import { launch } from './browser.mjs';

const browser = await launch();
const published = resolve('docs/guide');
const raw = resolve('.qa/guides');
await Promise.all([published, raw].map((dir) => mkdir(dir, { recursive: true })));

try {
  for (const lang of ['en', 'zh'])
    for (const roster of [false, true]) {
      const filename = (roster ? 'practice-' : '') + lang + '.html';
      const page = await browser.newPage({ locale: lang, acceptDownloads: true });
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('request', (r) => {
        if (/^https?:/.test(r.url())) errors.push(r.url());
      });
      await page.context().setOffline(true);
      await page.goto(
        pathToFileURL(resolve('docs/index.html')).href +
          '?edit=1&lang=' +
          lang +
          (roster ? '&example=roster' : '')
      );
      await page.locator('#film[data-ready]').waitFor();
      await page.locator('#tryGuide').click();
      const [job] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('#downloadLesson').click(),
      ]);
      const file = resolve(raw, filename);
      await job.saveAs(file);
      assert.equal(await job.failure(), null);
      const body = await readFile(file, 'utf8');
      assert(!/<script|<video|<audio|file:\/\/|https?:\/\//i.test(body));
      const sample = await hostedGuide(page, body, lang, roster ? 'roster' : 'poster');
      assert.equal(sample.match(/class="lessonSpot"/g)?.length, 3);
      assert.equal(sample.match(/class="demoBar"/g)?.length, 5);
      assert(!/<script|file:\/\//i.test(sample));
      assert.deepEqual(errors, []);
      assert.equal(sample.includes('class="lessonPage exerciseFirst"'), roster);
      await writeFile(resolve(published, filename), sample);
      console.log(
        'Generated',
        filename,
        Buffer.byteLength(body),
        'offline bytes,',
        Buffer.byteLength(sample),
        'hosted bytes'
      );
      await page.close();
    }
} finally {
  await browser.close();
}
