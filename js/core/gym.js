// The gym side of Baton: what to do today, with which weight, and what changed since last time.
// Simple rules on purpose. Everyone can see why a number was chosen.

import { EXERCISES } from './lessons.js';

/** Where someone is on their way. The first plan and the coaching both follow from this. */
export const STAGES = [
  { name: 'Just starting', span: '0 to 3 months', level: 0, plan: 'Learn', promise: 'Two full body days. Learn the moves first, weight comes later.' },
  { name: 'Finding a rhythm', span: '3 to 12 months', level: 1, plan: 'Build', promise: 'Upper and lower days. Baton tells you when to add weight.' },
  { name: 'Regular', span: '1 to 3 years', level: 2, plan: 'Progress', promise: 'Keep your own split. Bring your numbers and Baton spots what is stuck.' },
  { name: 'Experienced', span: 'More than 3 years', level: 2, plan: 'Your own', promise: 'Your split, your numbers, ready in 30 seconds. Then challenge someone.' },
];

/**
 * step   the smallest weight jump that makes sense for this lift
 * start  a light first guess in kg for each stage, only used until the first set is logged
 * rest   seconds
 * swap   what to do when the equipment is taken
 */
export const LIFTS = {
  goblet: { step: 2, start: [8, 14, 20, 26], rest: 90, swap: ['legpress', 'bsquat'] },
  legpress: { step: 5, start: [30, 70, 110, 150], rest: 90, swap: ['goblet', 'bsquat'] },
  bsquat: { step: 2.5, start: [20, 40, 60, 80], rest: 150, big: true, swap: ['legpress', 'goblet'] },
  rdl: { step: 2.5, start: [16, 40, 60, 90], rest: 120, big: true, swap: ['legcurl', 'hipthrust'] },
  deadlift: { step: 2.5, start: [20, 50, 80, 100], rest: 150, big: true, swap: ['rdl', 'hipthrust'] },
  hipthrust: { step: 5, start: [10, 40, 70, 100], rest: 90, swap: ['rdl', 'legcurl'] },
  legcurl: { step: 2.5, start: [10, 25, 35, 45], rest: 75, swap: ['rdl', 'hipthrust'] },
  chestpress: { step: 2.5, start: [10, 30, 45, 60], rest: 90, swap: ['bench', 'dbpress'] },
  bench: { step: 2.5, start: [20, 35, 50, 65], rest: 150, big: true, swap: ['chestpress', 'dbpress'] },
  dbpress: { step: 2, start: [4, 10, 16, 22], rest: 90, swap: ['raise', 'chestpress'] },
  raise: { step: 1, start: [2, 5, 8, 10], rest: 60, swap: ['dbpress'] },
  pulldown: { step: 2.5, start: [20, 35, 50, 65], rest: 90, swap: ['seatedrow', 'row'] },
  seatedrow: { step: 2.5, start: [15, 35, 50, 65], rest: 90, swap: ['row', 'pulldown'] },
  row: { step: 2, start: [6, 14, 20, 28], rest: 90, swap: ['seatedrow', 'pulldown'] },
  curl: { step: 1, start: [4, 7, 11, 15], rest: 60, swap: ['row'] },
  pushdown: { step: 2.5, start: [7.5, 15, 22.5, 30], rest: 60, swap: ['chestpress', 'dbpress'] },
  calf: { step: 5, start: [0, 20, 40, 60], rest: 60, swap: ['legpress'] },
  plank: { step: 0, start: [0, 0, 0, 0], rest: 60, hold: true, swap: ['bridge'] },
  bridge: { step: 0, start: [0, 0, 0, 0], rest: 60, swap: ['hipthrust', 'plank'] },
};
export const MAX_LIFTS = 8;
export const MAX_DAYS = 6;
const SEATED = ['chestpress', 'pulldown', 'seatedrow', 'dbpress', 'raise', 'curl', 'pushdown'];
export const liftsFor = ({ seated = false } = {}) => Object.keys(LIFTS).filter((id) => !seated || SEATED.includes(id));

