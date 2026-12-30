import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, LIFTS, starterPlan, liftsFor, prescribe, nextTarget, buildWorkout, stuck, records, repsIn, volume, answer, insight, bestSet, beside, adjust, suited, kilos, fromKnown, warmUp, AIMS, planFrom, STYLES, packWorkout, unpackWorkout, packPlan, unpackPlan, describe } from '../js/core/gym.js';
import { EXERCISES, LESSONS } from '../js/core/lessons.js';
import { BASICS } from '../js/core/basics.js';
import { currentChallenge } from '../js/core/together.js';
import { newMember, addWorkout, crewMetres, mergeMembers, fitCrew, MAX_CREW } from '../js/core/crew.js';
import { encodeBaton, decodeBaton } from '../js/core/link.js';
import { Store } from '../js/store.js';
import { healthy, suggestAim, sizeFactor, isBody, aimsFor } from '../js/core/body.js';

const bench = { id: 'bench', sets: 3, lo: 5, hi: 8 };
const session = (day, ...sets) => ({ day, name: 'Push', lifts: [{ id: 'bench', sets }] });
const next = (log, today = 100, spec = bench) => nextTarget(spec, { log, stage: 1, today });

test('every stage has a plan, and every lift in it can be taught and swapped', () => {
  STAGES.forEach((_, stage) => {
    for (const seated of [false, true]) {
      const plan = starterPlan(stage, { seated });
      assert.ok(plan.length >= 2);
      for (const id of plan.flatMap((d) => d.lifts)) assert.ok(LIFTS[id] && LESSONS[id] && liftsFor({ seated }).includes(id), id);
    }
  });
  for (const [id, lift] of Object.entries(LIFTS)) {
    assert.ok(EXERCISES[id] && lift.start.length === STAGES.length && lift.swap.every((s) => LIFTS[s] && s !== id), id);
    assert.ok(lift.start.every((kg, i) => !i || kg >= lift.start[i - 1]), `${id}: a later stage never starts lighter`);
  }
});

test('weight goes up only after every set reaches the top of the range', () => {
  assert.deepEqual(next([session(98, [60, 8], [60, 8], [60, 8])]), { kg: 62.5, reps: 5, why: 'up' });
  assert.deepEqual(next([session(98, [60, 8], [60, 7], [60, 6])]), { kg: 60, reps: 7, why: 'more' });
  assert.deepEqual(next([session(98, [60, 4], [60, 3])]), { kg: 60, reps: 5, why: 'same' });
  assert.equal(next([session(98, [60, 8], [60, 8])]).why, 'more', 'two good sets of three are not enough');
});

test('three workouts without progress means lighter once, and it does not keep dropping', () => {
  const log = [session(90, [60, 6], [60, 6]), session(93, [60, 6], [60, 5]), session(96, [60, 6], [60, 6])];
  assert.ok(stuck(log, 'bench'));
  const reset = next(log);
  assert.equal(reset.why, 'reset');
  assert.ok(reset.kg < 60 && reset.kg >= 52.5);
  assert.notEqual(next([...log, session(99, [reset.kg, reset.reps], [reset.kg, reset.reps])]).why, 'reset');
  assert.ok(!stuck([session(90, [60, 5]), session(93, [60, 6]), session(96, [60, 7])], 'bench'));
});

test('a long break starts lighter, and light dumbbells still go down a step', () => {
  assert.equal(next([session(80, [60, 8], [60, 8], [60, 8])]).why, 'back');
  const curl = nextTarget({ id: 'curl', sets: 2, lo: 8, hi: 12 }, { log: [{ day: 80, lifts: [{ id: 'curl', sets: [[4, 10]] }] }], stage: 0, today: 100 });
  assert.equal(curl.kg, 3);
});

