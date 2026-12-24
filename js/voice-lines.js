// Everything Baton says out loud. Each line is a recorded clip in /voice, made once by tools/make-voice.mjs.
// Whole sentences on purpose: gluing single words together is what makes phones sound robotic.

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', 'ten', 'twenty', 'thirty', 'forty', 'fifty'];
const words = (n) => (n < 20 ? ONES[n] : `${TENS[n / 10 | 0]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);

export const LAST_KM = 21;
const [FASTEST, SLOWEST] = [210, 900]; // seconds per kilometre

export const LINES = {
  // Sets, when the phone is two metres away
  back: 'A little further back. I need to see your feet.',
  seen: 'There you are. Stand still for a second.',
  'count-5': "That's five.",
  'count-10': 'Ten. Lovely.',
  'count-15': 'Fifteen. Keep breathing.',
  'count-20': 'Twenty! Look at you.',
  'count-25': 'Twenty five. Still smooth.',
  'count-30': 'Thirty! Wow.',
  'count-35': 'Thirty five. Nearly there.',
  'count-40': 'Forty. Amazing.',
  last: 'Last one.',
  done: "And that's your set. Well done.",
  // Outside
  start: 'Off we go. Nice and easy.',
  pause: 'Okay, paused. Take your time.',
  resume: "And we're off again.",
  walk: 'Walk for a bit.',
  run: "Nice and easy. Let's run.",
  finish: 'All done. That was a good one.',
  'km-1': "That's your first kilometre. Well done.",
};
for (let km = 2; km <= LAST_KM; km++) LINES[`km-${km}`] = `That's ${words(km)} kilometres.`;
for (let s = FASTEST; s <= SLOWEST; s += 10) {
  LINES[`pace-${s}`] = `Around ${words(s / 60 | 0)} minutes${s % 60 ? ` ${words(s % 60)}` : ''}.`;
}

/** The clip for a kilometre time, to the nearest ten seconds, or nothing if it is outside what we recorded. */
export const paceLine = (seconds) => {
  const name = `pace-${Math.round(seconds / 10) * 10}`;
  return LINES[name] ? [name] : [];
};
