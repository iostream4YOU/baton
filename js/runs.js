// Your runs stay on this phone. Each one is kept in full, with a small outline for lists.

import { distanceAt } from './core/track.js';

const INDEX = 'baton.runs';
const LIVE = 'baton.live';
const detailKey = (id) => `baton.run.${id}`;
const KEEP = 60;

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const round = (n, places) => Number(n.toFixed(places));
const pack = (points) => points.map((p) => [round(p.lat, 6), round(p.lon, 6), round(p.t, 1), round(p.d, 1), round(p.v, 2), p.gap ? 1 : 0]);
const unpack = (rows) => rows.map(([lat, lon, t, d, v, gap]) => ({ lat, lon, t, d, v, ...(gap && { gap: true }) }));

export const listRuns = () => read(INDEX, []);
export const loadRun = (id) => {
  const run = listRuns().find((r) => r.id === id);
  return run && { ...run, points: unpack(read(detailKey(id), [])) };
};

/**
 * Save a finished run. If the phone is full, the oldest detailed routes make room, but their numbers stay.
 * If even that is not enough, everything is put back as it was and the answer is false.
 */
export function saveRun(run) {
  const { points, ...summary } = run;
  const every = (n) => points.filter((_, i) => i % n === 0 || i === points.length - 1 || points[i].gap);
  const detail = JSON.stringify(pack(every(Math.ceil(points.length / 4000))));
  const outline = every(Math.ceil(points.length / 60)).map((p) => [round(p.lat, 5), round(p.lon, 5)]);
  const older = listRuns();
  const index = JSON.stringify([{ ...summary, outline }, ...older].slice(0, KEEP));
  const moved = [];
  for (const candidate of [null, ...older.toReversed()]) {
    if (candidate) {
      const key = detailKey(candidate.id);
      const text = localStorage.getItem(key);
      if (text === null) continue;
      moved.push([key, text]);
      localStorage.removeItem(key);
    }
    try {
      localStorage.setItem(detailKey(run.id), detail);
      localStorage.setItem(INDEX, index);
      older.slice(KEEP - 1).forEach((r) => localStorage.removeItem(detailKey(r.id)));
      return true;
    } catch {
      localStorage.removeItem(detailKey(run.id));
    }
  }
  moved.forEach(([key, text]) => { try { localStorage.setItem(key, text); } catch { /* cannot happen: it fitted before */ } });
  return false;
}

export function deleteRun(id) {
  localStorage.removeItem(detailKey(id));
  localStorage.setItem(INDEX, JSON.stringify(listRuns().filter((r) => r.id !== id)));
}
export function deleteAllRuns() {
  listRuns().forEach((r) => localStorage.removeItem(detailKey(r.id)));
  [INDEX, LIVE].forEach((key) => localStorage.removeItem(key));
}

// ---------- a run in progress, so a closed tab or empty battery does not lose it ----------

export function keepLive(track, startedAt) {
  try {
    localStorage.setItem(LIVE, JSON.stringify({ startedAt, savedAt: Date.now(), points: pack(track.points), ...numbers(track) }));
  } catch { /* phone is full: carry on recording in memory */ }
}
export const clearLive = () => { try { localStorage.removeItem(LIVE); } catch { /* storage is blocked: nothing was kept */ } };
export function unfinishedRun() {
  const live = read(LIVE, null);
  if (!live || live.distance < 50) return null;
  const points = unpack(live.points);
  const track = { ...live, points, profile: (n = 24) => Array.from({ length: n }, (_, i) => distanceAt(points, (live.moving * (i + 1)) / n)) };
  return { ...live, track };
}

const numbers = ({ distance, moving, climb, hasAltitude, estimated, splits }) => ({ distance, moving, climb, hasAltitude, estimated, splits });

/** Turn a Track (or a recovered one) into the record we keep. */
export function toRun(track, { id, startedAt, kind }) {
  const { distance, moving, climb, hasAltitude, estimated, splits, points } = track;
  return { id, startedAt, kind, metres: distance, seconds: moving, climb: hasAltitude ? climb : null, estimated, splits, points };
}