test('following the suggestions for months keeps numbers sensible for every lift and stage', () => {
  STAGES.forEach((_, stage) => {
    for (const id of Object.keys(LIFTS)) {
      const spec = prescribe(id, stage);
      const log = [];
      for (let day = 0; day < 120; day += 4) {
        const { kg, reps } = nextTarget(spec, { log, stage, today: day });
        assert.ok(kg >= 0 && kg < 400 && Number.isInteger(reps) && reps >= spec.lo && reps <= spec.hi, `${id} ${kg} ${reps}`);
        log.push({ day, lifts: [{ id, sets: Array(spec.sets).fill([kg, reps]) }] });
      }
      if (LIFTS[id].step) assert.ok(bestSet(log.at(-1).lifts[0].sets)[0] > LIFTS[id].start[stage], `${id} never progressed`);
    }
  });
});

test('a short day is shorter, and each stage gets advice that fits', () => {
  const [day] = starterPlan(2);
  const options = { log: [], stage: 2, today: 100 };
  const [full, short] = [buildWorkout(day, options), buildWorkout(day, { ...options, short: true })];
  assert.ok(short.minutes < full.minutes && short.lifts.length === 3);
  assert.match(insight(full, { stage: 2 }).title, /once/);
  assert.equal(insight(buildWorkout(starterPlan(0)[0], { ...options, stage: 0 }), { stage: 0 }), null);
  const log = [session(98, [60, 8], [60, 8], [60, 8], [60, 8])];
  assert.match(insight(buildWorkout(day, { ...options, log }), { stage: 2 }).title, /goes up to 62.5 kg/);
});

test('records need something to beat, and heavier or longer both count', () => {
  const before = [session(90, [60, 8])];
  assert.deepEqual(records(session(98, [60, 8]), before), []);
  assert.equal(records(session(98, [65, 7]), before).length, 1);
  assert.deepEqual(records(session(98, [60, 8]), []), []);
  const plank = (s) => ({ lifts: [{ id: 'plank', sets: [[0, s]] }] });
  assert.equal(records(plank(40), [plank(30)]).length, 1);
});

test('a challenge can be beaten, or matched fairly at your own weight', () => {
  const dare = { id: 'bench', set: [60, 8] };
  assert.equal(answer(dare, [[62.5, 8]]), 'beat');
  assert.equal(answer(dare, [[20, 8]]), 'matched');
  assert.equal(answer(dare, [[60, 6]]), null);
});

test('workouts and plans survive a link, and edited ones are refused', () => {
  const lifts = [{ id: 'bench', sets: [[62.5, 8], [62.5, 7], [55, 9]] }, { id: 'plank', sets: [[0, 40]] }];
  const packed = JSON.parse(JSON.stringify(packWorkout({ name: 'Push', minutes: 48, lifts, dare: 0 })));
  assert.deepEqual(unpackWorkout(packed), { name: 'Push', minutes: 48, lifts, dare: { id: 'bench', set: [62.5, 8] } });
  for (const bad of [null, [], ['a', 1, 'nope~1~2', 0], ['a', 1, 'bench~zzzz~5', 0], ['a', 1, 'bench~1~-4', 0], ['a', 1, 'constructor~1~4', 0]]) assert.equal(unpackWorkout(bad), null);
  const plan = [{ name: 'Push & arms: heavy_1', lifts: ['bench', 'pushdown'] }, ...starterPlan(1)];
  assert.equal(unpackPlan(packPlan(plan)).length, 3);
  assert.deepEqual(unpackPlan(packPlan(starterPlan(2))), starterPlan(2));
  for (const bad of ['', 'x', 'a:bench.bench', 'a:toString', undefined]) assert.equal(unpackPlan(bad), null);
});

