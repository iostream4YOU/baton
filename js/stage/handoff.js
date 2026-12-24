import { repPose } from '../core/ghost.js';
import {
  animate, drawFigure, glow, grey, ink, leaf, lightArc, lime,
  peakPose, poseBounds, replay, smooth, star, white,
} from './figure.js';

const REP = 1.04, THROW = 1.43, LAND = 2.03, DONE = 2.6;
const mix = (a, b, t) => a + (b - a) * t;

// Work in the strip between the heading and the buttons. On short screens
// the available height, rather than the screen width, sets the phone size.
function layout(w, h, settle) {
  const size = Math.min(w * mix(.395, .54, settle), h * .46);
  return {
    source: { x: w * .24, y: h * .56, width: w * .405, height: Math.min(h * .76, w * .77) },
    phone: { x: w * mix(.75, .5, settle), y: h * .5, width: size, height: size * 1.88 },
    launch: [w * .205, h * .61],
    target: [w * .75, h * .5],
  };
}

// Fit the whole recorded loop once so the floor doesn't bob with each rep.
function person(ctx, pose, bounds, box, kind, scale, alpha) {
  if (alpha <= 0 || scale <= 0) return;
  const { radius, top, bottom } = bounds;
  const unit = Math.min(box.width / (2 * radius), box.height / (top + bottom)) * scale;
  const x = box.x, y = box.y + (top - bottom) * unit / 2;
  glow(ctx, x, y, Math.min(box.width / 2, unit), unit * .14, kind === 'you' ? lime : white, alpha * .38);
  drawFigure(ctx, pose, { kind, x, y, unit, alpha });
}

function rounded(ctx, x, y, w, h, r, colour) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = colour;
  ctx.fill();
}

