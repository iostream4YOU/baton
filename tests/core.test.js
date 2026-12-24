import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, MOVE_IDS, STANDING, JOINTS, movesFor } from '../js/core/moves.js';
import { idealLoop, poseAt, repPose, packGhost, unpackGhost, guideGhost, GhostPlayer } from '../js/core/ghost.js';
import { RepCounter, TapCounter, BodySpace } from '../js/core/reps.js';
import { newMember, newCrew, mergeMembers, addSet, crewMetres, crewStreak, carriedSince } from '../js/core/crew.js';
import { encodeBaton, decodeBaton } from '../js/core/link.js';
import { planSet, PATH, GOALS, nextStep, suggestedSize } from '../js/core/plan.js';
import { LESSONS, EXERCISES, BODY_PARTS, VIDEOS, GYM_DAY } from '../js/core/lessons.js';
import { STOPS, stopNamed, ROUTE_LENGTH, locate, crossed } from '../js/core/route.js';

/** Act out `reps` reps at 30 fps with a little camera noise. */
function perform(moveId, { reps = 5, depth = 1, gap = 2, noise = 0.02 } = {}) {
  const counter = new RepCounter(moveId, MOVES[moveId].ideal(0));
  const cues = [];
  let seed = 1;
  const jitter = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * noise;
  for (let f = 0; f < reps * gap * 30 + 20; f++) {
    const t = f / 30;
    const phase = (t % gap) / gap;
    const p = t < reps * gap ? (depth * (1 - Math.cos(2 * Math.PI * phase))) / 2 : 0;
    const pose = MOVES[moveId].ideal(p).map(([x, y]) => [x + jitter(), y + jitter()]);
    const { cue } = counter.update(pose, t);
    if (cue) cues.push(cue);
  }
  return { counter, cues };
}

for (const id of MOVE_IDS) {
  test(`${id}: counts every rep once, and a partial-range beginner rep too`, () => {
    assert.equal(perform(id).counter.count, 5);
    assert.equal(perform(id, { depth: 0.85 }).counter.count, 5);
  });
  test(`${id}: standing still counts nothing`, () => {
    assert.equal(perform(id, { depth: 0, noise: 0.06 }).counter.count, 0);
  });
}

test('a half-depth squat gets a hint instead of a count', () => {
  const { counter, cues } = perform('squat', { depth: 0.42 });
  assert.equal(counter.count, 0);
  assert.ok(cues.includes(MOVES.squat.deeper));
});

test('a recorded ghost survives packing and keeps its shape', () => {
  const ghost = perform('squat').counter.toGhost();
  const back = unpackGhost(JSON.parse(JSON.stringify(packGhost(ghost))));
  assert.equal(back.beats.length, 5);
  assert.ok(Math.abs(back.beats[4] - ghost.beats[4]) < 0.3);
  ghost.loop.flat().forEach(([x, y], i) => {
    const [bx, by] = back.loop.flat()[i];
    assert.ok(Math.abs(bx - x) < 0.02 && Math.abs(by - y) < 0.02);
  });
});

test('every loop has 13 joints and alternating moves switch legs', () => {
  for (const id of MOVE_IDS) assert.equal(poseAt(idealLoop(id), 0.4).length, JOINTS.length);
  const g = guideGhost('knee');
  assert.ok(repPose(g, 0, 0.5)[9][1] > 1.2);
  assert.ok(repPose(g, 1, 0.5)[10][1] > 1.2);
});

test('the ghost adapts: a slow and a fast user both end up in sync', () => {
  for (const gap of [1.5, 2.4, 4]) {
    const player = new GhostPlayer(guideGhost('squat', 10, 2));
    const user = Array.from({ length: 8 }, (_, i) => 2.5 + i * gap);
    let inSync = 0;
    let next = 0;
    const ghostBeats = [];
    for (let t = 0; t < user.at(-1) + 1; t += 1 / 60) {
      if (player.tick(t).beat) ghostBeats.push(t);
      if (next < user.length && t >= user[next]) { player.onUserRep(user[next]); next++; }
    }
    for (const u of user) if (ghostBeats.some((g) => Math.abs(g - u) < 0.6)) inSync++;
    assert.ok(inSync >= 5, `gap ${gap}: only ${inSync} of 8 in sync`);
  }
});

