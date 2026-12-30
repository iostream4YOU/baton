import { html } from '../html.js';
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
          <button class="btn glass" data-do="start">Set up my profile</button>
          <button class="link" data-do="back">Already have a profile? Sign in</button>
        </div>
      </section>`,
    actions: {
      start: () => app.go('questions'),
      back: () => app.go('welcomeBack'),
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
