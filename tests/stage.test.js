import test from 'node:test';
import assert from 'node:assert/strict';
import { positions } from '../js/stage/stage.js';
import { animate } from '../js/stage/figure.js';

test('figures keep a real size even on a canvas that has no room yet', () => {
  for (const [w, h] of [[300, 150], [390, 844], [320, 480], [1, 1]]) {
    for (let count = 1; count <= 4; count++) {
      for (const slot of positions(w, h, count, .94, 290)) assert.ok(slot.unit > 0, `${w}x${h} with ${count}`);
    }
  }
});

test('one bad frame does not freeze a scene', () => {
  const frames = [];
  const canvas = { clientWidth: 390, clientHeight: 844, isConnected: true, style: {}, getContext: () => ({ setTransform() {} }) };
  Object.assign(globalThis, {
    window: { devicePixelRatio: 2 },
    matchMedia: () => ({ matches: false }),
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: (f) => frames.push(f),
    cancelAnimationFrame() { frames.length = 0; },
  });
  let painted = 0;
  const stop = animate(canvas, () => { if (++painted === 1) throw new Error('bad frame'); });
  assert.throws(() => frames.shift()(0), /bad frame/);
  frames.shift()(16);
  assert.equal(painted, 2);
  stop();
  assert.equal(frames.length, 0);
});
