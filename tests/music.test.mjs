import test from 'node:test';
import assert from 'node:assert/strict';
import { compose } from '../web/js/audio/music.js';
test('every level has its own song', () => {
  const seen = new Set();
  for (let i = 0; i <= 40; i++) { const s = compose(i); assert.ok(s.steps.flat().every((n) => Number.isFinite(n.m) && n.l > 0)); seen.add(s.bpm + JSON.stringify(s.steps)); }
  assert.equal(seen.size, 41);
});
