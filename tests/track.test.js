import test from 'node:test';
import assert from 'node:assert/strict';
import { Track, PaceGhost, packRun, unpackRun, clock, pace } from '../js/core/track.js';
import { metresBetween, bearing, project, turn } from '../js/core/geo.js';
import { PATH, STOPS, ROUTE_LENGTH, pointAt } from '../js/core/route.js';

const HOME = { lat: 18.95, lon: 72.82 };
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(random() || 1e-9)) * Math.cos(2 * Math.PI * random());

/** Run along `position(second)` with realistic GPS error: it drifts slowly rather than jumping at random. */
function run(track, position, seconds, { noise = 4, accuracy = 8, from = 0 } = {}) {
  let [east, north] = [0, 0];
  for (let s = from; s <= from + seconds; s++) {
    east = east * 0.92 + gauss() * noise * 0.39;
    north = north * 0.92 + gauss() * noise * 0.39;
    const p = project(project(position(s), 90, east), 0, north);
    track.add({ ...p, accuracy, time: s * 1000 });
  }
  return track;
}
const north = (speed) => (s) => project(HOME, 0, s * speed);
const near = (actual, wanted, share, label) => assert.ok(Math.abs(actual - wanted) <= wanted * share, `${label}: ${actual.toFixed(1)}, wanted ${wanted}`);

test('map maths agrees with itself', () => {
  const p = project(HOME, 60, 500);
  near(metresBetween(HOME, p), 500, 0.001, 'distance');
  near(bearing(HOME, p), 60, 0.002, 'bearing');
  assert.equal(turn(350, 10), 20);
  assert.equal(turn(10, 350), -20);
});

for (const [name, speed] of [['walk', 1.3], ['easy run', 2.4], ['fast run', 4.5]]) {
  test(`${name}: distance, time and pace are right with noisy GPS`, () => {
    const track = run(new Track(), north(speed), 1200);
    near(track.distance, 1200 * speed, 0.04, 'metres');
    near(track.moving, 1200, 0.03, 'seconds');
    near(track.speedNow(1200 * 1000), speed, 0.2, 'speed now');
    assert.ok(Math.abs(turn(0, track.heading)) < 25);
  });
}

test('standing still for five minutes adds almost nothing, and the clock waits', () => {
  const track = run(new Track(), () => HOME, 300);
  assert.ok(track.distance < 40, `${track.distance} m`);
  assert.ok(track.moving < 80, `${track.moving} s`);
});

test('a curved route is not cut short', () => {
  const radius = 100;
  const track = run(new Track(), (s) => project(HOME, (s * 2.5 * 180) / (Math.PI * radius), radius), 1000);
  near(track.distance, 2500, 0.06, 'metres');
});

test('one wild fix is ignored, vague fixes are ignored', () => {
  const track = run(new Track(), north(2.5), 100, { noise: 1 });
  const before = track.distance;
  track.add({ ...project(HOME, 90, 900), accuracy: 10, time: 101_000 });
  track.add({ ...project(HOME, 90, 900), accuracy: 200, time: 102_000 });
  assert.equal(track.distance, before);
});

test('splits add up, and each kilometre is timed on its own', () => {
  const track = run(new Track(), (s) => project(HOME, 0, s <= 500 ? s * 2 : 1000 + (s - 500) * 4), 1000, { noise: 1, accuracy: 4 });
  assert.equal(track.splits.length, 2 + (track.distance >= 3000 ? 1 : 0));
  near(track.splits[0], 500, 0.03, 'first km');
  near(track.splits[1], 250, 0.05, 'second km');
});

test('pausing adds no distance or time, even if you travel meanwhile', () => {
  const track = run(new Track(), north(2.5), 200, { noise: 1 });
  track.pause();
  const { distance, moving } = track;
  run(track, (s) => project(HOME, 90, s * 5), 60, { from: 201 });
  assert.equal(track.distance, distance);
  track.resume();
  track.add({ ...project(HOME, 90, 1500), accuracy: 5, time: 400_000 });
  assert.equal(track.distance, distance);
  assert.equal(track.moving, moving);
  assert.ok(track.points.at(-1).gap);
});

