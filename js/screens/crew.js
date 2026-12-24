import { html, distance, plural } from '../html.js';
import { MOVES } from '../core/moves.js';
import { MAX_CREW, lastDay, memberMetres, crewStreak } from '../core/crew.js';
import { unpackGhost, guideGhost } from '../core/ghost.js';
import { passBaton } from '../share.js';
import { FigureScene } from '../stage/figure.js';
import { weekStrip } from './today.js';

const WEEKDAYS = ['Thursday', 'Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday']; // day 0 was a Thursday

/** The crew. No ranking on purpose: people are listed by who moved most recently. */
export function crew(app) {
  const { store } = app;
  const members = Object.values(store.data.crew.members).sort((a, b) => (lastDay(b) ?? 0) - (lastDay(a) ?? 0));
  const when = (m) => {
    const last = lastDay(m);
    if (last === null) return 'Has not started yet';
    const ago = store.today - last;
    return ago <= 0 ? 'Moved today' : ago === 1 ? 'Moved yesterday' : ago < 7 ? `Last moved on ${WEEKDAYS[last % 7]}` : 'Taking a longer break';
  };
  return {
    nav: 'crew',
    html: html`
      <section class="page with-nav">
        <div class="stack"><h1>${members.length === 1 ? 'Your crew starts with one friend.' : `${plural(crewStreak(store.data.crew), 'day')} moved together`}</h1>
          <p class="muted">${members.length === 1 ? 'Send a baton. When they open it, your ghost will be there.' : 'Nobody is ranked. Everyone moves the same line.'}</p></div>
        ${weekStrip(store)}
        ${members.map((m) => html`<div class="card member"><canvas data-member="${m.id}" aria-hidden="true"></canvas>
          <div><h2>${m.name}${m.id === store.data.me.id && m.name !== 'You' && ' (you)'}</h2><p class="muted small">${when(m)}</p>
          <p class="muted small">${plural(Object.keys(m.days).length, 'day')}, ${distance(memberMetres(m))}${m.last === 'run' && m.run ? `, last ran ${distance(m.run[0])}` : m.ghost && `, ${MOVES[m.ghost[0]].name.toLowerCase()}`}</p></div></div>`)}
        <p class="muted small">A baton link holds your crew's nicknames, days and ghosts. Anyone who has the link can see them.</p>
        <div class="actions dock"><button class="btn main" data-do="invite">${members.length < MAX_CREW ? 'Invite a friend' : 'Pass the baton'}</button></div>
      </section>`,
    actions: { async invite() { app.shared(await passBaton(store)); } },
    mount(root) {
      const scenes = [...root.querySelectorAll('[data-member]')].map((canvas) => {
        const m = store.data.crew.members[canvas.dataset.member];
        return new FigureScene(canvas, { floor: false, actors: [{ ghost: unpackGhost(m.ghost ?? []) ?? guideGhost('reach'), kind: m.id === store.data.me.id ? 'you' : 'ghost' }] });
      });
      return () => scenes.forEach((s) => s.destroy());
    },
  };
}
