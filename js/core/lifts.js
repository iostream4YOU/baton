// Gym exercises the Guide can demonstrate, drawn from the side like the ones in extras.js.
//   side(p)       the pose at p (0 at the start of the rep, 1 at the far end)
//   props(p,pose) simple equipment: ['line', x1, y1, x2, y2, width] or ['disc', x, y, radius]

import { MOVES, J, fromAngle, sideOn } from './moves.js';
import { joint, THIGH, SHIN, UPPER_ARM, FOREARM } from './extras.js';

const mix = (a, b, t) => a + (b - a) * t;
const between = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const arm = (sho, wri, bend) => joint(sho, wri, UPPER_ARM, FOREARM, bend);
const leg = (hip, ank) => joint(hip, ank, THIGH, SHIN, 1);
const hand = (pose) => pose[J.rWri];
const PLATE = 0.36;
const DUMBBELL = 0.18;

/** Feet flat, hips back and down, chest up. `lean` is how far the back tips at the bottom. */
function squatting(p, lean, wrist, bend) {
  const kne = [0.04 + 0.36 * p, 0.87 - 0.1 * p];
  const hip = fromAngle(kne, 92 + 76 * p, THIGH);
  const sho = fromAngle(hip, 90 - lean * p, 1);
  const wri = [sho[0] + wrist[0], sho[1] + wrist[1]];
  return sideOn({ head: fromAngle(sho, 88 - 16 * p, 0.5), sho, elb: arm(sho, wri, bend), wri, hip, kne, ank: [0, 0.05] });
}

/** Sitting on a machine with a back rest. */
function seated(wri, bend, lean = 92) {
  const hip = [-0.3, 0.92];
  const sho = fromAngle(hip, lean, 1);
  return sideOn({ hip, sho, head: fromAngle(sho, lean - 3, 0.5), wri, elb: arm(sho, wri, bend), kne: [0.53, 0.9], ank: [0.55, 0.08] });
}
const SEAT = [['line', -0.6, 0.72, 0.34, 0.72, 0.12], ['line', -0.1, 0.72, -0.1, 0, 0.1]];
const BACKREST = ['line', -0.62, 0.8, -0.66, 2.1, 0.12];