test('tap mode ignores double taps and sends no body data', () => {
  const taps = new TapCounter('jack');
  assert.equal([1, 1.1, 2.5, 4].filter((t) => taps.tap(t)).length, 3);
  assert.equal(packGhost(taps.toGhost())[2], '');
});

test('body space gives the same pose near and far from the camera', () => {
  const camera = (size, cx) => {
    const marks = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
    BodySpace.LANDMARKS.forEach((m, j) => {
      marks[m] = { x: 1 - (cx + STANDING[j][0] * size) / 0.75, y: 1 - (0.1 + STANDING[j][1] * size), visibility: 0.9 };
    });
    return new BodySpace().read(marks, 0.75).pose;
  };
  const [near, far] = [camera(0.22, 0.4), camera(0.12, 0.3)];
  near.forEach(([x, y], j) => {
    assert.ok(Math.abs(x - far[j][0]) < 1e-6 && Math.abs(y - far[j][1]) < 1e-6);
    assert.ok(Math.abs(y - STANDING[j][1]) < 0.12);
  });
});

test('two friends moving at the same time both count after merging, in any order', () => {
  const [a, b] = [newMember('aa', 'Asha'), newMember('bb', 'Bo')];
  const crew = { id: 'crew', members: { aa: a, bb: b } };
  const phoneA = mergeMembers(crew.members, { aa: addSet(a, { day: 10, metres: 150, ghost: null }) });
  const phoneB = mergeMembers(crew.members, { bb: addSet(b, { day: 10, metres: 200, ghost: null }) });
  const [ab, ba] = [mergeMembers(phoneA, phoneB), mergeMembers(phoneB, phoneA)];
  assert.deepEqual(ab, ba);
  assert.deepEqual(mergeMembers(ab, phoneA), ab);
  assert.equal(crewMetres({ members: ab }), 350);
});

test('the streak pauses on quiet days and never resets', () => {
  let m = newMember('aa', 'Asha');
  for (const day of [1, 2, 9]) m = addSet(m, { day, metres: 25, ghost: null });
  assert.equal(crewStreak({ members: { aa: m } }), 3);
  assert.deepEqual(carriedSince({ members: { aa: m } }, 'zz', 2), { metres: 25, names: ['Asha'] });
});

test('a baton link round-trips, stays short, and rejects junk', () => {
  let me = newMember('aa', 'आशा 🔥');
  for (let d = 20000; d < 20030; d++) me = addSet(me, { day: d, metres: 225, ghost: packGhost(perform('squat').counter.toGhost()) });
  const crew = newCrew(me);
  const text = encodeBaton({ crew, from: 'aa', note: 2 });
  assert.deepEqual(decodeBaton(text).crew, crew);
  assert.ok(text.length < 1200, `${text.length} characters`);
  for (const bad of ['', 'nope', text.slice(0, -20), btoa('[1,2,3]')]) assert.equal(decodeBaton(bad), null);
});

test('plans fit the person, and coming back is shorter and worth double', () => {
  const me = { level: 1, seated: false, today: 100 };
  assert.equal(planSet({ ...me, lastDay: 99 }).reps, 9);
  assert.equal(planSet({ ...me, lastDay: 99, size: 'busy' }).reps, 5);
  const back = planSet({ ...me, lastDay: 95 });
  assert.ok(back.comeback && back.reps === 5 && back.metresPerRep === 50);
  assert.ok(MOVES[planSet({ ...me, seated: true, move: 'squat' }).move].seated);
  assert.equal(planSet({ ...me, move: 'jack' }).move, 'jack');
});

