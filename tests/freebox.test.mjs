import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustTime,
  addCue,
  deleteCue,
  lessonSteps,
  lessonOutcome,
  cue,
  makeProject,
  rosterProject,
  parseProject,
  normalizedBox,
  viewAt,
  visibleRegion,
  MIN_SIDE,
} from '../src/model.mjs';
import { dragCorner, fitBox, scaleBox, replaceFrame } from '../src/framing.mjs';
import { frameControl, controlAt, controlsIn } from '../src/controls.mjs';
import { stackFrames } from '../src/render.mjs';

const meta = { width: 1600, height: 900, duration: 9.5 };
const demo = () => makeProject(meta, ['Poster', 'Choose', 'Stamp', 'Save'], 'en');
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.0001, a + ' vs ' + b);
const read = (p) => parseProject(JSON.stringify(p), meta);

test('start with no target, preserve v1 crops without retroactively changing aspect', () => {
  const initial = makeProject(meta);
  assert.equal(initial.layout, 'overview');
  assert.equal(initial.cues[0].unframed, true);
  assert.deepEqual(read(initial), initial);
  const saved = { ...demo(), version: 1, cues: [cue(0, 0.98, 0.97, 3.7, 'Last row')] };
  delete saved.outcome;
  for (const layout of ['detail', 'duo', 'overview']) {
    saved.layout = layout;
    const p = read(saved);
    assert.equal(p.version, 2);
    assert.deepEqual(p.cues, saved.cues);
    assert.deepEqual(visibleRegion(p, p.cues[0]), visibleRegion(saved, saved.cues[0]));
    assert.deepEqual(read(p), p);
  }
});
test('one edge, one dimension. The perpendicular dimension never jumps', () => {
  const p = demo();
  const c = fitBox(p, cue(), { x: 0.3, y: 0.25 }, { x: 0.45, y: 0.75 });
  for (const edge of ['n', 'w', 's', 'e']) {
    const horizontal = edge === 'w' || edge === 'e';
    const fixed = horizontal ? 'y' : 'x',
      size = horizontal ? 'h' : 'w';
    const axis = horizontal ? 'x' : 'y',
      length = horizontal ? 'w' : 'h';
    const side = edge === 'n' || edge === 'w' ? 1 : -1;
    for (const delta of [-2, -0.04, 0.04, 2]) {
      const d = dragCorner(p, c, edge, { x: delta, y: delta });
      near(d[fixed], c[fixed]);
      near(d[size], c[size]);
      near(d[axis] + (side * d[length]) / 2, c[axis] + (side * c[length]) / 2);
      assert(d[length] >= MIN_SIDE);
    }
  }
  const zoomed = scaleBox(c, c.z * 2);
  near(c.w / c.h, zoomed.w / zoomed.h);
  near(zoomed.h, c.h / 2);
  replaceFrame(zoomed, cue());
  assert.deepEqual(zoomed, cue());
});
test('a tall menu or short row retains every pixel and shape regardless of layout or smooth transitions', () => {
  const p = demo();
  p.cues[0] = fitBox(p, p.cues[0], { x: 0.04, y: 0.09 }, { x: 0.2, y: 0.92 });
  p.cues[1] = fitBox(p, p.cues[1], { x: 0.38, y: 0.47 }, { x: 0.99, y: 0.53 });
  assert.deepEqual(read(p), p);
  for (const c of p.cues) {
    const r = visibleRegion(p, c);
    assert.deepEqual(visibleRegion(p, c, 'detail'), r);
    near(c.w * meta.width, r.w);
    near(c.h * meta.height, r.h);
  }
  for (let i = 280; i <= 340; i++) {
    const c = viewAt(p, i / 100),
      box = normalizedBox(p, c);
    assert(box.w >= 0.16 - 0.00001 && box.w <= 0.61 + 0.00001);
    assert(box.h >= 0.06 - 0.00001 && box.h <= 0.83 + 0.00001);
    const r = visibleRegion(p, c);
    const { overview, detail } = stackFrames(meta.width, meta.height, r, 185, 951);
    near(overview.w / overview.h, meta.width / meta.height);
    near(detail.w / detail.h, r.w / r.h);
    assert(overview.y >= 184.99 && detail.y + detail.h <= 951.01);
    assert(overview.y + overview.h + 55 < detail.y);
  }
});
test('guide frames belong to the trimmed interval, never to an adjacent step', () => {
  const p = demo();
  assert.equal(lessonOutcome(p).time, 8.5);
  assert.equal(lessonOutcome(makeProject(meta)).time, null);
  assert.throws(() => read({ ...p, outcome: 9.5 }), /invalidProject/);
  p.cues[0].still = 1.35;
  p.cues[1].still = 4.98;
  p.start = 2.25;
  p.end = 6.25;
  assert.equal(lessonOutcome(p).time, null);
  assert.equal(lessonOutcome({ ...p, outcome: 6.25 }).time, null);
  assert.deepEqual(lessonSteps(p), [
    { index: 0, from: 2.25, to: 3.32, time: 2.25 },
    { index: 1, from: 3.32, to: 6.25, time: 4.98 },
  ]);
  assert.deepEqual(read(p), p);
  assert(adjustTime(p, 1, 5));
  assert.equal(p.cues[1].still, undefined);
  p.cues[1].still = 6;
  assert.equal(addCue(p, 5.75), 2);
  assert.equal(p.cues[1].still, undefined);
  assert.equal(p.cues[2].still, undefined);
  assert.equal(p.cues[1].w, p.cues[2].w);
  assert.deepEqual(read(p), p);
});
test('saved files reject partial, out-of-bounds, incompatible or inconsistent geometry', () => {
  for (const delta of [
    { h: undefined },
    { w: 0 },
    { y: 0.04 },
    { z: 4.4 },
    { w: 2 },
    { still: 3.319 },
    { still: 6.25 },
    { still: '5' },
  ]) {
    const p = demo();
    Object.assign(p.cues[1], delta);
    assert.throws(() => read(p), /invalidProject/);
  }
  assert.throws(() => read({ ...demo(), version: 1 }), /invalidProject/);
});
test('crossing a pinned still and coming back preserves it, deleting the opening keeps the next shot', () => {
  const p = demo();
  p.cues[0].still = 2.4;
  p.cues[1].still = 4.9;
  const start = structuredClone(p);
  assert(adjustTime(p, 1, 1.4, start));
  assert.equal(p.cues[0].still, undefined);
  assert(adjustTime(p, 1, 5, start));
  assert.equal(p.cues[0].still, 2.4);
  assert.equal(p.cues[1].still, undefined);
  assert(adjustTime(p, 1, start.cues[1].t, start));
  assert.deepEqual(p, start);
  assert(deleteCue(p, 0));
  assert.equal(p.cues[0].t, 0);
  assert.equal(lessonSteps(p)[0].time, 4.9);
  assert(deleteCue(p, 0));
  assert.equal(lessonSteps(read(p))[0].time, 6.25);
});

