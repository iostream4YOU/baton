// The little person on the map. Seen from behind when the camera follows, from the side when you turn the map.

import { MOVES, STANDING, mirrorPose } from '../core/moves.js';
import { mixPose } from '../core/ghost.js';
import { turn } from '../core/geo.js';
import { drawFigure, glow, idle, lime, white } from '../stage/figure.js';

const [WIDTH, HEIGHT] = [96, 112];

/** One stride: left knee up, then right, with a small bounce. effort 0 stands still, 1 runs. */
function stride(time, effort, view) {
  if (effort < 0.05) return idle(STANDING, time);
  const cycle = (time * (1.1 + effort * 0.55)) % 1;
  const half = cycle < 0.5 ? cycle * 2 : cycle * 2 - 1;
  const lift = Math.sin(half * Math.PI) * (0.45 + effort * 0.5);
  let pose = view === 'side' ? MOVES.knee.side(lift) : MOVES.knee.ideal(lift);
  if (view === 'side') {
    // Lean into the run. The far and near legs swap on every step.
    if (cycle >= 0.5) pose = pose.map((_, i) => pose[i === 0 ? 0 : i % 2 ? i + 1 : i - 1]);
    pose = pose.map(([x, y]) => [x + y * 0.09 * effort, y]);
  } else if (cycle >= 0.5) {
    pose = mirrorPose(pose);
  }
  return mixPose(idle(STANDING, time), pose, Math.min(1, effort * 4)).map(([x, y]) => [x, y + Math.sin(half * Math.PI) * 0.12 * effort]);
}

export class Runner {
  constructor(kind, label) {
    this.kind = kind;
    this.effort = 0;
    this.heading = 0;
    this.element = document.createElement('div');
    this.element.className = `runner ${kind}`;
    const ratio = Math.min(2, devicePixelRatio);
    this.canvas = Object.assign(document.createElement('canvas'), { width: WIDTH * ratio, height: HEIGHT * ratio });
    this.element.append(this.canvas);
    if (label) this.element.append(Object.assign(document.createElement('span'), { textContent: label }));
    this.ctx = this.canvas.getContext('2d');
    this.ctx.scale(ratio, ratio);
    this.trail = {};
  }

  /** @param speed m/s @param mapBearing which way the camera looks */
  draw(time, dt, speed, mapBearing) {
    this.effort += (Math.min(1, speed / 2.6) - this.effort) * Math.min(1, dt * 4);
    const angle = turn(mapBearing, this.heading);
    const side = Math.abs(angle) > 50 && Math.abs(angle) < 130;
    let pose = stride(time, this.effort, side ? 'side' : 'back');
    if (side && angle < 0) pose = mirrorPose(pose);
    const { ctx } = this;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const floor = HEIGHT - 12;
    glow(ctx, WIDTH / 2, floor, 34, 9, this.kind === 'you' ? lime : white, 0.55);
    this.trail.age = (this.trail.age || 0) + dt;
    drawFigure(ctx, pose, { x: WIDTH / 2, y: floor, unit: 25, kind: this.kind, trail: this.kind === 'ghost' ? this.trail : undefined });
  }
}
