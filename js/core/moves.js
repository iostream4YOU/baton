// The beginner moves. Adding a move = adding one entry to MOVES.
//
// A pose is 13 joints as [x, y] pairs in "body units": the torso is 1 unit long,
// the floor is y = 0, y points up, and x = 0 is the middle of the body.
// Left/right are mirrored, like looking in a mirror.

export const JOINTS = ['nose', 'lSho', 'rSho', 'lElb', 'rElb', 'lWri', 'rWri', 'lHip', 'rHip', 'lKne', 'rKne', 'lAnk', 'rAnk'];
export const J = Object.fromEntries(JOINTS.map((name, i) => [name, i]));

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const mid = (pose, a, b) => [(pose[a][0] + pose[b][0]) / 2, (pose[a][1] + pose[b][1]) / 2];
export const fromAngle = ([x, y], degrees, length) => {
  const r = (degrees * Math.PI) / 180;
  return [x + Math.cos(r) * length, y + Math.sin(r) * length];
};

/** Build a left/right symmetric pose from the right-hand side of the body. */
function symmetric({ head, sho, elb, wri, hip, kne, ank }) {
  const m = ([x, y]) => [-x, y];
  return [head, m(sho), sho, m(elb), elb, m(wri), wri, m(hip), hip, m(kne), kne, m(ank), ank];
}

export const STANDING = symmetric({
  head: [0, 3.2], sho: [0.36, 2.7], elb: [0.5, 2.13], wri: [0.54, 1.62],
  hip: [0.2, 1.7], kne: [0.23, 0.87], ank: [0.24, 0.05],
});

/** Side view, facing right. Both sides of the body sit almost on top of each other. */
export function sideOn({ head, sho, elb, wri, hip, kne, ank, farKne = kne, farAnk = ank, farElb = elb, farWri = wri }) {
  const near = ([x, y]) => [x + 0.05, y];
  const far = ([x, y]) => [x - 0.05, y];
  return [head, far(sho), near(sho), far(farElb), near(elb), far(farWri), near(wri), far(hip), near(hip), far(farKne), near(kne), far(farAnk), near(ank)];
}
const SIDE = { head: [0.06, 3.2], sho: [0, 2.7], elb: [-0.02, 2.12], wri: [0.06, 1.6], hip: [0, 1.7], kne: [0.04, 0.87], ank: [0, 0.05] };

/** Swap left and right, so a knee lift recorded on one leg can play on the other. */
export function mirrorPose(pose) {
  const flip = ([x, y]) => [-x, y];
  const out = [flip(pose[0])];
  for (let i = 1; i < pose.length; i += 2) out.push(flip(pose[i + 1]), flip(pose[i]));
  return out;
}