const SPLITS = [
  [['Full body A', ['goblet', 'chestpress', 'seatedrow', 'curl', 'plank']], ['Full body B', ['legpress', 'dbpress', 'pulldown', 'bridge', 'calf']]],
  [['Upper body', ['bench', 'seatedrow', 'dbpress', 'pulldown', 'pushdown']], ['Lower body', ['bsquat', 'rdl', 'legcurl', 'calf', 'plank']]],
  [['Push', ['bench', 'dbpress', 'chestpress', 'raise', 'pushdown']], ['Pull', ['deadlift', 'pulldown', 'seatedrow', 'curl']], ['Legs', ['bsquat', 'rdl', 'legpress', 'legcurl', 'calf']]],
];
const SEATED_SPLIT = [['Upper body A', ['chestpress', 'seatedrow', 'raise', 'curl']], ['Upper body B', ['dbpress', 'pulldown', 'pushdown', 'curl']]];

/** The ways people who already train split their week. They pick the one they follow, so nothing has to change. */
export const STYLES = {
  ppl: { name: 'Push, pull, legs', days: SPLITS[2] },
  upper: { name: 'Upper and lower', days: SPLITS[1] },
  parts: { name: 'One body part a day', days: [['Chest', ['bench', 'chestpress', 'pushdown']], ['Back', ['deadlift', 'pulldown', 'seatedrow', 'curl']], ['Legs', ['bsquat', 'rdl', 'legpress', 'legcurl', 'calf']], ['Shoulders', ['dbpress', 'raise', 'plank']]] },
  full: { name: 'Full body', days: [['Full body A', ['bsquat', 'bench', 'seatedrow', 'raise', 'plank']], ['Full body B', ['deadlift', 'dbpress', 'pulldown', 'curl', 'calf']]] },
};
export const planFrom = (style) => STYLES[style].days.map(([name, lifts]) => ({ name, lifts: [...lifts] }));

/** The lifts people know their numbers for. */
export const KNOWN_LIFTS = ['bench', 'bsquat', 'deadlift', 'dbpress'];

/**
 * What someone trains for. It shapes every workout.
 *   big, small  rep range for heavy lifts and for the rest
 *   rest        how long to rest, compared with usual
 *   walk        minutes of easy cardio to finish with
 */
export const AIMS = {
  lean: { name: 'Lose fat', hint: 'More reps, shorter rests, a walk to finish', big: [8, 12], small: [12, 15], rest: 0.75, walk: 15 },
  muscle: { name: 'Build muscle', hint: 'Medium reps and an extra set where it counts', big: [6, 10], small: [8, 12], rest: 1, walk: 0 },
  strong: { name: 'Get stronger', hint: 'Heavier, fewer reps, longer rests', big: [3, 6], small: [6, 10], rest: 1.25, walk: 0 },
  fit: { name: 'Feel fit and healthy', hint: 'A balance of everything, with a short walk', big: [5, 8], small: [8, 12], rest: 1, walk: 10 },
};
const USUAL = { big: [5, 8], small: [8, 12], rest: 1, walk: 0 };
const rulesFor = (aim) => AIMS[aim] ?? USUAL;
export const walkFor = (aim) => rulesFor(aim).walk;

/** Sets, reps and rest for one lift. In the first months everyone learns with higher reps, whatever they train for. */
export function prescribe(id, stage, aim) {
  const lift = LIFTS[id];
  const rules = rulesFor(aim);
  const rest = Math.round((lift.rest * rules.rest) / 15) * 15;
  if (lift.hold) return { id, sets: stage ? 3 : 2, lo: 20, hi: 60, rest };
  if (!stage) return { id, sets: aim === 'muscle' ? 3 : 2, lo: aim === 'lean' ? 10 : 8, hi: aim === 'lean' ? 15 : 12, rest };
  const [lo, hi] = lift.big ? rules.big : rules.small;
  const extra = aim === 'muscle' && stage > 1 && !lift.big && lift.rest >= 90 ? 1 : 0;
  return { id, sets: (lift.big && (stage > 1 || aim === 'strong') ? 4 : 3) + extra, lo, hi, rest };
}

export function starterPlan(stage, { seated = false } = {}) {
  const days = seated ? SEATED_SPLIT : SPLITS[Math.min(stage, 2)];
  return days.map(([name, lifts]) => ({ name, lifts: [...lifts] }));
}

// ---------- numbers ----------

