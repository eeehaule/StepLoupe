import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeChange, proposeCues } from '../src/detect.mjs';
import { makeProject, parseProject, visibleRegion, viewAt } from '../src/model.mjs';

function frames() {
  const width = 384,
    height = 216;
  const a = new Uint8Array(width * height * 4).fill(235),
    b = a.slice();
  const paint = (data, x, y, w, h, rgb = [20, 94, 189]) => {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) data.set([...rgb, 255], (j * width + i) * 4);
  };
  return { a, b, paint, read: () => analyzeChange(a, b, width, height) };
}
const event = (t, x, y, score = 7) => ({ t, x, y, score });
const infer = (points, evidence = []) => proposeCues(points, 0, 12, 0.125, evidence);

function scan(draw, n = 72) {
  const { a, b, read, paint } = frames(),
    points = [];
  for (let i = 0; i < n; i++) {
    a.set(b);
    b.fill(235);
    draw(i, (...args) => paint(b, ...args));
    if (!i) continue;
    const result = read();
    if (result) points.push({ ...result, t: i / 8 });
  }
  return infer(points);
}
test('keep a real button when a busy indicator is changing in the same row', () => {
  const cues = scan((i, mark) => {
    mark(12 + (i % 4) * 4, 22, 8, 12);
    if (i >= 12) mark(290, 22, 28, 12);
    if (i >= 32) mark(142, 120, 24, 12);
    if (i >= 54) mark(60, 170, 24, 12);
  });
  assert.equal(cues.length, 3);
  assert(Math.abs(cues[0].x * 384 - 304) < 5);
  assert(Math.abs(cues[1].x * 384 - 154) < 5);
  assert(Math.abs(cues[2].x * 384 - 72) < 5);
});
test('a progress bar and intermittent caret do not hide a smaller action', () => {
  const cues = scan((i, mark) => {
    if (i) mark(4, 202, 5 * i, 7);
    if (i % 8 < 4 && i !== 24 && i !== 25) mark(300, 52, 3, 14, [32, 32, 32]);
    if (i >= 14) mark(118, 132, 8, 8);
    if (i >= 40) mark(270, 142, 8, 8);
  });
  assert.equal(cues.length, 2);
  assert(Math.abs(cues[0].x * 384 - 122) < 5);
  assert(Math.abs(cues[1].x * 384 - 274) < 5);
});
test('a repeated switch with a clear color response remains a useful shot', () => {
  const cues = scan((i, mark) => {
    if (Math.floor(i / 8) % 2) mark(266, 86, 30, 12);
  }, 48);
  assert.equal(cues.length, 1);
  assert(Math.abs(cues[0].x * 384 - 281) < 5);
});
test('a fast recording can have distinct actions less than 1.6 seconds apart', () => {
  const targets = Array.from({ length: 8 }, (_, i) =>
    event(0.7 + i * 1.2, i % 2 ? 0.75 : 0.2, 0.42, 11)
  );
  const cues = proposeCues(targets, 0, 10, 0.125);
  assert.equal(cues.length, targets.length);
  for (const { x, t } of targets) assert.equal(viewAt({ cues, smooth: true }, t).x, x);
});
test('ignore a remote panel that opens right at the end of a pointer path', () => {
  const cues = infer([
    event(0.25, 0.1, 0.8),
    event(0.375, 0.25, 0.8),
    event(0.5, 0.4, 0.8),
    event(0.625, 0.43, 0.79, 4),
    event(0.75, 0.3, 0.25, 40),
  ]);
  assert.equal(cues.length, 1);
  assert.equal(cues[0].x, 0.43);
});

