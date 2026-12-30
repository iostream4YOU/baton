import { html, distance, plural, icons, inside, times } from '../html.js';
import { MOVES } from '../core/moves.js';
import { NOTES } from '../core/link.js';
import { PATH } from '../core/plan.js';
import { crossed, locate } from '../core/route.js';
import { crewStreak } from '../core/crew.js';
import { unpackGhost } from '../core/ghost.js';
import { passBaton, samePhoneUrl, shareImage } from '../share.js';
import { FigureScene } from '../stage/figure.js';
import { Celebration } from '../stage/celebration.js';
import { Handoff } from '../stage/handoff.js';
import { runDone } from './run-done.js';
import { gymDone } from './gym-done.js';
import { friendKey } from '../store.js';
import { drawCard, cardBlob } from '../card.js';

/** Shown only when the set carried the crew past a landmark. Otherwise straight to "done". */
export function arrive(app, result) {
  const place = crossed(result.before, result.after);
  const [next, screen, label] = result.run ? ['runDone', runDone, 'See my run'] : result.workout ? ['gymDone', gymDone, 'See my workout'] : ['done', done, 'Pass the baton'];
  if (!place) return screen(app, result);
  const { store } = app;
  const crew = [store.me, ...store.friends].slice(0, 6)
    .map((m) => ({ ghost: m.ghost && unpackGhost(m.ghost), kind: m.id === store.data.me.id ? 'you' : 'ghost' }))
    .filter((m) => m.ghost || m.kind === 'you');
  let party;
  return {
    html: html`
      <section class="celebrate">
        <canvas id="party" role="img" aria-label="Your whole crew celebrating"></canvas>
        <div class="page">
          <div class="stack center"><h1>You brought the crew to <span class="lime">${place.name}.</span></h1><p class="muted">${crew.length > 1 ? 'Each of you carried the baton part of the way.' : 'Every metre of it was yours.'}</p></div>
          <div class="actions push">
            <button class="btn main" data-do="next">${label}</button>
            <button class="btn glass" data-do="picture">Save this picture</button>
          </div>
        </div>
      </section>`,
    actions: {
      next: () => app.go(next, result),
      async picture(button) {
        button.disabled = true;
        const image = await party.toImage({ title: `We made it to ${place.name}`, subtitle: `${plural(crewStreak(store.data.crew), 'day')} moved together. ${distance(result.after)} so far.` });
        app.shared(await shareImage(image, `We made it to ${place.name} on Baton.`));
        button.disabled = false;
      },
    },
    mount(root) {
      party = new Celebration(root.querySelector('#party'), { crew, place: place.name });
      return () => party.destroy();
    },
  };
}