/** Estimated best single lift (Epley). It lets 60 kg x 8 be compared with 65 kg x 5. */
export const strength = ([kg, reps]) => (reps < 1 ? 0 : reps === 1 ? kg : kg * (1 + Math.min(reps, 12) / 30));
/** What counts as "better" for one set: strength, or simply more when no weight is involved. */
const score = (set) => (set[0] ? strength(set) : set[1] / 1000);
export const bestSet = (sets) => sets.reduce((a, b) => (score(b) > score(a) ? b : a), [0, 0]);
export const history = (log, id) => log.map((w) => ({ day: w.day, sets: w.lifts.find((l) => l.id === id)?.sets })).filter((w) => w.sets?.length);
const roundTo = (kg, step) => (step ? Math.max(0, Math.round(kg / step) * step) : 0);

/** Three workouts in a row at the same weight without getting better. */
export function stuck(log, id) {
  const last = history(log, id).slice(-3).map((w) => bestSet(w.sets));
  return last.length === 3 && last[0][0] > 0 && last.every(([kg]) => kg === last[0][0]) && Math.max(last[1][1], last[2][1]) <= last[0][1];
}

/**
 * A first weight for someone who brought their numbers. A lift they gave us leaves about two reps in the tank.
 * Any other lift is scaled by how strong they are on the ones they gave. Null when they gave none.
 */
export function fromKnown({ id, lo, hi }, { known, stage }) {
  const { step, start } = LIFTS[id];
  if (known[id]) {
    const [best, reps] = known[id];
    // Enough reps at that weight: stay on it, one rep short of their best. Otherwise go lighter.
    if (reps > lo) return { kg: best, reps: Math.min(hi, reps - 1), why: 'known' };
    return { kg: roundTo(Math.min(best, strength(known[id]) / (1 + (lo + 2) / 30)), step), reps: lo, why: 'known' };
  }
  const ratios = Object.entries(known).map(([k, set]) => strength(set) / strength([LIFTS[k].start[stage], 8])).sort((a, b) => a - b);
  if (!ratios.length || !step) return null;
  const typical = Math.max(0.5, Math.min(2, ratios[ratios.length >> 1]));
  return { kg: Math.max(step, roundTo(start[stage] * typical * 0.8, step)), reps: lo, why: 'first' };
}

/** Three lighter sets before a heavy one. */
export const warmUp = (id, kg) => (LIFTS[id].big && kg >= 40 ? [[0.5, 8], [0.7, 5], [0.85, 2]].map(([share, reps]) => [roundTo(kg * share, 2.5), reps]) : []);

const LONG_BREAK = 14; // days

/**
 * What to lift next. First fill the rep range, then add the smallest weight step and start the range again.
 * @returns {{ kg, reps, why: 'first'|'known'|'up'|'more'|'same'|'reset'|'back' }}
 */
export function nextTarget({ id, sets, lo, hi }, { log, stage, today, known = {}, size = 1 }) {
  const lift = LIFTS[id];
  const past = history(log, id);
  if (!past.length) return fromKnown({ id, lo, hi }, { known, stage }) ?? { kg: roundTo(lift.start[stage] * (stage > 1 ? Math.min(1, size) : size), lift.step), reps: lo, why: 'first' };
  const last = past.at(-1);
  const kg = Math.max(...last.sets.map((s) => s[0]));
  const lighter = Math.min(Math.max(0, kg - lift.step), roundTo(kg * 0.9, lift.step));
  if (kg && today - last.day >= LONG_BREAK) return { kg: lighter, reps: lo, why: 'back' };
  if (kg && stuck(log, id)) return { kg: lighter, reps: Math.round((lo + hi) / 2), why: 'reset' };
  const atTop = last.sets.filter((s) => s[0] === kg).map((s) => s[1]);
  const worst = Math.min(...atTop);
  if (worst >= hi && atTop.length >= sets) {
    return lift.step ? { kg: kg + lift.step, reps: lo, why: 'up' } : { kg, reps: hi, why: 'same' };
  }
  const more = lift.hold ? 5 : 1;
  return worst < lo ? { kg, reps: lo, why: 'same' } : { kg, reps: Math.min(hi, worst + more), why: 'more' };
}

export const kilos = (kg) => `${Number(kg.toFixed(2))} kg`;
/** "60 kg x 8", "12 reps" or "30 seconds". */
export function describe(id, [kg, reps]) {
  if (LIFTS[id].hold) return `${reps} seconds`;
  return kg ? `${kilos(kg)} × ${reps}` : `${reps} reps`;
}
export const WHY = {
  first: 'A light guess. Change it once and Baton remembers.',
  known: 'From the numbers you brought. Change it if today feels different.',
  up: 'You filled every set last time, so the weight goes up.',
  more: 'Same weight as last time, one step further.',
  same: 'Same again. Make it feel steadier.',
  reset: 'Stuck for three workouts, so go lighter and build past it.',
  back: 'Welcome back. Start a little lighter.',
};

