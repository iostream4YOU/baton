// Everything Baton remembers lives on this phone. There is no account and no server.

import { newId, newMember, newCrew, mergeMembers, addSet, addRun, addWorkout, fitCrew, crewMetres, lastDay } from './core/crew.js';
import { movesFor } from './core/moves.js';
import { EXERCISES } from './core/lessons.js';
import { packGhost, unpackGhost, guideGhost } from './core/ghost.js';
import { planSet, METRES_PER_REP } from './core/plan.js';
import { STAGES, LIFTS, MAX_LIFTS, KNOWN_LIFTS, starterPlan, planFrom, prescribe, nextTarget, buildWorkout, suited, records, repsIn, volume, packWorkout, unpackWorkout, packPlan, unpackPlan } from './core/gym.js';
import { packRun } from './core/track.js';
import { isBody, sizeFactor } from './core/body.js';
import { encodeBaton, decodeBaton } from './core/link.js';
import { saveRun, deleteAllRuns } from './runs.js';
import { sampleGym } from './demo-gym.js';

const KEY = 'baton.v1';
const SAMPLE_KEY = 'baton.sample';
/** Where the friend's side is kept, apart for each sample. */
export const friendKey = (sample) => `baton.friend${sample ?? ''}`;
const EMPTY = { me: null, crew: null, demo: false, invite: null, picked: null, firsts: {}, latest: {}, dayOffset: 0, sound: true, restDay: null, mapDay: false, mode: null, gym: null };
const EMPTY_GYM = { plan: null, next: 0, log: [], live: null, known: {} };
const DAY_MS = 86_400_000;

/**
 * `friendView` plays the friend in a throwaway session, so one phone can show both sides.
 * `sample` (0 to 3) is another throwaway session: someone at that stage, with training history.
 */
export class Store {
  constructor({ friendView = false, sample = null } = {}) {
    Object.assign(this, { friendView, sample });
    const throwaway = friendView || sample !== null;
    const owner = sample !== null ? [sessionStorage, SAMPLE_KEY + sample] : [localStorage, KEY];
    [this.storage, this.key] = friendView ? [sessionStorage, friendKey(sample)] : owner;
    this.throwaway = throwaway;
    this.data = { ...EMPTY, ...this.#read(this.storage, this.key) };
    if (friendView) this.data.dayOffset = this.#read(...owner)?.dayOffset ?? 0;
    else if (sample !== null && !this.data.me) this.save(sampleGym(sample, this.today));
  }

  #read(storage, key) {
    try { return JSON.parse(storage.getItem(key)); } catch { return null; }
  }

  save(changes = {}) {
    Object.assign(this.data, changes);
    try { this.storage.setItem(this.key, JSON.stringify(this.data)); } catch { /* private mode: keep going in memory */ }
  }

  reset() { if (!this.throwaway) deleteAllRuns(); this.storage.removeItem(this.key); this.data = { ...EMPTY }; }

