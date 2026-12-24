// The Baton mark: a "b" whose stem is the baton and whose bowl is a lap still being run.

import { html } from './html.js';

export const LAP = 'M260.1 199A122 122 0 1 1 224.2 422.6A25 25 0 0 1 249.9 379.7A72 72 0 1 0 245.5 259.1Z';
export const STICK = [157, 408, 235, 86];

export const mark = (className = 'mark') => html`<svg class="${className}" viewBox="116 44 302 406" aria-hidden="true"><path class="lap" d="${LAP}"/><path class="stick" d="M${STICK[0]} ${STICK[1]}L${STICK[2]} ${STICK[3]}" stroke-width="66" stroke-linecap="round"/></svg>`;
export const lockup = html`<span class="lockup" role="img" aria-label="Baton">${mark()}<b aria-hidden="true">baton</b></span>`;

/** The same mark for canvas pictures. x and y are the top left corner. */
export function drawMark(ctx, x, y, height) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(height / 406, height / 406);
  ctx.translate(-116, -44);
  ctx.fillStyle = '#F4F7F2';
  ctx.fill(new Path2D(LAP));
  ctx.beginPath();
  ctx.moveTo(STICK[0], STICK[1]);
  ctx.lineTo(STICK[2], STICK[3]);
  Object.assign(ctx, { strokeStyle: '#B7FF00', lineWidth: 66, lineCap: 'round' });
  ctx.stroke();
  ctx.restore();
}
