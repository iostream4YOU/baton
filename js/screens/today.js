import { html, distance, listNames, plural, icons, inside } from '../html.js';
import { lockup } from '../logo.js';
import { MOVES } from '../core/moves.js';
import { SIZES, GOALS, nextStep, suggestedSize } from '../core/plan.js';
import { crewMetres, crewStreak, moversOn, carriedSince, lastDay } from '../core/crew.js';
import { locate } from '../core/route.js';
import { guideGhost } from '../core/ghost.js';
import { passBaton } from '../share.js';
import { FigureScene } from '../stage/figure.js';

/** Seven days, showing who kept the crew moving. Quiet days are dashed, never red. */
export function weekStrip(store) {
  const { today } = store;
  // Day 0 was Thursday, 1 January 1970.
  const label = (day) => ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'][day % 7];
  return html`<div class="week">${[6, 5, 4, 3, 2, 1, 0].map((ago) => {
    const day = today - ago;
    const movers = moversOn(store.data.crew, day);
    const mine = movers.some((m) => m.id === store.data.me.id);
    const text = movers.length ? `${listNames(movers.map((m) => m.name))} moved` : 'Rest day';
    return html`<div class="day ${movers.length && 'moved'} ${mine && 'mine'} ${!ago && 'today'}" title="${text}">
      <b aria-label="${text}">${movers.length ? (mine ? 'You' : movers.length > 1 ? movers.length : [...movers[0].name][0]) : ''}</b>${ago ? label(day) : 'Today'}</div>`;
  })}</div>`;
}

export function friendBanner(app) {
  return app.store.friendView && html`<div class="banner"><span>You are seeing your friend's phone</span><button class="pill" data-do="back">Go back</button></div>`;
}
export const backToMe = () => { location.href = location.pathname; };

function headline(store, plan) {
  const { invite } = store.data;
  const away = carriedSince(store.data.crew, store.data.me.id, lastDay(store.me) ?? store.today);
  if (store.movedToday) {
    return ['You moved today.', store.friends.length ? 'Pass it on, or do one more if it feels good.' : 'Pass the baton and a friend can train beside your ghost.'];
  }
  if (store.data.restDay === store.today) return ['Resting today.', 'Nothing is lost. Your crew and your days are all still here.'];
  if (plan.comeback) {
    return ['Good to see you.', away.metres
      ? `${listNames(away.names)} carried the baton ${distance(away.metres)} while you were away. Your first set back is shorter and counts double.`
      : 'Your first set back is shorter and counts double.'];
  }
  if (lastDay(store.me) === store.today - 2) return ['Still your turn.', `${plan.reps} easy reps are plenty today.`];
  if (invite) return [`${store.data.crew.members[invite.from]?.name ?? 'A friend'} is waiting for you.`, 'Your reps fit you, not them.'];
  if (store.secondDayAlone) return ['You are not alone today.', 'Your ghost from your first day is ready to go again.'];
  if (!store.daysMoved) return ['One small step today.', 'You will learn the move first. Then your phone counts.'];
  const [mate] = store.companions(plan.move);
  return ['One small step today.', mate.friend ? `${mate.name} is ready to go with you.` : 'Two minutes is enough.'];
}

