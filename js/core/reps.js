// Turns a stream of body poses into counted reps, one friendly cue, and a ghost.

import { MOVES, STANDING, J, mirrorPose } from './moves.js';
import { resample, averageLoops, idealLoop } from './ghost.js';

const FULL = 0.65;       // reach this much of the range and the rep is on
const REST = 0.3;        // drop back under this and it counts
const ALMOST = 0.42;     // a try that got this far earns a hint, never a "wrong"
const MIN_REP_S = 0.4;   // faster than this is camera jitter
const TOO_FAST_S = 0.8;

export class RepCounter {
  /** @param rest this person's own resting pose, measured before the set starts */
  constructor(moveId, rest = STANDING) {
    this.move = MOVES[moveId];
    this.moveId = moveId;
    this.rest = rest;
    this.level = 0;        // smoothed signal, 0..1
    this.peak = 0;
    this.active = false;   // inside a rep
    this.samples = [];
    this.loops = [];
    this.durations = [];
    this.beats = [];
    this.peaks = [];
  }

  get count() { return this.beats.length; }

  /** Feed one pose at time t (seconds). Returns { level, rep, cue }. */
  update(pose, t) {
    this.level += (this.move.signal(pose, this.rest) - this.level) * 0.5;
    let rep = false;
    let cue = null;

    if (!this.active && this.level > REST) {
      this.active = true;
      this.start = t;
      this.peak = 0;
      this.samples = [];
    }
    if (this.active) {
      this.samples.push({ t, pose });
      if (this.level >= this.peak) { this.peak = this.level; this.peakPose = pose; }
      if (this.level < REST) {
        this.active = false;
        const took = t - this.start;
        if (this.peak >= FULL && took >= MIN_REP_S) {
          rep = true;
          this.#saveRep(t, took);
          cue = took < TOO_FAST_S ? 'Slow is good. Take your time' : null;
        } else if (this.peak >= ALMOST && took >= MIN_REP_S) {
          cue = this.move.deeper;
        }
      }
    }
    return { level: this.level, rep, cue };
  }

  #saveRep(t, took) {
    this.beats.push(t);
    this.peaks.push(this.peak);
    this.durations.push(took);
    const flip = this.move.isMirrored?.(this.peakPose);
    this.loops.push(resample(this.samples.map((s) => (flip ? { t: s.t, pose: mirrorPose(s.pose) } : s))));
  }

  /** The finished ghost: the average of every counted rep. Null if there were none. */
  toGhost() {
    if (!this.count) return null;
    const loop = averageLoops(this.loops);
    loop[0] = this.rest;
    const sorted = [...this.durations].sort((a, b) => a - b);
    return { move: this.moveId, tapped: false, loop, beats: this.beats, dur: sorted[sorted.length >> 1] * 1.25 };
  }

  /** Average share of the full range, 0..100. Used to show quiet progress over time. */
  get range() {
    return this.count ? Math.round((this.peaks.reduce((a, b) => a + b, 0) / this.count) * 100) : 0;
  }
}

/** No camera? One tap = one rep. Your real rhythm still becomes a ghost. */
export class TapCounter {
  constructor(moveId) {
    this.moveId = moveId;
    this.beats = [];
  }

  get count() { return this.beats.length; }

  tap(t) {
    if (t - (this.beats.at(-1) ?? -1) < 0.45) return false;
    this.beats.push(t);
    return true;
  }

  toGhost() {
    if (!this.count) return null;
    return { move: this.moveId, tapped: true, loop: idealLoop(this.moveId), beats: this.beats, dur: 1.4 };
  }
}

/**
 * Maps camera landmarks to body units, so tall or short, near or far, everyone
 * becomes the same size. That is what makes one person's ghost fit next to another.
 */
export class BodySpace {
  static LANDMARKS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

  constructor() { this.settled = []; }

  /** @param landmarks 33 MediaPipe points (0..1) @param aspect video width / height */
  read(landmarks, aspect) {
    const seen = BodySpace.LANDMARKS.map((i) => landmarks[i].visibility ?? 1);
    const raw = BodySpace.LANDMARKS.map((i) => [(1 - landmarks[i].x) * aspect, 1 - landmarks[i].y]);
    const middle = (a, b) => [(raw[a][0] + raw[b][0]) / 2, (raw[a][1] + raw[b][1]) / 2];
    const upper = Math.min(...[J.lSho, J.rSho, J.lElb, J.rElb, J.lHip, J.rHip].map((j) => seen[j])) > 0.5;
    const legs = Math.min(...[J.lKne, J.rKne, J.lAnk, J.rAnk].map((j) => seen[j])) > 0.5;
    const hip = middle(J.lHip, J.rHip);
    const sho = middle(J.lSho, J.rSho);

    const scale = this.scale ?? Math.max(0.02, Math.hypot(sho[0] - hip[0], sho[1] - hip[1]));
    const floor = middle(J.lAnk, J.rAnk);
    const origin = this.origin ?? (legs ? [floor[0], floor[1] - 0.05 * scale] : [hip[0], hip[1] - 1.7 * scale]);

    const pose = raw.map(([x, y]) => [(x - origin[0]) / scale, (y - origin[1]) / scale]);
    if (!legs) {
      // Legs out of frame (or seated): keep the figure whole with standing legs under the hips.
      const dx = (pose[J.lHip][0] + pose[J.rHip][0]) / 2;
      for (const j of [J.lKne, J.rKne, J.lAnk, J.rAnk]) pose[j] = [STANDING[j][0] + dx, STANDING[j][1]];
    }
    return { pose, upper, legs, scale, origin };
  }

  /** Collect still frames before the set. Returns 0..1; at 1 the resting pose is locked in. */
  settle(reading, framesNeeded = 20) {
    this.settled.push(reading);
    if (this.settled.length < framesNeeded) return this.settled.length / framesNeeded;
    const avg = (pick) => this.settled.reduce((sum, r) => sum + pick(r), 0) / this.settled.length;
    this.scale = avg((r) => r.scale);
    this.origin = [avg((r) => r.origin[0]), avg((r) => r.origin[1])];
    this.rest = reading.pose.map((_, j) => [avg((r) => r.pose[j][0]), avg((r) => r.pose[j][1])]);
    return 1;
  }

  unsettle() { this.settled = []; }
}
