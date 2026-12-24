// Runs one outdoor recording: GPS in, clean track out, with a friend's pace ghost, voice cues and a safety copy.

import { Track, WORST_ACCURACY, PaceGhost, pointAtDistance } from './core/track.js';
import { bearing, project } from './core/geo.js';
import { keepLive } from './runs.js';
import { sound } from './sound.js';
import { LAST_KM, paceLine } from './voice-lines.js';

const SAVE_EVERY_MS = 8000;
/** Easy intervals for people who cannot run far yet, in seconds. */
const INTERVALS = [{ name: 'Walk', clip: 'walk', seconds: 90 }, { name: 'Easy run', clip: 'run', seconds: 60 }];

export class RunSession {
  /**
   * @param source Gps or DemoGps
   * @param on { fix(fix), update(stats) }
   */
  constructor({ source, on }) {
    Object.assign(this, { source, on });
    this.track = new Track();
    this.phase = 'ready'; // ready -> going <-> paused -> over
    this.shown = 0;
  }

  /** @param kind 'walk', 'mix' or 'run' @param friend { name, run } to go beside, or null */
  setup({ kind, friend }) {
    this.kind = kind;
    this.ghost = friend && new PaceGhost(friend.run);
  }

  /** Start listening. Recording begins later, with go(). */
  locate(onError) {
    this.source.start((fix) => this.#fix(fix), onError);
  }

  go() {
    this.phase = 'going';
    this.startedAt = Date.now();
    this.source.go?.();
    sound.prepare('pause', 'resume', 'walk', 'run', 'finish', 'km-1');
    sound.say(this.kind === 'mix' ? 'walk' : 'start');
    if (this.lastFix) this.track.add({ ...this.lastFix, time: this.source.now() - 1 });
    this.#keepScreenOn();
    this.wake = () => { if (!document.hidden) this.#keepScreenOn(); else this.#keepSafe(); };
    document.addEventListener('visibilitychange', this.wake);
    this.timer = setInterval(() => this.#update(), 250);
    if (this.kind === 'mix') this.#interval(0);
  }

  pause() { this.phase = 'paused'; this.track.pause(); this.source.hold?.(); this.#update(); sound.say('pause'); }
  resume() { this.phase = 'going'; this.track.resume(); this.source.go?.(); sound.say('resume'); }

  /** Stop and hand over the track. The safety copy stays until the caller has saved it. */
  finish() {
    this.track.settle();
    this.stop();
    if (this.track.distance >= 50) sound.say('finish');
    return this.track;
  }

  /** Too imprecise to measure a run with. The tracker ignores these until a better one comes. */
  get vague() { return !(this.lastFix?.accuracy <= WORST_ACCURACY); }
  /** No fix at all for a while. Phones may also go quiet when you stand still, so do not hurry to say it. */
  get lost() { return performance.now() - (this.lastFixAt ?? 0) > 30_000; }

  stop() {
    this.phase = 'over';
    this.source.stop();
    clearInterval(this.timer);
    if (this.wake) document.removeEventListener('visibilitychange', this.wake);
    this.wakeLock?.release().catch(() => {});
  }

  #fix(fix) {
    this.lastFix = fix;
    this.lastFixAt = performance.now();
    if (this.phase === 'going') {
      const kilometres = this.track.splits.length;
      this.track.add(fix);
      if (this.track.splits.length > kilometres) this.#sayKilometre();
    }
    this.on.fix(fix);
  }

  #update() {
    const { track } = this;
    const now = this.source.now();
    const speed = track.speedNow(now);
    // Fixes arrive every few seconds. Let the clock tick smoothly in between, and wait when we stand still.
    const since = speed && track.lastTime ? Math.min(6, now / 1000 - track.lastTime) : 0;
    if (this.phase === 'going') this.shown = Math.max(this.shown, track.moving + since);
    const ghost = this.ghost?.tick(this.shown, track.distance);
    if (this.kind === 'mix' && this.phase === 'going') this.#interval(this.shown);
    this.on.update({
      metres: track.distance, seconds: this.shown, speed, average: track.moving ? track.distance / track.moving : 0,
      standing: this.phase === 'going' && !speed && track.distance > 10, ghost, interval: this.current,
    });
    if (now - (this.saved ?? 0) > SAVE_EVERY_MS) { this.saved = now; this.#keepSafe(); }
  }

  /** A copy on the phone in case Baton closes. A demo is not worth rescuing. */
  #keepSafe() { if (this.phase !== 'over' && !this.source.isDemo) keepLive(this.track, this.startedAt); }

  /** Where the ghost stands on the map: on your own line when behind you, straight ahead when in front. */
  ghostPlace({ distance, ahead }) {
    const { points, heading } = this.track;
    const last = points.at(-1);
    if (!last) return null;
    if (ahead > 0) return { ...project(last, heading ?? 0, Math.max(6, ahead)), heading };
    const spot = pointAtDistance(points, distance);
    const next = pointAtDistance(points, distance + 8);
    return { ...spot, heading: next.lat === spot.lat && next.lon === spot.lon ? heading : bearing(spot, next) };
  }

  #interval(seconds) {
    const round = INTERVALS.reduce((sum, i) => sum + i.seconds, 0);
    let left = seconds % round;
    const step = INTERVALS.find((i) => { if (left < i.seconds) return true; left -= i.seconds; return false; });
    if (this.current?.name !== step.name) { sound.count(true); if (seconds > 0) sound.say(step.clip); }
    this.current = { name: step.name, left: step.seconds - left };
  }

  #sayKilometre() {
    const { splits } = this.track;
    sound.finish();
    if (splits.length <= LAST_KM) sound.say(`km-${splits.length}`, ...paceLine(splits.at(-1)));
    sound.prepare(`km-${splits.length + 1}`);
  }

  async #keepScreenOn() {
    try {
      const lock = await navigator.wakeLock?.request('screen');
      if (this.phase === 'over') lock?.release(); else this.wakeLock = lock; // the run may have ended while we waited
    } catch { /* not supported: the page says so */ }
  }
}
