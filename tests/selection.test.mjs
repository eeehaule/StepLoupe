import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectionCoverage } from './coverage.mjs';

test('archived automatic edits match the sign-up table comparison, one frame before each action', async () => {
  const load = async (tag) =>
    selectionCoverage(await readFile('demo/selection-' + tag + '.json', 'utf8'));
  assert.deepEqual(await load('v1.0.0'), [false, false, true]);
  assert.deepEqual(await load('v1.1.0'), [true, true, true]);
});
