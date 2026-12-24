// The baton: the whole crew packed into the part of the URL after "#",
// which browsers never send to a server.

import { MAX_CREW } from './crew.js';
import { unpackGhost } from './ghost.js';
import { unpackRun } from './track.js';

export const NOTES = ['Your turn', 'Two minutes, I promise', 'Go easy, just show up', 'Missed you here'];
const VERSION = 1;
const DAYS_SENT = 60;

const encodeText = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decodeText = (text) => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

export function encodeBaton({ crew, from, note = 0, demo = false }) {
  const members = Object.values(crew.members).map((m) => {
    const days = Object.entries(m.days).map(([d, v]) => [Number(d), v]).sort((a, b) => a[0] - b[0]);
    // Fold days older than the window into the oldest one we send, so totals stay right.
    const kept = days.slice(-DAYS_SENT);
    if (days.length > kept.length) kept[0][1] += days.slice(0, -DAYS_SENT).reduce((s, d) => s + d[1], 0);
    let previous = 0;
    const packedDays = kept.map(([d, v]) => { const gap = d - previous; previous = d; return `${gap.toString(36)}.${v.toString(36)}`; }).join('_');
    const name = m.name === 'You' ? 'Your friend' : m.name; // tried the sample without choosing a nickname
    return [m.id, name, m.v, packedDays, m.ghost, m.run, m.last === 'run' ? 1 : 0];
  });
  return encodeText(JSON.stringify([VERSION, crew.id, from, note, demo ? 1 : 0, members]));
}

const isId = (v) => typeof v === 'string' && /^[a-z0-9]{2,12}$/.test(v);
const cleanName = (v) => String(v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) || 'Friend';
const wholeNumber = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;

/** Read a baton. Anyone can edit a link, so every field is checked. Returns null if it is not valid. */
export function decodeBaton(text) {
  try {
    const [version, crewId, from, note, demo, rows] = JSON.parse(decodeText(text));
    if (version !== VERSION || !isId(crewId) || !isId(from) || !Array.isArray(rows) || rows.length > MAX_CREW) return null;
    const members = {};
    for (const [id, name, v, packedDays, ghost, run, ranLast] of rows) {
      if (!isId(id) || !wholeNumber(v, 1e6)) return null;
      const days = {};
      let day = 0;
      for (const part of packedDays ? packedDays.split('_') : []) {
        const [gap, metres] = part.split('.').map((n) => parseInt(n, 36));
        day += gap;
        if (!wholeNumber(day, 1e5) || !wholeNumber(metres, 1e6)) return null;
        days[day] = metres;
      }
      members[id] = { id, name: cleanName(name), v, days, ghost: ghost && unpackGhost(ghost) ? ghost : null, run: run && unpackRun(run) ? run : null, last: ranLast ? 'run' : 'set' };
    }
    if (!members[from]) return null;
    return { crew: { id: crewId, members }, from, note: NOTES[note] ? note : 0, demo: demo === 1 };
  } catch {
    return null;
  }
}
