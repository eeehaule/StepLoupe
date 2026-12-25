import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const get = (path) => readFile(path, 'utf8');
const [html, css, mp4, mp4Zh, selection, roster, license, mpl, pkg, dep] = await Promise.all([
  get('src/index.html'),
  Promise.all(
    ['style', 'welcome', 'inspector', 'mistakes', 'pictures'].map((name) =>
      get('src/' + name + '.css')
    )
  ).then((parts) => parts.join('\n')),
  readFile('assets/fieldprint.mp4'),
  readFile('assets/fieldprint-zh.mp4'),
  readFile('demo/selection.mp4'),
  readFile('demo/roster-en.mp4'),
  get('LICENSE'),
  get('licenses/MPL-2.0.txt'),
  get('package.json'),
  get('node_modules/mediabunny/package.json'),
]);
// These small exercises are usable as soon as the first part of the file arrives.
const frames = {};
for (const name of ['roster-en', 'roster-zh', 'poster-en', 'poster-zh']) {
  frames[name] = await Promise.all(
    [1, 2, 3, 4].map(
      async (i) =>
        'data:image/webp;base64,' +
        (await readFile('assets/stills/' + name + '-' + i + '.webp')).toString('base64')
    )
  );
}
const version = JSON.parse(dep).version;
const legal = [
  'StepLoupe ' + JSON.parse(pkg).version,
  license,
  'Mediabunny ' + version + ' — Copyright (c) 2026-present, Vanilagy and contributors.',
  'Mediabunny is used without source changes under MPL-2.0. Its source is available in the src/ folder of this package:',
  'https://registry.npmjs.org/mediabunny/-/mediabunny-' + version + '.tgz',
  'https://github.com/Vanilagy/mediabunny',
  mpl,
].join('\n');
const result = await build({
  bundle: true,
  entryPoints: ['src/app.mjs'],
  format: 'iife',
  write: false,
  legalComments: 'none',
  minify: true,
  charset: 'utf8',
  target: 'es2022',
  platform: 'browser',
});
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const lessonCss = await get('src/lesson.css');
const single = html
  .replace('/*STYLE*/', () => css)
  .replace('/*LESSON*/', () => lessonCss)
  .replace('/*STILLS*/', () => JSON.stringify(frames))
  .replace('/*SAMPLE*/', () => mp4.toString('base64'))
  .replace('/*SAMPLE_ZH*/', () => mp4Zh.toString('base64'))
  .replace('/*SELECTION*/', () => selection.toString('base64'))
  .replace('/*ROSTER*/', () => roster.toString('base64'))
  .replace('/*NOTICES*/', () => legal)
  .replace('/*APP*/', () => script);
await mkdir('docs', { recursive: true });
await writeFile('docs/index.html', single);
await writeFile('docs/.nojekyll', '');
console.log(
  'docs/index.html • ' +
    Buffer.byteLength(single).toLocaleString('en') +
    ' bytes, including the localized samples and licenses.'
);
