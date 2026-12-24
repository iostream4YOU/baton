import { html } from '../html.js';
import { LEVELS, GOALS } from '../core/plan.js';
import { demoBaton } from '../demo.js';
import { lockup } from '../logo.js';
import { heroStage } from './welcome-hero.js';
import { sound } from '../sound.js';

const TASTE = 3; // reps before the real thing

/** No explanation needed: one tap and you have trained with someone. */
export function welcome(app) {
  let hero;
  let reps = 0;

  function landed() {
    reps++;
    sound.rep(reps);
    sound.sync(reps);
    navigator.vibrate?.(14);
    const [title, text, button] = ['#title', '#text', '#go'].map((id) => document.querySelector(id));
    if (!title) return;
    if (reps < TASTE) {
      title.innerHTML = html`<span class="taste pop">${reps}</span>`;
      text.textContent = reps === 1 ? 'You landed together. That is the whole idea.' : 'Every rep moves both of you forward.';
      button.textContent = 'Again';
    } else {
      title.innerHTML = html`You and Meera, <span class="lime">in sync.</span>`;
      text.textContent = 'Friends leave you their ghost. You train beside it whenever you can.';
      button.textContent = "Take Meera's baton";
    }
  }

  return {
    html: html`
      <section class="welcome">
        <canvas id="hero" role="img" aria-label="Two glowing figures moving in step on a seafront at night, passing light between them"></canvas>
        <div class="top">${lockup}<h1 id="title" aria-live="polite">Never train <span class="lime">alone</span> again.</h1></div>
        <div class="panel glass">
          <p id="text" aria-live="polite">Meera is a sample friend. Tap to do one knee lift together.</p>
          <button class="btn main" id="go" data-do="go">Move with Meera</button>
          <button class="btn glass" data-do="start">Start my own crew</button>
        </div>
      </section>`,
    actions: {
      start: () => app.go('questions'),
      go() {
        if (reps < TASTE) { hero.rep(landed); return; }
        const { store } = app;
        store.signUp({ name: 'You', level: 0, seated: false });
        store.accept(demoBaton(store.today));
        app.go('workout');
      },
    },
    mount(root) {
      hero = heroStage(root.querySelector('#hero'), { bottom: root.querySelector('.panel').offsetHeight + 48, name: 'Meera' });
      return () => hero.destroy();
    },
  };
}

/** Four short questions. `baton` is set when a friend's link brought them here. */
export function questions(app, { baton = null, then = 'workout', step = 0, answers = {} } = {}) {
  const next = (change) => {
    const all = { ...answers, ...change };
    if (step < 3) return app.go('questions', { baton, then, step: step + 1, answers: all });
    app.store.signUp(all);
    if (baton) app.store.accept(baton);
    app.go(baton ? then : 'today');
  };
  const steps = [
    () => html`
      <h1>What should friends call you?</h1>
      <form class="stack" style="gap:16px">
        <input class="field" name="name" maxlength="16" autocomplete="nickname" enterkeyhint="next" placeholder="Nickname" aria-label="Nickname" required>
        <button class="btn main">Next</button>
      </form>
      <p class="muted small">Anyone with your crew's link can see it.</p>`,
    () => html`
      <h1>How much have you been moving lately?</h1>
      <p class="muted">This sets your first number of reps. Friends keep their own.</p>
      <div class="choices">${LEVELS.map((l, i) => html`<button class="choice" data-do="level" data-value="${i}">${l.name}<small>${l.hint}</small></button>`)}</div>`,
    () => html`
      <h1>What would you like most?</h1>
      <p class="muted">This picks your moves. Nothing here is about weight or looks.</p>
      <div class="choices">${Object.entries(GOALS).map(([id, g]) => html`<button class="choice" data-do="goal" data-value="${id}">${g.name}<small>${g.hint}</small></button>`)}</div>`,
    () => html`
      <h1>What suits you best?</h1>
      <p class="muted">You can change this any time.</p>
      <div class="choices">
        <button class="choice" data-do="seated" data-value="">Standing moves<small>Squats, knee lifts and more</small></button>
        <button class="choice" data-do="seated" data-value="1">Seated moves only<small>Everything works from a chair</small></button>
      </div>`,
  ];
  return {
    html: html`<section class="page"><p class="muted small">${step + 1} of 4</p>${steps[step]()}</section>`,
    actions: {
      submit(form) {
        const name = form.elements.name.value.trim();
        if (name) next({ name });
      },
      level: (el) => next({ level: Number(el.dataset.value) }),
      goal: (el) => next({ goal: el.dataset.value }),
      seated: (el) => next({ seated: Boolean(el.dataset.value) }),
    },
  };
}