export function today(app, { size = suggestedSize({ lastDay: lastDay(app.store.me), today: app.store.today }) } = {}) {
  const { store } = app;
  const plan = store.plan(size);
  const move = MOVES[plan.move];
  const mates = store.companions(plan.move);
  const spot = locate(crewMetres(store.data.crew));
  const [title, subtitle] = headline(store, plan);
  const step = nextStep(store.daysMoved);
  const done = store.movedToday;
  const streak = crewStreak(store.data.crew);

  return {
    nav: 'today',
    html: html`
      <section class="page with-nav">
        ${friendBanner(app)}
        <div class="row">${lockup}<button class="round glass" data-do="settings" aria-label="You and settings">${icons.settings}</button></div>
        <div class="stack">
          <h1>${title}</h1>
          <p class="muted">${subtitle}</p>
        </div>
        <div class="card flush">
          <canvas id="mates" style="height:min(23vh,196px)" role="img" aria-label="${listNames(mates.map((m) => m.name))} and you, doing ${move.plural}"></canvas>
          <div class="caption stack" style="gap:14px">
            <div class="row"><div><h2>${plan.reps} ${move.plural}</h2><p class="muted small">${mates[0].friend ? `with ${listNames(mates.map((m) => inside(m.name)))}` : GOALS[store.data.me.goal]?.why ?? GOALS.habit.why}</p></div>
              <button class="pill" data-do="swap">Swap</button></div>
            <div class="segments" role="group" aria-label="Size of today's set">
              ${Object.entries(SIZES).map(([id, s]) => html`<button data-do="size" data-value="${id}" aria-pressed="${id === size}">${s.name}</button>`)}</div>
          </div>
        </div>
        <div class="card stack" style="gap:12px">
          <div class="row"><h2>${plural(streak, 'day')} moved together</h2>${store.data.demo && html`<span class="tag">Sample</span>`}</div>
          ${weekStrip(store)}
        </div>
        ${step && html`
          <button class="card stack" data-do="path" style="text-align:left">
            <span class="muted small">Your first 12 days</span>
            <h2>${step.day - store.daysMoved === 1 ? 'Next' : `In ${step.day - store.daysMoved} days`}: ${step.title}</h2>
            <span class="bar"><i style="width:${(store.daysMoved / 12) * 100}%"></i></span>
            ${step.opens && html`<span class="muted small">Opens a new move: ${MOVES[step.opens].name}</span>`}
          </button>`}
        <p class="muted small">Any one of you keeps your days going. Rest days pause them and never reset them. ${distance(spot.toNext)} to ${spot.next.name}.</p>
        <div class="actions dock">
          ${done
            ? html`<button class="btn main" data-do="pass">Pass the baton</button><button class="link" data-do="start">Do one more set</button>`
            : html`<button class="btn main" data-do="start">Start</button><button class="link" data-do="rest">Not today</button>`}
        </div>
      </section>`,
    actions: {
      back: backToMe,
      size: (el) => app.go('today', { size: el.dataset.value }),
      settings: () => app.go('you'),
      swap() { store.nextMove(plan.move); app.go('today', { size }); },
      start: () => app.go('workout', { size }),
      rest: () => app.go('rest'),
      path: () => app.go('guide'),
      async pass() { app.shared(await passBaton(store)); },
    },
    mount(root) {
      const actors = [...mates.map((m) => ({ ghost: m.ghost, kind: 'ghost', label: m.name })), { ghost: guideGhost(plan.move), kind: 'you', label: 'You' }];
      const scene = new FigureScene(root.querySelector('#mates'), { actors });
      return () => scene.destroy();
    },
  };
}

/** "Not today" is a real option with a kind answer, not a dead end. */
export function rest(app) {
  const { store } = app;
  const resting = () => { store.save({ restDay: store.today }); app.go('today'); };
  return {
    html: html`
      <section class="page">
        <div class="stack push">
          <h1>Rest is part of it.</h1>
          <p class="muted">Your ${plural(crewStreak(store.data.crew), 'day')} together stay exactly as they are. If you like, a friend can move the crew today.</p>
        </div>
        <div class="actions push">
          <button class="btn main" data-do="resting">Rest today</button>
          <button class="btn second" data-do="carry">Ask a friend to carry it</button>
          <button class="link" data-do="tiny">I could do three reps</button>
        </div>
      </section>`,
    actions: {
      resting,
      async carry() { if (app.shared(await passBaton(store, { text: 'I am resting today. Can you carry the baton for us?' }))) resting(); },
      tiny: () => app.go('workout', { reps: 3 }),
    },
  };
}
