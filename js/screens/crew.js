import { html, distance, plural } from '../html.js';
import { MOVES } from '../core/moves.js';
import { MAX_CREW, lastDay, memberMetres, crewStreak } from '../core/crew.js';
import { unpackGhost, guideGhost } from '../core/ghost.js';
import { passBaton } from '../share.js';
import { FigureScene } from '../stage/figure.js';
import { weekStrip } from './today.js';
import { CHALLENGES, currentChallenge } from '../core/together.js';
import { unpackWorkout } from '../core/gym.js';

/** Something the whole crew works on. Names are in alphabetical order: this is a shared bar, not a ranking. */
function challengeCard(store) {
  const now = currentChallenge(store.data.crew, store.today);
  const open = !now || now.over || now.won;
  const news = now && (now.won ? html`<div class="card tint"><h2>You did it: ${now.name}.</h2><p class="muted small">${now.done} active days between you.</p></div>` : now.over && html`<p class="muted small">${now.name} ended with ${now.done} of ${now.target} days. Every one of them still counts.</p>`);
  if (!open) {
    return html`<div class="card stack" style="gap:12px">
      <div class="row"><div><h2>${now.name}</h2><p class="muted small">${now.text}</p></div><span class="tag" style="flex:none">${plural(now.left, 'day')} left</span></div>
      <span class="bar"><i style="width:${Math.min(100, (now.done / now.target) * 100)}%"></i></span>
      <p class="small"><strong>${now.done} of ${now.target}</strong> <span class="muted">active days. ${[...now.people].sort((a, b) => a.name.localeCompare(b.name)).map((p) => `${p.name} ${p.days}`).join(', ')}</span></p></div>`;
  }
  return html`${news}<div class="stack" style="gap:10px"><div><h2>Take on something together</h2><p class="muted small">Gym, run or a two minute set: any of them counts as an active day.</p></div>
    <div class="choices">${Object.entries(CHALLENGES).map(([id, c]) => html`<button class="choice" data-do="challenge" data-value="${id}">${c.name}<small>${c.text}</small></button>`)}</div></div>`;
}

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
        ${members.length > 1 && challengeCard(store)}
        ${members.map((m) => html`<div class="card member"><canvas data-member="${m.id}" aria-hidden="true"></canvas>
          <div><h2>${m.name}${m.id === store.data.me.id && m.name !== 'You' && ' (you)'}</h2><p class="muted small">${when(m)}</p>
          <p class="muted small">${plural(Object.keys(m.days).length, 'day')}, ${distance(memberMetres(m))} on the route${m.last === 'gym' && m.gym ? `, ${unpackWorkout(m.gym).minutes ? 'last did ' : ''}${unpackWorkout(m.gym).name}` : m.last === 'run' && m.run ? `, last ran ${distance(m.run[0])}` : m.ghost && `, ${MOVES[m.ghost[0]].name.toLowerCase()}`}</p></div></div>`)}
        <p class="muted small">A baton link holds your crew's nicknames, days and ghosts. Anyone who has the link can see them.</p>
        <div class="actions dock"><button class="btn main" data-do="invite">${members.length < MAX_CREW ? 'Invite a friend' : 'Pass the baton'}</button></div>
      </section>`,
    actions: {
      async invite() { app.shared(await passBaton(store)); },
      challenge(el) {
        store.startChallenge(el.dataset.value);
        app.go('crew');
        app.toast('It is on. Pass the baton so your crew can see it.');
      },
    },
    mount(root) {
      const scenes = [...root.querySelectorAll('[data-member]')].map((canvas) => {
        const m = store.data.crew.members[canvas.dataset.member];
        return new FigureScene(canvas, { floor: false, actors: [{ ghost: unpackGhost(m.ghost ?? []) ?? guideGhost('reach'), kind: m.id === store.data.me.id ? 'you' : 'ghost' }] });
      });
      return () => scenes.forEach((s) => s.destroy());
    },
  };
}
