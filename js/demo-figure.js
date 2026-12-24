// A slow, step-by-step demonstration. The figure moves to each step, holds it while you read, then continues.

import { J, mirrorPose } from './core/moves.js';
import { LESSONS, EXERCISES } from './core/lessons.js';
import { drawFigure } from './stage/figure.js';

const MOVE_S = 1.3;
const HOLD_S = 2.2;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export class DemoFigure {
  /** @param onStep(index) called when the figure reaches a new step */
  constructor(canvas, moveId, { onStep = () => {}, view = EXERCISES[moveId].bestView ?? 'front' } = {}) {
    Object.assign(this, { canvas, moveId, onStep, view, step: 0, clock: 0, round: 0, playing: true });
    this.from = LESSONS[moveId].steps[0].p;
    this.p = this.from;
    this.frame = requestAnimationFrame((now) => this.#tick(now));
  }

  /** Jump to one step and stay there until play() is called. */
  hold(step) { this.#enter(step); this.playing = false; }
  play() { this.playing = true; }
  setView(view) { this.view = view; }
  destroy() { cancelAnimationFrame(this.frame); }

  #enter(step) {
    this.from = this.p;
    this.step = step;
    this.clock = 0;
    this.onStep(step);
  }

  #tick(now) {
    const { steps } = LESSONS[this.moveId];
    const dt = Math.min(0.05, (now - (this.last ?? now)) / 1000);
    this.last = now;
    this.clock += dt;
    this.p = this.from + (steps[this.step].p - this.from) * ease(Math.min(1, this.clock / MOVE_S));
    if (this.playing && this.clock > MOVE_S + HOLD_S) {
      if (this.step === steps.length - 1) this.round++;
      this.#enter((this.step + 1) % steps.length);
    }
    this.drawNow();
    this.frame = requestAnimationFrame((t) => this.#tick(t));
  }

  drawNow() {
    const { canvas } = this;
    const ratio = Math.min(2, devicePixelRatio);
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const move = EXERCISES[this.moveId];
    const side = move.side && (this.view === 'side' || !move.ideal);
    let pose = side ? move.side(this.p) : move.ideal(this.p);
    if (move.alternates && !side && this.round % 2) pose = mirrorPose(pose);
    const floor = h - 22;
    ctx.strokeStyle = 'rgb(244 247 242 / 14%)';
    ctx.beginPath();
    ctx.moveTo(w * 0.2, floor);
    ctx.lineTo(w * 0.8, floor);
    ctx.stroke();
    const unit = ((h - 40) / 4.35) * (move.zoom ?? 1);
    const x = w / 2 + (move.shift ?? 0) * unit;
    if (move.prop?.wall) this.#wall(ctx, x + move.prop.wall * unit, floor, unit);
    drawFigure(ctx, pose, { x, y: floor, unit, kind: 'you', tiptoe: move.tiptoe?.(this.p) });
    if (move.prop?.dumbbells) this.#dumbbell(ctx, x + pose[J.rWri][0] * unit, floor - (pose[J.rWri][1] - 0.09) * unit, unit);
  }

  #wall(ctx, x, floor, unit) {
    ctx.fillStyle = 'rgb(164 174 165 / 22%)';
    ctx.fillRect(x, floor - 4.1 * unit, 5, 4.1 * unit);
  }

  /** Seen from the end, so it is a round plate in front of the hand. */
  #dumbbell(ctx, x, y, unit) {
    ctx.beginPath();
    ctx.arc(x, y, 0.2 * unit, 0, Math.PI * 2);
    ctx.fillStyle = '#A4AEA5';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 0.07 * unit, 0, Math.PI * 2);
    ctx.fillStyle = '#050706';
    ctx.fill();
  }
}