test('a finished workout moves the crew, travels in the link, and old links still open', () => {
  const lifts = [{ id: 'bench', sets: [[60, 8], [60, 8]] }, { id: 'plank', sets: [[0, 40]] }];
  assert.equal(repsIn(lifts), 28);
  assert.equal(volume(lifts), 960);
  let me = newMember('aa', 'Asha');
  me = addWorkout(me, { day: 100, metres: 28 * 25, gym: packWorkout({ name: 'Push', minutes: 40, lifts, dare: 0 }) });
  me = { ...me, plan: packPlan(starterPlan(2)), goal: ['three', 100] };
  const crew = { id: 'crew', members: { aa: me } };
  const back = decodeBaton(encodeBaton({ crew, from: 'aa' }));
  assert.deepEqual(back.crew, crew);
  assert.equal(crewMetres(back.crew), 700);
  const old = btoa(JSON.stringify([1, 'crew', 'aa', 0, 0, [['aa', 'Asha', 3, '2s.1e', null, null, 0]]]));
  assert.equal(decodeBaton(old).crew.members.aa.gym, null);
});

test('a crew challenge counts from shared days, in any order of merging', () => {
  const member = (id, days, goal = null) => ({ ...newMember(id, id), days: Object.fromEntries(days.map((d) => [d, 100])), goal });
  const [a, b] = [member('aa', [99, 100, 101, 102, 103], ['three', 100]), member('bb', [101])];
  const crew = { members: mergeMembers({ bb: b }, { aa: a }) };
  const now = currentChallenge(crew, 103);
  assert.deepEqual([now.done, now.target, now.left, now.won], [4, 6, 4, false]);
  assert.ok(currentChallenge(crew, 107).over);
  assert.equal(currentChallenge({ members: { bb: b } }, 103), null);
});

test('the basics stay short, and amounts read naturally', () => {
  assert.ok(BASICS.length >= 6 && BASICS.every((b) => b.text.length < 320));
  assert.equal(describe('bench', [62.5, 8]), '62.5 kg × 8');
  assert.equal(describe('plank', [0, 30]), '30 seconds');
  assert.equal(describe('bridge', [0, 12]), '12 reps');
});

test('a friend\'s sets sit beside mine: the missing rep shows, and finding it counts at any weight', () => {
  const theirs = [[60, 8], [60, 8], [60, 7]];
  assert.deepEqual(beside(theirs, []).rows.map((s) => s.missing), [0, 0, 1]);
  assert.deepEqual([beside(theirs, [[40, 8], [40, 8], [40, 8]]).extra, beside(theirs, [[40, 8], [40, 8], [40, 8]]).level], [1, true]);
  assert.equal(beside(theirs, [[40, 8], [40, 6]]).level, false);
});

test('a friend\'s workout keeps their sets and reps, never their weight', () => {
  const day = { name: 'Push', lifts: ['bench'], sets: { bench: [[100, 6], [100, 6], [100, 5], [100, 5]] } };
  const [mine] = buildWorkout(day, { log: [], stage: 1, today: 100 }).lifts;
  assert.deepEqual([mine.sets, mine.target.reps, mine.target.kg], [4, 6, LIFTS.bench.start[1]]);
  assert.equal(buildWorkout(day, { log: [], stage: 0, today: 100 }).lifts[0].sets, 3);
  assert.deepEqual(suited(['bench', 'deadlift', 'curl'], { seated: true }), ['chestpress', 'curl']);
});

test('how the first set felt moves the weight, and quarter kilos are shown exactly', () => {
  assert.equal(adjust('goblet', 8, 'easy'), 10);
  assert.equal(adjust('goblet', 8, 'right'), 8);
  assert.ok(adjust('bench', 60, 'hard') < 60 && adjust('raise', 0, 'hard') === 0);
  assert.equal(kilos(61.25), '61.25 kg');
});

/** A Store on pretend phone storage. */
function phone(data) {
  const kept = new Map(data ? [['baton.v1', JSON.stringify(data)]] : []);
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  return new Store();
}
const joined = (options) => { const store = phone(); store.signUp({ name: 'Asha', level: 0, stage: 0, place: 'gym', ...options }); return store; };
const batonFrom = (lifts, more = {}) => {
  const friend = { ...addWorkout(newMember('bobbob', 'Bo'), { day: 100, metres: 500, gym: packWorkout({ name: 'Legs', minutes: 30, lifts }) }), ...more };
  return { crew: { id: 'crewcr', members: { bobbob: friend } }, from: 'bobbob', note: 0, demo: false };
};

