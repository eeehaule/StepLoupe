import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeProject,
  parseProject,
  restoreProject,
  cue,
  contain,
  activeIndex,
  adjustTime,
  addCue,
  deleteCue,
  maskFrom,
  focusRect,
  viewAt,
  parseTime,
  timecode,
  subtitles,
  History,
  MAX_CUES,
} from '../src/model.mjs';
import { analyzeChange, proposeCues } from '../src/detect.mjs';
const meta = { width: 1920, height: 1080, duration: 11.1 };
const near = (a, b) => assert(Math.abs(a - b) < 1e-5, a + ' differs from ' + b);
const p0 = () => makeProject(meta);
test('view labels are opt-in for imports and round-trip without changing older projects', () => {
  const plain = p0();
  const read = (p) => parseProject(JSON.stringify(p), meta);
  assert.deepEqual(read(plain), plain);
  assert(!Object.hasOwn(plain, 'viewLabels'));
  for (const language of ['en', 'zh']) {
    const sample = makeProject(meta, ['Title', 'A', 'B', 'C'], language);
    assert.equal(sample.viewLabels, language);
    assert.deepEqual(read(sample), sample);
  }
  for (const viewLabels of [true, null, '', 'auto', ['en'], { lang: 'en' }]) {
    assert.throws(() => read({ ...plain, viewLabels }), /invalidProject/);
  }
});
test('legacy offsets migrate only on the matching file and preserve caption boundaries', () => {
  const actual = { ...meta, duration: 5, origin: 2 };
  const old = {
    ...makeProject({ ...meta, duration: 7 }),
    identity: 'same source',
    start: 2.5,
    end: 6.5,
  };
  old.cues[0].text = 'Begin';
  old.cues.push({ ...old.cues[0], t: 4.25, text: 'Continue' });
  const load = (id = 'same source') => restoreProject(JSON.stringify(old), actual, id);
  assert.throws(() => load('other'), /wrongSource/);
  const { project, rebased } = load();
  assert.equal(rebased, true);
  assert.deepEqual([project.start, project.end, project.cues[1].t], [0.5, 4.5, 2.25]);
  assert(subtitles(project).includes('00:00:01,750 --> 00:00:04,000'));
  assert.deepEqual(restoreProject(JSON.stringify(project), actual, 'same source'), {
    project,
    rebased: false,
  });
  old.cues[1].t = 1.3;
  assert.throws(() => load(), /timelineConflict/);
  delete old.identity;
  assert.throws(() => load(), /wrongSource/);
});
test('normalized coordinates stay in bounds for wide, tall and odd pixel sizes', () => {
  for (const [w, h] of [
    [1, 1],
    [1920, 1080],
    [1080, 1920],
    [7680, 1080],
    [1365, 767],
    [512, 1415],
    [489, 489],
  ])
    for (const x of [0, 0.03, 0.42, 0.5, 0.96, 1])
      for (const y of [0, 0.13, 0.72, 0.99, 1])
        for (const z of [1.1, 1.5, 3.8, 9]) {
          const a = focusRect({ x, y, z }, w, h);
          assert(a.x >= 0 && a.y >= 0 && a.w > 0 && a.h > 0);
          assert(a.x + a.w <= w + 0.00001 && a.y + a.h <= h + 0.00001);
          near(a.w / a.h, 1.85);
          assert(
            x * w >= a.x - 0.001 &&
              x * w <= a.x + a.w + 0.001 &&
              y * h >= a.y - 0.001 &&
              y * h <= a.y + a.h + 0.001
          );
        }
});
test('overview letterboxes without stretching portrait sources', () => {
  const b = contain(900, 1600, { x: 50, y: 70, w: 600, h: 320 });
  assert.deepEqual(b, { x: 260, y: 70, w: 180, h: 320 });
});
test('cue timing, overlap, insertion, deletion and first-step ownership', () => {
  const p = p0();
  assert.equal(addCue(p, 0), -1);
  assert.equal(addCue(p, 8), 1);
  assert.equal(addCue(p, 2), 1);
  assert.equal(addCue(p, 1.93), -1);
  assert.equal(addCue(p, 2.1), 2);
  assert.equal(addCue(p, 11.08), -1);
  assert.equal(adjustTime(p, 0, 0.04), false);
  assert.equal(adjustTime(p, 1, 4), false);
  assert.equal(adjustTime(p, 1, 0.6), true);
  assert.equal(activeIndex(p.cues, 2.099), 1);
  assert.equal(activeIndex(p.cues, 2.1), 2);
  assert(deleteCue(p, 0));
  assert.equal(p.cues[0].t, 0);
  assert(deleteCue(p, 2));
  assert(deleteCue(p, 1));
  assert.equal(deleteCue(p, 0), false);
  assert.deepEqual(parseProject(JSON.stringify(p), meta), p);
});
test('smooth motion holds the current cue until a short transition', () => {
  const p = p0();
  p.cues = [cue(0, 0.1, 0.9, 2, 'A'), cue(2, 0.9, 0.1, 5, 'B')];
  near(viewAt(p, 1.55).x, 0.1);
  near(viewAt(p, 1.79).x, 0.5);
  near(viewAt(p, 2).x, 0.9);
  assert.equal(viewAt(p, 1.79).text, 'A');
  assert.equal(viewAt(p, 2).text, 'B');
  p.smooth = false;
  near(viewAt(p, 1.999).x, 0.1);
});
test('fixed masks normalize reverse sweeps, edges and tiny gestures', () => {
  const m = maskFrom({ x: 0.95, y: 0.8 }, { x: -0.1, y: 0.1 });
  assert.equal(m.x, 0);
  near(m.w, 0.95);
  near(m.h, 0.7);
  assert.equal(maskFrom({ x: 0.2, y: 0.2 }, { x: 0.201, y: 0.201 }), null);
});
test('project loader admits known fields only and rejects mismatched sources', () => {
  const p = p0();
  p.cues[0].text = '测试 🌙 <a href="bad">';
  p.untrustedExtra = 'ignore this';
  const safe = parseProject(JSON.stringify(p), meta);
  assert(!('untrustedExtra' in safe));
  assert.equal(safe.cues[0].text, p.cues[0].text);
  for (const x of [
    { source: { ...p.source, width: 1921 } },
    { source: { ...p.source, duration: 9 } },
    { version: 0 },
    { cues: [] },
    { theme: '__proto__' },
    { layout: 'unknown' },
    { smooth: 'false' },
    { title: 'a'.repeat(61) },
    { cues: [cue(0, 0.5, 0.5, 25)] },
    { cues: [cue(1)] },
    { cues: [cue(0), cue(0.02)] },
    { cues: Array(MAX_CUES + 1).fill(cue()) },
    { masks: [{ x: 0.9, y: 0, w: 0.2, h: 0.2 }] },
    { masks: [null] },
    { start: -1 },
    { end: 0 },
    { title: '\u0000' },
    { cues: [{ ...cue(), x: undefined }] },
  ])
    assert.throws(() => parseProject(JSON.stringify({ ...p, ...x }), meta));
  for (const x of ['{', 'null', '{}', ' '.repeat(200001)])
    assert.throws(() => parseProject(x, meta));
});
test('caption export clips and rebases with SRT times and escapes tag delimiters', () => {
  const p = p0();
  p.start = 1.45;
  p.end = 7.11;
  p.cues = [
    cue(0, 0.1, 0.1, 2, '<ok>'),
    cue(3.5, 0.5, 0.5, 2, '你好 👋'),
    cue(8, 0.9, 0.1, 2, 'excluded'),
  ];
  assert.equal(
    subtitles(p),
    '1\r\n00:00:00,000 --> 00:00:02,050\r\n‹ok›\r\n\r\n2\r\n00:00:02,050 --> 00:00:05,660\r\n你好 👋\r\n'
  );
});
test('timestamp entry accepts concise seconds and decimal comma', () => {
  assert.equal(parseTime('1:22.45'), 82.45);
  assert.equal(parseTime('5,3'), 5.3);
  assert.equal(timecode(85.23, true), '01:25.23');
  for (const x of ['1:60', '-4', 'Infinity', '2:3:02', '', '2a'])
    assert(Number.isNaN(parseTime(x)));
});
test('history is bounded, does not record no-ops, and branches after undo', () => {
  const h = new History(2);
  assert.equal(h.push(p0(), p0()), false);
  h.push(1, 2);
  h.push(2, 3);
  h.push(3, 4);
  assert.equal(h.undo(4), 3);
  assert.equal(h.undo(3), 2);
  assert.equal(h.undo(2), 2);
  assert.equal(h.redo(2), 3);
  h.push(3, 8);
  assert.equal(h.redo(8), 8);
});
test('detector rejects an unchanged screen, a cut, scattered motion and single pixels', () => {
  const w = 160,
    h = 90,
    a = new Uint8Array(w * h * 4),
    b = a.slice();
  const inspect = () => analyzeChange(a, b, w, h);
  assert.equal(inspect(), null);
  b.fill(255, 0, 4);
  assert.equal(inspect(), null);
  b.fill(255);
  assert.equal(inspect(), null);
  b.fill(0);
  for (let y = 0; y < h; y += 15)
    for (let x = 0; x < w; x += 20) b.fill(196, 4 * (y * w + x), 4 * (y * w + x + 6));
  assert.equal(inspect(), null);
});
test('localized change and separated pauses map to editable steps', () => {
  const w = 240,
    h = 140,
    a = new Uint8Array(w * h * 4),
    b = a.slice();
  for (let y = 20; y < 34; y++) b.fill(165, 4 * (y * w + 48), 4 * (y * w + 58));
  const hit = analyzeChange(a, b, w, h);
  assert(hit);
  assert(Math.abs(hit.x - 0.22) < 0.03);
  assert(Math.abs(hit.y - 0.19) < 0.03);
  const steps = proposeCues(
    [
      { ...hit, t: 0.3 },
      { ...hit, t: 0.4 },
      { ...hit, t: 2.3, x: 0.8 },
      { ...hit, t: 2.5, x: 0.8 },
    ],
    0,
    7,
    0.125
  );
  assert.equal(steps.length, 2);
  assert.equal(steps[0].t, 0);
  assert.equal(steps[1].x, 0.8);
  assert.deepEqual(proposeCues([], 0, 9, 0.125), []);
});