export const MOVES = {
  squat: {
    name: 'Squat', bestView: 'side', plural: 'squats', count: 'squat', seated: false,
    how: 'Sit back like there is a chair behind you, then stand tall.',
    easier: 'Easier: use a real chair. Sit, then stand.',
    deeper: 'Go a touch lower and it counts',
    /** 0 = resting, 1 = full range. `rest` is this person's own standing pose. */
    signal(pose, rest) {
      const height = (p) => mid(p, J.lHip, J.rHip)[1] - mid(p, J.lAnk, J.rAnk)[1];
      return clamp01((height(rest) - height(pose)) / 0.55);
    },
    /** The textbook pose at progress p (0..1). Used by the guide and by tap mode. */
    ideal: (p) => symmetric({
      head: [0, 3.2 - 0.82 * p], sho: [0.36, 2.7 - 0.8 * p],
      elb: [0.5 - 0.04 * p, 2.13 - 0.42 * p], wri: [0.54 - 0.36 * p, 1.62 + 0.12 * p],
      hip: [0.2 + 0.03 * p, 1.7 - 0.72 * p], kne: [0.23 + 0.27 * p, 0.87 - 0.02 * p], ank: [0.24 + 0.08 * p, 0.05],
    }),
    side: (p) => {
      const kne = [0.04 + 0.36 * p, 0.87 - 0.1 * p];
      const hip = fromAngle(kne, 92 + 76 * p, 0.83);
      const sho = fromAngle(hip, 90 - 38 * p, 1);
      const elb = fromAngle(sho, -92 + 90 * p, 0.58);
      return sideOn({ head: fromAngle(sho, 84 - 20 * p, 0.5), sho, elb, wri: fromAngle(elb, -82 + 84 * p, 0.52), hip, kne, ank: SIDE.ank });
    },
  },

  jack: {
    name: 'Star step', plural: 'star steps', count: 'star step', seated: false, unlockAt: 6,
    how: 'Step wide and sweep both arms up. Step back in. No jumping needed.',
    easier: 'Easier: step one foot out at a time.',
    deeper: 'Sweep your arms a little higher',
    signal(pose, rest) {
      const lift = mid(pose, J.lWri, J.rWri)[1] - mid(pose, J.lSho, J.rSho)[1];
      const spread = (p) => Math.abs(p[J.rAnk][0] - p[J.lAnk][0]);
      const arms = clamp01((lift + 0.9) / 1.6);
      const feet = clamp01((spread(pose) - spread(rest)) / 0.5);
      return clamp01(arms * 0.75 + feet * 0.25);
    },
    ideal: (p) => {
      const sho = [0.36, 2.7 - 0.03 * p];
      const elb = fromAngle(sho, -76 + 136 * p, 0.58);
      return symmetric({
        head: [0, 3.2 - 0.03 * p], sho, elb, wri: fromAngle(elb, -82 + 152 * p, 0.52),
        hip: [0.2 + 0.03 * p, 1.7 - 0.05 * p], kne: [0.23 + 0.24 * p, 0.87], ank: [0.24 + 0.44 * p, 0.05],
      });
    },
  },

  knee: {
    name: 'Knee lift', plural: 'knee lifts', count: 'knee lift', seated: false, alternates: true,
    how: 'March on the spot. Lift one knee, then the other.',
    easier: 'Easier: keep one hand on a wall.',
    deeper: 'Lift that knee a little higher',
    signal(pose, rest) {
      const lift = (k) => pose[k][1] - rest[k][1];
      return clamp01(Math.max(lift(J.lKne), lift(J.rKne)) / 0.5);
    },
    /** True when the lifted leg is the right one, so the recorder can store every rep as a left lift. */
    isMirrored: (pose) => pose[J.rKne][1] > pose[J.lKne][1],
    ideal: (p) => {
      const pose = STANDING.map((point) => [...point]);
      pose[J.lKne] = [-0.27, 0.87 + 0.72 * p];
      pose[J.lAnk] = [-0.24, 0.05 + 0.78 * p];
      pose[J.rElb] = [0.52, 2.13 + 0.1 * p];
      pose[J.rWri] = [0.54 - 0.22 * p, 1.62 + 0.86 * p];
      pose[J.lElb] = [-0.56, 2.13 + 0.03 * p];
      pose[J.lWri] = [-0.54 - 0.14 * p, 1.62 + 0.06 * p];
      return pose;
    },
    side: (p) => {
      const kne = fromAngle(SIDE.hip, -88 + 84 * p, 0.83);
      const farElb = fromAngle(SIDE.sho, -92 + 42 * p, 0.58);
      const elb = fromAngle(SIDE.sho, -92 - 32 * p, 0.58);
      return sideOn({ ...SIDE, kne, ank: fromAngle(kne, -92, 0.82), farKne: SIDE.kne, farAnk: SIDE.ank, elb, wri: fromAngle(elb, -82 + 20 * p, 0.52), farElb, farWri: fromAngle(farElb, -80 + 130 * p, 0.52) });
    },
  },

  reach: {
    name: 'Sky reach', plural: 'sky reaches', count: 'sky reach', seated: true,
    how: 'Hands at your shoulders. Reach both arms to the ceiling, then lower.',
    easier: 'Works standing or sitting on a chair.',
    deeper: 'Reach a little further up',
    signal(pose) {
      return clamp01((mid(pose, J.lWri, J.rWri)[1] - mid(pose, J.lSho, J.rSho)[1] - 0.1) / 0.75);
    },
    ideal: (p) => symmetric({
      head: [0, 3.2 + 0.02 * p], sho: [0.36, 2.7 + 0.05 * p],
      elb: [0.62 - 0.16 * p, 2.24 + 1.06 * p], wri: [0.46 - 0.06 * p, 2.72 + 1.1 * p],
      hip: [0.2, 1.7], kne: [0.23, 0.87], ank: [0.24, 0.05],
    }),
    side: (p) => {
      const elb = fromAngle(SIDE.sho, -58 + 144 * p, 0.58);
      return sideOn({ ...SIDE, elb, wri: fromAngle(elb, 98 - 8 * p, 0.52) });
    },
  },

  curl: {
    name: 'Arm curl', bestView: 'side', plural: 'arm curls', count: 'arm curl', seated: true, unlockAt: 2,
    how: 'Elbows by your sides. Bring your hands up to your shoulders, then lower slowly.',
    easier: 'Easier: empty hands. Later: a water bottle in each.',
    deeper: 'Bring your hands a little closer to your shoulders',
    signal(pose) {
      return clamp01((mid(pose, J.lWri, J.rWri)[1] - mid(pose, J.lElb, J.rElb)[1] + 0.35) / 0.72);
    },
    ideal: (p) => symmetric({
      head: [0, 3.2], sho: [0.36, 2.7], elb: [0.48, 2.13], wri: [0.52 - 0.04 * p, 1.62 + 0.98 * p],
      hip: [0.2, 1.7], kne: [0.23, 0.87], ank: [0.24, 0.05],
    }),
    side: (p) => {
      const elb = [0.02, 2.12];
      return sideOn({ ...SIDE, elb, wri: fromAngle(elb, -84 + 156 * p, 0.52) });
    },
  },

  raise: {
    name: 'Side raise', plural: 'side raises', count: 'side raise', seated: true, unlockAt: 4,
    how: 'Lift both arms out to the sides, up to shoulder height. Lower slowly.',
    easier: 'Easier: bend your elbows a little.',
    deeper: 'Lift your arms closer to shoulder height',
    signal(pose) {
      return clamp01((mid(pose, J.lWri, J.rWri)[1] - mid(pose, J.lSho, J.rSho)[1] + 0.88) / 0.78);
    },
    ideal: (p) => {
      const sho = [0.36, 2.7];
      const elb = fromAngle(sho, -78 + 76 * p, 0.58);
      return symmetric({ head: [0, 3.2], sho, elb, wri: fromAngle(elb, -84 + 84 * p, 0.52), hip: [0.2, 1.7], kne: [0.23, 0.87], ank: [0.24, 0.05] });
    },
  },
};

export const MOVE_IDS = Object.keys(MOVES);

/** Moves open up as you show up, so there is never a wall of choices. Seated people get every seated move at once. */
export const movesFor = ({ seated, daysMoved = 0 }) =>
  MOVE_IDS.filter((id) => (seated ? MOVES[id].seated : daysMoved >= (MOVES[id].unlockAt ?? 0)));
