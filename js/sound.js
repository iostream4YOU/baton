// Sound is how you follow the set when the phone is two metres away.
// Your reps climb a pentatonic scale. A rep in sync adds the harmony.
// The voice is recorded (see voice-lines.js), never the phone's own robotic one.

const SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
let ctx;
let speaking = [];
let turns = 0;
const clips = new Map();

export const sound = {
  on: true,

  /** Browsers only allow audio after a tap, so call this from a click. */
  unlock() {
    ctx ??= new (window.AudioContext ?? window.webkitAudioContext)();
    ctx.resume();
  },

  note(freq, { at = 0, length = 0.5, volume = 0.16, type = 'triangle' } = {}) {
    if (!this.on || !ctx) return;
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length);
  },

  rep(n) { this.note(SCALE[(n - 1) % SCALE.length]); },
  ghost(n) { this.note(SCALE[(n - 1) % SCALE.length] / 2, { volume: 0.05, type: 'sine' }); },
  sync(n) {
    const root = SCALE[(n - 1) % SCALE.length];
    [1.25, 1.5, 2].forEach((ratio, i) => this.note(root * ratio, { at: i * 0.05, length: 0.9, volume: 0.09 }));
  },
  count(last) { this.note(last ? 784 : 392, { length: last ? 0.6 : 0.2 }); },
  finish() { [0, 2, 4, 5, 7].forEach((step, i) => this.note(SCALE[step], { at: i * 0.1, length: 0.9 })); },

  /** Say one or more recorded lines, one after the other. A newer message replaces an older one. */
  async say(...names) {
    if (!this.on || !ctx) return;
    const turn = ++turns;
    const ready = await Promise.all(names.map(load)).catch(() => []); // no signal: stay quiet rather than use a robot voice
    if (turn !== turns || !this.on) return;
    speaking.forEach((clip) => clip.stop());
    speaking = [];
    let start = ctx.currentTime + 0.05;
    for (const buffer of ready) {
      const clip = ctx.createBufferSource();
      clip.buffer = buffer;
      clip.connect(ctx.destination);
      clip.start(start);
      speaking.push(clip);
      start += buffer.duration + 0.12;
    }
  },

  /** Fetch lines before they are needed, so they play on time. */
  prepare(...names) { if (this.on && ctx) names.forEach((name) => load(name).catch(() => {})); },
};

/** Each clip is about 15 KB, fetched once and kept. */
function load(name) {
  if (!clips.has(name)) {
    const url = new URL(`../voice/${name}.mp3`, import.meta.url);
    const loading = fetch(url).then((r) => { if (!r.ok) throw new Error(`No clip called ${name}`); return r.arrayBuffer(); }).then((data) => ctx.decodeAudioData(data));
    loading.catch(() => clips.delete(name)); // try again next time
    clips.set(name, loading);
  }
  return clips.get(name);
}
