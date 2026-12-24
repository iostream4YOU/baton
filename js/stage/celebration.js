import { STANDING, J } from '../core/moves.js';
import { mixPose } from '../core/ghost.js';
import { animate, drawFigure, surface, cheer, smooth, clamp, glow, star, lime, white, grey, ink, font } from './figure.js';
import { panorama, markers } from './stage.js';

function backdrop(w, h, dpr) {
  const horizon = h * .67;
  const ctx = surface(w, h, dpr);
  ctx.drawImage(panorama(w, h, horizon, dpr), 0, 0, w, h);
  markers(ctx, w, h, horizon, 8);
  const x = w / 2, y = h * .685, r = Math.min(w * .42, h * .26);
  glow(ctx, x, y, r * 1.68, r * 1.5, lime, .21);
  // Thin orbital lines pick up the shape of the sync ripple.
  for (const k of [.94, 1, 1.33]) {
    ctx.beginPath();
    ctx.arc(x, y, r * k, Math.PI * 1.06, Math.PI * 1.94);
    ctx.strokeStyle = k === 1 ? lime + '68' : white + '20';
    ctx.lineWidth = w / 660;
    ctx.stroke();
  }
  for (const a of [.14, .32, .61, .83]) {
    star(ctx, x + r * Math.cos(a*Math.PI), y - r * Math.sin(a*Math.PI), w*.014, lime);
  }
  return ctx.canvas;
}

function burst(ctx, x, y, unit, phase, seed) {
  if (phase <= 0 || phase >= 1) return;
  ctx.save();
  ctx.globalAlpha = smooth(phase * 7) * (1 - smooth((phase - .48) * 2));
  for (let i = 0; i < 9; i++) {
    const a = (i + .5) * Math.PI / 9;
    const r = (.76 + (i * 13 + seed) % 5 * .32) * unit * Math.sqrt(phase);
    const sx = x + Math.cos(a) * r;
    const sy = y - Math.sin(a) * r + phase * phase * unit * .81;
    const size = unit * (.05 + ((i + seed) % 3) * .05);
    if (i % 3 === 1) glow(ctx, sx, sy, size * 3, size * 3, lime, .44);
    star(ctx, sx, sy, size, i % 2 ? lime : white);
  }
  ctx.restore();
}

function jumpPose(actor, lift, bounce) {
  const rest = actor.ghost?.loop[0] || STANDING;
  const pose = mixPose(rest, cheer(lift), lift);
  // The ankles lag the hips on takeoff. Leave a little bend on landing.
  for (const i of [0, 1]) {
    const side = i ? 1 : -1;
    pose[J.lAnk + i][0] += side * bounce * .14;
    pose[J.lKne + i][0] += side * bounce * .1;
    pose[J.lAnk + i][1] -= bounce * .075;
  }
  return pose;
}

function party(ctx, w, h, crew, time, reduced, snapshot = false) {
  const cell = w * .94 / crew.length;
  const unit = Math.min(cell / 2.02, h * .084, w * .32);
  const floor = Math.min(h * .864, h * .698 + unit * 1.72) + (snapshot ? h * .043 : 0);
  const cycle = 2.55 + crew.length * .145;
  crew.forEach((actor, i) => {
    const fromCentre = i - (crew.length - 1) / 2;
    const offset = time - .13 * i;
    const arrival = reduced || snapshot ? 1 : smooth(offset / .68);
    if (!arrival) return;
    const phase = snapshot ? .46 + Math.sin(i * 2.4) * .18 : (offset - .66) % cycle;
    const lift = smooth(phase / .36) * (1 - smooth((phase - 1.43) / .64));
    const jump = Math.sin(Math.PI * clamp((phase - .18) / .57));
    const bounce = jump * (reduced ? .23 : 1);
    const size = unit * (.79 + .21 * arrival);
    const x = w / 2 + cell * fromCentre * (.72 + .28 * arrival);
    const ground = floor - (1 - arrival) * unit * .65 - Math.abs(fromCentre) * unit * .154;
    const y = ground - bounce * size * .44;
    const colour = actor.kind === 'you' ? lime : white;
    ctx.save();
    ctx.globalAlpha = arrival;
    glow(ctx, x, ground, size, size * .22, colour, .48 - bounce * .19);
    glow(ctx, x, y - size * 1.8, size * 1.2, size * 2.5, colour, .095);
    if (!reduced) burst(ctx, x, ground - size * 3.95, size, (phase - .12) / 1.2, i);
    drawFigure(ctx, jumpPose(actor, lift, bounce), { x, y, unit: size, kind: actor.kind, trail: actor.trail });
    ctx.restore();
  });
}

// Break long words too, keeping emoji and combining characters together.
function wrap(ctx, text, width, limit) {
  const lines = [];
  let current = '';
  for (const word of text.trim().split(/\s+/)) {
    const next = current ? current + ' ' + word : word;
    if (ctx.measureText(next).width <= width) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    current = '';
    const letters = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter().segment(word) : word;
    for (const token of letters) {
      const letter = token.segment ?? token;
      if (current && ctx.measureText(current + letter).width > width) {
        lines.push(current);
        current = '';
      }
      current += letter;
      if (lines.length >= limit) break;
    }
    if (lines.length >= limit) break;
  }
  if (current) lines.push(current);
  return lines;
}

function typeset(ctx, text, top, height, weight, max, min, colour) {
  const width = 926;
  let size = max, lines;
  while (true) {
    ctx.font = `${weight} ${size}px ${font}`;
    const count = Math.floor(height / (size * 1.22));
    lines = wrap(ctx, text, width, count);
    if (lines.length <= count) break;
    if (size <= min) {
      lines.length = count;
      lines[count - 1] += '…';
      break;
    }
    size -= 2;
  }
  ctx.fillStyle = colour;
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, 77, top + (i + .5) * size * 1.22, width));
  return top + lines.length * size * 1.22;
}

export class Celebration {
  constructor(canvas, { crew, place }) {
    this.place = place;
    this.crew = crew.map(actor => ({ ...actor, trail: {} }));
    let time = 0, bg;
    this.destroy = animate(canvas, (ctx, w, h, now, dt, reduced) => {
      time += dt * (reduced ? .65 : 1);
      const dpr = ctx.getTransform().a;
      if (bg?.width !== Math.ceil(w * dpr) || bg.height !== Math.ceil(h * dpr)) {
        bg = backdrop(w, h, dpr);
      }
      ctx.drawImage(bg, 0, 0, w, h);
      for (const { trail } of this.crew) trail.age = (trail.age || 0) + dt;
      party(ctx, w, h, this.crew, time, reduced);
    });
  }

  async toImage({ title = this.place, subtitle = '' }) {
    await document.fonts?.ready;
    const ctx = surface(1080, 1350);
    ctx.drawImage(backdrop(1080, 1350, 1), 0, 0);
    // Snapshot an independent pose so exporting never disturbs playback.
    party(ctx, 1080, 1350, this.crew.map(({ kind, ghost }) => ({ kind, ghost })), 0, false, true);
    const shade = ctx.createLinearGradient(0, 350, 0, 577);
    shade.addColorStop(0, ink);
    shade.addColorStop(1, ink + '00');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1080, 577);
    star(ctx, 100, 101, 29, lime);
    ctx.font = `800 54px ${font}`;
    ctx.fillStyle = lime;
    ctx.fillText('Baton', 142, 120);
    const bottom = typeset(ctx, title, 148, 244, 800, 98, 42, white);
    typeset(ctx, subtitle, bottom + 18, 126, 500, 44, 24, grey);
    return new Promise((resolve, reject) => {
      ctx.canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png');
    });
  }
}
