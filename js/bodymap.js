// The tappable body: front and back views drawn as simple shapes, one region per body part.
// Each shape is the right half of a body centred on x = 0. The left half is its mirror image.

import { html } from './html.js';
import { BODY_PARTS } from './core/lessons.js';

const UPPER_ARM = 'M31 82C37 84 43 84 47 82C52 94 53 108 51 120C46 123 41 122 39 119C36 106 32 94 31 82Z';
const FOREARM = 'M39 124C43 127 48 127 52 124C58 136 60 150 60 164C57 167 53 167 51 165C46 152 40 138 39 124Z';
const DELTOID = 'M20 56C32 54 44 60 46 78C40 80 33 78 29 72C26 66 22 62 20 56Z';

const FRONT = {
  shoulders: [DELTOID],
  chest: ['M2 63C10 57 20 58 26 69C30 77 29 88 22 93C14 97 6 95 2 91Z'],
  arms: [UPPER_ARM, FOREARM],
  core: ['M2 97C10 100 18 99 24 96C25 110 23 124 25 138C20 150 10 158 2 160Z'],
  legs: ['M4 165C14 161 22 154 27 145C34 160 35 185 31 208C29 220 27 226 25 230C18 233 12 232 9 228C6 205 4 185 4 165Z'],
  calves: ['M10 240C16 243 22 243 26 239C31 255 30 272 25 290C23 300 22 304 21 308C18 310 15 310 13 308C10 285 8 262 10 240Z'],
};
const BACK = {
  shoulders: [DELTOID],
  back: ['M2 50C10 54 18 57 26 73C31 82 30 92 26 104C22 116 22 126 24 134C16 138 8 139 2 139Z'],
  arms: [UPPER_ARM, FOREARM],
  glutes: ['M2 144C10 142 19 140 26 142C33 152 34 166 30 176C22 182 10 182 2 177Z'],
  legs: ['M4 184C13 187 23 186 31 181C34 195 32 214 27 230C21 234 14 234 10 230C6 214 4 198 4 184Z'],
  calves: ['M10 240C16 243 22 243 26 239C34 254 32 274 25 290C23 300 22 304 21 308C18 310 15 310 13 308C10 296 4 262 10 240Z'],
};

const view = (regions, x, label, selected) => html`
  <g transform="translate(${x} 0)">
    <g fill="#A4AEA5" fill-opacity=".28"><ellipse cx="0" cy="25" rx="14" ry="18"/><path d="M-7 42H7L10 55H-10Z"/>
      ${[1, -1].map((side) => html`<g transform="scale(${side} 1)"><ellipse cx="58" cy="176" rx="6" ry="9"/><ellipse cx="18" cy="316" rx="8" ry="5"/></g>`)}</g>
    ${Object.entries(regions).map(([id, paths]) => html`
      <g class="region" data-do="part" data-value="${id}" aria-hidden="true" ${id === selected ? 'data-on' : ''}>
        ${[1, -1].map((side) => paths.map((d) => html`<path d="${d}" transform="scale(${side} 1)"/>`))}
      </g>`)}
    <text y="342" text-anchor="middle">${label}</text>
  </g>`;

/** Both views plus named buttons, so it also works with a keyboard, a screen reader or a big thumb. */
export const bodyMap = (selected) => html`
  <svg class="body" viewBox="0 0 310 350">${view(FRONT, 80, 'Front', selected)}${view(BACK, 230, 'Back', selected)}</svg>
  <div class="parts" role="group" aria-label="Body part">
    ${Object.entries(BODY_PARTS).map(([id, part]) => html`<button class="choice" data-do="part" data-value="${id}" aria-pressed="${id === selected}">${part.name}</button>`)}
  </div>`;
