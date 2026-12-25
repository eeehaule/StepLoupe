// Build both public samples using the editor's actual download path.
// Only the GitHub Pages copies have a demo header with a link back to
// the matching step. Exported guides never include promotional links.
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from './browser.mjs';

const browser = await launch();
const published = resolve('docs/guide');
const raw = resolve('.qa/guides');
await Promise.all([published, raw].map((dir) => mkdir(dir, { recursive: true })));

const css = `
.demoBar{display:flex;gap:15px;align-items:center;font-size:14px;padding-bottom:14px;border-bottom:1px solid #d6e5df}
.demoBar strong{display:flex;gap:8px;align-items:center;font-size:19px;letter-spacing:-.04em;font-weight:780;color:var(--forest)}
.demoBar strong img{width:25px;height:25px}
.demoBar .sample{font-size:13px;color:#506366}
.demoBar .repo{margin-left:auto;text-decoration:underline;text-underline-offset:4px}
.demoBar .openEditor{padding:7px 14px;color:white;background:var(--forest);font-weight:650;border-radius:8px}
.demoBar .openEditor:hover{background:#08685a}
@media(min-width:750px) and (max-height:825px){
  body{padding-block:14px}
  .lesson .lessonPage{gap:13px;padding:18px 22px}
  .lesson .lessonMap{max-width:calc(max(210px,100svh - 256px) * var(--capture-ratio))}
  .demoBar{padding-bottom:12px}
}
@media(max-width:560px){
  .demoBar{gap:10px;font-size:13px;padding-bottom:10px}
  .demoBar strong{font-size:16px}
  .demoBar .sample{display:none}
  .demoBar strong img{width:22px;height:22px}
  .demoBar .openEditor{padding:7px 10px}
}
@media(max-width:370px){
  .demoBar{font-size:12px;gap:7px}
  .demoBar strong img{display:none}
  .demoBar .openEditor{padding:7px}
}
@media print{.demoBar{display:none}}`;
try {
  for (const lang of ['en', 'zh']) {
    const page = await browser.newPage({ locale: lang, acceptDownloads: true });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.context().setOffline(true);
    await page.goto(pathToFileURL(resolve('docs/index.html')).href + '?lang=' + lang);
    await page.locator('#film[data-ready]').waitFor();
    await page.locator('#tryGuide').click();
    const [job] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#downloadLesson').click(),
    ]);
    const file = resolve(raw, lang + '.html');
    await job.saveAs(file);
    assert.equal(await job.failure(), null);
    const body = await readFile(file, 'utf8');
    assert(!/<script|<video|<audio|file:\/\/|https?:\/\//i.test(body));
    const sample = await page.evaluate(
      ({ body, css, lang }) => {
        const doc = new DOMParser().parseFromString(body, 'text/html');
        doc.title += ' · StepLoupe';
        const style = doc.querySelector('style');
        style.textContent = style.textContent.trimEnd() + css;
        const zh = lang === 'zh';
        const meta = doc.createElement('meta');
        meta.name = 'referrer';
        meta.content = 'no-referrer';
        doc.head.append(meta);
        const pages = doc.querySelectorAll('.lessonPage');
        const anchor = (href, text, cls) => {
          const a = doc.createElement('a');
          a.setAttribute('href', href);
          a.className = cls;
          a.textContent = text;
          return a;
        };
        pages.forEach((section, i) => {
          const step = !!section.querySelector('.lessonMap');
          const editor = '../index.html?lang=' + lang + (step ? '&step=' + (i + 1) : '');
          const bar = doc.createElement('header');
          bar.className = 'demoBar';
          const brand = doc.createElement('strong');
          brand.textContent = 'StepLoupe';
          const mark = doc.createElement('img');
          mark.alt = '';
          mark.setAttribute('src', document.querySelector('link[rel=icon]').getAttribute('href'));
          brand.prepend(mark);
          const note = doc.createElement('span');
          note.className = 'sample';
          note.textContent = zh ? '互动示例' : 'Interactive demo';
          const caption = step
            ? zh
              ? '编辑第 ' + (i + 1) + ' 步'
              : 'Edit step ' + (i + 1)
            : zh
              ? '制作教程'
              : 'Make a guide';
          bar.append(
            brand,
            note,
            anchor('https://github.com/eeehaule/StepLoupe', 'GitHub', 'repo'),
            anchor(editor, caption + ' ↗', 'openEditor')
          );
          section.prepend(bar);
        });
        return '<!doctype html>\n' + doc.documentElement.outerHTML;
      },
      { body, css, lang }
    );
    assert.equal(sample.match(/class="lessonSpot"/g)?.length, 3);
    assert.equal(sample.match(/class="demoBar"/g)?.length, 5);
    assert(!/<script|file:\/\//i.test(sample));
    assert.deepEqual(errors, []);
    await writeFile(resolve(published, lang + '.html'), sample);
    console.log(
      'Generated',
      lang,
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
