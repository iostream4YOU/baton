// Tiny HTML helper. Every ${value} is escaped, because names arrive from links other people send.

class Safe { constructor(text) { this.text = text; } toString() { return this.text; } }
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const render = (v) => {
  if (v instanceof Safe) return v.text;
  if (Array.isArray(v)) return v.map(render).join('');
  if (v === null || v === undefined || v === false) return '';
  return String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);
};
export const html = (strings, ...values) => new Safe(strings.reduce((out, s, i) => out + s + (i < values.length ? render(values[i]) : ''), ''));

export const distance = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** A name in the middle of a sentence. Only the stand-in name changes. */
export const inside = (name) => (name === 'Your friend' ? 'your friend' : name);
export const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
export const listNames = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

const icon = (body) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${new Safe(body)}</svg>`;
export const icons = {
  close: icon('<path d="M6 6l12 12M18 6 6 18"/>'),
  play: icon('<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>'),
  sun: icon('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>'),
  moon: icon('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
  lock: icon('<rect x="5" y="11" width="14" height="9" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  history: icon('<path d="M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4.5l3 1.8"/>'),
  picture: icon('<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9.5" cy="9.5" r="1.5"/><path d="m5 17 4.5-4 3 2.5L16 12l4 4"/>'),
  locate: icon('<path d="M20 4 4 11l7 2 2 7z"/>'),
  settings: icon('<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
  today: icon('<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'),
  route: icon('<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>'),
  crew: icon('<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0M16 4.9a3.5 3.5 0 0 1 0 6.2M17.5 14.6A6 6 0 0 1 21 20"/>'),
  guide: icon('<path d="M12 7v13M12 7a4 4 0 0 0-4-3H3v13h6a3 3 0 0 1 3 3 3 3 0 0 1 3-3h6V4h-5a4 4 0 0 0-4 3z"/>'),
  you: icon('<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
};
