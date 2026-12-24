import { STANDING, J } from '../core/moves.js';
import { GhostPlayer, idealLoop, mixPose, repPose } from '../core/ghost.js';
import {
  animate, drawFigure, surface, clamp, smooth, idle, cheer, extent,
  glow, star, label, font, ink, pine, leaf, card, lime, white, grey,
} from './figure.js';

const clock = () => performance.now() / 1000;
const mix = (a, b, p) => a + (b - a) * p;
const tau = Math.PI * 2;

function line(ctx, x, y, endX, endY, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.stroke();
}

function ellipse(ctx, x, y, radius, colour, width = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * .154, 0, 0, tau);
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.stroke();
}

// A repeatable coastline keeps windows and reflections still on resize.
function skyline(ctx, w, horizon, random) {
  const scale = w / 390;
  ctx.save();
  ctx.translate(0, horizon);
  ctx.scale(scale, scale);
  for (let layer = 0; layer < 2; layer++) {
    for (let x = -3; x < 390;) {
      const width = 4 + random() * 13;
      const coast = Math.abs(x / 195 - 1);
      const h = 2 + (4 + 61 * coast ** 1.7) * (.16 + random() ** 2) * (layer ? .75 : 1);
      ctx.fillStyle = layer ? card : pine + 'B8';
      ctx.fillRect(x, -h, width, h + 1);
      if (h > 23) {
        ctx.fillRect(x + width * .23, -h - 4, width * .54, 5);
        ctx.fillRect(x + width * .5, -h - 10, .8, 8);
        ctx.fillStyle = lime + 'AC';
        ctx.fillRect(x + width * .5, -h - 11, 1, 1);
      }
      for (let y = -h + 3; y < -3; y += 4) {
        if (random() < .5) continue;
        ctx.fillStyle = random() > .66 ? lime + '55' : white + '58';
        ctx.fillRect(x + 2, y, width * .24, 1);
        if (width > 9) ctx.fillRect(x + width * .6, y, 1.8, 1);
      }
      x += width + random() * 1.6;
    }
  }
  // A necklace of lights around the bay, with broken vertical glints.
  for (let x = 0; x < 390; x += 3 + random() * 5) {
    const r = .5 + random() ** 3 * 1.3;
    const colour = random() < .35 ? lime : white;
    glow(ctx, x, 0, 6 * r, 4 * r, colour, .32);
    ctx.fillStyle = colour;
    ctx.fillRect(x, -r, r, r);
    for (let i = 1; i < r * 12; i++) {
      ctx.fillStyle = colour + (i < 4 ? '40' : '1C');
      ctx.fillRect(x - random() * 4, i * 2.5, random() * 6, .7);
    }
  }
  ctx.restore();
}

function road(ctx, w, h, y) {
  const depth = h - y, cx = w / 2;
  const shade = ctx.createLinearGradient(0, y, 0, h);
  shade.addColorStop(0, leaf);
  shade.addColorStop(.52, card);
  shade.addColorStop(1, ink);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(-.5 * w, h);
  ctx.lineTo(1.5 * w, h);
  ctx.fill();
  for (const side of [-1, 1]) {
    const edge = cx + side * w;
    line(ctx, cx, y, edge, h, 7, pine);
    line(ctx, cx, y, edge, h, 1.2, lime + '8C');
    line(ctx, cx, y, cx + side * w * .9, h, 1, grey + '41');
    line(ctx, cx, y, cx + side * w * .28, h, .7, grey + '18');
  }
  glow(ctx, cx, y, w * .4, depth * .23, lime, .11);
}

export function panorama(w, h, horizon, dpr) {
  const ctx = surface(w, h, dpr);
  let seed = 3579;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * .49, horizon, w * 1.13, h * .47, pine, 1);
  glow(ctx, w * .51, horizon, w * .93, h * .18, lime, .21);
  glow(ctx, w * .51, horizon, w * .48, h * .07, lime, .21);
  for (let i = 0; i < 74; i++) {
    const x = random() * w, y = random() * horizon * .96;
    ctx.fillStyle = white + (random() > .65 ? '80' : '38');
    ctx.fillRect(x, y, .003 * w, .003 * w);
  }
  for (const [x, y, r] of [[.08,.21,4],[.91,.31,3],[.16,.61,6],[.82,.69,7],
    [.7,.52,3],[.36,.79,3],[.57,.9,5],[.045,.76,3],[.6,.64,2]]) {
    star(ctx, x*w, y*horizon, r*w/390, y < .6 ? grey : white);
  }
  ctx.fillStyle = ink + '99';
  ctx.fillRect(0, horizon, w, h - horizon);
  for (let i = 0; i < 220; i++) {
    const p = random() ** 2;
    ctx.fillStyle = grey + (i % 4 ? '14' : '2C');
    ctx.fillRect(random()*w, horizon + p * h * .25, (.008 + random() * .08) * w, w/560);
  }
  skyline(ctx, w, horizon, random);
  road(ctx, w, h, horizon + h * .012);
  return ctx.canvas;
}

