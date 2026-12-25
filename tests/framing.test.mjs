import test from 'node:test';
import assert from 'node:assert/strict';
import { makeProject, visibleRegion, cue, canAddCue, addCue, hasStepRoom } from '../src/model.mjs';
import { dragCorner, fitBox } from '../src/framing.mjs';

const sample = makeProject({ width: 1600, height: 900, duration: 9.5 }, ['Title', 'a', 'b', 'c']);
const close = (a, b) => assert(Math.abs(a - b) < 0.01, a + ' vs ' + b);
const bounds = (project, target) => {
  assert(Number.isFinite(target.z) && target.z <= 256 && target.z >= 1);
  if (target.w) {
    assert.equal(target.z, Number((1 / Math.max(target.w, target.h)).toFixed(1)));
    assert(target.w >= 1 / 256 && target.h >= 1 / 256 && target.w <= 1 && target.h <= 1);
  }
  assert(target.x >= 0 && target.x <= 1 && target.y >= 0 && target.y <= 1);
  const r = visibleRegion(project, target);
  assert(r.x >= 0 && r.y >= 0);
  assert(r.x + r.w <= project.source.width + 0.001);
  assert(r.y + r.h <= project.source.height + 0.001);
  return r;
};
test('dragging any corner holds its opposite corner and edits just the chosen cue', () => {
  for (const layout of ['duo', 'detail']) {
    const project = { ...sample, layout };
    const original = cue(2, 0.5, 0.5, 4.3, 'untouched');
    const start = visibleRegion(project, original);
    for (const corner of ['nw', 'ne', 'sw', 'se']) {
      const west = corner.endsWith('w');
      const north = corner.startsWith('n');
      for (const shift of [0.05, -0.06]) {
        const target = dragCorner(project, original, corner, {
          x: west ? -shift : shift,
          y: north ? -shift : shift,
        });
        const end = bounds(project, target);
        assert.equal(end.w > start.w, shift > 0);
        close(start.x + (west ? start.w : 0), end.x + (west ? end.w : 0));
        close(start.y + (north ? start.h : 0), end.y + (north ? end.h : 0));
        assert.equal(target.text, original.text);
        assert.equal(target.t, 2);
        assert.equal(original.z, 4.3);
      }
    }
  }
});
test('draw either way to fit an area, including edges, tall screens and very short drags', () => {
  for (const [width, height] of [
    [1600, 900],
    [900, 1600],
    [3840, 1080],
    [1024, 1024],
  ]) {
    for (const layout of ['duo', 'detail']) {
      const p = { ...makeProject({ width, height, duration: 4 }), layout };
      const c = p.cues[0];
      for (const a of [
        { x: 0, y: 0 },
        { x: 0.34, y: 0.7 },
        { x: 1, y: 1 },
      ]) {
        for (const b of [a, { x: 0.55, y: 0.5 }, { x: 0.02, y: 0.9 }, { x: 0.99, y: 0.01 }]) {
          const drawn = fitBox(p, c, a, b);
          bounds(p, drawn);
          assert.deepEqual(fitBox(p, c, b, a), drawn);
          for (const corner of ['ne', 'nw', 'se', 'sw']) {
            for (const k of [0, -1, 1]) {
              const moved = dragCorner(p, drawn, corner, { x: k, y: k });
              bounds(p, moved);
              if (!k) assert.deepEqual(moved, drawn, 'zero movement must not change the zoom');
            }
          }
        }
      }
    }
  }
  const target = fitBox(sample, sample.cues[0], { x: 0.35, y: 0.3 }, { x: 0.65, y: 0.6 });
  const region = bounds(sample, target);
  close(region.x, 560);
  close(region.y, 270);
  close(region.w, 480);
  close(region.h, 270);
});
test('insert indicator and the edit apply exactly the same timing constraints', () => {
  for (const time of [0, 0.03, 0.1, 0.5, 3.22, 3.23, 3.32, 3.42, 6.26, 9.46, 9.47, 10, NaN]) {
    const p = structuredClone(sample);
    const valid = canAddCue(p, time);
    assert.equal(addCue(p, time) >= 0, valid);
    assert.equal(p.cues.length, valid ? 4 : 3);
  }
});
test('an insert prompt only opens if at least one time actually fits', () => {
  for (const [length, times, fits] of [
    [0.139, [0], false],
    [0.14, [0], true],
    [0.27, [0, 0.19], false],
    [0.27, [0, 0.2], true],
    [0.47, [0, 0.15, 0.32], true],
    [69, Array.from({ length: 120 }, (_, i) => i * 0.1), false],
  ]) {
    const p = {
      ...sample,
      source: { ...sample.source, duration: length },
      cues: times.map((t) => cue(t)),
    };
    assert.equal(hasStepRoom(p), fits);
    assert.equal(
      times.some((t) => canAddCue(p, t + 0.1)),
      fits
    );
  }
});
