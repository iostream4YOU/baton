// Decides today's set. Simple rules on purpose: easy to explain and never extreme.

import { MOVES, movesFor } from './moves.js';

export const METRES_PER_REP = 25;
export const LEVELS = [
  { name: 'Just starting', hint: 'New to this, or it has been a while', reps: 6 },
  { name: 'On and off', hint: 'Some weeks yes, some weeks no', reps: 9 },
  { name: 'Fairly active', hint: 'Moving most weeks already', reps: 14 },
];
/** What someone wants from this. It decides which moves come up, not how hard they are pushed. */
export const GOALS = {
  habit: { name: 'Build a habit', hint: 'A bit of everything, little and often', why: 'A bit of everything, to build your habit', moves: null },
  strong: { name: 'Feel stronger', hint: 'More squats, curls and raises', why: 'Picked to help you feel stronger', moves: ['squat', 'curl', 'raise', 'reach'] },
  energy: { name: 'Have more energy', hint: 'More knee lifts and star steps', why: 'Picked to get your energy up', moves: ['knee', 'jack', 'squat'] },
};
export const SIZES = {
  busy: { name: 'Busy day', factor: 0.5 },
  normal: { name: 'Normal', factor: 1 },
  good: { name: 'Good day', factor: 1.5 },
};
const COMEBACK_AFTER = 3; // last moved 3+ days ago means at least two missed days

/** After one missed day, suggest three easy reps. Nothing is said about the day that was missed. */
export const suggestedSize = ({ lastDay, today }) => (lastDay !== null && today - lastDay === 2 ? 'busy' : 'normal');

/** @returns {{reps, move, comeback, metresPerRep}} */
export function planSet({ level, seated, goal, size = 'normal', daysMoved = 0, lastDay = null, today, move }) {
  const comeback = lastDay !== null && today - lastDay >= COMEBACK_AFTER;
  const base = LEVELS[level].reps;
  const grown = Math.min(base * 2, base + Math.floor(daysMoved / 3)); // one more rep every third day you move
  const missedOne = lastDay !== null && today - lastDay === 2;
  const reps = missedOne && size === 'busy' ? 3 : Math.max(3, Math.round(grown * SIZES[size].factor * (comeback ? 0.6 : 1)));
  return { reps, comeback, move: pickMove({ seated, daysMoved, goal, move, today }), metresPerRep: METRES_PER_REP * (comeback ? 2 : 1) };
}

/** Do your friend's move with them, even a new one. Otherwise rotate daily through the moves you have. */
export function pickMove({ seated, daysMoved, goal, move, today }) {
  if (MOVES[move] && (!seated || MOVES[move].seated)) return move;
  const open = movesFor({ seated, daysMoved });
  const wanted = open.filter((id) => GOALS[goal]?.moves?.includes(id));
  const options = wanted.length ? wanted : open;
  return options[today % options.length];
}

/**
 * The first 12 days. It counts days you moved, not days on the calendar,
 * so a break never sends anyone backwards.
 */
export const PATH = [
  { day: 1, title: 'Make your first ghost', why: 'Any size counts. You only need to begin.' },
  { day: 2, title: 'Come back once', why: 'Your day 1 ghost, or a friend, is waiting beside you.', opens: 'curl' },
  { day: 4, title: 'Find your usual time', why: 'Try the same time of day as last time.', opens: 'raise' },
  { day: 6, title: 'Try a gym day', why: 'Your plan shows every exercise and remembers your weights.', opens: 'jack' },
  { day: 7, title: 'Your first week', why: 'See everything you and your crew moved, in one flight.' },
  { day: 9, title: 'Look back', why: 'Open Guide and watch your first ghost next to today.' },
  { day: 12, title: 'This is yours now', why: 'Twelve days of showing up. Bring someone new in.' },
];
export const nextStep = (daysMoved) => PATH.find((step) => step.day > daysMoved) ?? null;