// Perspective is shared by the paving joints, lane studs and lamps.
export function markers(ctx, w, h, horizon, metres) {
  const y0 = horizon + h * .012;
  for (let i = 19; i >= 0; i--) {
    const z = i * 6 - metres % 6;
    const p = 12 / (18 + z);
    const y = y0 + (h - y0) * p, r = w * p;
    const x = w / 2;
    line(ctx, x-r, y, x+r, y, .45 + p, grey + '1B');
    if ((i + Math.floor(metres / 6)) % 2) continue;
    for (const side of [-1, 1]) {
      const edge = x + side * r, lamp = p * w * .2;
      if (p <= .54) {
        line(ctx, edge, y, edge, y-lamp, 1 + lamp * .105, ink);
        line(ctx, edge, y-lamp, edge, y-lamp * .72, 1 + lamp * .077, lime);
        glow(ctx, edge, y-lamp, lamp*.7, lamp*.7, lime, .36);
      }
      const x1 = x + side * r * .52;
      line(ctx, x1, y, x1 + side * r * p * .1, y + (y-y0)*p*.195, .6 + p*3, lime + '71');
    }
  }
}

function landmark(ctx, w, h, horizon, sign, remaining, side) {
  const p = clamp(1 - remaining / 165);
  const pass = smooth(1 - remaining / 24);
  const x = w * (.5 + side * (.14 * p + .61 * pass));
  const y = h * .34 + 19 + h * .033 * (1 - p) ** 2;
  const scale = .64 + .53 * p + pass * .42;
  ctx.save();
  ctx.globalAlpha = smooth(p * 4);
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.font = `700 12px ${font}`;
  const width = Math.min(146, ctx.measureText(sign.name).width + 38);
  line(ctx, 0, 11, 0, (horizon - y + p*p*h*.2) / scale, 1.5, grey + '73');
  ctx.fillStyle = leaf;
  ctx.strokeStyle = lime + 'AC';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-width/2, -13, width, 26, 7);
  ctx.fill();
  ctx.stroke();
  star(ctx, -width/2 + 14, 0, 6, lime);
  label(ctx, sign.name, 8, 0, width - 30);
  ctx.restore();
}

export function positions(w, h, count, span, bottom) {
  // The first slot belongs to the user. Larger groups form a shallow arc.
  const slots = [
    [[.5, 1, 0]],
    [[.265, 1, 0], [.735, .97, .14]],
    [[.5, 1, 0], [.153, .79, .54], [.847, .79, .54]],
    [[.382, 1, 0], [.111, .75, .56], [.653, .8, .48], [.89, .74, .72]],
  ][count - 1];
  const floor = h - bottom;
  const radius = [.455, .225, .18, .135][count - 1];
  const unit = Math.max(4, Math.min((floor - h * .34 - 21) / 4.6, w * radius / span)); // Safari throws on a negative radius
  return slots.map(([x, size, back]) => ({
    x: w * x, y: floor - back * unit, unit: unit * size,
  }));
}

function footlight(ctx, slot, colour, power, beat) {
  const { x, y, unit } = slot;
  glow(ctx, x, y, unit * (1.25 + power * .46), unit * (.22 + power * .15), colour, .26 + power * .45);
  ellipse(ctx, x, y, unit * (.68 + power * .13), colour + '66');
  if (beat < .64) {
    ctx.save();
    ctx.globalAlpha = .72 * (1 - beat / .64);
    ellipse(ctx, x, y, unit * (.55 + Math.sqrt(beat)), colour, 1.6);
    ctx.restore();
  }
}

function hand(slot, pose, other) {
  const [x, y] = pose[slot.x < other.x ? J.rWri : J.lWri];
  return [slot.x + x * slot.unit, slot.y - y * slot.unit];
}