export const LIFTS_TAUGHT = {
  goblet: {
    name: 'Goblet squat', gear: 'One dumbbell',
    easier: 'Squat to a bench: sit, then stand.',
    side: (p) => squatting(p, 34, [0.34, -0.2], -1),
    props: (p, pose) => [['disc', ...hand(pose), DUMBBELL]],
    lesson: {
      feel: 'Front of your legs and your glutes',
      steps: [
        { p: 0, text: 'Hold one dumbbell upright against your chest. Feet about shoulder width.' },
        { p: 1, text: 'Sit down between your knees. Heels stay flat and elbows stay close.' },
        { p: 0, text: 'Push the floor away and stand tall. Breathe out.' },
      ],
      fixes: [['Tipping forward?', 'Keep the dumbbell touching your chest.'], ['Knees falling in?', 'Point them the same way as your toes.']],
      gym: 'The easiest loaded squat to learn. You can always put the weight down.',
    },
  },
  bsquat: {
    name: 'Back squat', gear: 'Barbell and a rack',
    easier: 'Use the empty bar, or go back to the goblet squat.',
    side: (p) => squatting(p, 44, [0.1, -0.12], -1),
    props: (p, pose) => [['disc', pose[J.rSho][0] - 0.12, pose[J.rSho][1] + 0.02, PLATE]],
    lesson: {
      feel: 'Front of your legs, glutes and your middle',
      steps: [
        { p: 0, text: 'Rest the bar on your upper back, not your neck. Take a breath and tighten your stomach.' },
        { p: 1, text: 'Sit back and down. Knees follow your toes and heels stay flat.' },
        { p: 0, text: 'Drive up with your chest and hips rising together.' },
      ],
      fixes: [['Hips shooting up first?', 'Go lighter and think "chest up" from the bottom.'], ['Heels lifting?', 'Stand a little wider, or stop a little higher.']],
      gym: 'Set the safety bars just below your lowest point before you load the bar.',
    },
  },
  legpress: {
    name: 'Leg press', gear: 'Leg press machine', zoom: 1.2, shift: -0.15,
    easier: 'Use a lighter weight and stop a little higher.',
    side(p) {
      const hip = [-0.45, 0.72];
      const sho = fromAngle(hip, 132, 1);
      const ank = fromAngle(hip, 34, 1.58 - 0.62 * p);
      return sideOn({ hip, sho, head: fromAngle(sho, 118, 0.5), ank, kne: leg(hip, ank), wri: [-0.32, 0.6], elb: arm(sho, [-0.32, 0.6], 1) });
    },
    props: (p, pose) => {
      const [x, y] = pose[J.rAnk];
      return [['line', -0.42, 0.5, -1.32, 1.5, 0.12], ['line', x - 0.12, y + 0.46, x + 0.34, y - 0.24, 0.12], ['line', -0.5, 0.45, -0.5, 0, 0.1]];
    },
    lesson: {
      feel: 'Front of your legs and your glutes',
      steps: [
        { p: 0, text: 'Feet flat on the platform, hip width. Whole back against the pad.' },
        { p: 1, text: 'Bend your knees and lower slowly. Stop before your lower back lifts.' },
        { p: 0, text: 'Push through your whole foot. Keep a tiny bend at the top.' },
      ],
      fixes: [['Lower back curling?', 'Do not bring the platform so close.'], ['Knees locking?', 'Stop just before your legs are straight.']],
      gym: 'Find the safety handles first. Ask someone to show you once.',
    },
  },
  rdl: {
    name: 'Romanian deadlift', gear: 'Barbell or two dumbbells',
    easier: 'Practise with no weight, touching a wall behind you with your hips.',
    side(p) {
      const hip = [-0.42 * p, 1.7 - 0.12 * p];
      const sho = fromAngle(hip, 90 - 66 * p, 1);
      const wri = [mix(sho[0] + 0.12, sho[0] - 0.12, p), sho[1] - 1.08];
      return sideOn({ hip, sho, head: fromAngle(sho, 84 - 46 * p, 0.5), wri, elb: arm(sho, wri, 1), kne: leg(hip, [0, 0.05]), ank: [0, 0.05] });
    },
    props: (p, pose) => [['disc', ...hand(pose), PLATE]],
    lesson: {
      feel: 'The back of your legs and your glutes',
      steps: [
        { p: 0, text: 'Stand tall with the weight against your thighs. Knees soft.' },
        { p: 1, text: 'Push your hips back and slide the weight down your legs. Back stays flat.' },
        { p: 0, text: 'Squeeze your glutes and bring your hips forward.' },
      ],
      fixes: [['Back rounding?', 'Stop higher, around your knees.'], ['Feeling only your back?', 'Keep the weight touching your legs.']],
      gym: 'You should feel a stretch, not a strain. Range comes with time.',
    },
  },
  deadlift: {
    name: 'Deadlift', gear: 'Barbell',
    easier: 'Raise the bar on blocks, or use the Romanian deadlift.',
    side(p) {
      const hip = between([-0.5, 1.06], [0, 1.7], p);
      const sho = fromAngle(hip, 34 + 56 * p, 1);
      const wri = [mix(0.28, 0.14, p), sho[1] - 1.08];
      return sideOn({ hip, sho, head: fromAngle(sho, 46 + 38 * p, 0.5), wri, elb: arm(sho, wri, 1), kne: leg(hip, [0, 0.05]), ank: [0, 0.05] });
    },
    props: (p, pose) => [['disc', ...hand(pose), PLATE + 0.04]],
    lesson: {
      feel: 'Your whole back side: legs, glutes and back',
      steps: [
        { p: 0, text: 'Bar over the middle of your feet. Grip it, flatten your back, chest up.' },
        { p: 0.5, text: 'Push the floor away. The bar stays close enough to touch your legs.' },
        { p: 1, text: 'Stand tall and squeeze your glutes. Do not lean back.' },
        { p: 0, text: 'Hips back first, then bend your knees to lower it.' },
      ],
      fixes: [['Back rounding?', 'The weight is too heavy today. Take some off.'], ['Bar swinging away?', 'Pull it into your legs before you lift.']],
      gym: 'Learn it light. Film one set from the side, or ask a trainer to watch.',
    },
  },
  hipthrust: {
    name: 'Hip thrust', gear: 'A bench, with or without a barbell', zoom: 1.35, shift: 0.15,
    easier: 'Do the glute bridge on the floor.',
    side(p) {
      const sho = [-1, 0.82];
      const hip = fromAngle(sho, -34 + 34 * p, 1);
      const ank = [0.72, 0.05];
      return sideOn({ sho, hip, ank, head: [-1.42, 1.06], kne: leg(hip, ank), wri: [hip[0] - 0.08, hip[1] + 0.16], elb: arm(sho, [hip[0] - 0.08, hip[1] + 0.16], -1) });
    },
    props: (p, pose) => [['line', -1.45, 0.58, -0.92, 0.58, 0.16], ['line', -1.2, 0.5, -1.2, 0, 0.1], ['disc', pose[J.rHip][0], pose[J.rHip][1] + 0.16, 0.28]],
    lesson: {
      feel: 'Your glutes',
      steps: [
        { p: 0, text: 'Upper back on the bench, feet flat, weight across your hips on a pad.' },
        { p: 1, text: 'Push through your heels until your body is a table. Pause for a second.' },
        { p: 0, text: 'Lower slowly without sitting down.' },
      ],
      fixes: [['Feeling your lower back?', 'Tuck your chin and stop when your hips are level.'], ['Feeling your thighs?', 'Move your feet a little further away.']],
      gym: 'Many gyms have a machine for this. It is quicker to set up.',
    },
  },
  legcurl: {
    name: 'Leg curl', gear: 'Leg curl machine', zoom: 1.25, shift: 0.1,
    easier: 'Use the lightest plate and slow down.',
    side(p) {
      const kne = [0.72, 0.98];
      return sideOn({ sho: [-1.1, 1.06], hip: [-0.11, 0.98], head: [-1.56, 1.2], kne, ank: fromAngle(kne, 4 + 104 * p, SHIN), wri: [-1.3, 0.55], elb: arm([-1.1, 1.06], [-1.3, 0.55], 1) });
    },
    props: (p, pose) => [['line', -1.35, 0.8, 0.62, 0.8, 0.14], ['line', -0.9, 0.75, -0.9, 0, 0.1], ['line', 0.3, 0.75, 0.3, 0, 0.1], ['disc', pose[J.rAnk][0], pose[J.rAnk][1] + 0.1, 0.12]],
    lesson: {
      feel: 'The back of your thighs',
      steps: [
        { p: 0, text: 'Line your knees up with the hinge. The pad sits just above your heels.' },
        { p: 1, text: 'Curl your heels towards you. Hips stay on the pad.' },
        { p: 0, text: 'Take two or three seconds to lower.' },
      ],
      fixes: [['Hips lifting?', 'The weight is too heavy.'], ['Cramping?', 'Do one easy set first.']],
      gym: 'Seated and lying machines both work. Use whichever is free.',
    },
  },
  chestpress: {
    name: 'Chest press machine', gear: 'Chest press machine',
    easier: 'Start with the lightest plate.',
    side: (p) => seated([0.02 + 0.68 * p, 1.68 + 0.06 * p], -1),
    props: (p, pose) => { const [x, y] = hand(pose); return [...SEAT, BACKREST, ['line', x, y - 0.22, x, y + 0.22, 0.1], ['line', x, y, 1.15, y - 0.5, 0.05]]; },
    lesson: {
      feel: 'Chest, and the back of your arms',
      steps: [
        { p: 0, text: 'Set the seat so the handles are level with the middle of your chest.' },
        { p: 1, text: 'Press forward and breathe out. Shoulders stay down and back.' },
        { p: 0, text: 'Come back slowly until you feel a light stretch.' },
      ],
      fixes: [['Shoulders at your ears?', 'Lower the seat a little less, and relax your neck.'], ['Back leaving the pad?', 'Take one plate off.']],
      gym: 'The best first chest exercise: the machine keeps you steady.',
    },
  },
  bench: {
    name: 'Bench press', gear: 'Barbell and a bench', zoom: 1.25, shift: 0.05,
    easier: 'Use the empty bar, dumbbells or the chest press machine.',
    side(p) {
      const sho = [-0.75, 1.02];
      const wri = between([-0.68, 2.08], [-0.52, 1.34], p);
      const [hip, ank] = [[0.24, 0.98], [1.02, 0.05]];
      return sideOn({ sho, hip, ank, head: [-1.22, 1.1], kne: leg(hip, ank), wri, elb: arm(sho, wri, -1) });
    },
    props: (p, pose) => [['line', -1.45, 0.78, 0.42, 0.78, 0.14], ['line', -1.15, 0.74, -1.15, 0, 0.1], ['line', 0.1, 0.74, 0.1, 0, 0.1], ['disc', ...hand(pose), PLATE]],
    lesson: {
      feel: 'Chest, front of your shoulders, back of your arms',
      steps: [
        { p: 0, text: 'Eyes under the bar, feet flat. Pull your shoulder blades together.' },
        { p: 1, text: 'Lower the bar to the middle of your chest. Elbows slightly tucked.' },
        { p: 0, text: 'Press up and slightly back, over your shoulders.' },
      ],
      fixes: [['Elbows flaring out?', 'Bring them closer to your ribs.'], ['Bouncing off your chest?', 'Touch lightly, pause, then press.']],
      gym: 'Ask for a spotter on heavy sets, or use the safety bars.',
    },
  },
  dbpress: {
    name: 'Shoulder press', gear: 'Two dumbbells',
    easier: 'Sit on a bench with a back rest.',
    ideal: MOVES.reach.ideal, side: MOVES.reach.side,
    props: (p, pose) => [['disc', ...pose[J.lWri], DUMBBELL], ['disc', ...pose[J.rWri], DUMBBELL]],
    lesson: {
      feel: 'Shoulders and the back of your arms',
      steps: [
        { p: 0, text: 'Dumbbells beside your shoulders, elbows under your wrists.' },
        { p: 1, text: 'Press straight up and breathe out. Ribs stay down.' },
        { p: 0, text: 'Lower slowly, back to your shoulders.' },
      ],
      fixes: [['Lower back arching?', 'Tighten your stomach, or sit against a back rest.'], ['One arm slower?', 'Use the weight your weaker arm can manage.']],
      gym: 'The shoulder press machine is a good swap when dumbbells are busy.',
    },
  },
  pulldown: {
    name: 'Lat pulldown', gear: 'Cable machine', zoom: 0.94,
    easier: 'Use a lighter plate and a closer grip.',
    side: (p) => seated(between([-0.02, 2.92], [0.02, 2.06], p), -1, 94 + 6 * p),
    props: (p, pose) => { const [x, y] = hand(pose); return [...SEAT, ['line', x, y, 0.06, 4.05, 0.04], ['line', x - 0.16, y, x + 0.16, y, 0.09], ['line', 0.3, 1.12, 0.62, 1.12, 0.14]]; },
    lesson: {
      feel: 'The sides of your back',
      steps: [
        { p: 0, text: 'Thighs under the pad. Hold the bar a little wider than your shoulders.' },
        { p: 1, text: 'Pull your elbows down to your ribs. The bar comes to your upper chest.' },
        { p: 0, text: 'Let it rise slowly until your arms are long.' },
      ],
      fixes: [['Swinging back?', 'Take one plate off and sit still.'], ['Feeling only your arms?', 'Think of pulling with your elbows.']],
      gym: 'Always pull in front of your face, never behind your neck.',
    },
  },
  seatedrow: {
    name: 'Seated row', gear: 'Cable or row machine', zoom: 1.15, shift: -0.2,
    easier: 'Use a machine with a chest pad.',
    side(p) {
      const [hip, ank] = [[-0.4, 0.72], [0.92, 0.5]];
      const sho = fromAngle(hip, 84 + 8 * p, 1);
      const wri = between([0.68, 1.44], [-0.04, 1.18], p);
      return sideOn({ hip, ank, sho, head: fromAngle(sho, 88, 0.5), kne: leg(hip, ank), wri, elb: arm(sho, wri, -1) });
    },
    props: (p, pose) => [['line', -0.75, 0.54, 0.2, 0.54, 0.12], ['line', -0.3, 0.5, -0.3, 0, 0.1], ['line', ...hand(pose), 1.6, 1.1, 0.04], ['line', 1.12, 0.95, 1.12, 0.1, 0.1]],
    lesson: {
      feel: 'The middle of your back',
      steps: [
        { p: 0, text: 'Sit tall with soft knees and long arms.' },
        { p: 1, text: 'Pull the handle to your stomach. Squeeze your shoulder blades.' },
        { p: 0, text: 'Return slowly. Your back stays still.' },
      ],
      fixes: [['Rocking back and forth?', 'Go lighter. Only your arms should move.'], ['Shoulders creeping up?', 'Pull them down before each rep.']],
      gym: 'Balances everything you press. Never skip your pulls.',
    },
  },
  pushdown: {
    name: 'Triceps pushdown', gear: 'Cable machine', zoom: 0.94,
    easier: 'Use a rope and a lighter plate.',
    side(p) {
      const [sho, elb] = [[0.04, 2.7], [0.02, 2.12]];
      return sideOn({ sho, elb, head: [0.12, 3.2], wri: fromAngle(elb, 52 - 128 * p, FOREARM), hip: [-0.04, 1.7], kne: [0.02, 0.87], ank: [0, 0.05] });
    },
    props: (p, pose) => [['line', ...hand(pose), 0.52, 4.05, 0.04]],
    lesson: {
      feel: 'The back of your upper arms',
      steps: [
        { p: 0, text: 'Stand close. Elbows tucked in beside your ribs.' },
        { p: 1, text: 'Push down until your arms are straight. Squeeze.' },
        { p: 0, text: 'Let your forearms rise slowly. Elbows do not move.' },
      ],
      fixes: [['Elbows drifting?', 'Imagine holding a book under each arm.'], ['Leaning on it?', 'Take one plate off.']],
      gym: 'A bar or a rope both work.',
    },
  },
  plank: {
    name: 'Plank', gear: 'A mat', zoom: 1.35, shift: -0.05, hold: true,
    easier: 'Rest your knees on the floor.',
    side(p) {
      const sho = [-1.15, 0.7];
      const tilt = -9 - 3 * p;
      const hip = fromAngle(sho, tilt + 5, 1);
      const ank = [1.42, 0.12];
      return sideOn({ sho, hip, ank, head: [-1.6, 0.86], kne: between(hip, ank, 0.5), elb: [-1.13, 0.1], wri: [-0.64, 0.08] });
    },
    lesson: {
      feel: 'Your whole middle',
      steps: [
        { p: 0, text: 'Elbows under your shoulders, feet hip width.' },
        { p: 1, text: 'Make one straight line from head to heels. Squeeze your glutes.' },
        { p: 0, text: 'Breathe slowly. Stop when your hips begin to drop.' },
      ],
      fixes: [['Hips sagging?', 'Finish there. A shorter good hold beats a longer bad one.'], ['Feeling your lower back?', 'Tuck your hips slightly, or use your knees.']],
      gym: 'Do it last, when everything else is done.',
    },
  },
};
