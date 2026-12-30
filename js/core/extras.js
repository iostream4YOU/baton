// Exercises that are taught but not counted by camera: they happen against a wall,
// bent over or on the floor, where a phone facing you cannot see them reliably.
// They exist so every body part on the map has a beginner answer.

import { fromAngle, sideOn } from './moves.js';

export const [THIGH, SHIN, UPPER_ARM, FOREARM] = [0.83, 0.82, 0.58, 0.52];

/** Where the middle joint goes when both ends are fixed (an elbow or a knee). bend is 1 or -1. */
export function joint([ax, ay], [bx, by], first, second, bend) {
  const d = Math.min(Math.hypot(bx - ax, by - ay), first + second - 0.001);
  const along = (first ** 2 - second ** 2 + d ** 2) / (2 * d);
  const off = Math.sqrt(Math.max(0, first ** 2 - along ** 2)) * bend;
  const [ux, uy] = [(bx - ax) / d, (by - ay) / d];
  return [ax + ux * along - uy * off, ay + uy * along + ux * off];
}

export const EXTRAS = {
  wallpush: {
    name: 'Wall push-up', gear: 'A wall', prop: { wall: 1.26 }, shift: -0.25,
    easier: 'Stand closer to the wall.',
    side(p) {
      const ank = [-0.55, 0.05];
      const lean = 78 - 13 * p;
      const sho = fromAngle(ank, lean, 2.65);
      const wri = [1.06, 2.42];
      return sideOn({ ank, kne: fromAngle(ank, lean, SHIN), hip: fromAngle(ank, lean, 1.65), sho, head: fromAngle(sho, lean, 0.5), wri, elb: joint(sho, wri, UPPER_ARM, FOREARM, -1) });
    },
    lesson: {
      feel: 'Chest and the back of your arms',
      steps: [
        { p: 0, text: 'Hands flat on the wall at chest height. Step back so your body leans.' },
        { p: 1, text: 'Bend your elbows and bring your chest towards the wall. Stay in one straight line.' },
        { p: 0, text: 'Push the wall away. Breathe out.' },
      ],
      fixes: [['Hips dropping?', 'Tighten your stomach, as if someone is about to poke it.'], ['Too easy?', 'Step your feet further back.']],
      gym: 'Try the chest press machine. Ask someone to set the seat with you.',
    },
  },

  row: {
    name: 'Bent-over row', gear: 'Two light dumbbells or water bottles', prop: { dumbbells: true }, shift: -0.05,
    easier: 'Rest one hand on a bench or chair and row with the other.',
    side(p) {
      const hip = [-0.32, 1.6];
      const sho = fromAngle(hip, 38, 1);
      const elb = fromAngle(sho, -90 - 92 * p, UPPER_ARM);
      return sideOn({ ank: [0, 0.05], kne: joint(hip, [0, 0.05], THIGH, SHIN, 1), hip, sho, head: fromAngle(sho, 40, 0.5), elb, wri: fromAngle(elb, -88, FOREARM) });
    },
    lesson: {
      feel: 'Your upper back, between the shoulder blades',
      steps: [
        { p: 0, text: 'Soft knees. Push your hips back and lean forward with a long, flat back.' },
        { p: 1, text: 'Pull your elbows back past your ribs. Squeeze your shoulder blades.' },
        { p: 0, text: 'Lower slowly until your arms are long again.' },
      ],
      fixes: [['Back rounding?', 'Bend your knees more and lift your chest a little.'], ['Feeling it in your arms?', 'Think of pulling with your elbows, not your hands.']],
      gym: 'The seated row machine trains the same muscles and supports you.',
    },
  },

  bridge: {
    name: 'Glute bridge', gear: 'A mat', zoom: 1.45, shift: 0.4,
    easier: 'Lift only halfway.',
    side(p) {
      const sho = [-1, 0.2];
      const hip = fromAngle(sho, 33 * p, 1);
      const ank = [0.68, 0.05];
      return sideOn({ sho, hip, ank, head: [-1.47, 0.27], kne: joint(hip, ank, THIGH, SHIN, 1), elb: [-0.46, 0.09], wri: [0.02, 0.08] });
    },
    lesson: {
      feel: 'Your glutes and the back of your legs',
      steps: [
        { p: 0, text: 'Lie on your back. Knees bent, feet flat, arms by your sides.' },
        { p: 1, text: 'Press through your heels and lift until knees, hips and shoulders line up.' },
        { p: 0, text: 'Lower slowly, one part of your back at a time.' },
      ],
      fixes: [['Feeling your lower back?', 'Lift a little lower and squeeze your glutes first.'], ['Hamstrings cramping?', 'Bring your feet closer to you.']],
      gym: 'Use a mat in the stretching area. No machine needed.',
    },
  },

  calf: {
    name: 'Calf raise', gear: 'A wall for balance', prop: { wall: 1.2 }, shift: -0.2,
    easier: 'Hold the wall with both hands.',
    tiptoe: (p) => 0.2 * p,
    side(p) {
      const up = 0.2 * p;
      const sho = [0, 2.7 + up];
      const wri = [1, 2.45];
      return sideOn({ ank: [0, 0.05 + up], kne: [0.03, 0.87 + up], hip: [0, 1.7 + up], sho, head: [0.06, 3.2 + up], wri, elb: joint(sho, wri, UPPER_ARM, FOREARM, -1) });
    },
    lesson: {
      feel: 'The back of your lower legs',
      steps: [
        { p: 0, text: 'Stand tall with your fingertips on a wall.' },
        { p: 1, text: 'Rise onto the balls of your feet. Pause for a second.' },
        { p: 0, text: 'Lower your heels slowly.' },
      ],
      fixes: [['Bouncing?', 'Count two seconds up and two seconds down.'], ['Ankles rolling out?', 'Keep your weight over your big toes.']],
      gym: 'Stand on the edge of a step so your heels can go a little lower.',
    },
  },
};