// ---------- a workout ----------

/**
 * Build a workout that is ready to log: every set already has its weight and reps.
 * day.sets holds a friend's sets when this is their workout. Then the number of sets follows theirs, so both
 * line up, and a lift you never did starts from their reps. The weight is always your own.
 */
export function buildWorkout(day, { log, stage, today, known, aim, size, short = false }) {
  const chosen = short ? day.lifts.slice(0, 3) : day.lifts;
  const lifts = chosen.map((id) => {
    const spec = prescribe(id, stage, aim);
    const theirs = day.sets?.[id];
    if (theirs) spec.sets = Math.max(1, Math.min(stage ? 5 : 3, theirs.length));
    const target = nextTarget(spec, { log, stage, today, known, size });
    if (theirs && target.why === 'first' && !LIFTS[id].hold) target.reps = Math.max(5, Math.min(12, bestSet(theirs)[1]));
    if (short) spec.sets = Math.min(2, spec.sets);
    return { ...spec, target };
  });
  const walk = short ? 0 : walkFor(aim);
  return { name: day.name, lifts, walk, minutes: minutesFor(lifts) + walk };
}
export const minutesFor = (lifts) => Math.max(5, Math.round((4 + lifts.reduce((sum, l) => sum + l.sets * (40 + (l.rest ?? LIFTS[l.id].rest)), 0) / 60) / 5) * 5);

/** Reps moved, for the crew. Ten seconds of holding counts as three reps, so a plank is worth doing too. */
export const repsIn = (lifts) => lifts.reduce((sum, l) => sum + l.sets.reduce((n, [, reps]) => n + (LIFTS[l.id].hold ? Math.round(reps * 0.3) : reps), 0), 0);
export const volume = (lifts) => Math.round(lifts.reduce((sum, l) => sum + l.sets.reduce((n, [kg, reps]) => n + kg * reps, 0), 0));

/** Lifts that went better than ever before. The first time is a start, not a record. */
export function records(workout, before, known = {}) {
  return workout.lifts.flatMap(({ id, sets }) => {
    const past = history(before, id);
    if (known[id]) past.push({ sets: [known[id]] });
    if (!past.length) return [];
    const old = past.map((w) => bestSet(w.sets)).reduce((a, b) => (score(b) > score(a) ? b : a));
    const now = bestSet(sets);
    return score(now) > score(old) + 1e-9 ? [{ id, now, old }] : [];
  });
}

/** The one thing worth knowing before today's workout. Null when there is nothing new to say. */
export function insight(workout, { stage }) {
  const find = (why) => workout.lifts.find((l) => l.target.why === why);
  const name = (l) => EXERCISES[l.id].name;
  const reset = find('reset');
  if (reset) return { title: `${name(reset)} has been stuck for three workouts`, text: `That happens to everyone. Today is ${kilos(reset.target.kg)}, lighter on purpose, so you can build past it.` };
  const back = find('back');
  if (back) return { title: 'Easing you back in', text: 'It has been two weeks, so every weight starts a little lighter today.' };
  const up = find('up');
  if (up) return { title: `${name(up)} goes up to ${kilos(up.target.kg)}`, text: 'You filled every set last time. That is the signal to add a little.' };
  if (find('known')) return { title: 'Built from your numbers', text: 'Every weight here comes from the lifts you brought. After today, your own log takes over.' };
  if (stage && find('first')) return { title: 'Set your weights once', text: 'Change the numbers on your first sets. After today, Baton remembers them.' };
  return null;
}

/** Best estimated strength per workout, for the trend line. */
export const trend = (log, id) => history(log, id).map((w) => ({ day: w.day, value: Math.round(strength(bestSet(w.sets)) * 10) / 10, set: bestSet(w.sets) }));

/** After a first set at a guessed weight: how it felt decides the weight for the rest. */
export function adjust(id, kg, felt) {
  const { step } = LIFTS[id];
  const jump = Math.max(step, roundTo(kg * 0.2, step));
  return Math.max(0, kg + (felt === 'easy' ? jump : felt === 'hard' ? -jump : 0));
}

