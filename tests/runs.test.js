import test from 'node:test';
import assert from 'node:assert/strict';

/** A phone with a small, strict storage limit. */
class TinyStorage {
  constructor(limit) { this.limit = limit; this.items = new Map(); }
  get used() { return [...this.items].reduce((sum, [k, v]) => sum + k.length + v.length, 0); }
  getItem(key) { return this.items.get(key) ?? null; }
  setItem(key, value) {
    if (this.used - (this.items.get(key)?.length ?? 0) + key.length + value.length > this.limit) throw new Error('QuotaExceededError');
    this.items.set(key, value);
  }
  removeItem(key) { this.items.delete(key); }
}
const points = (n) => Array.from({ length: n }, (_, i) => ({ lat: 18.9 + i / 1e4, lon: 72.8, t: i * 3, d: i * 8, v: 2.6 }));
const makeRun = (id, n = 200) => ({ id, startedAt: 1, kind: 'run', metres: n * 8, seconds: n * 3, climb: null, estimated: 0, splits: [], points: points(n) });

test('runs come back as they were saved', async () => {
  globalThis.localStorage = new TinyStorage(1e6);
  const { saveRun, listRuns, loadRun } = await import('../js/runs.js');
  assert.equal(saveRun(makeRun('one')), true);
  assert.equal(listRuns()[0].metres, 1600);
  assert.equal(loadRun('one').points.length, 200);
});

test('a full phone drops only the oldest route, and keeps its numbers', async () => {
  globalThis.localStorage = new TinyStorage(24_500);
  const { saveRun, listRuns, loadRun } = await import('../js/runs.js');
  for (const id of ['one', 'two', 'three', 'four']) assert.equal(saveRun(makeRun(id)), true);
  assert.deepEqual(listRuns().map((r) => r.id), ['four', 'three', 'two', 'one']);
  assert.equal(loadRun('one').points.length, 0);
  assert.equal(loadRun('one').metres, 1600);
  assert.equal(loadRun('four').points.length, 200);
});

test('a run that can never fit leaves everything else untouched', async () => {
  globalThis.localStorage = new TinyStorage(24_000);
  const { saveRun, listRuns, loadRun } = await import('../js/runs.js');
  saveRun(makeRun('one'));
  assert.equal(saveRun(makeRun('huge', 3900)), false);
  assert.deepEqual(listRuns().map((r) => r.id), ['one']);
  assert.equal(loadRun('one').points.length, 200);
});
