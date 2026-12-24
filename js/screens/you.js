import { html } from '../html.js';
import { LEVELS, GOALS } from '../core/plan.js';
import { sound } from '../sound.js';
import { friendBanner, backToMe } from './today.js';

export function you(app, { confirming = false } = {}) {
  const { store } = app;
  const { me, dayOffset } = store.data;
  const setMe = (change) => { store.save({ me: { ...me, ...change } }); app.go('you'); };
  const option = (action, value, label, on) => html`<button class="choice" data-do="${action}" data-value="${value}" aria-pressed="${on}">${label}</button>`;
  return {
    html: html`
      <section class="page">
        <div><button class="link" data-do="home">Back</button></div>
        ${friendBanner(app)}
        <h1>${store.me.name === 'You' ? 'Your settings' : store.me.name}</h1>
        <div class="stack" style="gap:10px"><h2>How much you move now</h2><div class="choices">${LEVELS.map((l, i) => option('level', i, l.name, me.level === i))}</div></div>
        <div class="stack" style="gap:10px"><h2>What you want most</h2><div class="choices">${Object.entries(GOALS).map(([id, g]) => option('goal', id, g.name, (me.goal ?? 'habit') === id))}</div></div>
        <div class="stack" style="gap:10px"><h2>Moves that suit you</h2><div class="choices inline">${option('seated', '', 'Standing', !me.seated)}${option('seated', '1', 'Seated only', me.seated)}</div></div>
        <div class="stack" style="gap:10px"><h2>Sound and voice</h2><div class="choices inline">${option('sound', '1', 'On', store.data.sound)}${option('sound', '', 'Off', !store.data.sound)}</div></div>
        <div class="card stack">
          <h2>What Baton knows</h2>
          <p class="muted">Your camera is read on this phone only. No picture is shown, saved or sent. Your location and your routes stay on this phone too. Friends get your nickname, the days you moved, your pace and your ghost: a few joint positions and your rhythm. The map company sees which area of the map you look at, as with any online map.</p>
        </div>
        <div class="card tint stack" style="gap:12px">
          <div><h2>For reviewers: skip ahead</h2><p class="muted small">See day 2, or what happens after a break, without waiting.${dayOffset > 0 && ` You are ${dayOffset} days ahead.`}</p></div>
          <div class="choices inline"><button class="choice" data-do="skip" data-value="1">Next day</button><button class="choice" data-do="skip" data-value="4">Miss 3 days</button></div>
        </div>
        <button class="link" data-do="reset">${confirming ? 'Tap again to erase everything on this phone' : 'Start over'}</button>
        <p class="muted small center">General movement guidance, not medical advice.</p>
      </section>`,
    actions: {
      home: () => app.go('today'),
      back: backToMe,
      level: (el) => setMe({ level: Number(el.dataset.value) }),
      goal: (el) => setMe({ goal: el.dataset.value }),
      seated: (el) => setMe({ seated: Boolean(el.dataset.value) }),
      sound(el) { sound.on = Boolean(el.dataset.value); store.save({ sound: sound.on }); app.go('you'); },
      skip(el) { store.save({ dayOffset: dayOffset + Number(el.dataset.value) }); app.go('today'); },
      reset() {
        if (!confirming) return app.go('you', { confirming: true });
        store.reset();
        app.go('welcome');
      },
    },
  };
}