function baton(ctx, a, b, age, strength, reduced) {
  const [x, y] = a, [endX, endY] = b;
  const cx = (x + endX) / 2, cy = Math.min(y, endY) - (48 + Math.abs(x - endX) * .37) * strength;
  const t = smooth(age / .48);
  const px = mix(mix(x, cx, t), mix(cx, endX, t), t);
  const py = mix(mix(y, cy, t), mix(cy, endY, t), t);
  ctx.save();
  ctx.globalAlpha = smooth(age / .09) * (1 - smooth((age - .42) / .52));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(cx, cy, endX, endY);
  for (const [width, colour] of [[24, lime + '17'], [12, lime + '36'], [5, lime], [1.8, white]]) {
    ctx.lineWidth = width * strength;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  glow(ctx, px, py, 42 * strength, 42 * strength, lime, .84);
  star(ctx, px, py, 15 * strength, white);
  if (!reduced) {
    for (let i = 0; i < 12 * strength; i++) {
      const r = (16 + i % 4 * 15) * Math.sqrt(age);
      star(ctx, px + Math.sin(i * 2.4) * r, py + Math.cos(i * 2.4) * r, 2 + i % 4, i % 2 ? white : lime);
    }
  }
  ctx.restore();
}

export class Stage {
  constructor(canvas, { ghosts = [], signs = [], metresPerRep = 25, bottom = 158, onGhostBeat } = {}) {
    this.bottom = bottom; // space kept free for buttons
    this.friends = ghosts.map(({ ghost, name }) => ({
      name, player: new GhostPlayer(ghost), trail: {}, beat: -Infinity,
    }));
    this.span = Math.max(.94, ...ghosts.map(g => extent(g.ghost)));
    this.signs = [...signs].sort((a, b) => a.inMetres - b.inMetres);
    this.metresPerRep = metresPerRep;
    this.onGhostBeat = onGhostBeat;
    this.level = this.power = this.distance = this.goal = this.streak = 0;
    this.repAt = this.syncAt = -Infinity;
    this.bursts = [];
    this.destroy = animate(canvas, this.paint.bind(this));
  }

  setPose(pose) {
    this.target = pose;
    if (!pose || !this.pose) this.pose = pose;
  }

  setLevel(level) { this.level = clamp(level); }

  start() {
    if (this.startAt == null) this.startAt = clock();
  }

  userRep({ t, sync }) {
    this.repAt = clock();
    this.goal += this.metresPerRep;
    this.bursts.push(this.repAt);
    for (const { player } of this.friends) player.onUserRep(t);
    this.lastStreak = this.streak;
    this.streak = 0;
    if (sync) this.syncNow(t);
  }

  syncNow(t) {
    this.syncAt = clock();
    this.streak = (this.lastStreak || 0) + 1;
    // A late beat can arrive inside onGhostBeat, before the other players tick.
    let closest = Infinity;
    this.friends.forEach(({ player }, i) => {
      const gap = Math.min(Math.abs(t - player.lastBeat), Math.abs(t - player.nextBeat));
      if (gap < closest) {
        closest = gap;
        this.partner = i + 1;
      }
    });
  }

  tapRep(move) {
    const loop = idealLoop(move);
    this.tap = { move, loop, start: clock(), index: this.tap?.move === move ? this.tap.index + 1 : 0 };
    this.tapSpan = extent(this.tap);
  }

  finish() {
    if (this.endAt == null) {
      this.endAt = clock();
      this.finalPoses = this.poses;
    }
  }

  advance(now, reduced) {
    // Sum unfinished distances so a second quick rep can't cut a surge short.
    const duration = reduced ? 1.45 : .86;
    this.bursts = this.bursts.filter(start => now - start < duration);
    this.distance = this.goal;
    for (const start of this.bursts) {
      const p = clamp((now - start) / duration);
      this.distance -= this.metresPerRep * (reduced ? 1 - smooth(p) : (1 - p) ** 3);
    }
  }

  sample(now, dt, reduced) {
    if (this.endAt != null) {
      return Array.from({ length: this.friends.length + 1 }, (_, i) => {
        const t = (now - this.endAt) * (reduced ? .68 : 1) - i * .06;
        const lift = smooth(t / .64);
        return mixPose(this.finalPoses?.[i] || STANDING, idle(cheer(lift), t), smooth(t / .3));
      });
    }
    const blend = 1 - Math.exp(-dt * 24);
    this.power = mix(this.power, this.level, blend);
    if (this.target) this.pose = mixPose(this.pose, this.target, blend);
    let user = this.pose || STANDING;
    if (this.tap) {
      const phase = Math.max(0, (now - this.tap.start) / .9);
      if (phase < 1) user = repPose(this.tap, this.tap.index, phase);
      else if (!this.pose) user = this.tap.loop[0];
    }
    const others = this.friends.map(({ player }, i) => {
      if (this.startAt == null) return idle(player.ghost.loop[0], now + i);
      const { beat, pose } = player.tick(Math.max(0, now - this.startAt));
      if (beat) {
        this.friends[i].beat = now;
        this.onGhostBeat?.(i, player.lastBeat);
      }
      return pose;
    });
    return [user, ...others];
  }

  world(ctx, w, h, horizon) {
    const dpr = ctx.getTransform().a;
    if (this.bg?.width !== Math.ceil(w * dpr) || this.bg.height !== Math.ceil(h * dpr)) {
      this.bg = panorama(w, h, horizon, dpr);
    }
    ctx.drawImage(this.bg, 0, 0, w, h);
    markers(ctx, w, h, horizon, this.distance);
    const next = this.signs.findIndex(s => s.inMetres > this.distance);
    if (next >= 0) {
      const sign = this.signs[next], gap = sign.inMetres - this.distance;
      if (gap < 165) landmark(ctx, w, h, horizon, sign, gap, next % 2 ? -1 : 1);
    }
  }

  paint(ctx, w, h, now, dt, reduced) {
    this.advance(now, reduced);
    const poses = this.poses = this.sample(now, dt, reduced);
    // Capped, so one bad camera frame cannot shrink the scene for the whole set.
    const reach = Math.min(1.9, Math.max(...poses[0].map(([x]) => Math.abs(x))) + .21);
    // Keep the framing fixed across reps, especially through wide arm sweeps.
    this.span = Math.max(this.span, this.tapSpan || 0, reach);
    const slots = positions(w, h, poses.length, this.span, this.bottom);
    const horizon = mix(.34 * h, h - this.bottom, .53);
    this.world(ctx, w, h, horizon);
    const age = Math.max(0, now - this.syncAt);
    const strength = 1 + Math.min(4, this.streak - 1) * .1;
    if (age < 1) {
      ctx.save();
      ctx.globalAlpha = (1 - age) ** 2;
      const radius = (.05 + .8 * Math.sqrt(age)) * w * strength;
      ellipse(ctx, w/2, slots[0].y, radius, lime, 4 * strength);
      ellipse(ctx, w/2, slots[0].y, radius * .84, white, 1.3);
      ctx.restore();
    }
    for (let i = slots.length - 1; i >= 0; i--) {
      const slot = slots[i], friend = this.friends[i - 1];
      const beat = Math.max(0, now - (friend?.beat ?? this.repAt));
      const power = i ? 0 : this.power;
      const linked = age < .94 && (!i || this.partner === i);
      const colour = i ? white : lime;
      footlight(ctx, slot, colour, power, beat);
      const { x, y, unit } = slot;
      glow(ctx, x, y - unit * 1.85, unit * 1.2, unit * 2.65, colour, (i ? .05 : .09) + power * .12);
      if (friend) {
        friend.trail.age = (friend.trail.age || 0) + dt;
        label(ctx, friend.name, x, y + 19, w / slots.length * .8);
      }
      const waiting = !i && !this.pose && !this.tap && this.endAt == null;
      const kind = i || waiting ? 'ghost' : 'you';
      drawFigure(ctx, poses[i], { ...slot, kind, trail: friend?.trail,
        colour: waiting ? lime : white, alpha: waiting ? .43 : 1 });
      if (linked && !reduced) {
        const flash = smooth(age / .1) * (1 - smooth((age - .28) / .48));
        glow(ctx, x, y - unit * 2, unit * 1.8, unit * 2.8, white, flash * .4);
        drawFigure(ctx, poses[i], { ...slot, kind: i ? 'you' : 'ghost', alpha: flash });
      }
    }
    const i = this.partner;
    if (slots[i] && age < .94) {
      baton(ctx, hand(slots[0], poses[0], slots[i]), hand(slots[i], poses[i], slots[0]), age, strength, reduced);
    }
  }
}
