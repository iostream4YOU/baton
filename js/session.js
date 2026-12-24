// Runs one set from "step into view" to the last rep, by camera or by tapping.
// It connects the camera, the rep counter, the ghosts on stage and the sound.

import { RepCounter, TapCounter, BodySpace } from './core/reps.js';
import { MOVES } from './core/moves.js';
import { Camera } from './camera.js';
import { sound } from './sound.js';

const SYNC_WINDOW_S = 0.6; // generous on purpose: harmony should feel likely, not like a test
const LOST_AFTER_S = 1.5;
const CUE_S = 2.5;
const STUCK_AFTER_MS = 15_000;
const ASK_AGAIN_MS = 9000;

export class Session {
  /**
   * @param show { word(text), count(n), cue(text), started() } updates the text over the stage
   * @param onDone({ ghost, range, reps, synced, matches }) called once, when the set ends
   */
  constructor({ stage, moveId, target, video, show, onDone, onCameraError }) {
    Object.assign(this, { stage, moveId, target, show, onDone, onCameraError });
    this.phase = 'waiting'; // waiting -> counting down -> going -> over
    this.synced = 0;
    this.matches = []; // how often each ghost landed together with you
    this.timers = [];
    if (video) this.camera = new Camera(video);
    else this.counter = new TapCounter(moveId);
  }

  // ---------- start ----------

  async start() {
    this.#keepScreenOn();
    if (!this.camera) return this.#countDown();
    sound.prepare('back', 'seen', 'last', 'done', 'count-5', 'count-10');
    this.show.word('Getting your camera ready');
    this.show.cue('The first time can take a moment');
    try {
      await this.camera.start();
    } catch (error) {
      console.warn('Camera or model unavailable:', error);
      if (this.phase !== 'over') this.onCameraError(error);
      return;
    }
    if (this.phase === 'over') return;
    this.body = new BodySpace();
    this.show.word('Step back until you see yourself');
    this.show.cue('');
    this.waitingSince = performance.now();
    this.#watch();
  }