/** The set is saved. One thing left: send your ghost to a friend. */
export function done(app, result) {
  const { ghost, reps, metres, partner, note = 1, streakDay } = result;
  const { store } = app;
  const move = MOVES[ghost.move];
  const reached = streakDay && PATH.find((s) => s.day === store.daysMoved);
  const together = partner?.times > 0 && `You and ${inside(partner.name)} landed together ${times(partner.times)}.`;

  return {
    html: html`
      <section class="page">
        <div class="row" style="align-items:start">
          <div class="big lime">${distance(metres)}</div>
          <button class="round glass" data-do="card" aria-label="Save a picture of this">${icons.picture}</button>
        </div>
        <p class="muted" style="margin-top:-8px">${together || `Forward, from ${plural(reps, move.count, move.plural)}.`}</p>
        <div class="card flush">
          <canvas id="mine" style="height:min(27vh,232px)" role="img" aria-label="Your ghost${partner && ` beside ${partner.name}`}, doing ${move.plural}"></canvas>
          <div class="caption row"><div><h2>${reached ? `Day ${reached.day}: ${reached.title}` : 'Your ghost from today'}</h2>
            <p class="muted small">${reached ? reachedText(reached) : ghost.tapped ? 'Replayed in your own rhythm.' : 'Your movement, replayed in your own rhythm.'}</p></div>
            ${reached?.day === 7 && html`<button class="pill" data-do="week">Watch</button>`}</div>
        </div>
        <div class="stack" style="gap:12px"><h2>Say something with it</h2>
          <div class="notes" role="group" aria-label="Note to your friend">
            ${NOTES.map((text, i) => html`<button class="choice" data-do="note" data-value="${i}" aria-pressed="${i === note}">${text}</button>`)}</div>
          ${store.me.name === 'You' && html`<input class="field" id="sign" maxlength="16" autocomplete="nickname" enterkeyhint="done" placeholder="Your nickname" aria-label="Your nickname">`}</div>
        <div class="actions push foot">
          ${store.friendView
            ? html`<button class="btn main" data-do="pass">Send it back to your phone</button>`
            : html`<button class="btn main" data-do="pass">Pass the baton</button><button class="link" data-do="skip">Not now</button>`}
        </div>
      </section>`,
    actions: {
      note(el) {
        result.note = Number(el.dataset.value);
        el.parentElement.querySelectorAll('.choice').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
      },
      async pass() {
        const name = document.getElementById('sign')?.value.trim();
        if (name) store.rename(name);
        const how = store.friendView ? 'shared' : await passBaton(store, { note: result.note ?? note });
        if (app.shared(how)) app.go('passed', { ...result, note: result.note ?? note, copied: how === 'copied' });
      },
      skip: () => app.go('today'),
      week: () => app.go('route', { replay: true }),
      async card(button) {
        button.disabled = true;
        await document.fonts?.ready; // so the picture uses the right typeface
        const spot = locate(result.after);
        const canvas = drawCard(document.createElement('canvas'), {
          ghost, spot, partner, name: store.me.name, metres: distance(metres), title: partner ? `With ${inside(partner.name)}` : plural(reps, move.count, move.plural),
          stats: [[String(crewStreak(store.data.crew)), 'days together'], [distance(result.after), 'crew distance'], ...(partner?.times ? [[String(partner.times), 'in sync']] : [])],
        });
        app.shared(await shareImage(await cardBlob(canvas), `${distance(metres)} forward on Baton.`));
        button.disabled = false;
      },
    },
    mount(root) {
      const actors = [...(partner ? [{ ghost: partner.ghost, kind: 'ghost', label: partner.name }] : []), { ghost, kind: 'you', label: 'You' }];
      const scene = new FigureScene(root.querySelector('#mine'), { actors });
      return () => scene.destroy();
    },
  };
}

const reachedText = (step) => (step.opens ? `${MOVES[step.opens].name} is now open.` : step.day === 1 ? 'The first one is the hardest.' : step.why);

/** Your ghost leaves your phone and lands in a friend's. Then you can look over their shoulder. */
export function passed(app, { ghost, note, copied, gym }) {
  const { store } = app;
  const [title, text] = store.friendView
    ? ['On its way back.', 'Your friend is about to train beside you.']
    : gym
      ? [copied ? 'Your workout is in the link.' : 'Your workout is on its way.', copied ? 'Paste it to a friend. They get your exercises, with weights that fit them.' : 'They get your exercises, with weights that fit them.']
    : copied
      ? ['Your ghost is in the link.', 'Paste it to a friend. It starts moving as soon as they open it.']
      : ['Your ghost is on its way.', 'When they send theirs back, open the link and train beside them.'];
  return {
    html: html`
      <section class="celebrate handoff">
        <canvas id="flight" role="img" aria-label="Your movement travels to your friend's phone and starts moving there"></canvas>
        <div class="page">
          <div class="stack center"><h1>${title}</h1><p class="muted">${text}</p></div>
          <div class="actions push later">
            ${store.friendView
              ? html`<button class="btn main" data-do="returnIt">Go back to your phone</button>`
              : html`<button class="btn main" data-do="peek">See it on their phone</button><button class="btn glass" data-do="home">Done for today</button>`}
          </div>
        </div>
      </section>`,
    actions: {
      home: () => app.go('today'),
      /** Open my own link as a friend, in a separate throwaway session on this phone. */
      peek() {
        sessionStorage.removeItem(friendKey(store.sample));
        location.href = samePhoneUrl(store, { friend: true, note });
      },
      returnIt: () => { location.href = samePhoneUrl(store, { friend: false, note }); },
    },
    mount(root) {
      const show = () => root.querySelector('.later')?.classList.add('ready');
      const flight = new Handoff(root.querySelector('#flight'), { ghost, onDone: show });
      return () => flight.destroy();
    },
  };
}