test('the route: landmarks are crossed once and laps continue', () => {
  assert.equal(crossed(stopNamed('Nariman Point').at - 10, stopNamed('Nariman Point').at + 10).name, 'Nariman Point');
  assert.equal(crossed(100, 200), null);
  assert.equal(crossed(200, 300).name, 'Royal Bombay Yacht Club');
  assert.equal(crossed(ROUTE_LENGTH - 5, ROUTE_LENGTH + 5).name, 'Juhu Beach');
  assert.equal(locate(ROUTE_LENGTH + 5).lap, 1);
  assert.ok(ROUTE_LENGTH > 32000 && ROUTE_LENGTH < 35000);
});

test('new moves open with days moved, and seated people never wait', () => {
  assert.deepEqual(movesFor({ seated: false, daysMoved: 0 }), ['squat', 'knee', 'reach']);
  assert.equal(movesFor({ seated: false, daysMoved: 6 }).length, 6);
  assert.ok(movesFor({ seated: true }).every((id) => MOVES[id].seated) && movesFor({ seated: true }).length === 3);
  for (const { day, opens } of PATH) if (opens) assert.equal(MOVES[opens].unlockAt, day);
  assert.equal(nextStep(0).day, 1);
  assert.equal(nextStep(12), null);
});

test('every move has a full lesson, and the gym day only uses moves we teach', () => {
  for (const id of MOVE_IDS) {
    assert.ok(LESSONS[id].steps.length >= 3 && LESSONS[id].fixes.length >= 2 && LESSONS[id].gym);
    if (MOVES[id].side) for (const p of [0, 0.5, 1]) assert.ok(MOVES[id].side(p).flat().every(Number.isFinite));
  }
  assert.ok(GYM_DAY.every((s) => !s.move || MOVES[s.move]));
});

test('every body part has an exercise, and every exercise can be demonstrated', () => {
  for (const part of Object.values(BODY_PARTS)) assert.ok(part.exercises.length && part.exercises.every((id) => EXERCISES[id]));
  const taught = new Set(Object.values(BODY_PARTS).flatMap((part) => part.exercises));
  for (const [id, exercise] of Object.entries(EXERCISES)) {
    assert.ok(taught.has(id) && LESSONS[id] && VIDEOS[id].id.length === 11);
    for (const view of [exercise.ideal, exercise.side].filter(Boolean)) {
      for (const p of [0, 0.5, 1]) assert.ok(view(p).length === 13 && view(p).flat().every(Number.isFinite), `${id} at ${p}`);
    }
  }
});

test('someone starting alone reaches a landmark on day 2, another by day 6, and one missed day only makes the next set smaller', () => {
  let member = newMember('aa', 'Asha');
  const landmarkDays = [];
  for (let day = 1; day <= 7; day++) {
    const before = crewMetres({ members: { member } });
    const { reps, metresPerRep } = planSet({ level: 0, seated: false, today: day, lastDay: day - 1, daysMoved: day - 1 });
    member = addSet(member, { day, metres: reps * metresPerRep, ghost: null });
    if (crossed(before, crewMetres({ members: { member } }))) landmarkDays.push(day);
  }
  assert.deepEqual(landmarkDays, [2, 6]);
  assert.equal(suggestedSize({ lastDay: 8, today: 10 }), 'busy');
  assert.equal(suggestedSize({ lastDay: 9, today: 10 }), 'normal');
  for (const level of [0, 1, 2]) assert.equal(planSet({ level, seated: false, today: 10, lastDay: 8, daysMoved: 20, size: 'busy' }).reps, 3);
});

test('a goal changes which moves come up, never how hard they are, and always leaves something to do', () => {
  for (const [goal, { moves }] of Object.entries(GOALS)) {
    for (const seated of [false, true]) {
      for (let today = 100; today < 112; today++) {
        const plan = planSet({ level: 1, seated, goal, today, lastDay: today - 1, daysMoved: 8 });
        assert.equal(plan.reps, planSet({ level: 1, seated, goal: 'habit', today, lastDay: today - 1, daysMoved: 8 }).reps);
        assert.ok(MOVES[plan.move] && (!seated || MOVES[plan.move].seated));
        if (moves && !seated) assert.ok(moves.includes(plan.move), `${goal}: ${plan.move}`);
      }
    }
  }
});