test('smart selection uses measured controls and never fabricates a missing row from spacing alone', () => {
  const width = 320,
    height = 180,
    data = new Uint8ClampedArray(4 * width * height).fill(255);
  const rect = (x, y, w, h, v) => {
    for (let i = y; i < y + h; i++) data.fill(v, (i * width + x) * 4, (i * width + x + w) * 4);
  };
  const scan = () => controlsIn({ data, width, height });
  const find = (x, y) => controlAt(scan(), { x: x / width, y: y / height }, true);
  rect(24, 25, 66, 32, 150);
  rect(24, 105, 66, 32, 190);
  assert(!find(50, 80));
  rect(24, 65, 66, 32, 200);
  rect(25, 66, 64, 30, 255);
  rect(52, 65, 2, 2, 255); // The inner white now connects to the outer white.
  const target = find(60, 74);
  assert(target);
  near(target.w, 66 / width);
  near(target.h, 32 / height);
  rect(120, 25, 170, 40, 224);
  rect(129, 35, 16, 16, 120);
  rect(150, 35, 50, 12, 24);
  const row = find(133, 43);
  assert(row.x * width <= 129 && (row.x + row.w) * width >= 200);
  assert((row.x + row.w) * width < 255);
  const box = frameControl(demo(), cue(), row);
  assert(box.w > row.w && box.h > row.h);
  assert(!find(310, 170));
});

