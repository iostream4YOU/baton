import { PATH, pathBetween } from './core/route.js';
import { clock, pace, kmh } from './core/track.js';
import { drawMark } from './logo.js';
import { mixHex } from './map/map.js';
import { mirrorPose } from './core/moves.js';
import {
  drawFigure, font, glow, leaf, lightArc, lime, palmOf, peakPose, poseBounds, star, white,
} from './stage/figure.js';

const [W, H] = [1080, 1350];
const FONT = 'Gilroy, Manrope, system-ui, sans-serif';

function text(ctx, value, x, y, { size, weight = 800, color = '#F4F7F2', align = 'left', max = W - 160, family = FONT }) {
  ctx.textAlign = align;
  ctx.fillStyle = color;
  // Shrink rather than overflow: names and landmarks vary in length.
  do { ctx.font = `${weight} ${size}px ${family}`; size -= 2; } while (ctx.measureText(value).width > max && size > 20);
  ctx.fillText(value, x, y, max);
}

/** Fit points with lat and lon into a box, keeping their shape. */
function fit(points, { x, y, width, height }) {
  const squash = Math.cos((points[0].lat * Math.PI) / 180);
  const [lons, lats] = [points.map((p) => p.lon * squash), points.map((p) => p.lat)];
  const [west, east, south, north] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
  const scale = Math.min(width / (east - west || 1e-6), height / (north - south || 1e-6));
  return (p) => [x + width / 2 + (p.lon * squash - (west + east) / 2) * scale, y + height / 2 - (p.lat - (south + north) / 2) * scale];
}

function stroke(ctx, points, color, width) {
  ctx.beginPath();
  points.forEach((p) => ctx.lineTo(...p));
  Object.assign(ctx, { strokeStyle: color, lineWidth: width, lineJoin: 'round', lineCap: 'round' });
  ctx.stroke();
}

