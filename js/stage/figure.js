import { J, STANDING } from '../core/moves.js';
import { mixPose, repPose } from '../core/ghost.js';

export const ink = '#050706', pine = '#101A10', card = '#0E1410', leaf = '#151F16';
export const lime = '#B7FF00', white = '#F4F7F2', grey = '#A4AEA5';
export const font = 'Manrope, system-ui, sans-serif';
export const clamp = x => Math.max(0, Math.min(1, x));
export const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

export function surface(w, h, scale = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  return ctx;
}

// All scenes use CSS pixels and the same clock, including after a resize.
export function animate(canvas, paint) {
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let id, previous, width, height, ratio, stopped = false;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === width && h === height && dpr === ratio) return;
    width = w;
    height = h;
    ratio = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    // An unsized canvas otherwise doubles its own CSS size on each resize.
    if (canvas.clientWidth !== w) canvas.style.width = w + 'px';
    if (canvas.clientHeight !== h) canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const observer = new ResizeObserver(resize);
  function stop() {
    stopped = true;
    cancelAnimationFrame(id);
    observer.disconnect();
  }
  function frame(ms) {
    if (!canvas.isConnected || stopped) return stop();
    const dt = Math.min(0.1, (ms - (previous ?? ms)) / 1000);
    previous = ms;
    id = requestAnimationFrame(frame); // booked first, so one bad frame can never freeze the scene
    if (width && height) paint(ctx, width, height, ms / 1000, dt, motion.matches);
  }
  resize();
  observer.observe(canvas);
  id = requestAnimationFrame(frame);
  return stop;
}

const lights = new Map();
export function glow(ctx, x, y, rx, ry, colour, strength) {
  if (!lights.has(colour)) {
    const tile = surface(128, 128);
    const light = tile.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, colour);
    light.addColorStop(0.38, colour + '70');
    light.addColorStop(1, colour + '00');
    tile.fillStyle = light;
    tile.fillRect(0, 0, 128, 128);
    lights.set(colour, tile.canvas);
  }
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha *= clamp(strength);
  ctx.drawImage(lights.get(colour), x - rx, y - ry, 2 * rx, 2 * ry);
  ctx.globalAlpha = alpha;
}

export function star(ctx, x, y, r, colour = white) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  for (const [a, b] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
    ctx.quadraticCurveTo(x + a * r * .12, y + b * r * .12,
      x + (a === b ? 0 : a * r * .8), y + (a === b ? b * r : 0));
  }
  ctx.fill();
}

// The same white core and translucent lime edges as a matched rep on the road.
export function lightArc(ctx, from, control, to, scale = 1) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.quadraticCurveTo(...control, ...to);
  for (const [width, colour] of [[24, lime + '17'], [12, lime + '36'], [5, lime], [1.8, white]]) {
    ctx.lineWidth = width * scale;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.restore();
}

