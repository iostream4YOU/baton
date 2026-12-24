import { html, distance, plural, inside } from '../html.js';
import { MOVES } from '../core/moves.js';
import { NOTES } from '../core/link.js';
import { METRES_PER_REP } from '../core/plan.js';
import { MAX_CREW, crewMetres, lastDay, carriedSince } from '../core/crew.js';
import { locate } from '../core/route.js';
import { unpackGhost, guideGhost } from '../core/ghost.js';
import { unpackRun, clock } from '../core/track.js';
import { FigureScene } from '../stage/figure.js';

/** Someone opened a baton link. Their friend's ghost is the first thing they see. */
export function receive(app, { baton }) {
  const { store } = app;
  const { crew, from, note, demo } = baton;
  const sender = crew.members[from];
  const ghost = unpackGhost(sender.ghost ?? []) ?? guideGhost('knee');
  const move = MOVES[ghost.move];
  const ran = sender.last === 'run' && unpackRun(sender.run);
  const about = ran
    ? `${distance(ran.metres)} in ${clock(ran.seconds)}. You get their pace, never where they ran.`
    : from === 'meera' && demo
    ? 'Meera is a sample. A real friend\'s ghost moves the way they do.'
    : `${ghost.tapped ? `Moving in ${inside(sender.name)}'s own rhythm.` : `This is how ${inside(sender.name)} really moves.`} ${plural(ghost.beats.length, move.count, move.plural)}, no video.`;
  const isMember = store.me && crew.members[store.data.me.id];
  const full = !isMember && Object.keys(crew.members).length >= MAX_CREW;
  const leaving = store.friends.length > 0 && store.data.crew.id !== crew.id;
  const spot = locate(crewMetres(crew));
  const away = isMember ? carriedSince(crew, store.data.me.id, lastDay(store.me) ?? 0) : { metres: 0 };

  const status = full
    ? 'This crew already has six people, so it is full. You can start your own.'
    : away.metres
      ? `The crew moved ${distance(away.metres)} since your last set. ${distance(spot.toNext)} to ${spot.next.name}.`
      : `Every rep moves the crew ${METRES_PER_REP} m up the Mumbai coast. ${distance(spot.toNext)} to ${spot.next.name}.`;

  return {
    html: html`
      <section class="page">
        ${demo && html`<div><span class="tag">Sample crew, made-up friends</span></div>`}
        <h1>${sender.name} passed you <span class="lime">the baton.</span></h1>
        <div class="card flush">
          <canvas id="ghost" style="height:min(40vh,330px)" role="img" aria-label="${sender.name}'s ghost"></canvas>
          <div class="caption stack">
            <h2>"${NOTES[note]}"</h2>
            <p class="muted small">${about}</p>
          </div>
        </div>
        <p class="muted">${status}</p>
        ${leaving && !full && html`<p class="muted small">Joining moves you to ${sender.name}'s crew. Your metres come with you.</p>`}
        <div class="actions push">
          ${full
            ? html`<button class="btn main" data-do="own">Start my own crew</button>`
            : ran
              ? html`<button class="btn main" data-do="take" data-to="run">Run beside them</button><button class="btn second" data-do="take" data-to="workout">Do a short set instead</button>`
              : html`<button class="btn main" data-do="take" data-to="workout">Take the baton</button>`}
          ${store.me && html`<button class="link" data-do="later">Not now</button>`}
        </div>
      </section>`,
    actions: {
      own: () => app.go(store.me ? 'today' : 'questions'),
      later() {
        if (isMember) store.accept(baton);
        app.go('today');
      },
      take(el) {
        if (!store.me && demo) store.signUp({ name: store.friendView ? 'Your friend' : 'You', level: 0, seated: false });
        if (!store.me) return app.go('questions', { baton, then: el.dataset.to });
        store.accept(baton);
        app.go(el.dataset.to);
      },
    },
    mount(root) {
      const scene = new FigureScene(root.querySelector('#ghost'), { stars: true, actors: [{ ghost, kind: 'ghost', label: sender.name, wave: true }] });
      return () => scene.destroy();
    },
  };
}
