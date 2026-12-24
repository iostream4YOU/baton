// Turns raw GPS fixes into a clean run: route, distance, pace, splits and climb.
// Phone GPS wanders by several metres even when you stand still, so most of this is about not trusting it.

import { metresBetween, bearing } from './geo.js';

export const WORST_ACCURACY = 40;  // metres. Vaguer fixes than this are ignored
const MAX_SPEED = 9;        // m/s. Faster than a recreational sprint is a GPS jump, or a bus
const SLOWEST = 0.5;        // m/s. Slower than this is standing, so the clock pauses by itself
const GAP_S = 25;           // no fixes for this long: the phone was asleep or in a tunnel
const DRIFT = 1.6;          // m/s. How quickly we let the smoothed position follow new fixes
const STANDING_S = 10;      // no clear movement for this long: we are standing
const PACE_WINDOW_S = 20;

export class Track {
  constructor() {
    this.points = [];      // { lat, lon, t, d, v, gap } t = moving seconds, d = metres so far, v = m/s
    this.splits = [];      // moving seconds taken by each full kilometre
    this.distance = 0;
    this.moving = 0;
    this.climb = 0;
    this.estimated = 0;    // metres bridged across signal gaps
    this.paused = false;
    this.suspects = [];    // fixes too far away to believe, waiting for others to agree
  }

  /** @param fix { lat, lon, accuracy, time (ms), speed?, altitude?, altitudeAccuracy? } @returns true if the route grew */
  add(fix) {
    this.accuracy = fix.accuracy;
    if (this.paused || !(fix.accuracy <= WORST_ACCURACY)) return false;
    const time = fix.time / 1000;
    if (this.filter && time <= this.filter.time) return false;
    if (this.#isJump(fix, time)) return this.#suspect(fix, time);
    this.suspects = [];
    this.filter = this.#smooth(fix, time); // only believable fixes ever touch the smoothed position
    const position = { lat: this.filter.lat, lon: this.filter.lon };

    const last = this.points.at(-1);
    if (!last || this.resumed) {
      // First fix, or the first after a pause: start here without counting the distance in between.
      this.#restart(position, time, Boolean(last));
      this.#climbTo(fix);
      return true;
    }
    const step = metresBetween(last, position);
    const seconds = time - this.lastTime;
    // Wait until we have clearly moved. A vaguer signal needs a bigger step to be believed,
    // and so does setting off again after standing still, which is when GPS wanders most.
    const standing = seconds > STANDING_S || (Number.isFinite(fix.speed) && fix.speed < 0.25);
    if (step < Math.max(4, fix.accuracy * (standing ? 1.6 : 0.8))) return false;
    if (step / seconds > MAX_SPEED) { this.#restart(position, time, true); return true; } // in a vehicle: follow, but do not count
    this.#advance(position, step, seconds);
    this.lastTime = time;
    this.#climbTo(fix);
    return true;
  }

  /** Count the last few metres that were still waiting for a clear step. Called on pause and finish. */
  settle() {
    const last = this.points.at(-1);
    if (!last || !this.filter || this.paused || this.resumed) return;
    const step = metresBetween(last, this.filter);
    const seconds = this.filter.time - this.lastTime;
    if (step < 2 || seconds <= 0 || step / seconds > MAX_SPEED) return;
    this.#advance({ lat: this.filter.lat, lon: this.filter.lon }, step, seconds);
    this.lastTime = this.filter.time;
  }

  pause() { this.settle(); this.paused = true; }
  resume() { this.paused = false; this.resumed = this.points.length > 0; this.filter = null; this.suspects = []; }

  /** Speed right now in m/s, over the last few seconds. 0 when standing. @param time ms, now */
  speedNow(time) {
    const last = this.points.at(-1);
    if (!last || this.paused || time / 1000 - this.lastTime > 9) return 0;
    const from = this.points.findLast((p) => last.t - p.t >= PACE_WINDOW_S || p.gap) ?? this.points[0];
    return last.t > from.t ? (last.d - from.d) / (last.t - from.t) : 0;
  }

  /** Direction of travel, from the last stretch rather than the last jittery step. */
  get heading() {
    const last = this.points.at(-1);
    const from = last && this.points.findLast((p) => last.d - p.d > 9);
    return from ? bearing(from, last) : null;
  }

  /** Distance covered by each of n equal slices of time. Shareable: it holds pace but no places. */
  profile(n = 24) {
    return Array.from({ length: n }, (_, i) => distanceAt(this.points, (this.moving * (i + 1)) / n));
  }

  /** Simple Kalman filter: trust new fixes more when they are precise or when time has passed. */
  #smooth(fix, time) {
    const noise = Math.max(1, fix.accuracy) ** 2;
    const f = this.filter;
    if (!f || time - f.time > GAP_S) return { lat: fix.lat, lon: fix.lon, variance: noise, time };
    const variance = f.variance + (time - f.time) * DRIFT ** 2;
    const trust = variance / (variance + noise);
    return { lat: f.lat + trust * (fix.lat - f.lat), lon: f.lon + trust * (fix.lon - f.lon), variance: variance * (1 - trust), time };
  }

  /** Further away than anyone could have run since the last good fix, even allowing for vague signal. */
  #isJump(fix, time) {
    if (!this.filter || this.resumed) return false;
    return metresBetween(this.filter, fix) > MAX_SPEED * (time - this.filter.time) + 2 * fix.accuracy + 15;
  }

