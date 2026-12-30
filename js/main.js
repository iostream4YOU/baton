// Starts the app, switches screens and routes taps.
// A screen is a function (app, params) => { html, nav?, actions?, mount? }.
//   actions: { name(element) } for elements with data-do="name"
//   mount(root) runs after render and may return a cleanup function

import { Store } from './store.js';
import { decodeBaton } from './core/link.js';
import { createNav } from './nav.js';
import { startLight } from './glass.js';
import { sound } from './sound.js';
import { welcome } from './screens/welcome.js';
import { questions, ready, welcomeBack } from './screens/setup.js';
import { receive } from './screens/receive.js';
import { today, rest } from './screens/today.js';
import { workout } from './screens/workout.js';
import { arrive, done, passed } from './screens/done.js';
import { route } from './screens/route.js';
import { crew } from './screens/crew.js';
import { guide, lesson } from './screens/guide.js';
import { gymPlan, gymEdit, gymDay, basics } from './screens/gym-plan.js';
import { gymSession } from './screens/gym-session.js';
import { gymDone } from './screens/gym-done.js';
import { you } from './screens/you.js';
import { run, runs } from './screens/run.js';
import { runDone } from './screens/run-done.js';

const SCREENS = { welcome, questions, ready, welcomeBack, receive, today, rest, workout, arrive, done, passed, route, crew, guide, lesson, basics, gymPlan, gymEdit, gymDay, gymSession, gymDone, you, run, runs, runDone };
const UPDATES_IN_PLACE = new Set(['today', 'you', 'runDone', 'gymDay', 'gymEdit', 'crew']);
const $ = (id) => document.getElementById(id);

const query = new URLSearchParams(location.search);

class App {
  store = new Store({ friendView: query.has('friend'), sample: /^[0-3]$/.test(query.get('try')) ? Number(query.get('try')) : null });
  current = null;
  cleanup = null;

  go(name, params = {}) {
    this.cleanup?.();
    const screen = SCREENS[name](this, params);
    this.current = screen;
    const box = $('screen');
    const scrolled = box.scrollTop;
    box.dataset.enter = this.#direction(name);
    this.name = name;
    box.innerHTML = screen.html;
    box.scrollTop = box.dataset.enter === 'still' ? scrolled : 0;
    nav.show(screen.nav);
    const cleanup = screen.mount?.($('screen'));
    this.cleanup = typeof cleanup === 'function' ? cleanup : null;
  }

  /** How the new screen arrives: from the side for tabs, rising for deeper screens, not at all for an update in place. */
  #direction(name) {
    if (name === this.name && UPDATES_IN_PLACE.has(name)) return 'still';
    const [from, to] = [nav.order.indexOf(this.name), nav.order.indexOf(name)];
    if (from < 0 || to < 0) return 'rise';
    return to > from ? 'right' : 'left';
  }

  toast(message) {
    $('toast').textContent = message;
    $('toast').classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600);
  }

  /** Say what happened after sharing. Returns true when the baton is on its way. */
  shared(result) {
    if (result === 'copied') this.toast('Link copied. Paste it to a friend.');
    if (result === 'saved') this.toast('Picture saved.');
    if (result === 'failed') this.toast('Could not share. Please try again.');
    return result === 'shared' || result === 'copied';
  }
}

const app = new App();
const nav = createNav($('nav'), (tab) => app.go(tab));
startLight($('phone'));

$('screen').addEventListener('click', (e) => {
  const element = e.target.closest('[data-do]');
  if (!element) return;
  if (sound.on) sound.unlock();
  app.current.actions?.[element.dataset.do]?.(element);
});
$('screen').addEventListener('submit', (e) => {
  e.preventDefault();
  app.current.actions?.submit?.(e.target);
});

/** Decide the first screen: a baton in the link, a returning user, or a newcomer. */
function start() {
  const { store } = app;
  sound.on = store.data.sound;
  const text = location.hash.match(/^#b=([\w-]+)$/)?.[1];
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  if (text) {
    const baton = decodeBaton(text);
    if (baton && store.me && baton.from === store.data.me.id) {
      store.accept(baton);
      app.go('today');
      app.toast('This is your own baton. Send it to a friend.');
      return;
    }
    if (baton) return app.go('receive', { baton });
    app.go(store.me ? 'today' : 'welcome');
    app.toast('That link is incomplete. Ask for it again.');
    return;
  }
  app.go(store.me ? 'today' : 'welcome');
}

/** The logo draws itself once, while the first screen gets ready underneath. */
function splash() {
  const cover = document.createElement('div');
  cover.id = 'splash';
  cover.innerHTML = `<svg viewBox="116 44 302 406" aria-hidden="true"><path class="arc" pathLength="1" d="M252.8 229A97 97 0 1 1 237 401.2"/><path class="stick" pathLength="1" d="M157 408L235 86"/></svg>`;
  $('phone').append(cover);
  setTimeout(() => cover.remove(), 1500);
}

/**
 * Wait until the CSS is really in use, not only downloaded. Safari holds back every stylesheet while an
 * earlier one is still on its way, and a canvas measured in that gap stays the wrong size.
 */
async function stylesReady() {
  const inUse = () => getComputedStyle(document.documentElement).getPropertyValue('--styles-ready').trim();
  const giveUp = performance.now() + 4000; // never keep someone waiting on a missing file
  while (!inUse() && performance.now() < giveUp) await new Promise((next) => setTimeout(next, 16));
}

await stylesReady();
window.addEventListener('hashchange', start);
splash();
start();