test('a phone that slept is bridged with a straight line and marked as estimated', () => {
  const track = run(new Track(), north(2.5), 100, { noise: 1 });
  track.add({ ...north(2.5)(220), accuracy: 6, time: 220_000 });
  near(track.distance, 550, 0.04, 'metres');
  assert.ok(track.estimated > 250 && track.points.at(-1).gap);
});

test('a shared run carries pace but no places', () => {
  const track = run(new Track(), north(2.5), 800, { noise: 1 });
  const packed = packRun({ metres: track.distance, seconds: track.moving, profile: track.profile() });
  assert.ok(JSON.stringify(packed).length < 110);
  assert.ok(!/18\.9|72\.8/.test(JSON.stringify(packed)));
  const back = unpackRun(JSON.parse(JSON.stringify(packed)));
  near(back.profile.at(-1), track.distance, 0.01, 'metres');
  for (const bad of [null, [1], [1, 2, 'zz.%%'], [-5, 3, '1'], [1, 1, '1.'.repeat(90)]]) assert.equal(unpackRun(bad), null);
});

test('a faster friend waits for you, never runs backwards, and carries on when you catch up', () => {
  const ghost = new PaceGhost({ metres: 2000, seconds: 500, profile: Array.from({ length: 20 }, (_, i) => (i + 1) * 100) });
  let previous = 0;
  for (let t = 0; t <= 400; t++) {
    const { distance, ahead } = ghost.tick(t, t * 2);
    assert.ok(ahead <= 35.01 && distance >= previous - 1e-9);
    previous = distance;
  }
  assert.ok(ghost.tick(401, 802).waiting);
  const slow = new PaceGhost({ metres: 1000, seconds: 1000, profile: Array.from({ length: 10 }, (_, i) => (i + 1) * 100) });
  assert.ok(slow.tick(100, 300).ahead < -190);
});

test('numbers read well', () => {
  assert.deepEqual([clock(65), clock(3725), pace(2.5), pace(0.2)], ['1:05', '1:02:05', '6:40', '--']);
});

test('the crew route is continuous and its landmarks are in order', () => {
  assert.equal(STOPS.length, 11);
  assert.ok(STOPS.every((s, i) => !i || s.at > STOPS[i - 1].at));
  assert.ok(PATH.every((p) => p.lat > 18.9 && p.lat < 19.12 && p.lon > 72.8 && p.lon < 72.86));
  near(metresBetween(pointAt(STOPS[4].at), STOPS[4]) + 1, 1, 0.99, 'landmark position');
  assert.ok(Number.isFinite(pointAt(ROUTE_LENGTH).lat));
});

test('a short 60 m run is counted in full once it is finished', () => {
  const track = run(new Track(), north(3), 20, { noise: 0, accuracy: 5 });
  track.settle();
  assert.ok(track.distance > 51, `${track.distance} m`);
});

test('one jump does not bend the fixes that follow it', () => {
  const track = run(new Track(), north(2.5), 100, { noise: 0, accuracy: 5 });
  track.add({ ...project(HOME, 90, 500), accuracy: 5, time: 101_000 });
  run(track, north(2.5), 100, { noise: 0, accuracy: 5, from: 102 });
  track.settle();
  near(track.distance, 505, 0.04, 'metres');
  assert.ok(!track.points.some((p, i) => i && p.gap));
});

test('a two minute stop is not counted as moving time', () => {
  const track = run(new Track(), (s) => project(HOME, 0, 2.5 * (s < 50 ? s : s < 170 ? 50 : s - 120)), 220, { noise: 0, accuracy: 5 });
  near(track.moving, 100, 0.08, 'seconds');
  near(track.distance, 250, 0.05, 'metres');
});

test('phones that do not report speed are not mistaken for standing still', () => {
  const track = new Track();
  for (let s = 0; s <= 200; s++) track.add({ ...north(1.4)(s), accuracy: 15, speed: null, time: s * 1000 });
  let quiet = 0;
  for (let s = 60; s <= 200; s++) if (!track.speedNow(s * 1000)) quiet++;
  near(track.distance, 280, 0.12, 'metres');
  assert.ok(track.speedNow(200_000) > 1 && quiet === 0);
});
