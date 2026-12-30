// Sample gym history, so a reviewer can see what someone at each stage sees without training for a year.
// It runs in a separate session (?try=0 to 3) and never touches real data.

import { newMember } from './core/crew.js';
import { starterPlan, history, prescribe, nextTarget, packWorkout, packPlan, STAGES } from './core/gym.js';
import { demoBaton } from './demo.js';

export const WORKOUTS = [2, 10, 24, 36];

/** Someone who followed Baton's own suggestions. From the second year on, their bench press is stuck. */
function sampleLog(stage, today) {
  const plan = starterPlan(stage);
  const log = [];
  for (let i = 0; i < WORKOUTS[stage]; i++) {
    const day = today - 2 - (WORKOUTS[stage] - 1 - i) * 2;
    const split = plan[i % plan.length];
    const left = WORKOUTS[stage] - i;
    const lifts = split.lifts.map((id) => {
      const spec = prescribe(id, stage);
      const { kg, reps } = nextTarget(spec, { log, stage, today: day });
      const tired = history(log, id).length % 5 === 2; // now and then the last rep is not there
      const stalled = stage === 2 && id === 'bench' && left <= 3 * plan.length;
      const past = stalled && log.findLast((w) => w.lifts.some((l) => l.id === id)).lifts.find((l) => l.id === id).sets[0];
      return { id, sets: Array.from({ length: spec.sets }, (_, s) => (stalled ? [past[0], Math.min(6, past[1])] : [kg, s === spec.sets - 1 && tired ? reps - 1 : reps])) };
    });
    log.push({ day, name: split.name, minutes: 38 + ((i * 7) % 16), lifts });
  }
  return { log, next: WORKOUTS[stage] % plan.length };
}

export function sampleGym(stage, today) {
  const baton = demoBaton(today);
  const { log, next } = sampleLog(stage, today);
  const plan = starterPlan(stage);
  const days = Object.fromEntries(log.slice(-12).map((w) => [w.day, 1500]));
  const me = { ...newMember('sample', 'You'), v: 9, days, gym: packWorkout(log.at(-1)), last: 'gym' };
  // A friend who trained the same day of the plan yesterday, a little stronger, with a challenge attached.
  const kabir = baton.crew.members.kabir;
  const lifts = plan[next].lifts.map((id) => {
    const spec = prescribe(id, stage);
    const mine = nextTarget(spec, { log, stage, today });
    const kg = mine.kg ? mine.kg + (stage ? 5 : 2) : 0;
    return { id, sets: Array.from({ length: spec.sets }, (_, i) => [kg, Math.max(1, mine.reps - (i === spec.sets - 1 ? 1 : 0))]) };
  });
  const members = {
    sample: me, ...baton.crew.members,
    kabir: { ...kabir, v: 9, days: { ...kabir.days, [today - 1]: 2400 }, gym: packWorkout({ name: plan[next].name, minutes: 52, lifts, dare: 0 }), plan: packPlan(plan), last: 'gym', goal: ['dozen', today - 5] },
  };
  return {
    me: { id: me.id, level: STAGES[stage].level, stage, seated: false, goal: 'strong' },
    crew: { ...baton.crew, members }, demo: true, mode: 'gym', gym: { plan: null, next, log, live: null },
  };
}