  /** One wild fix is ignored. Four that agree with each other mean we really are over there now. */
  #suspect(fix, time) {
    const before = this.suspects.at(-1);
    if (before && metresBetween(before, fix) > 80) this.suspects = [];
    this.suspects.push(fix);
    if (this.suspects.length < 4) return false;
    this.suspects = [];
    this.filter = { lat: fix.lat, lon: fix.lon, variance: fix.accuracy ** 2, time };
    this.#restart({ lat: fix.lat, lon: fix.lon }, time, true);
    return true;
  }

  #restart(position, time, gap) {
    this.resumed = false;
    this.lastTime = time;
    this.points.push({ ...position, t: this.moving, d: this.distance, v: 0, ...(gap && { gap }) });
  }

  #advance(position, step, seconds) {
    const gap = seconds > GAP_S && step > 60;
    if (gap) this.estimated += step;
    // After standing still, only count the time this step would take at our usual speed.
    const usual = this.moving > 20 ? this.distance / this.moving : 1.3;
    const spent = seconds > STANDING_S ? Math.min(seconds, step / Math.max(SLOWEST, usual)) : Math.min(seconds, step / SLOWEST);
    const before = { d: this.distance, t: this.moving };
    this.distance += step;
    this.moving += spent;
    this.points.push({ ...position, t: this.moving, d: this.distance, v: step / spent, ...(gap && { gap }) });
    while (this.distance >= (this.splits.length + 1) * 1000) {
      const share = ((this.splits.length + 1) * 1000 - before.d) / step;
      const reached = before.t + spent * share;
      this.splits.push(reached - this.splits.reduce((a, b) => a + b, 0));
    }
  }

  /** Count climbs only after 4 clear metres up, because phone altitude wobbles. */
  #climbTo({ altitude, altitudeAccuracy }) {
    if (!Number.isFinite(altitude) || !(altitudeAccuracy <= 15)) return;
    this.hasAltitude = true;
    this.height = this.height === undefined ? altitude : this.height + (altitude - this.height) * 0.2;
    this.low = Math.min(this.low ?? this.height, this.height);
    if (this.height - this.low >= 4) { this.climb += this.height - this.low; this.low = this.height; }
  }
}

/** Metres covered after `t` moving seconds. */
export function distanceAt(points, t) {
  const next = points.findIndex((p) => p.t >= t);
  if (next === 0 || !points.length) return 0;
  if (next < 0) return points.at(-1).d;
  const [a, b] = [points[next - 1], points[next]];
  return a.d + (b.d - a.d) * ((t - a.t) / (b.t - a.t || 1));
}

/** The place on a route after `metres`. */
export function pointAtDistance(points, metres) {
  const next = points.findIndex((p) => p.d >= metres);
  if (next === 0) return points[0];
  if (next < 0) return points.at(-1);
  const [a, b] = [points[next - 1], points[next]];
  const share = (metres - a.d) / (b.d - a.d || 1);
  return { ...b, lat: a.lat + (b.lat - a.lat) * share, lon: a.lon + (b.lon - a.lon) * share, d: metres, t: a.t + (b.t - a.t) * share };
}

// ---------- a friend's run, as a pace ghost ----------

/** Pack a run for a share link: [metres, seconds, profile]. Places are left out on purpose. */
export function packRun({ metres, seconds, profile }) {
  let previous = 0;
  const steps = profile.map((d) => { const step = Math.max(0, Math.round(d - previous)); previous += step; return step.toString(36); });
  return [Math.round(metres), Math.round(seconds), steps.join('.')];
}

export function unpackRun(packed) {
  try {
    const [metres, seconds, text] = packed;
    const steps = text.split('.').map((s) => parseInt(s, 36));
    const sane = [metres, seconds, ...steps].every((n) => Number.isInteger(n) && n >= 0 && n < 1e6);
    if (!sane || !metres || !seconds || steps.length > 60) return null;
    let d = 0;
    return { metres, seconds, profile: steps.map((s) => (d += s)) };
  } catch {
    return null;
  }
}

const WAITS_AHEAD = 35; // metres

/** Runs a friend's pace beside you. If they get far ahead they wait for you, because nobody should feel left behind. */
export class PaceGhost {
  constructor(run) {
    this.points = [{ t: 0, d: 0 }, ...run.profile.map((d, i) => ({ d, t: (run.seconds * (i + 1)) / run.profile.length }))];
    this.waited = 0;
    this.time = 0;
    this.distance = 0;
  }

  /** @param t your moving seconds @param mine your metres @returns { distance, ahead, waiting, finished } */
  tick(t, mine) {
    this.time = Math.max(this.time, t);
    let distance = distanceAt(this.points, this.time - this.waited);
    const waiting = distance > mine + WAITS_AHEAD;
    if (waiting) {
      // Hold their clock still at the furthest point they may be, never moving backwards.
      distance = Math.max(this.distance, mine + WAITS_AHEAD);
      const end = this.points.at(-1);
      const next = this.points.findIndex((p) => p.d >= distance);
      const [a, b] = next > 0 ? [this.points[next - 1], this.points[next]] : [end, end];
      this.waited = this.time - (a.t + (b.t - a.t) * ((distance - a.d) / (b.d - a.d || 1)));
    }
    this.distance = distance;
    return { distance, ahead: distance - mine, waiting, finished: distance >= this.points.at(-1).d };
  }
}

// ---------- words for numbers ----------

export const clock = (seconds) => {
  const s = Math.max(0, Math.floor(seconds));
  const [h, m] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60)];
  const two = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
};
/** Minutes per kilometre, or dashes when too slow to be a pace. */
export const pace = (speed) => (speed > 0.55 ? clock(Math.round(1000 / speed)) : '--');
export const kmh = (speed) => (speed * 3.6).toFixed(1);