// ---------- beside a friend ----------

/**
 * A friend's sets next to mine, set by set. This is the ghost of their workout.
 * `missing` is how many reps they fell short of their own best set: the reps I could go and get.
 */
export function beside(theirs, mine) {
  const goal = Math.max(...theirs.map((s) => s[1]));
  const rows = theirs.map(([, reps], i) => ({ reps, missing: goal - reps, mine: mine[i]?.[1] ?? null }));
  const both = rows.filter((s) => s.mine !== null);
  return { rows, extra: both.reduce((sum, s) => sum + Math.max(0, s.mine - s.reps), 0), level: both.length > 0 && both.length === rows.length && both.every((s) => s.mine >= s.reps) };
}

/** Swap anything this person cannot do for something that trains the same muscles, or leave it out. */
export function suited(lifts, options) {
  const allowed = liftsFor(options);
  return [...new Set(lifts.map((id) => (allowed.includes(id) ? id : LIFTS[id].swap.find((s) => allowed.includes(s)))).filter(Boolean))];
}

// ---------- passing it on ----------

/** @returns 'beat' (stronger), 'matched' (as many reps at your own weight) or null */
export function answer(dare, sets) {
  const [kg, reps] = dare.set;
  if (sets.some((s) => score(s) > score([kg, reps]) + 1e-9)) return 'beat';
  return sets.some((s) => s[1] >= reps) ? 'matched' : null;
}

/** Cut by whole characters, so an emoji is never sliced in half. */
export const cleanName = (v, most = 24, fallback = 'Workout') => [...String(v).replace(/[\u0000-\u001f\u007f]|\p{Surrogate}/gu, '').trim()].slice(0, most).join('') || fallback;
const quarter = (kg) => Math.round(kg * 4).toString(36);

/** Workout -> [name, minutes, "bench~6o~8.8.7_...", index of the challenge or -1]. The same kg is written once. */
export function packWorkout({ name, minutes, lifts, dare = -1 }) {
  const text = lifts.map(({ id, sets }) => {
    const top = Math.max(...sets.map((s) => s[0]));
    return `${id}~${quarter(top)}~${sets.map(([kg, reps]) => (kg === top ? reps : `${reps}@${quarter(kg)}`)).join('.')}`;
  }).join('_');
  return [name, minutes, text, dare];
}

const inRange = (n, max) => Number.isFinite(n) && n >= 0 && n <= max;
/** The reverse, or null if a link was edited or damaged. */
export function unpackWorkout(packed) {
  try {
    const [name, minutes, text, dare] = packed;
    const lifts = text.split('_').map((part) => {
      const [id, topText, setsText] = part.split('~');
      const top = parseInt(topText, 36) / 4;
      const sets = setsText.split('.').map((s) => { const [reps, kg] = s.split('@'); return [kg === undefined ? top : parseInt(kg, 36) / 4, Number(reps)]; });
      return { id, sets };
    });
    const sane = lifts.length <= MAX_LIFTS && lifts.every((l) => Object.hasOwn(LIFTS, l.id) && l.sets.length <= 12 && l.sets.every(([kg, reps]) => inRange(kg, 1000) && Number.isInteger(reps) && inRange(reps, 999)));
    if (!sane || !Number.isInteger(minutes) || !inRange(minutes, 999)) return null;
    const dared = lifts[dare];
    return { name: cleanName(name), minutes, lifts, dare: dared ? { id: dared.id, set: bestSet(dared.sets) } : null };
  } catch {
    return null;
  }
}

/** A whole plan as one short string: "Push:bench.dbpress_Pull:row". Everyone keeps their own sets and weights. */
export const packPlan = (plan) => plan.map((d) => `${encodeURIComponent(cleanName(d.name)).replaceAll('_', '%5F')}:${d.lifts.join('.')}`).join('_');
export function unpackPlan(text) {
  try {
    const plan = text.split('_').map((part) => { const [name, lifts] = part.split(':'); return { name: cleanName(decodeURIComponent(name)), lifts: lifts.split('.') }; });
    const sane = plan.length <= MAX_DAYS && plan.every((d) => d.lifts.length <= MAX_LIFTS && new Set(d.lifts).size === d.lifts.length && d.lifts.every((id) => Object.hasOwn(LIFTS, id)));
    return sane ? plan : null;
  } catch {
    return null;
  }
}
