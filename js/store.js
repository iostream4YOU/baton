// Everything Baton remembers lives on this phone. There is no account and no server.

import { newId, newMember, newCrew, mergeMembers, addSet, addRun, crewMetres, lastDay } from './core/crew.js';
import { movesFor } from './core/moves.js';
import { packGhost, unpackGhost, guideGhost } from './core/ghost.js';
import { planSet } from './core/plan.js';
import { packRun } from './core/track.js';
import { saveRun, deleteAllRuns } from './runs.js';

const KEY = 'baton.v1';
const EMPTY = { me: null, crew: null, demo: false, invite: null, picked: null, firsts: {}, latest: {}, dayOffset: 0, sound: true, restDay: null, mapDay: false };
const DAY_MS = 86_400_000;

/** `friendView` plays the friend in a throwaway session, so one phone can show both sides. */
export class Store {
  constructor({ friendView = false } = {}) {
    this.friendView = friendView;
    this.storage = friendView ? sessionStorage : localStorage;
    this.data = { ...EMPTY, ...this.#read(this.storage) };
    if (friendView) this.data.dayOffset = this.#read(localStorage)?.dayOffset ?? 0;
  }

  #read(storage) {
    try { return JSON.parse(storage.getItem(KEY)); } catch { return null; }
  }

  save(changes = {}) {
    Object.assign(this.data, changes);
    try { this.storage.setItem(KEY, JSON.stringify(this.data)); } catch { /* private mode: keep going in memory */ }
  }

  reset() { if (!this.friendView) deleteAllRuns(); this.storage.removeItem(KEY); this.data = { ...EMPTY }; }

  /** Local calendar day as a whole number. dayOffset is the demo "skip a day" control. */
  get today() {
    const now = new Date();
    return Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / DAY_MS) + this.data.dayOffset;
  }

  get me() { return this.data.crew?.members[this.data.me?.id]; }
  get friends() { return this.data.crew ? Object.values(this.data.crew.members).filter((m) => m.id !== this.data.me.id) : []; }
  get movedToday() { return Boolean(this.me?.days[this.today]); }

  get daysMoved() { return Object.keys(this.me?.days ?? {}).length; }

  signUp({ name, level, seated = false, goal = 'habit' }) {
    const id = newId();
    const member = newMember(id, name);
    this.save({ me: { id, level, seated, goal }, crew: newCrew(member) });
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
    const ghost = crew.members[from].ghost;
    this.save({
      // My own record always comes from this phone, whatever the link says about me.
      crew: { id: crew.id, members: { ...mergeMembers(crew.members, mine), [this.me.id]: this.me } },
      invite: from === this.data.me.id ? this.data.invite : { from, note, move: ghost?.[0] ?? null, day: this.today },
      demo,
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

  nextMove(current) {
    const options = movesFor({ seated: this.data.me.seated, daysMoved: this.daysMoved });
    this.save({ picked: { day: this.today, move: options[(options.indexOf(current) + 1) % options.length] } });
  }
}
