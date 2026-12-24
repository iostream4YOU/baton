import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/session.js';

globalThis.cancelAnimationFrame ??= () => {}; // only browsers have it

const quiet = { word() {}, count() {}, cue() {}, started() {} };
const stage = { start() {}, userRep() {}, syncNow() {}, tapRep() {}, finish() {}, setPose() {}, setLevel() {} };

function tapSet(target) {
  const results = [];
  const session = new Session({ stage, moveId: 'knee', target, show: quiet, onDone: (r) => results.push(r), onCameraError() {} });
  session.phase = 'going';
  session.startedAt = performance.now();
  return { session, results, wait: (seconds) => { session.startedAt -= seconds * 1000; } };
}

test('nothing counts after the last rep, however fast you tap', () => {
  const { session, wait } = tapSet(3);
  for (let i = 0; i < 8; i++) { wait(1); session.tap(); }
  assert.equal(session.count, 3);
  session.destroy();
});

test('pressing Finish twice at the end still saves the set, once', async () => {
  const { session, results, wait } = tapSet(3);
  for (let i = 0; i < 3; i++) { wait(1); session.tap(); }
  assert.equal(session.end(), true);
  assert.equal(session.end(), true, 'the screen must stay until the set is saved');
  await new Promise((done) => { setTimeout(done, 1600); });
  assert.equal(results.length, 1);
  assert.equal(results[0].reps, 3);
  session.destroy();
});

test('leaving before the set starts has nothing to save', () => {
  const { session } = tapSet(3);
  session.phase = 'countdown';
  assert.equal(session.end(), false);
  session.destroy();
});

test('when two friends land with you, the one who invited you gets the credit', () => {
  const { session, wait } = tapSet(3);
  wait(2);
  session.onGhostBeat(1, session.time);
  session.onGhostBeat(0, session.time);
  session.tap();
  assert.deepEqual([session.matches[0], session.matches[1]], [1, undefined]);
  session.destroy();
});
