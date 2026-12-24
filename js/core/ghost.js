// A ghost is a friend's movement without any video of them.
//   loop  - 8 poses covering one average rep (starts and ends at rest)
//   beats - the moment each rep was completed, in seconds from "go"
//   dur   - how long one rep takes, in seconds
// Packed for a share link it is about 300 characters.

import { MOVES, mirrorPose } from './moves.js';

export const FRAMES = 8;
const X = { min: -2.4, max: 2.4 };
const Y = { min: -0.6, max: 4.6 };
const MAX_BEATS = 60;

const mix = (a, b, t) => a + (b - a) * t;
export const mixPose = (a, b, t) => a.map((p, i) => [mix(p[0], b[i][0], t), mix(p[1], b[i][1], t)]);

/** The textbook loop for a move: rest, full range, rest. */
export function idealLoop(moveId) {
  return Array.from({ length: FRAMES }, (_, i) => MOVES[moveId].ideal((1 - Math.cos((2 * Math.PI * i) / FRAMES)) / 2));
}

/** Pose at `phase` (0..1) of a loop. The loop wraps, so phase 1 is rest again. */
export function poseAt(loop, phase) {
  const f = Math.max(0, Math.min(0.99999, phase)) * loop.length;
  const i = Math.floor(f);
  const t = f - i;
  return mixPose(loop[i], loop[(i + 1) % loop.length], t * t * (3 - 2 * t) * 0.35 + t * 0.65);
}

/** Pose for a given rep number. Moves that alternate legs flip on every second rep. */
export function repPose(ghost, repIndex, phase) {
  const pose = poseAt(ghost.loop, phase);
  return MOVES[ghost.move].alternates && repIndex % 2 ? mirrorPose(pose) : pose;
}

/** Resample raw {t, pose} samples of one rep into FRAMES evenly spaced poses. */
export function resample(samples) {
  const start = samples[0].t;
  const span = samples.at(-1).t - start || 1;
  let k = 0;
  return Array.from({ length: FRAMES }, (_, i) => {
    const t = start + (span * i) / FRAMES;
    while (k < samples.length - 2 && samples[k + 1].t < t) k++;
    const [a, b] = [samples[k], samples[k + 1] ?? samples[k]];
    return mixPose(a.pose, b.pose, b.t === a.t ? 0 : Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))));
  });
}

export const averageLoops = (loops) =>
  loops[0].map((pose, f) => pose.map((_, j) => [0, 1].map((axis) => loops.reduce((sum, l) => sum + l[f][j][axis], 0) / loops.length)));

// ---------- packing ----------

const toB64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const quant = (v, { min, max }) => Math.round(Math.max(0, Math.min(1, (v - min) / (max - min))) * 255);
const unquant = (b, { min, max }) => min + (b / 255) * (max - min);

/** Ghost -> compact array [move, tapped, loop, timing] that survives JSON and a URL. */
export function packGhost(ghost) {
  const beats = ghost.beats.slice(0, MAX_BEATS);
  const gaps = beats.map((b, i) => Math.max(1, Math.min(255, Math.round((b - (beats[i - 1] ?? 0)) * 10))));
  const timing = toB64([Math.max(3, Math.min(255, Math.round(ghost.dur * 10))), ...gaps]);
  // Tap-mode ghosts use the textbook loop, so there is no body data to send.
  const loop = ghost.tapped ? '' : toB64(ghost.loop.flat().flatMap(([x, y]) => [quant(x, X), quant(y, Y)]));
  return [ghost.move, ghost.tapped ? 1 : 0, loop, timing];
}

/** Compact array -> ghost, or null if a link was edited or damaged. */
export function unpackGhost(packed) {
  try {
    const [move, tapped, loopText, timingText] = packed;
    if (!Object.hasOwn(MOVES, move)) return null;
    const [dur, ...gaps] = fromB64(timingText);
    if (!dur || !gaps.length || gaps.length > MAX_BEATS) return null;
    let t = 0;
    const beats = gaps.map((g) => (t += g / 10));
    if (tapped) return { move, tapped: true, loop: idealLoop(move), beats, dur: dur / 10 };
    const bytes = fromB64(loopText);
    if (bytes.length !== FRAMES * 13 * 2) return null;
    const loop = Array.from({ length: FRAMES }, (_, f) =>
      Array.from({ length: 13 }, (_, j) => {
        const at = (f * 13 + j) * 2;
        return [unquant(bytes[at], X), unquant(bytes[at + 1], Y)];
      }));
    return { move, tapped: false, loop, beats, dur: dur / 10 };
  } catch {
    return null;
  }
}

/** A steady textbook ghost, for the guide figure when no friend is here yet. */
export function guideGhost(move, reps = 10, gap = 2.4) {
  return { move, tapped: true, loop: idealLoop(move), dur: 1.7, beats: Array.from({ length: reps }, (_, i) => 1.9 + i * gap) };
}

// ---------- playback ----------

/**
 * Plays a ghost next to you. It opens with your friend's real rhythm, then after
 * two of your reps it eases towards your pace, so nobody has to rush to keep up.
 */
export class GhostPlayer {
  constructor(ghost) {
    this.ghost = ghost;
    this.gaps = ghost.beats.map((b, i) => b - (ghost.beats[i - 1] ?? 0));
    this.rep = 0;            // reps completed so far
    this.nextBeat = this.gaps[0];
    this.userBeats = [];
    this.lastBeat = -Infinity;
  }

  /** Tell the ghost you just completed a rep at time t. */
  onUserRep(t) {
    this.userBeats.push(t);
    if (this.userBeats.length < 2) return;
    const recent = this.userBeats.slice(-4);
    this.userGap = Math.max(1, (recent.at(-1) - recent[0]) / (recent.length - 1));
    // Aim for the beat closest to your next one, moving at most part of the way each rep.
    const target = t + this.userGap;
    if (this.nextBeat - t > 0.35) this.nextBeat += (target - this.nextBeat) * 0.7;
  }

  /** Stand ready until cued. */
  wait() { this.nextBeat = Infinity; }
  /** Do one rep right now, landing after this many seconds. */
  cue(seconds) { this.lastBeat = this.now ?? 0; this.nextBeat = this.lastBeat + seconds; }

  /** Advance to time t. Returns the pose plus whether a rep landed on this tick. */
  tick(t) {
    this.now = t;
    let beat = false;
    if (t >= this.nextBeat) {
      beat = true;
      this.lastBeat = this.nextBeat;
      this.rep++;
      const own = this.gaps[1 + ((this.rep - 1) % Math.max(1, this.gaps.length - 1))] ?? this.gaps[0];
      this.nextBeat += this.userGap ? own * 0.2 + this.userGap * 0.8 : own;
    }
    const gap = this.nextBeat - Math.max(0, this.lastBeat);
    const dur = Math.min(this.ghost.dur, gap * 0.95);
    const phase = 1 - (this.nextBeat - t) / dur;
    return { pose: phase <= 0 ? this.ghost.loop[0] : repPose(this.ghost, this.rep, phase), beat };
  }
}