// One body part, kept as a list of drawing steps. Safari joins outlines wrongly when one Path2D is
// added to another, so to build a whole silhouette we replay the steps in place ourselves.
class Shape {
  constructor() { this.steps = []; this.path = new Path2D(); }
  #add(name, ...values) { this.steps.push([name, values]); this.path[name](...values); }
  moveTo(...p) { this.#add('moveTo', ...p); }
  lineTo(...p) { this.#add('lineTo', ...p); }
  quadraticCurveTo(...p) { this.#add('quadraticCurveTo', ...p); }
  bezierCurveTo(...p) { this.#add('bezierCurveTo', ...p); }
  arc(...v) { this.#add('arc', ...v); }
  ellipse(...v) { this.#add('ellipse', ...v); }
  closePath() { this.#add('closePath'); }

  /** Draw this part into another path, moved and turned to where it belongs on the body. */
  placeIn(target, { a, b, c, d, e, f }) {
    const turn = Math.atan2(b, a);
    const at = (x, y) => [a * x + c * y + e, b * x + d * y + f];
    this.steps.forEach(([name, v], i) => {
      if (name === 'arc') {
        const [x, y, radius, from, to] = v;
        if (!i) target.moveTo(...at(x + radius * Math.cos(from), y + radius * Math.sin(from)));
        target.arc(...at(x, y), radius, from + turn, to + turn);
      } else if (name === 'ellipse') {
        const [x, y, rx, ry, tilt, from, to] = v;
        target.moveTo(...at(x + rx, y));
        target.ellipse(...at(x, y), rx, ry, tilt + turn, from, to);
        target.closePath();
      } else {
        const points = [];
        for (let n = 0; n < v.length; n += 2) points.push(...at(v[n], v[n + 1]));
        target[name](...points);
      }
    });
  }
}

// Body parts use local coordinates with +y pointing along the bone.
// All contours wind the same way, so nonzero fill gives their union.
function frameOf(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  const c = length ? dy / length : 1, s = length ? -dx / length : 0;
  const matrix = new DOMMatrix([c, s, -s, c, a[0], a[1]]);
  return { matrix, length };
}

function bone(a, b, start, end, fullness = 0) {
  const { matrix, length } = frameOf(a, b);
  const path = new Shape();
  const bulge = (start + end) / 2 + fullness;
  path.arc(0, 0, start, Math.PI, Math.PI * 2);
  path.quadraticCurveTo(bulge, length * .43, end, length);
  path.arc(0, length, end, 0, Math.PI);
  path.quadraticCurveTo(-bulge, length * .43, -start, 0);
  path.closePath();
  return { shape: path, matrix, radius: Math.max(start, end) };
}

function trunk(hip, shoulder, breadth, pelvis) {
  const { matrix, length: h } = frameOf(hip, shoulder);
  const waist = pelvis * .84;
  const p = new Shape();
  p.moveTo(-pelvis, 0);
  p.bezierCurveTo(-pelvis, -.25, pelvis, -.25, pelvis, 0);
  p.bezierCurveTo(pelvis, .18*h, waist, .19*h, waist, .37*h);
  p.bezierCurveTo(waist, .6*h, breadth, .72*h, breadth, .94*h);
  p.bezierCurveTo(breadth, h + .23, -breadth, h + .23, -breadth, .94*h);
  p.bezierCurveTo(-breadth, .72*h, -waist, .6*h, -waist, .37*h);
  p.bezierCurveTo(-waist, .19*h, -pelvis, .18*h, -pelvis, 0);
  p.closePath();
  return { shape: p, matrix, radius: breadth };
}

// The slope from the neck to the shoulders, so the arms do not look bolted on.
function yoke(p, shoulder, neck) {
  const path = new Shape();
  const at = ([x, y], up = 0) => [x - shoulder[0], y - shoulder[1] + up];
  const [left, right] = [p[J.lSho], p[J.rSho]].sort((a, b) => a[0] - b[0]);
  path.moveTo(...at(left, -.06));
  path.lineTo(...at(right, -.06));
  path.lineTo(...at(right, .125));
  path.quadraticCurveTo(neck[0] + .15, neck[1] + .15, neck[0] + .1, neck[1] + .27);
  path.lineTo(neck[0] - .1, neck[1] + .27);
  path.quadraticCurveTo(neck[0] - .15, neck[1] + .15, ...at(left, .125));
  path.closePath();
  return { shape: path, matrix: new DOMMatrix().translate(shoulder[0], shoulder[1]), radius: .426 };
}

// Light touches the palm, a little beyond the last tracked joint.
export function palmOf(p, i) {
  const elbow = p[J.lElb + i], wrist = p[J.lWri + i];
  const dx = wrist[0] - elbow[0], dy = wrist[1] - elbow[1];
  const k = .105 / Math.max(.08, Math.hypot(dx, dy));
  return [wrist[0] + k * dx, wrist[1] + k * dy];
}

const along = (a, b, share) => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];

// A curved strip across the forehead, exactly as wide as the head at that height.
function headband() {
  const path = new Shape();
  path.moveTo(-.237, .055);
  path.quadraticCurveTo(0, .015, .237, .055);
  path.lineTo(.203, .16);
  path.quadraticCurveTo(0, .12, -.203, .16);
  path.closePath();
  return path;
}

// What the figure is made of. Clothes are what stop it looking like a shop mannequin.
const CLOTHES = { skin: '#D6FB7A', tee: lime, shorts: '#4A680B', shoe: white, band: white };

function body(p, tiptoe = 0) {
  const shoulder = mid(p[J.lSho], p[J.rSho]), hip = mid(p[J.lHip], p[J.rHip]);
  const span = Math.abs(p[J.lSho][0] - p[J.rSho][0]);
  const side = span < .32;
  const head = p[J.nose];
  const parts = [];
  function leg(i) {
    const knee = p[J.lKne + i], ankle = p[J.lAnk + i];
    const direction = side ? Math.sign(head[0] - shoulder[0]) || 1 : i ? 1 : -1;
    const toe = [ankle[0] + direction * (side ? .22 : .115), ankle[1] - .025 - tiptoe];
    parts.push(bone(p[J.lHip + i], knee, .169, .115, .033), bone(knee, ankle, .113, .073, .052),
      { ...bone(ankle, toe, .092, .08), wear: 'shoe' },
      { ...bone(p[J.lHip + i], along(p[J.lHip + i], knee, .5), .184, .172), wear: 'shorts' });
  }
  function arm(i) {
    const elbow = p[J.lElb + i], wrist = p[J.lWri + i];
    const palm = palmOf(p, i);
    const pieces = [bone(p[J.lSho + i], elbow, .134, .091, .009),
      bone(elbow, wrist, .09, .06, .031), bone(wrist, palm, .064, .08),
      { ...bone(p[J.lSho + i], along(p[J.lSho + i], elbow, .46), .147, .132), wear: 'tee' }];
    parts.push(...pieces.map(piece => ({ ...piece, arm: i + 1 })));
  }
  leg(0);
  if (side) arm(0);
  const farCount = side ? parts.length : 0;
  leg(1);
  const width = Math.max(.254, span / 2 + .066);
  const hips = Math.max(.232, Math.abs(p[J.lHip][0] - p[J.rHip][0]) / 2 + .135);
  parts.push(bone(shoulder, head, .135, .105), { ...trunk(hip, shoulder, width, hips), wear: 'tee', hem: .1 });
  if (!side) {
    const upright = Math.min(1, Math.max(-1, (shoulder[1] - hip[1])));
    if (upright > .4) parts.push({ ...yoke(p, shoulder, [(head[0] - shoulder[0]) * .4, 0]), wear: 'tee' });
    arm(0);
  }
  arm(1);
  const face = new Shape();
  face.ellipse(0, 0, .243, .289, 0, 0, 2 * Math.PI);
  const nod = Math.atan2(head[1] - shoulder[1], head[0] - shoulder[0]) * 180 / Math.PI - 90;
  const onHead = new DOMMatrix().translate(head[0], head[1]).rotate(nod); // the head follows the spine
  parts.push({ shape: face, matrix: onHead }, { shape: headband(), matrix: onHead, radius: .24, wear: 'band' });
  return { parts, farCount };
}

// Mix two of the brief's colours. Every shade on the figure comes from here.
function blend(from, to, share) {
  const channel = at => Math.round(parseInt(from.slice(at, at + 2), 16) * (1 - share) + parseInt(to.slice(at, at + 2), 16) * share);
  return `rgb(${channel(1)} ${channel(3)} ${channel(5)})`;
}

const materials = new WeakMap();
function shade(ctx, radius, wear = 'skin') {
  if (!materials.has(ctx)) materials.set(ctx, new Map());
  const paints = materials.get(ctx), key = wear + radius;
  if (!paints.has(key)) {
    const g = radius ? ctx.createLinearGradient(-radius, 0, radius, 0)
      : ctx.createRadialGradient(-.085, .121, .015, 0, .03, .31);
    const base = CLOTHES[wear];
    g.addColorStop(0, blend(base, pine, .14));
    g.addColorStop(.28, blend(base, white, .2));
    g.addColorStop(.57, base);
    g.addColorStop(1, blend(base, pine, .24));
    paints.set(key, g);
  }
  return paints.get(key);
}

// Arms often pass in front of the body. A dark edge keeps them readable there.
// It fades in below the shoulder, so the arm still looks attached.
function armEdge(ctx, pieces, behind) {
  ctx.save();
  ctx.clip(behind); // only where the arm overlaps the body, never as a halo outside it
  pieces.forEach(({ shape: { path }, matrix }, i) => {
    const { a, b, c, d, e, f } = matrix;
    ctx.save();
    ctx.transform(a, b, c, d, e, f);
    const edge = ctx.createLinearGradient(0, .02, 0, .34);
    edge.addColorStop(0, i % 3 ? '#3F5A06' : '#3F5A0600'); // sleeve and upper arm both start at the shoulder
    edge.addColorStop(1, '#3F5A06');
    ctx.strokeStyle = edge;
    ctx.lineWidth = .062;
    ctx.stroke(path);
    ctx.restore();
  });
  ctx.restore();
}

function fillBody(ctx, shape) {
  let previousArm;
  const trunkAndLegs = new Path2D();
  for (const part of shape.parts) if (!part.arm) part.shape.placeIn(trunkAndLegs, part.matrix);
  shape.parts.forEach(({ shape: { path }, matrix, radius, arm, wear, hem }, i) => {
    if (arm && arm !== previousArm) armEdge(ctx, shape.parts.filter(part => part.arm === arm), trunkAndLegs);
    previousArm = arm;
    ctx.save();
    const { a, b, c, d, e, f } = matrix;
    ctx.transform(a, b, c, d, e, f);
    ctx.fillStyle = shade(ctx, radius && Math.round(radius * 1000) / 1000, wear);
    ctx.fill(path);
    if (hem !== undefined) {
      // The waist of the shorts belongs to the same shape as the T-shirt, so colour it in place.
      ctx.clip(path);
      ctx.fillStyle = shade(ctx, .43, 'shorts');
      ctx.fillRect(-1, -1, 2, 1 + hem);
    }
    if (i < shape.farCount) {
      ctx.fillStyle = pine + '60';
      ctx.fill(path);
    }
    ctx.restore();
  });
}

function silhouette(shape) {
  const full = new Path2D(), near = shape.farCount ? new Path2D() : full;
  shape.parts.forEach((part, i) => {
    if (part.wear === 'band') return; // it lies inside the head and adds nothing to the outline
    part.shape.placeIn(full, part.matrix);
    if (near !== full && i >= shape.farCount) part.shape.placeIn(near, part.matrix);
  });
  return { full, near };
}

// Paint the rim first. One opaque fill then covers every internal stroke.
// Fade the *whole* sprite on transfer so the interior lets the night through.
function hollow(ctx, shape, unit, colour, trail) {
  const { full, near } = silhouette(shape);
  const rim = Math.max(.034, 1.35 / unit);
  ctx.lineJoin = 'round';
  if (trail) {
    if (trail.age == null || trail.age > .075) {
      trail.echo = trail.last;
      trail.last = full;
      trail.age = 0;
    }
    if (trail.echo) {
      ctx.lineWidth = rim * .88;
      ctx.strokeStyle = colour + '38';
      ctx.stroke(trail.echo);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill(trail.echo);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.lineWidth = rim * 4.4;
  ctx.strokeStyle = colour + '19';
  ctx.stroke(full);
  ctx.lineWidth = rim * 2;
  if (near !== full) {
    ctx.strokeStyle = grey;
    ctx.stroke(full);
  }
  ctx.strokeStyle = colour;
  ctx.stroke(near);
  ctx.fillStyle = card;
  ctx.fill(full);
}

const scratch = {};
export function drawFigure(ctx, pose, { x, y, unit, kind, alpha = 1, trail, colour = white, tiptoe = 0 }) {
  if (!pose || unit <= 0 || alpha <= 0) return;
  const shape = body(pose, tiptoe);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(unit, -unit);
  if (kind === 'you' && alpha === 1) {
    fillBody(ctx, shape);
  } else {
    const transform = ctx.getTransform();
    const scale = Math.min(unit * 2, Math.hypot(transform.a, transform.b));
    const cache = trail || scratch;
    // Leave room for the previous pose and the outer rim, even on tiny avatars.
    const pad = .46 + 4 / unit;
    let rx = 0, top = 0, bottom = 0;
    for (const [px, py] of pose) {
      rx = Math.max(rx, Math.abs(px));
      top = Math.max(top, py);
      bottom = Math.max(bottom, -py);
    }
    // A raised hand may still be visible in the echo after it has dropped.
    if (trail) {
      rx = trail.rx = Math.max(rx, trail.rx || 0);
      top = trail.top = Math.max(top, trail.top || 0);
      bottom = trail.bottom = Math.max(bottom, trail.bottom || 0);
    }
    const w = Math.ceil(2 * (rx + pad) * scale);
    const h = Math.ceil((top + bottom + 2 * pad) * scale);
    let tile = cache.tile;
    if (!tile || tile.canvas.width < w || tile.canvas.height < h) {
      tile = cache.tile = surface(Math.max(tile?.canvas.width || 0, w + 32),
        Math.max(tile?.canvas.height || 0, h + 32));
    }
    const { width, height } = tile.canvas;
    const floor = height - (bottom + pad) * scale;
    tile.resetTransform();
    tile.clearRect(0, 0, width, height);
    tile.setTransform(scale, 0, 0, -scale, width / 2, floor);
    if (kind === 'you') fillBody(tile, shape);
    else hollow(tile, shape, unit, colour, trail);
    ctx.globalAlpha *= clamp(alpha) * (kind === 'you' ? 1 : .93);
    ctx.scale(1 / scale, -1 / scale);
    ctx.drawImage(tile.canvas, -width / 2, -floor);
  }
  ctx.restore();
}

export function label(ctx, name, x, y, maxWidth, size = 12) {
  if (!name) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${size}px ${font}`;
  ctx.fillStyle = white;
  ctx.fillText(name, x, y, maxWidth);
  ctx.restore();
}

export function idle(pose, time) {
  const sway = .025 * Math.sin(1.95 * time), breath = .024 * Math.sin(2.8 * time);
  return pose.map(([x, y]) => [x + sway * y / 3.2, y + breath * y / 3.2]);
}

// Rotate both upper arms outwards and bend the elbows on the way up.
export function cheer(lift, wave = false, time = 0) {
  const pose = STANDING.slice();
  for (const i of wave ? [1] : [0, 1]) {
    const side = i ? 1 : -1;
    if (!wave) {
      // Bring the hands past the shoulders, keeping neighbouring lanes clear.
      const bend = Math.sin(lift * Math.PI);
      pose[J.lElb + i] = [side * (.5 + .08 * lift + .164 * bend), 2.13 + 1.11 * lift];
      pose[J.lWri + i] = [side * (.54 + .093 * lift + .14 * bend), 1.62 + 2.14 * lift];
      continue;
    }
    const a = -1.33 + lift * 2.04;
    const b = -1.49 + lift * (3.16 + .53 * Math.sin(time * 13));
    const elbow = [.36 + .41 * Math.cos(a), 2.7 + .58 * Math.sin(a)];
    pose[J.lElb + i] = [side * elbow[0], elbow[1]];
    pose[J.lWri + i] = [side * (elbow[0] + .38 * Math.cos(b)), elbow[1] + .52 * Math.sin(b)];
  }
  return pose;
}

export function extent(ghost) {
  let radius = .8;
  for (const pose of ghost.loop) {
    for (const [x] of pose) radius = Math.max(radius, Math.abs(x) + .23);
  }
  return radius;
}

// Recorded reps can peak early. Use the frame furthest from the resting pose.
export function peakPose({ loop }) {
  let best = loop[0], most = -1;
  for (const pose of loop) {
    let distance = 0;
    pose.forEach(([x, y], j) => {
      const [x0, y0] = loop[0][j];
      distance += (x - x0) ** 2 + (y - y0) ** 2;
    });
    if (distance > most) {
      most = distance;
      best = pose;
    }
  }
  return best;
}

// Allow for the head, fingertips and toes beyond the tracked joints.
// For playback, the larger half also fits the opposite leg on alternating reps.
export function poseBounds(poses) {
  let left = 0, right = 0, top = 0, bottom = 0;
  for (const pose of poses) {
    for (const [x, y] of pose) {
      left = Math.min(left, x - .31);
      right = Math.max(right, x + .31);
      top = Math.max(top, y + .3);
      bottom = Math.max(bottom, .2 - y);
    }
  }
  return { left, right, radius: Math.max(-left, right), top, bottom };
}

// Beats mark finishes. Fit a quick rep into its gap, but spend extra time
// standing still before a slow one. Build this schedule just once per actor.
export function replay(ghost, startMoving = false) {
  const beats = ghost.beats?.length ? ghost.beats : [ghost.dur];
  let end = 0;
  const reps = beats.map((beat, i) => {
    const gap = Math.max(0, beat - (beats[i - 1] ?? 0));
    const duration = Math.min(ghost.dur, gap);
    const start = end + Math.min(3, gap - duration);
    end = start + duration;
    return { start, end, duration };
  });
  // The opening wait and the break between sets form one continuous rest.
  const cycle = end + Math.min(.55, 3 - reps[0].start);
  return time => {
    if (startMoving) time += reps[0].start;
    const t = time % cycle;
    const i = reps.findIndex(rep => t < rep.end);
    if (i < 0 || t <= reps[i].start) return ghost.loop[0];
    // Keep counting across odd-length sets so the same knee never lifts twice.
    const index = Math.floor(time / cycle) * reps.length + i;
    return repPose(ghost, index, (t - reps[i].start) / reps[i].duration);
  };
}

function loopPose({ ghost, wave }, time, play) {
  if (wave && time < 2) {
    const lift = smooth(time / .38) * smooth((2 - time) / .42);
    return mixPose(cheer(lift, true, time), ghost.loop[0], smooth((time - 1.6) / .4));
  }
  return play(time - (wave ? 2 : 0));
}

export class FigureScene {
  constructor(canvas, { actors, stars = false, floor = true }) {
    const radius = Math.max(...actors.map(a => Math.max(extent(a.ghost), a.wave ? 1.38 : 0)));
    const labels = actors.some(a => a.label);
    const trails = actors.map(() => ({}));
    const players = actors.map(a => replay(a.ghost));
    const stills = actors.map(a => peakPose(a.ghost));
    let start, stillWidth, stillHeight;
    this.destroy = animate(canvas, (ctx, w, h, now, dt, reduced) => {
      start ??= now;
      const time = now - start;
      if (reduced && stillWidth === ctx.canvas.width && stillHeight === ctx.canvas.height) return;
      stillWidth = reduced ? ctx.canvas.width : 0;
      stillHeight = ctx.canvas.height;
      ctx.clearRect(0, 0, w, h);
      const cell = w / actors.length;
      const size = Math.min(12, cell * .16, h * .09);
      const y = h * .942 - (labels ? size * 1.7 : 0);
      const unit = Math.min(y / 4.55, cell * .475 / radius);
      if (stars) {
        for (const [sx, sy, r] of [[.09,.32,4],[.43,.14,6],[.89,.24,3],[.57,.52,3],[.94,.61,5]]) {
          const twinkle = reduced ? 1 : 1 + .17 * Math.sin(time * 2 + sx * 20);
          star(ctx, w * sx, h * sy, Math.min(r, h * .04) * twinkle, grey);
        }
      }
      actors.forEach((actor, i) => {
        const x = (i + .5) * cell;
        const colour = actor.kind === 'you' ? lime : white;
        if (floor) glow(ctx, x, y, unit * .98, unit * .136, colour, .31);
        const trail = reduced ? null : trails[i];
        if (trail) trail.age = (trail.age || 0) + dt;
        const pose = reduced ? stills[i] : loopPose(actor, time, players[i]);
        drawFigure(ctx, pose, { x, y, unit, kind: actor.kind, trail });
        label(ctx, actor.label, x, y + size * 1.42, cell * .87, size);
      });
    });
  }
}