function dot(ctx, [x, y], radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function backdrop(canvas, top = '#1C2A16') {
  Object.assign(canvas, { width: W, height: H });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#050706';
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, 1000);
  glow.addColorStop(0, top);
  glow.addColorStop(1, 'rgb(16 26 16 / 0%)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  return ctx;
}

function footer(ctx, stats, family = FONT) {
  stats.forEach(([value, label], i) => {
    const x = [80, 350, 660][i];
    text(ctx, value, x, 1075, { family, size: 80, max: 250 });
    text(ctx, label, x, 1125, { family, size: 32, weight: 600, color: '#A4AEA5', max: 250 });
  });
  drawMark(ctx, 80, 1210, 78);
  text(ctx, 'baton', 152, 1274, { family, size: 62 });
  text(ctx, 'Every rep moves you forward', W - 80, 1270, { family, size: 32, weight: 600, color: '#A4AEA5', align: 'right', max: 600 });
}

function drawRoute(ctx, spot) {
  const at = fit(PATH, { x: 815, y: 74, width: 186, height: 187 });
  stroke(ctx, PATH.map(at), 'rgb(164 174 165 / 28%)', 7);
  stroke(ctx, pathBetween(0, spot.at).map(at), '#B7FF00', 11);
  dot(ctx, at(spot), 15, '#F4F7F2');
}

/** A run as pure light: brighter where it was faster. Only the shape, with no map, so nobody learns where you live. */
export function drawRunCard(canvas, { run, days }) {
  const ctx = backdrop(canvas);
  const { points, metres, seconds } = run;
  const at = fit(points, { x: 120, y: 340, width: W - 240, height: 580 });
  const speeds = points.map((p) => p.v).filter(Boolean).sort((a, b) => a - b);
  const [slow, fast] = [speeds[Math.floor(speeds.length * 0.05)] ?? 0, speeds[Math.floor(speeds.length * 0.95)] ?? 1];
  const flat = points.map(at);
  stroke(ctx, flat, 'rgb(183 255 0 / 8%)', 74);
  stroke(ctx, flat, 'rgb(183 255 0 / 16%)', 40);
  points.slice(1).forEach((p, i) => {
    const near = points.slice(Math.max(1, i - 2), i + 5);
    const speed = near.reduce((sum, q) => sum + q.v, 0) / near.length;
    stroke(ctx, [flat[i], flat[i + 1]], mixHex('#6F9A00', '#E6FFA8', Math.max(0, Math.min(1, (speed - slow) / (fast - slow || 1)))), p.gap ? 5 : 15);
  });
  dot(ctx, flat[0], 15, '#A4AEA5');
  dot(ctx, flat.at(-1), 20, '#F4F7F2');
  text(ctx, run.kind === 'walk' ? 'A walk' : run.kind === 'mix' ? 'A run and walk' : 'A run', 80, 130, { size: 52, weight: 700, color: '#A4AEA5' });
  text(ctx, `${(metres / 1000).toFixed(2)} km`, 74, 272, { size: 150, color: '#B7FF00' });
  footer(ctx, [[clock(seconds), 'moving time'], [pace(metres / seconds), 'min per km'], days > 1 ? [String(days), 'days together'] : [kmh(metres / seconds), 'km per hour']]);
  return canvas;
}

/** A gym workout: each exercise with its best set. New bests are lit. */
export function drawGymCard(canvas, { title, name, rows, stats }) {
  const ctx = backdrop(canvas, leaf);
  text(ctx, name === 'You' ? 'Workout done' : `${name} did`, 80, 130, { size: 52, weight: 700, color: '#A4AEA5' });
  text(ctx, title, 74, 258, { size: 132, color: '#B7FF00' });
  const gap = Math.min(104, 620 / rows.length);
  rows.forEach(([lift, amount, best], i) => {
    const y = 390 + i * gap;
    text(ctx, lift, 80, y, { size: 44, weight: 700, max: 520 });
    text(ctx, amount, W - 80, y, { size: 44, align: 'right', color: best ? '#B7FF00' : '#F4F7F2', max: 360 });
    if (best) text(ctx, 'New best', W - 80, y + 36, { size: 26, weight: 700, align: 'right', color: '#A4AEA5' });
  });
  footer(ctx, stats);
  return canvas;
}

// Turn side-on recordings towards the exchange. Never change the saved loop.
function portrait(ghost, name, centre, kind, halfWidth) {
  const direction = kind === 'you' ? 1 : -1;
  let pose = peakPose(ghost);
  const palms = [palmOf(pose, 0), palmOf(pose, 1)];
  if ((palms[0][0] + palms[1][0]) * direction < 0) pose = mirrorPose(pose);
  const hands = [palmOf(pose, 0), palmOf(pose, 1)];
  const [px, py] = hands.sort((a, b) => direction * (b[0] - a[0]))[0];

  // Fit the peak itself between the headline and names. Wide poses hit the
  // side margins first, while raised arms use the full vertical allowance.
  const { left, right, top, bottom } = poseBounds([pose]);
  const unit = Math.min(2 * halfWidth / (right - left), 490 / (top + bottom));
  const x = centre - (left + right) * unit / 2;
  const y = 885 - bottom * unit;
  return { pose, name, kind, centre, x, y, unit, hand: [x + px * unit, y - py * unit] };
}

function drawPortrait(ctx, actor) {
  const { pose, name, centre, y, unit, kind } = actor;
  const colour = kind === 'you' ? lime : white;
  glow(ctx, centre, y, Math.min(212, unit * 1.25), 22, colour, .34);
  drawFigure(ctx, pose, actor);
  text(ctx, name, centre, 942, { family: font, size: 42, max: 404, align: 'center', color: colour });
}

function exchange(ctx, from, to, solo) {
  const [x, y] = from, [endX, endY] = to;
  const cx = (x + endX) / 2;
  // The curve rises at most halfway towards the control point. Even two
  // overhead palms leave room for the spark above them.
  const high = Math.min(y, endY);
  const cy = Math.max(660 - high, high - 120 - (endX - x) * .38);
  lightArc(ctx, from, [cx, cy], to, 1.7);
  for (const point of [from, to]) glow(ctx, ...point, 40, 40, lime, .8);
  const sx = solo ? endX : cx;
  const sy = solo ? endY : (y + 2 * cy + endY) / 4;
  glow(ctx, sx, sy, 68, 68, lime, .72);
  star(ctx, sx, sy, 28);
}

/** @returns {HTMLCanvasElement} 1080 x 1350, ready to show or save */
export function drawCard(canvas, { ghost, name = 'You', partner, metres, stats, title, spot }) {
  const ctx = backdrop(canvas, leaf);
  drawRoute(ctx, spot);
  text(ctx, title, 80, 130, { family: font, size: 52, weight: 700, color: '#A4AEA5', max: 700 });
  text(ctx, metres, 74, 262, { family: font, size: 140, color: lime, max: 700 });

  const user = portrait(ghost, name, partner ? 275 : 385, 'you', partner ? 203 : 305);
  const friend = partner && portrait(partner.ghost, partner.name, 805, 'ghost', 203);
  drawPortrait(ctx, user);
  if (friend) drawPortrait(ctx, friend);
  exchange(ctx, user.hand, friend?.hand ?? [930, 450], !friend);
  footer(ctx, stats, font);
  return canvas;
}

export const cardBlob = (canvas) => new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
