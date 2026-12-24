// Passing the baton: the phone's own share sheet, or copy the link when there is none.

import { encodeBaton, NOTES } from './core/link.js';

export function batonUrl(store, note = 0) {
  const { crew, me, demo } = store.data;
  return `${location.origin}${location.pathname}#b=${encodeBaton({ crew, from: me.id, note, demo })}`;
}

/** @returns 'shared' | 'copied' | 'cancelled' | 'failed' */
export async function passBaton(store, { note = 0, text } = {}) {
  const url = batonUrl(store, note);
  const message = text ?? `${NOTES[note]}. My ghost is waiting for you on Baton.`;
  if (navigator.share) {
    try { await navigator.share({ text: message, url }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  return copy(`${message} ${url}`);
}

export async function shareImage(blob, text) {
  const file = new File([blob], 'baton.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'baton.png' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return 'saved';
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return 'failed'; }
}
