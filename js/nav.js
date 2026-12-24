// The floating bar. A glass lens slides to the tab you pick, stretching as it goes.
// You can also press and drag along the bar, and let go on the tab you want.

import { html, icons } from './html.js';
import { refract, Spring } from './glass.js';

const TABS = [['today', 'Today'], ['route', 'Route'], ['run', 'Record'], ['crew', 'Crew'], ['guide', 'Guide']];

export function createNav(nav, onPick) {
  nav.innerHTML = html`<i class="lens" aria-hidden="true"></i>${TABS.map(([id, label]) => html`<button data-tab="${id}" ${id === 'run' ? 'class=record-tab' : ''}>${id === 'run' ? html`<i></i>` : icons[id]}<span>${label}</span></button>`)}`;
  const lens = nav.querySelector('.lens');
  const buttons = [...nav.querySelectorAll('button')];
  const place = (b) => b.offsetLeft + b.offsetWidth / 2;
  const spring = new Spring(0, (x, speed) => {
    // Fast movement stretches the lens and thins it, like a drop of water.
    const stretch = Math.min(0.42, Math.abs(speed) / 2600);
    lens.style.transform = `translateX(${x - lens.offsetWidth / 2}px) scale(${1 + stretch}, ${1 - stretch * 0.45})`;
  }, { stiffness: 230, damping: 21 });
  refract(nav);

  let current;
  let drag = null;
  const buttonAt = (x) => buttons.reduce((a, b) => (Math.abs(place(b) - x) < Math.abs(place(a) - x) ? b : a));
  const local = (e) => e.clientX - nav.getBoundingClientRect().left;

  nav.addEventListener('pointerdown', (e) => { drag = { start: local(e), moved: false }; });
  nav.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const x = local(e);
    if (!drag.moved && Math.abs(x - drag.start) > 8) { drag.moved = true; nav.setPointerCapture(e.pointerId); nav.classList.add('dragging'); }
    if (drag.moved) spring.to(Math.max(place(buttons[0]), Math.min(place(buttons.at(-1)), x)));
  });
  const release = (e) => {
    if (drag?.moved) {
      const picked = buttonAt(local(e)).dataset.tab;
      if (e.type === 'pointerup') onPick(picked);
      if (e.type === 'pointercancel' && current) spring.to(place(current));
      navigator.vibrate?.(8);
      nav.dataset.dragged = '1';
      setTimeout(() => delete nav.dataset.dragged, 50);
    }
    drag = null;
    nav.classList.remove('dragging');
  };
  nav.addEventListener('pointerup', release);
  nav.addEventListener('pointercancel', release);
  nav.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab && !nav.dataset.dragged) onPick(tab.dataset.tab);
  });

  return {
    order: TABS.map(([id]) => id),
    /** Show the bar with one tab lit, or hide it. */
    show(id) {
      const wasHidden = nav.hidden;
      nav.hidden = !id;
      if (!id) return;
      for (const b of buttons) {
        if (b.dataset.tab === id) { b.setAttribute('aria-current', 'page'); current = b; } else b.removeAttribute('aria-current');
      }
      if (wasHidden || !spring.value) spring.jump(place(current)); else spring.to(place(current));
    },
  };
}