  /** Local calendar day as a whole number. dayOffset is the demo "skip a day" control. */
  get today() {
    const now = new Date();
    return Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / DAY_MS) + this.data.dayOffset;
  }

  get me() { return this.data.crew?.members[this.data.me?.id]; }
  get friends() { return this.data.crew ? Object.values(this.data.crew.members).filter((m) => m.id !== this.data.me.id) : []; }
  get movedToday() { return Boolean(this.me?.days[this.today]); }

  get daysMoved() { return Object.keys(this.me?.days ?? {}).length; }

  signUp({ name, level, seated = false, goal = 'habit', stage = level, place = 'home', style = null, known = {}, body = null, aim = null }) {
    const id = newId();
    const member = newMember(id, name);
    this.save({ me: { id, level, seated, goal, stage, aim, body: isBody(body) ? body : null }, crew: newCrew(member), mode: place === 'gym' ? 'gym' : 'set', gym: { ...EMPTY_GYM, plan: style ? planFrom(style) : null, known } });
  }

  rename(name) {
    const { crew } = this.data;
    this.save({ crew: { ...crew, members: { ...crew.members, [this.me.id]: { ...this.me, name, v: this.me.v + 1 } } } });
  }

  /** Take a friend's baton: same crew merges, a new crew takes me in with my metres. */
  accept(baton) {
    const { crew, from, note, demo } = baton;
    const same = this.data.crew.id === crew.id;
    const mine = same ? this.data.crew.members : { [this.me.id]: this.me };
    const { ghost, last } = crew.members[from];
    this.save({
      // My own record always comes from this phone, whatever the link says about me.
      crew: { id: crew.id, members: fitCrew({ ...mergeMembers(crew.members, mine), [this.me.id]: this.me }, [...new Set([this.me.id, from])]) },
      invite: from === this.data.me.id ? this.data.invite : { from, note, move: ghost?.[0] ?? null, day: this.today, last },
      demo, mode: last === 'gym' || last === 'plan' ? 'gym' : 'set',
    });
  }

  /** The second day of someone without friends here yet: their own first ghost keeps them company. */
  get secondDayAlone() { return !this.friends.length && this.daysMoved === 1 && !this.movedToday; }

  /** Prefer a move somebody can do beside you: the latest friend's, unless you did that one last time. */
  #moveWithCompany() {
    if (this.secondDayAlone) return this.me.ghost?.[0];
    const mine = this.me.ghost?.[0];
    return this.friends.filter((m) => m.ghost && m.ghost[0] !== mine).sort((a, b) => lastDay(b) - lastDay(a))[0]?.ghost[0];
  }

  plan(size) {
    const { me, invite, picked } = this.data;
    const suggested = invite?.move ?? this.#moveWithCompany();
    return planSet({
      ...me, size, today: this.today, lastDay: lastDay(this.me), daysMoved: this.daysMoved,
      move: picked?.day === this.today ? picked.move : suggested,
    });
  }

  /** Who trains beside me: friends doing this move, else my own first ghost, else a guide. */
  companions(move) {
    const friends = this.friends
      .filter((m) => m.ghost?.[0] === move)
      .sort((a, b) => (b.id === this.data.invite?.from) - (a.id === this.data.invite?.from) || lastDay(b) - lastDay(a))
      .slice(0, 3)
      .map((m) => ({ name: m.name, ghost: unpackGhost(m.ghost), friend: true }));
    if (friends.length) return friends;
    const first = this.data.firsts[move];
    if (first && first.day < this.today) return [{ name: 'You, first day', ghost: unpackGhost(first.ghost) }];
    return [{ name: 'Guide', ghost: guideGhost(move) }];
  }

  /** Save a finished set. Returns the crew's distance before and after. */
  finishSet({ ghost, range, reps, metresPerRep }) {
    const before = crewMetres(this.data.crew);
    const packed = packGhost(ghost);
    const record = { ghost: packed, range, day: this.today };
    const member = addSet(this.me, { day: this.today, metres: reps * metresPerRep, ghost: packed });
    const { firsts, latest, crew } = this.data;
    this.save({
      crew: { ...crew, members: { ...crew.members, [member.id]: member } },
      firsts: { ...firsts, [ghost.move]: firsts[ghost.move] ?? record },
      latest: { ...latest, [ghost.move]: record },
      invite: null, restDay: null,
    });
    return { before, after: crewMetres(this.data.crew) };
  }

  /** Save a finished run and return what the summary screen needs. Demo runs only count for the sample crew. */
  finishRun(run, profile, { save, demo }) {
    const before = crewMetres(this.data.crew);
    let kept = !save;
    if (save) {
      kept = saveRun(run);
      const member = addRun(this.me, { day: this.today, metres: run.metres, run: packRun({ metres: run.metres, seconds: run.seconds, profile }) });
      this.save({ crew: { ...this.data.crew, members: { ...this.data.crew.members, [member.id]: member } }, invite: null, restDay: null });
    }
    return { run, saved: save, kept, demo, before, after: crewMetres(this.data.crew) };
  }

  // ---------- gym ----------

  get stage() { return this.data.me.stage ?? this.data.me.level; }
  get gym() {
    const gym = { ...EMPTY_GYM, ...this.data.gym };
    // A friend's plan may hold exercises that do not suit me. Swap those, and drop a day that ends up empty.
    const plan = (gym.plan ?? []).map((d) => ({ ...d, lifts: suited(d.lifts, this.data.me) })).filter((d) => d.lifts.length);
    return { ...gym, plan: plan.length ? plan : starterPlan(this.stage, this.data.me) };
  }

  saveGym(changes) { this.save({ gym: { ...EMPTY_GYM, ...this.data.gym, ...changes } }); }

  /** Change experience. The plan follows, unless this person has already shaped their own. */
  setStage(stage) { this.save({ me: { ...this.data.me, stage, level: STAGES[stage].level } }); }

  #updateMe(changes) {
    const { crew } = this.data;
    this.save({ crew: { ...crew, members: { ...crew.members, [this.me.id]: { ...this.me, v: this.me.v + 1, ...changes } } } });
  }

  /** Put my plan on my own record, so the next link carries it. */
  sharePlan() { this.#updateMe({ plan: packPlan(this.gym.plan), last: 'plan' }); }
  followPlan(plan) { this.saveGym({ plan, next: 0 }); this.#updateMe({ plan: packPlan(plan) }); }
  /** Names of friends on exactly the same plan. */
  get planMates() {
    const mine = packPlan(this.gym.plan);
    return this.friends.filter((f) => f.plan === mine).map((f) => f.name);
  }
  startChallenge(type) { this.#updateMe({ goal: [type, this.today] }); }

  /** Friends' latest gym workouts, newest first. */
  get gymFriends() {
    return this.friends.map((m) => ({ id: m.id, name: m.name, day: lastDay(m), workout: m.gym && unpackWorkout(m.gym), plan: m.plan && unpackPlan(m.plan) }))
      .filter((f) => f.workout).sort((a, b) => (b.day ?? 0) - (a.day ?? 0));
  }

  /** What a friend did on this lift: whoever passed me this workout, then anyone who left a challenge on it. */
  rival(id) {
    const from = this.gym.live?.from ?? this.data.invite?.from;
    const found = this.gymFriends.map((f) => ({ ...f, sets: f.workout.lifts.find((l) => l.id === id)?.sets, dare: f.workout.dare?.id === id ? f.workout.dare : null })).filter((f) => f.sets);
    return found.find((f) => f.id === from) ?? found.find((f) => f.dare) ?? found[0] ?? null;
  }

  get #gymOptions() { return { log: this.gym.log, known: this.gym.known, stage: this.stage, today: this.today, aim: this.data.me.aim, size: sizeFactor(this.data.me.body) }; }

  /** The workout a friend passed me, or null. */
  guest(from = this.data.invite?.from) {
    const friend = this.gymFriends.find((f) => f.id === from);
    if (!friend) return null;
    const { name, lifts } = friend.workout;
    const mine = suited(lifts.map((l) => l.id), this.data.me);
    return mine.length === 0 ? null : { name, from, sender: friend.name, lifts: mine, sets: Object.fromEntries(lifts.map((l) => [l.id, l.sets])) };
  }

  /** Today's workout, or a chosen day of the plan, or the one a friend just passed. */
  workout({ index = this.gym.next % this.gym.plan.length, short = false, guest = null } = {}) {
    // A friend's workout that is also my next day moves my plan on, so we stay on the same day.
    const next = this.gym.plan[index];
    const same = guest && packPlan([next]) === packPlan([guest]);
    return { ...buildWorkout(guest ?? next, { ...this.#gymOptions, short }), index: guest && !same ? null : index, from: guest?.from ?? null };
  }

  /** Start logging. The workout is saved after every tap, so a locked phone or a closed tab loses nothing. */
  startWorkout(workout) {
    const lifts = workout.lifts.map(({ target, ...spec }) => ({ ...spec, kg: target.kg, reps: target.reps, why: target.why, done: [] }));
    this.saveGym({ live: { name: workout.name, index: workout.index, from: workout.from, day: this.today, startedAt: Date.now(), at: 0, restUntil: 0, lifts } });
  }

  updateLive(changes) { this.saveGym({ live: { ...this.gym.live, ...changes } }); }

  /** A lift for a workout that is already running, with its weight worked out. */
  liftNow(id) {
    const spec = prescribe(id, this.stage, this.data.me.aim);
    const { kg, reps, why } = nextTarget(spec, this.#gymOptions);
    return { ...spec, kg, reps, why, done: [] };
  }

  /** Save the running workout. Returns what the summary needs, or null when nothing was logged. */
  finishWorkout({ planned = false } = {}) {
    const { live, log, plan } = this.gym;
    const lifts = live.lifts.map((l) => ({ id: l.id, sets: planned ? Array.from({ length: l.sets }, () => [l.kg, l.reps]) : l.done })).filter((l) => l.sets.length).slice(0, MAX_LIFTS);
    if (!lifts.length) { this.saveGym({ live: null }); return null; }
    const typical = lifts.reduce((sum, l) => sum + l.sets.length * (40 + LIFTS[l.id].rest), 240);
    const seconds = planned ? typical : Math.min(4 * 3600, (Date.now() - live.startedAt) / 1000);
    const entry = { day: this.today, name: live.name, minutes: Math.max(1, Math.round(seconds / 60)), lifts };
    const best = records(entry, log, this.gym.known);
    // Whose sets to show beside mine: the lift they challenged me on, or the first one we both did.
    const shared = lifts.map((l) => ({ ...l, rival: this.rival(l.id) })).filter((l) => l.rival);
    const pick = shared.find((l) => l.rival.dare) ?? shared[0];
    const versus = !planned && pick ? { name: pick.rival.name, id: pick.id, theirs: pick.rival.sets, mine: pick.sets } : null;
    const before = crewMetres(this.data.crew);
    const reps = repsIn(lifts);
    const member = addWorkout(this.me, { day: this.today, metres: reps * METRES_PER_REP, gym: packWorkout(entry) });
    this.save({
      crew: { ...this.data.crew, members: { ...this.data.crew.members, [member.id]: member } },
      gym: { ...this.data.gym, log: [...log, entry], live: null, next: live.index === null ? this.gym.next : (live.index + 1) % plan.length },
      invite: null, restDay: null,
    });
    return { workout: entry, best, versus, reps, volume: volume(lifts), before, after: crewMetres(this.data.crew) };
  }

  /** Challenge friends with a lift I already have, before training here even once. It does not count as a day. */
  dareKnown(id) {
    const lifts = [{ id, sets: [this.gym.known[id]] }];
    this.#updateMe({ gym: packWorkout({ name: `${EXERCISES[id].name} challenge`, minutes: 0, lifts, dare: 0 }), last: 'gym' });
  }

  /** Choose which lift friends are invited to beat. -1 for none. */
  setDare(index) {
    const { log } = this.gym;
    this.#updateMe({ gym: packWorkout({ ...log.at(-1), dare: index }) });
  }

  // ---------- keeping your data ----------

  /** Everything on this phone except recorded routes, as text for a file you keep. */
  backup() { return JSON.stringify({ app: 'baton', version: 1, data: { ...this.data, dayOffset: 0 } }); }

  /** Put a backup file back. Returns false if it is not one of ours. */
  restore(text) {
    try {
      const { app, data } = JSON.parse(text);
      if (app !== 'baton' || !data?.me?.id || !data.crew?.members?.[data.me.id]) return false;
      // Check it the way a link is checked, before anything on this phone is replaced.
      const { plan, log = [], live, known = {} } = data.gym ?? {};
      const sound = decodeBaton(encodeBaton({ crew: data.crew, from: data.me.id })) && STAGES[data.me.stage ?? data.me.level]
        && (!plan || unpackPlan(packPlan(plan))) && log.every((w) => Number.isInteger(w.day) && unpackWorkout(packWorkout(w)))
        && Object.entries(known).every(([id, set]) => KNOWN_LIFTS.includes(id) && set.length === 2 && set.every((n) => n > 0 && n <= 1000))
        && (!live || (live.lifts[live.at] && live.lifts.every((l) => LIFTS[l.id] && Array.isArray(l.done))));
      if (!sound) return false;
      this.save({ ...EMPTY, ...data });
      return true;
    } catch {
      return false;
    }
  }

  nextMove(current) {
    const options = movesFor({ seated: this.data.me.seated, daysMoved: this.daysMoved });
    this.save({ picked: { day: this.today, move: options[(options.indexOf(current) + 1) % options.length] } });
  }
}