test('practice clues round trip as plain optional text without leaking into new steps', () => {
  const p = demo();
  p.cues[0].clue = 'Look <here> & read it';
  assert.deepEqual(read(p), p);
  const i = addCue(p, 1.5);
  assert.equal(p.cues[i].clue, undefined);
  p.cues[0].clue = 'x'.repeat(120);
  assert.deepEqual(read(p), p);
  for (const bad of ['x'.repeat(121), 0, { html: 'oops' }, null]) {
    p.cues[0].clue = bad;
    assert.throws(() => read(p), /invalidProject/);
  }
});

test('a flat row of separated choices does not make the neighbors clickable', () => {
  const width = 480,
    height = 250;
  const data = new Uint8ClampedArray(4 * width * height).fill(255);
  for (let y = 45; y < 89; y++) data.fill(180, (y * width + 40) * 4, (y * width + 430) * 4);
  for (const x of [72, 196, 323])
    for (let y = 62; y < 73; y++) {
      data.fill(30, (y * width + x) * 4, (y * width + x + 60) * 4);
    }
  const rects = controlsIn({ width, height, data });
  for (const x of [102, 226, 353]) {
    const hit = controlAt(rects, { x: x / width, y: 65 / height });
    assert(hit);
    const choice = frameControl(demo(), cue(), hit);
    assert(
      choice.x - choice.w / 2 > (x - 78) / width && choice.x + choice.w / 2 < (x + 78) / width
    );
  }
});

test('the default reader mode is opt-in, validated and restorable', () => {
  const p = demo();
  assert.equal(read(p).practiceFirst, undefined);
  p.practiceFirst = true;
  assert.deepEqual(read(p), p);
  p.practiceFirst = 'false';
  assert.throws(() => read(p), /invalidProject/);
});

test('the signup exercise imports as three actionable steps with its original clues', () => {
  const meta = { width: 1440, height: 810, duration: 9 };
  const copy = [
    'Signups',
    'Find',
    'Select',
    'Export',
    'Tab',
    'Checkbox',
    'Button',
    'Export',
    'All',
    'Confirmed',
    'Select',
    'One',
    'Tab2',
    'Undo',
  ];
  const p = rosterProject(meta, copy, 'en');
  const saved = parseProject(JSON.stringify(p), meta);
  assert.deepEqual(saved, p);
  assert.equal(saved.practiceFirst, true);
  assert.deepEqual(
    lessonSteps(saved).map((r) => r.time),
    [0, 3.32, 6.25]
  );
  assert.deepEqual(
    saved.cues.map((c) => c.clue),
    copy.slice(4, 7)
  );
  assert.deepEqual(
    saved.cues.flatMap((c) => c.mistakes.map((m) => m.text)),
    copy.slice(7)
  );
  assert.equal(lessonOutcome(saved).time, 8.5);
});

test('mistake feedback is local to a step and only stores a bounded rectangle and plain text', () => {
  const p = demo();
  const region = { x: 0, y: 0.25, w: 0.1, h: 0.25, text: '<only text>' };
  p.cues[0].mistakes = [{ ...region, onload: 'arbitrary' }];
  assert.deepEqual(read(p).cues[0].mistakes, [region]);
  const index = addCue(p, 1.1);
  assert.equal(p.cues[index].mistakes, undefined);
  for (const invalid of [
    null,
    [],
    [region, region, region, region],
    [{ ...region, x: 0.95 }],
    [{ ...region, h: 0 }],
    [{ ...region, text: '' }],
    [{ ...region, text: 'a'.repeat(121) }],
  ]) {
    p.cues[0].mistakes = invalid;
    assert.throws(() => read(p), /invalidProject/);
  }
});
