import { html } from '../html.js';
import { GOALS } from '../core/plan.js';
import { STAGES, AIMS } from '../core/gym.js';
import { aimsFor } from '../core/body.js';
import { rangeCard, bodyFields, readBody } from './setup.js';
import { sound } from '../sound.js';
import { saveFile } from '../share.js';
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
        <div class="stack" style="gap:10px"><h2>How long you have been training</h2><div class="choices">${STAGES.map((s, i) => option('stage', i, s.span, store.stage === i))}</div>
          ${store.data.gym?.plan && html`<p class="muted small">You shaped your own gym plan, so it stays as it is.</p>`}</div>
        <div class="stack" style="gap:10px"><h2>Height and weight</h2>
          ${me.body && rangeCard(me.body, store.stage)}
          <form class="stack" style="gap:10px">${bodyFields(me.body)}<button class="btn second">${me.body ? 'Update' : 'Save'}</button></form>
          ${me.body && html`<button class="link" data-do="noBody">Remove them from this phone</button>`}</div>
        <div class="stack" style="gap:10px"><h2>What you train for at the gym</h2><div class="choices">${aimsFor(me.body, AIMS).map(([id, a]) => option('aim', id, a.name, me.aim === id))}</div></div>
        <div class="stack" style="gap:10px"><h2>What you want from short sets</h2><div class="choices">${Object.entries(GOALS).map(([id, g]) => option('goal', id, g.name, (me.goal ?? 'habit') === id))}</div></div>
        <div class="stack" style="gap:10px"><h2>Moves that suit you</h2><div class="choices inline">${option('seated', '', 'Standing', !me.seated)}${option('seated', '1', 'Seated only', me.seated)}</div></div>
        <div class="stack" style="gap:10px"><h2>Sound and voice</h2><div class="choices inline">${option('sound', '1', 'On', store.data.sound)}${option('sound', '', 'Off', !store.data.sound)}</div></div>
        <div class="card stack">
          <h2>What Baton knows</h2>
          <p class="muted">Your camera is read on this phone only. No picture is shown, saved or sent. Your location, routes, height and weight stay on this phone too. Friends get your nickname, the days you moved, your pace, your last gym workout and your ghost: a few joint positions and your rhythm. The map company sees which area of the map you look at, as with any online map.</p>
        </div>
        <div class="card stack" style="gap:12px">
          <div><h2>Your profile</h2><p class="muted small">There is no password. Your profile and history live on this phone. Save a file to keep them safe, or to sign in on a new phone.</p></div>
          <div class="choices inline"><button class="choice" data-do="backup">Save my profile</button><button class="choice" data-do="restore">Restore</button></div>
          <input type="file" id="restore" accept=".json,application/json" hidden>
        </div>
        <div class="card tint stack" style="gap:12px">
          <div><h2>For reviewers: every stage</h2><p class="muted small">Open Baton as someone with training history. Your own data is not touched.</p></div>
          <div class="choices">${STAGES.map((s, i) => html`<button class="choice" data-do="sample" data-value="${i}" aria-pressed="${store.sample === i}">${s.span}<small>${['Two workouts in, learning the moves', 'A lift is ready to go up', 'A lift is stuck', 'A long history to look back on'][i]}</small></button>`)}</div>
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
      back: () => backToMe(app),
      stage(el) { store.setStage(Number(el.dataset.value)); app.go('you'); },
      sample(el) { sessionStorage.removeItem(`baton.sample${el.dataset.value}`); location.href = `${location.pathname}?try=${el.dataset.value}`; },
      async backup() { if (await saveFile(new File([store.backup()], 'baton-profile.json', { type: 'application/json' })) !== 'cancelled') app.toast('Profile saved.'); },
      restore: () => document.getElementById('restore').click(),
      goal: (el) => setMe({ goal: el.dataset.value }),
      aim: (el) => setMe({ aim: el.dataset.value }),
      noBody: () => setMe({ body: null }),
      submit(form) { const body = readBody(app, form); if (body) { setMe({ body }); app.toast('Saved on this phone.'); } },
      seated: (el) => setMe({ seated: Boolean(el.dataset.value) }),
      sound(el) { sound.on = Boolean(el.dataset.value); store.save({ sound: sound.on }); app.go('you'); },
      skip(el) { store.save({ dayOffset: dayOffset + Number(el.dataset.value) }); app.go('today'); },
      reset() {
        if (!confirming) return app.go('you', { confirming: true });
        store.reset();
        if (store.sample !== null) return backToMe(app);
        app.go('welcome');
      },
    },
    mount(root) {
      root.querySelector('#restore').addEventListener('change', async (e) => {
        const ok = e.target.files[0] && store.restore(await e.target.files[0].text());
        if (ok) app.go('today');
        app.toast(ok ? 'Welcome back. Everything is here.' : 'That is not a Baton profile file.');
      });
    },
  };
}