test('an activated tab survives scattered row updates and a larger disabled tab', () => {
  for (const [x, y] of [
    [12, 80],
    [20, 80],
    [108, 16],
  ]) {
    const { a, b, paint, read } = frames();
    paint(a, 12, 16, 44, 12, [192, 33, 58]);
    paint(b, x, y, 36, 12, [183, 37, 55]);
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 5; col++) paint(b, 90 + col * 56, 106 + row * 39, 8, 3, [41, 41, 41]);
    const found = read();
    assert.equal(found.kind, 'selection');
    assert(Math.abs(found.x * 384 - x - 18) < 3 && Math.abs(found.y * 216 - y - 6) < 3);
  }
});
test('a column of selected checkboxes takes priority over a remote toolbar', () => {
  const { b, paint, read } = frames();
  for (const y of [36, 84, 124, 164, 204]) paint(b, 20, y, 8, 8);
  paint(b, 260, 16, 88, 24);
  const found = read();
  assert.equal(found.kind, 'selection');
  assert(Math.abs(found.x * 384 - 24) < 3 && Math.abs(found.y * 216 - 40) < 3);
});
test('preserve arrival before a confirmation and keep close but distinct controls', () => {
  const evidence = [];
  const cues = infer(
    [
      event(1, 0.1, 0.12),
      event(3.5, 0.52, 0.67),
      event(4, 0.52, 0.67, 43),
      event(5.75, 0.53, 0.75),
      event(6.25, 0.53, 0.75),
    ],
    evidence
  );
  assert.equal(cues.length, 3);
  assert.equal(cues[0].t, 0);
  assert(cues[1].t < 3);
  assert.deepEqual(
    evidence.map((e) => e.at),
    [1, 3.5, 5.75]
  );
  assert(!('at' in cues[0]));
});
test('arrival wins over an unrelated alert or a stronger mid-flight frame', () => {
  const cues = infer([
    event(0.5, 0.17, 0.88),
    event(0.625, 0.34, 0.67, 14),
    event(0.75, 0.47, 0.5, 17),
    event(0.875, 0.62, 0.38, 5),
    event(1, 0.68, 0.32, 4),
    event(1.5, 0.13, 0.91, 42),
  ]);
  assert.equal(cues.length, 1);
  assert.equal(cues[0].x, 0.68);
  assert.equal(cues[0].y, 0.32);
});
test('ignore a solitary hover, repeated caret, steady progress and an animated pane', () => {
  const list = (n, callback) => Array.from({ length: n }, (_, i) => callback(i));
  for (const nuisance of [
    list(7, (i) => event(0.125 * i, 0.3 + i * 0.07, 0.8 - i * 0.04)),
    list(9, (i) => event(0.5 * (i + 1), 0.41, 0.43, 5)),
    list(33, (i) => event(0.125 * i, 0.1 + i * 0.022, 0.4, 15)),
    list(15, (i) => event(0.125 * i, 0.42, 0.33 + Math.sin(i) * 0.01, 32)),
  ])
    assert.deepEqual(infer(nuisance), []);
  const other = infer([
    ...list(7, (i) => event(0.5 * (i + 1), 0.41, 0.43, 6)),
    event(6, 0.13, 0.84, 22),
  ]);
  assert.equal(other.length, 1);
  assert.equal(other[0].x, 0.13);
});
test('variable cadence returns bounded, ordered, round-trippable results', () => {
  for (const duration of [0.21, 0.79, 1.12, 7.01, 31, 120, 900, 7200]) {
    const meta = { width: 1366, height: 768, duration },
      evidence = [];
    const step = duration / Math.min(900, Math.ceil(duration * 8));
    const points = [];
    for (let i = 1; i * step < duration; i++) {
      if (i % 13 >= 7) continue;
      points.push(event(step * i, (i % 8) / 8, (i % 7) / 7, 3 + (i % 21)));
    }
    const cues = proposeCues(points, 0, duration, step, evidence);
    assert(cues.length <= 24 && cues.length === evidence.length);
    if (!cues.length) continue;
    const p = { ...makeProject(meta), cues };
    assert.deepEqual(parseProject(JSON.stringify(p), meta), p);
    for (const [i, { at }] of evidence.entries()) {
      assert(at >= cues[i].t && at < duration);
      const r = visibleRegion(p, viewAt(p, at));
      assert(r.w > 0 && r.h > 0);
    }
  }
});