function handset(ctx, phone, lit, pulse) {
  const { x, y, width: w, height: h } = phone;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= .5 + .5 * lit;
  glow(ctx, 0, 0, w * .82, h * .56, lime, .09 * lit + pulse * .24);
  rounded(ctx, -w * .515, -h * .24, w * .04, h * .12, 2, grey);
  rounded(ctx, w * .475, -h * .19, w * .04, h * .18, 2, grey);
  rounded(ctx, -w / 2, -h / 2, w, h, w * .15, ink);
  ctx.lineWidth = w * .017;
  ctx.strokeStyle = white;
  ctx.stroke();
  if (pulse > 0) {
    ctx.save();
    ctx.globalAlpha *= pulse;
    ctx.strokeStyle = lime;
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha *= .4 + .6 * lit;
  rounded(ctx, -w * .466, -h * .482, w * .932, h * .964, w * .125, leaf);
  rounded(ctx, -w * .13, -h * .46, w * .26, w * .061, w * .032, ink);
  rounded(ctx, -w * .15, h * .453, w * .3, 3, 1.5, grey);
  glow(ctx, 0, 0, w * .47, h * .42, lime, pulse * .72);
  ctx.restore();
}

// The body folds towards its centre, drawing back slightly before release.
function gather(ctx, ghost, bounds, source, launch, time) {
  const fold = smooth((time - REP) / .32);
  const pull = smooth((time - REP) / (THROW - REP));
  const box = { ...source, x: mix(source.x, launch[0], pull), y: mix(source.y, launch[1], pull) };
  const pose = time < REP ? repPose(ghost, 0, time / REP) : ghost.loop[0];
  person(ctx, pose, bounds, box, 'you', 1 - fold * .95, 1 - fold ** 3);
  return [box.x, box.y];
}

function baton(ctx, [x, y], angle, size) {
  if (size <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  glow(ctx, 0, 0, 43, 35, lime, .86);
  rounded(ctx, -16, -4, 32, 8, 4, lime);
  rounded(ctx, -14, -1.7, 28, 3.4, 1.7, white);
  star(ctx, 12, 0, 7);
  ctx.restore();
}

// Split the quadratic at the baton so the trail ends at the moving light.
// The direction of the tangent turns the baton over the crest.
function arcAt(from, to, height, t) {
  const [x, y] = from, dx = to[0] - x, dy = to[1] - y;
  const rise = height * .315;
  const control = [x + dx * t / 2, y + (dy / 2 - 2 * rise) * t];
  const point = [x + dx * t, y + dy * t - 4 * rise * t * (1 - t)];
  const angle = Math.atan2(dy - 4 * rise * (1 - 2 * t), dx);
  return { control, point, angle };
}

function send(ctx, scene, h, time, ghost, bounds) {
  const { source, launch, target } = scene;
  const t = smooth((time - THROW) / (LAND - THROW));
  const { control, point, angle } = arcAt(launch, target, h, t);
  if (time < THROW) {
    const centre = gather(ctx, ghost, bounds, source, launch, time);
    const turn = smooth((time - REP) / (THROW - REP));
    baton(ctx, centre, mix(-Math.PI / 2, angle, turn), smooth((time - REP - .09) / .23));
    return;
  }
  ctx.save();
  ctx.globalAlpha = 1 - smooth((time - LAND) / .19);
  lightArc(ctx, launch, control, point, .82);
  baton(ctx, point, angle, 1);
  ctx.restore();
}

function transfer(ctx, w, h, time, ghost, bounds, play) {
  const age = time - LAND;
  const settle = smooth((age - .1) / (DONE - LAND - .1));
  const scene = layout(w, h, settle);
  const pulse = smooth((age + .09) / .12) * (1 - smooth((age - .03) / .42));
  handset(ctx, scene.phone, smooth((age + .26) / .3), pulse);
  if (age < .19) send(ctx, scene, h, time, ghost, bounds);
  if (age >= 0) {
    const open = smooth(age / .41);
    // A slight overshoot gives the arrival weight without bouncing the phone.
    const size = open + .035 * Math.sin(Math.PI * smooth((age - .27) / .3));
    person(ctx, play(age), bounds, screenBox(scene.phone), 'ghost', size, smooth(age / .22));
  }
}

function screenBox(phone) {
  return { ...phone, width: phone.width * .83, height: phone.height * .77 };
}

function crossFade(ctx, w, h, time, pose, bounds) {
  const fade = smooth((time - .42) / 1.76);
  const { phone } = layout(w, h, 1);
  // Align the two poses exactly so only the light and the outline change.
  const box = screenBox(phone);
  ctx.save();
  ctx.globalAlpha = fade;
  handset(ctx, phone, 1, 0);
  ctx.restore();
  person(ctx, pose, bounds, box, 'you', 1, 1 - fade);
  person(ctx, pose, bounds, box, 'ghost', 1, fade);
}

export class Handoff {
  constructor(canvas, { ghost, onDone }) {
    const bounds = poseBounds(ghost.loop), still = peakPose(ghost);
    const play = replay(ghost, true); // start moving as soon as the light arrives
    let start, done = false, stillWidth, stillHeight;
    this.stop = animate(canvas, (ctx, w, h, now, dt, reduced) => {
      start ??= now;
      if (reduced && done && stillWidth === canvas.width && stillHeight === canvas.height) return;
      stillWidth = reduced ? canvas.width : 0;
      stillHeight = canvas.height;
      const time = now - start;
      const top = Math.ceil(h * .24), height = h - 210 - top;
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(0, top);
      ctx.beginPath();
      ctx.rect(0, 0, w, height);
      ctx.clip(); // keep even the soft edges of glows out of the HTML
      if (reduced) crossFade(ctx, w, height, time, still, bounds);
      else transfer(ctx, w, height, time, ghost, bounds, play);
      ctx.restore();
      if (!done && now >= start + DONE) {
        done = true;
        onDone?.();
      }
    });
  }

  destroy() {
    this.stop();
  }
}