test('one workout from start to finish: logged, saved, passed on, next day ready', () => {
  const store = joined();
  store.startWorkout(store.workout());
  store.updateLive({ lifts: store.gym.live.lifts.map((l) => ({ ...l, done: Array(l.sets).fill([l.kg, l.reps]) })) });
  const result = store.finishWorkout();
  assert.equal(store.gym.live, null);
  assert.equal(result.after - result.before, store.me.days[store.today]);
  assert.equal(store.workout().name, 'Full body B');
  assert.equal(decodeBaton(encodeBaton({ crew: store.data.crew, from: store.me.id })).crew.members[store.me.id].last, 'gym');
});

test('a friend\'s workout that is also my next day moves my plan on', () => {
  const store = joined();
  const [a] = store.gym.plan;
  const baton = batonFrom(a.lifts.map((id) => ({ id, sets: [[LIFTS[id].start[0], 10]] })));
  baton.crew.members.bobbob.gym[0] = a.name;
  store.accept(baton);
  assert.equal(store.workout({ guest: store.guest() }).index, 0);
  assert.equal(store.workout({ guest: { ...store.guest(), name: 'Other' } }).index, null);
});

test('someone seated never gets a standing exercise, and an unsuitable workout is not offered', () => {
  const store = joined({ seated: true });
  store.accept(batonFrom([{ id: 'legpress', sets: [[50, 10]] }, { id: 'calf', sets: [[0, 10]] }], { plan: packPlan(starterPlan(2)) }));
  assert.equal(store.guest(), null);
  store.followPlan(starterPlan(2));
  assert.ok(store.gym.plan.length && store.gym.plan.flatMap((d) => d.lifts).every((id) => liftsFor({ seated: true }).includes(id)));
});

test('a damaged backup changes nothing, and a good one comes back whole', () => {
  const store = joined();
  store.followPlan(starterPlan(1));
  const good = store.backup();
  const broken = (change) => { const file = JSON.parse(good); change(file.data); return JSON.stringify(file); };
  for (const bad of ['', '{}', broken((d) => { d.gym.plan = [{ name: 'x', lifts: [] }]; }), broken((d) => { d.gym.log = [{ day: 1 }]; }), broken((d) => { d.me.stage = 9; })]) assert.equal(store.restore(bad), false);
  assert.deepEqual(store.gym.plan, starterPlan(1));
  store.reset();
  assert.ok(store.restore(good));
  assert.deepEqual(store.gym.plan, starterPlan(1));
});

test('crews that grew apart still fit in one link, and names are never cut through an emoji', () => {
  const crowd = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`m${i}`, { ...newMember(`m${i}`, 'x'), days: { [i]: 10 } }]));
  const kept = Object.keys(fitCrew(crowd, ['m0', 'm1']));
  assert.ok(kept.length === MAX_CREW && kept.includes('m0') && kept.includes('m1') && kept.includes('m8'));
  const [day] = unpackPlan(packPlan([{ name: `${'a'.repeat(23)}💪💪`, lifts: ['bench'] }]));
  assert.equal(day.name, `${'a'.repeat(23)}💪`);
});

test('someone who brings their numbers starts from them, never above what they lifted', () => {
  const known = { bench: [80, 8], deadlift: [180, 3] };
  const at = (id) => fromKnown(prescribe(id, 3), { known, stage: 3 });
  assert.deepEqual(at('bench'), { kg: 80, reps: 7, why: 'known' });
  assert.ok(at('deadlift').kg < 180 && at('deadlift').kg >= 150);
  for (const id of Object.keys(LIFTS)) {
    const target = at(id);
    if (LIFTS[id].step) assert.ok(target.kg > 0 && target.kg <= LIFTS[id].start[3] * 2 && target.reps >= 1, id);
  }
  assert.equal(fromKnown(prescribe('bench', 3), { known: {}, stage: 3 }), null);
  const heavier = { ...known, bench: [140, 5] };
  assert.ok(fromKnown(prescribe('pulldown', 3), { known: heavier, stage: 3 }).kg >= at('pulldown').kg);
  assert.ok(warmUp('bench', 80).every(([kg]) => kg < 80) && warmUp('curl', 80).length === 0);
});