  #countDown() {
    this.phase = 'countdown';
    ['3', '2', '1', 'Go'].forEach((text, i) => this.#later(i * 800, () => {
      this.show.word(text);
      sound.count(text === 'Go');
      if (text === 'Go') this.#go();
    }));
  }

  #go() {
    if (this.camera) this.counter = new RepCounter(this.moveId, this.body.rest);
    this.phase = 'going';
    this.startedAt = performance.now();
    this.stage.start();
    this.show.started();
    this.show.count(0);
    this.show.cue(MOVES[this.moveId].how);
    this.#later(4000, () => this.count === 0 && this.show.cue(''));
  }

  get time() { return (performance.now() - this.startedAt) / 1000; }
  get count() { return this.counter?.count ?? 0; }
  /** The set is complete. Nothing after this counts, however fast you are. */
  get full() { return this.count >= this.target; }

  // ---------- camera ----------

  #watch() {
    this.frame = requestAnimationFrame(() => this.#watch());
    let seen;
    try { seen = this.camera.read(); } catch (error) { cancelAnimationFrame(this.frame); this.onCameraError(error); return; }
    if (seen === undefined) return;
    const reading = seen && this.body.read(seen.landmarks, seen.aspect);
    const visible = reading && reading.upper && (reading.legs || MOVES[this.moveId].seated);
    const now = performance.now() / 1000;
    if (visible) this.lastSeen = now;
    this.stage.setPose(reading?.upper ? reading.pose : null);

    if (this.phase === 'waiting') this.#settle(reading, visible);
    if (this.phase !== 'going') return;
    if (!visible) {
      if (now - this.lastSeen > LOST_AFTER_S) this.#cue('Step back so I can see you');
      return;
    }
    if (this.full) return;
    const { level, rep, cue } = this.counter.update(reading.pose, this.time);
    this.stage.setLevel(level);
    if (rep) this.#rep();
    if (cue) this.#cue(cue);
  }

  /** Hold still for a moment: that pose becomes your personal starting point. */
  #settle(reading, visible) {
    if (!visible) {
      this.body.unsettle();
      this.show.word(reading?.upper ? 'A little further back' : 'Step back until you see yourself');
      const stuck = performance.now() - this.waitingSince > STUCK_AFTER_MS;
      if (reading?.upper && performance.now() - (this.askedAt ?? -Infinity) > ASK_AGAIN_MS) { this.askedAt = performance.now(); sound.say('back'); }
      this.show.cue(stuck ? 'Not working? Go back and tap instead' : reading?.upper ? 'I need to see your feet' : '');
      return;
    }
    this.show.word('There you are. Stand still');
    if (!this.greeted) { this.greeted = true; sound.say('seen'); }
    this.show.cue('');
    if (this.body.settle(reading) >= 1) this.#countDown();
  }

  // ---------- tapping ----------

  tap() {
    if (this.phase !== 'going' || this.full || this.camera || !this.counter.tap(this.time)) return;
    navigator.vibrate?.(12);
    this.stage.tapRep(this.moveId);
    this.#rep();
  }

  // ---------- reps and harmony ----------

  #rep() {
    const t = this.time;
    const beat = this.ghostBeat;
    const sync = beat !== undefined && t - beat.t < SYNC_WINDOW_S;
    this.ghostBeat = undefined;
    this.openRep = sync ? undefined : t; // not matched yet: a ghost may still land in a moment
    sound.rep(this.count);
    this.stage.userRep({ t, sync });
    if (sync) this.#harmony(beat.index);
    this.show.count(this.count);
    if (this.camera) this.#coach();
    if (this.full) this.#later(900, () => this.finish());
  }

  /** Spoken only with the camera, when the phone is too far away to read. */
  #coach() {
    const { count, target } = this;
    if (count === target - 1 && target > 3) sound.say('last');
    else if (count % 5 === 0 && count < target && count <= 40) sound.say(`count-${count}`);
  }

  /** The stage calls this whenever a ghost completes a rep. */
  onGhostBeat(index, t) {
    if (this.phase !== 'going') return;
    sound.ghost(this.count + 1);
    if (this.openRep !== undefined && t - this.openRep < SYNC_WINDOW_S) {
      this.openRep = undefined;
      this.stage.syncNow(t);
      this.#harmony(index);
    } else if (!this.ghostBeat || t - this.ghostBeat.t > SYNC_WINDOW_S || index < this.ghostBeat.index) {
      this.ghostBeat = { index, t }; // when several land at once, the first in line is the friend who invited you
    }
  }

  #harmony(index) {
    this.synced++;
    this.matches[index] = (this.matches[index] ?? 0) + 1;
    sound.sync(this.count);
    this.#cue(this.synced > 1 ? `In sync, ${this.synced} times` : 'In sync');
  }

  #cue(text) {
    this.show.cue(text);
    clearTimeout(this.cueTimer);
    this.cueTimer = this.#later(CUE_S * 1000, () => this.show.cue(''));
  }

  // ---------- end ----------

  /** The person pressed the button under the stage. Returns false only if there is no set to keep. */
  end() {
    if (this.phase === 'going') this.finish();
    return this.phase === 'over'; // finished sets are saved a moment later, so never leave before that
  }

  finish() {
    if (this.phase === 'over') return;
    const { count, synced, matches } = this;
    const ghost = this.counter?.toGhost();
    const range = this.counter?.range ?? null;
    this.phase = 'over';
    if (!ghost) { this.destroy(); this.onDone({ reps: 0 }); return; }
    this.stage.finish();
    this.show.cue('');
    this.show.word('Lovely.');
    sound.finish();
    if (this.camera) this.#later(500, () => sound.say('done'));
    this.#later(this.camera ? 2400 : 1500, () => this.onDone({ ghost, range, reps: count, synced, matches }));
  }

  destroy() {
    this.phase = 'over';
    cancelAnimationFrame(this.frame);
    this.timers.forEach(clearTimeout);
    this.camera?.stop();
    this.wakeLock?.release().catch(() => {});
  }

  #later(ms, fn) {
    const id = setTimeout(fn, ms);
    this.timers.push(id);
    return id;
  }

  async #keepScreenOn() {
    try { this.wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* not supported: fine */ }
    if (this.phase === 'over') this.wakeLock?.release().catch(() => {});
  }
}
