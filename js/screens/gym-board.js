// The ghost of a friend's sets: their reps as white dots, yours filling in beside them in lime.

import { html } from '../html.js';
import { LIFTS, beside, kilos } from '../core/gym.js';

const MOST = 15; // dots that fit on one line

/** One dot per rep, or one for every five seconds of a hold. */
function dots(id, count, kind, empty = 0) {
  const size = LIFTS[id].hold ? 5 : 1;
  const [full, open] = [Math.round(count / size), Math.round(empty / size)];
  if (full + open > MOST) return html`<b class="${kind}">${count || empty}</b>`;
  return html`<span class="dots ${kind}" aria-hidden="true">${Array.from({ length: full }, () => html`<i></i>`)}${Array.from({ length: open }, () => html`<i class="open"></i>`)}</span>`;
}

/**
 * @param mine    finished sets as [kg, reps]
 * @param count   how many rows to show
 * @param target  reps planned for the next sets
 * @param rival   { name, sets } or null
 * @param now     row being worked on, or -1
 */
export function board({ id, mine, count = mine.length, target = 0, rival = null, now = -1, editable = false }) {
  const ghost = rival && beside(rival.sets, mine).rows;
  const unit = LIFTS[id].hold ? 'seconds' : 'reps';
  return html`<div class="board">${Array.from({ length: count }, (_, i) => {
    const set = mine[i];
    const theirs = ghost?.[i];
    const words = [`Set ${i + 1}.`, theirs && `${rival.name}, ${theirs.reps}.`, set ? `You, ${set[1]} ${unit}.` : i === now && 'Now.'].filter(Boolean).join(' ');
    const inside = html`<small>${i + 1}</small><span class="lines">
        ${theirs && dots(id, theirs.reps, 'theirs', theirs.missing)}
        ${set ? dots(id, set[1], 'mine') : dots(id, 0, 'mine', target)}</span>
      <span class="amount">${set ? html`${set[0] > 0 && html`<em>${kilos(set[0])}</em>`}<strong>${set[1]}</strong>` : ''}</span>`;
    return set && editable
      ? html`<button class="${i === now && 'now'}" data-do="edit" data-value="${i}" aria-label="${words} Tap to change it.">${inside}</button>`
      : html`<div class="${i === now && 'now'}" role="img" aria-label="${words}">${inside}</div>`;
  })}</div>`;
}