test('every split is made of lifts we teach, and experienced people keep theirs', () => {
  for (const style of Object.keys(STYLES)) assert.ok(planFrom(style).every((d) => d.lifts.length && d.lifts.every((id) => LIFTS[id] && LESSONS[id])), style);
  const store = joined({ level: 2, stage: 3, style: 'parts', known: { deadlift: [180, 3] } });
  assert.deepEqual(store.gym.plan.map((d) => d.name), ['Chest', 'Back', 'Legs', 'Shoulders']);
  store.dareKnown('deadlift');
  assert.equal(store.daysMoved, 0, 'a challenge is not a training day');
  const opened = decodeBaton(encodeBaton({ crew: store.data.crew, from: store.me.id })).crew.members[store.me.id];
  assert.deepEqual(unpackWorkout(opened.gym).dare, { id: 'deadlift', set: [180, 3] });
  assert.ok(store.restore(store.backup()));
});

test('the healthy range follows height, and people at the edges are placed correctly', () => {
  assert.deepEqual(healthy({ height: 175, weight: 82 }), { bmi: 26.8, low: 57, high: 76, middle: 67, where: 'above', away: 6 });
  assert.equal(healthy({ height: 175, weight: 76 }).where, 'within');
  assert.deepEqual([healthy({ height: 170, weight: 48 }).where, healthy({ height: 170, weight: 48 }).away], ['below', 5]);
  for (const bad of [null, {}, { height: 1.75, weight: 70 }, { height: 175, weight: NaN }]) assert.ok(!isBody(bad));
});

test('the suggested goal never pushes weight loss on someone light, or on an experienced lifter', () => {
  assert.equal(suggestAim({ height: 175, weight: 95 }, 0), 'lean');
  assert.equal(suggestAim({ height: 175, weight: 95 }, 3), 'strong');
  for (const stage of [0, 1, 2, 3]) assert.equal(suggestAim({ height: 175, weight: 50 }, stage), 'muscle');
  assert.equal(suggestAim(null, 0), null);
  assert.ok(!aimsFor({ height: 175, weight: 50 }, AIMS).some(([id]) => id === 'lean'));
  assert.equal(aimsFor(null, AIMS).length, 4);
});

test('a goal and a body really change the workout', () => {
  const [day] = starterPlan(1);
  const plan = (aim, body) => buildWorkout(day, { log: [], stage: 1, today: 100, aim, size: sizeFactor(body) });
  const [lean, strong] = [plan('lean'), plan('strong')];
  assert.ok(lean.lifts[0].lo > strong.lifts[0].lo && lean.lifts[0].rest < strong.lifts[0].rest);
  assert.ok(lean.walk > 0 && strong.walk === 0);
  assert.ok(plan('fit', { height: 160, weight: 52 }).lifts[0].target.kg < plan('fit', { height: 185, weight: 85 }).lifts[0].target.kg);
  for (const aim of Object.keys(AIMS)) for (const stage of [0, 1, 2, 3]) for (const id of Object.keys(LIFTS)) { const s = prescribe(id, stage, aim); assert.ok(s.lo < s.hi && s.sets >= 2 && s.sets <= 4 && s.rest >= 45, `${aim} ${id}`); }
});

test('height and weight never leave the phone in a link', () => {
  const store = joined({ body: { height: 173, weight: 91.5 }, aim: 'lean' });
  const link = encodeBaton({ crew: store.data.crew, from: store.me.id });
  const text = Buffer.from(link, 'base64url').toString();
  assert.ok(!text.includes('173') && !text.includes('91.5') && !text.includes('lean'));
  assert.deepEqual(store.data.me.body, { height: 173, weight: 91.5 });
});
