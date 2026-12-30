// Crew state without a server.
//
// Every member has one record, and only that member's own phone ever changes it.
// So merging two copies of a crew is easy: for each person, keep the newer record.
// Links can be opened late, twice or out of order and no one's reps are lost.

export const MAX_CREW = 6;

export const newId = (length = 6) =>
  Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

/** days: { dayNumber: metres }. v goes up on every change. ghost, run and gym are packed (see ghost.js, track.js, gym.js).
 * plan is a gym plan this person shares, goal a crew challenge they started. last: 'set', 'run', 'gym' or 'plan'. */
export const newMember = (id, name) => ({ id, name, v: 1, days: {}, ghost: null, run: null, gym: null, plan: null, goal: null, last: 'set' });
export const newCrew = (member) => ({ id: newId(), members: { [member.id]: member } });

export function mergeMembers(a, b) {
  const merged = { ...a };
  for (const [id, member] of Object.entries(b)) {
    if (!merged[id] || member.v > merged[id].v) merged[id] = member;
  }
  return merged;
}

/** Record a finished set on my own record. */
export function addSet(member, { day, metres, ghost }) {
  return { ...member, v: member.v + 1, ghost, last: 'set', days: { ...member.days, [day]: (member.days[day] ?? 0) + metres } };
}

/** Record a finished run. Real metres count as real metres. run is packed (see track.js) and holds no places. */
export function addRun(member, { day, metres, run }) {
  return { ...member, v: member.v + 1, run, last: 'run', days: { ...member.days, [day]: (member.days[day] ?? 0) + Math.round(metres) } };
}

/** Record a finished gym workout. Every rep moves the crew, however heavy it was. */
export function addWorkout(member, { day, metres, gym }) {
  return { ...member, v: member.v + 1, gym, last: 'gym', days: { ...member.days, [day]: (member.days[day] ?? 0) + metres } };
}

/** Two phones can each add people before they meet. Keep me and the sender, then whoever moved last, so links stay readable. */
export function fitCrew(members, first) {
  const others = Object.values(members).filter((m) => !first.includes(m.id)).sort((a, b) => (lastDay(b) ?? 0) - (lastDay(a) ?? 0));
  return Object.fromEntries([...first.map((id) => members[id]), ...others].slice(0, MAX_CREW).map((m) => [m.id, m]));
}

const sum = (list) => list.reduce((a, b) => a + b, 0);
export const memberMetres = (member) => sum(Object.values(member.days));
export const lastDay = (member) => Object.keys(member.days).length ? Math.max(...Object.keys(member.days).map(Number)) : null;
export const crewMetres = (crew) => sum(Object.values(crew.members).map(memberMetres));

/** Who moved on a given day. */
export const moversOn = (crew, day) => Object.values(crew.members).filter((m) => m.days[day]);

/** The crew streak: days anyone moved. Quiet days pause it. Nothing resets it. */
export const crewStreak = (crew) => new Set(Object.values(crew.members).flatMap((m) => Object.keys(m.days))).size;

/** What friends did while I was away: { metres, names }. */
export function carriedSince(crew, myId, day) {
  const names = [];
  let metres = 0;
  for (const m of Object.values(crew.members)) {
    if (m.id === myId) continue;
    const moved = sum(Object.entries(m.days).filter(([d]) => Number(d) > day).map(([, v]) => v));
    if (moved) { names.push(m.name); metres += moved; }
  }
  return { metres, names };
}
