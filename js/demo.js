// A sample baton so anyone can try the friend experience alone.
// Meera, Kabir and Zoya are made up. Their ghosts are the textbook moves with a little personality added.

import { idealLoop, packGhost } from './core/ghost.js';
import { packRun } from './core/track.js';
import { stopNamed } from './core/route.js';

function sampleGhost(move, { amount, sway, gap, reps }) {
  const ideal = idealLoop(move);
  const loop = ideal.map((pose, f) => pose.map(([x, y], j) => {
    const [restX, restY] = ideal[0][j];
    const lean = sway * Math.sin((2 * Math.PI * f) / ideal.length) * (y / 3);
    return [restX + (x - restX) * amount + lean, restY + (y - restY) * amount];
  }));
  const beats = Array.from({ length: reps }, (_, i) => 1.8 + i * gap + 0.12 * Math.sin(i * 2));
  return packGhost({ move, tapped: false, loop, beats, dur: gap * 0.85 });
}

/** The sample crew is 114 m short of a landmark, so a first set of six reps gets it there. */
export function demoBaton(today) {
  const kabirRan = stopNamed('Nariman Point').at - 714; // the others moved 600 m, which leaves 114 m to go
  const member = (id, name, days, ghost) => ({
    id, name, v: 5, ghost, run: null, last: 'set', days: Object.fromEntries(Object.entries(days).map(([ago, metres]) => [today - ago, metres])),
  });
  const members = [
    member('meera', 'Meera', { 6: 150, 2: 100, 0: 175 }, sampleGhost('knee', { amount: 0.95, sway: 0.05, gap: 1.9, reps: 7 })),
    member('kabir', 'Kabir', { 5: kabirRan }, sampleGhost('knee', { amount: 0.78, sway: -0.08, gap: 2.2, reps: 8 })),
    member('zoya', 'Zoya', { 3: 75, 1: 100 }, sampleGhost('squat', { amount: 0.9, sway: 0.04, gap: 2.6, reps: 6 })),
  ];
  const seconds = Math.round(kabirRan * 0.43);
  const profile = Array.from({ length: 24 }, (_, i) => (kabirRan * (i + 1)) / 24 + 14 * Math.sin(i / 2));
  members[1].run = packRun({ metres: kabirRan, seconds, profile });
  return { crew: { id: 'samplecrew', members: Object.fromEntries(members.map((m) => [m.id, m])) }, from: 'meera', note: 1, demo: true };
}
