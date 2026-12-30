import { html, distance, listNames, plural, icons, inside } from '../html.js';
import { lockup } from '../logo.js';
import { MOVES } from '../core/moves.js';
import { SIZES, GOALS, nextStep, suggestedSize } from '../core/plan.js';
import { crewMetres, crewStreak, moversOn, carriedSince, lastDay } from '../core/crew.js';
import { locate } from '../core/route.js';
import { guideGhost } from '../core/ghost.js';
import { passBaton, samePhoneUrl } from '../share.js';
import { FigureScene } from '../stage/figure.js';
import { DemoFigure } from '../demo-figure.js';
import { EXERCISES } from '../core/lessons.js';
import { STAGES, insight, describe } from '../core/gym.js';
import { BASICS } from '../core/basics.js';
import { liftRows } from './gym-plan.js';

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
  const { friendView, sample } = app.store;
  if (!friendView && sample === null) return null;
  return html`<div class="banner"><span>${friendView ? "You are seeing your friend's phone" : `Sample: ${STAGES[sample].span}`}</span><button class="pill" data-do="back">Go back</button></div>`;
}
/** Leave a friend's phone for my own, or a sample for the real app. */
export const backToMe = (app) => { location.href = app.store.friendView ? samePhoneUrl(app.store, { baton: false }) : location.pathname; };

/** Two ways to train, one tap apart. Baton remembers which one you use. */
const modeSwitch = (mode) => html`<div class="segments" role="group" aria-label="Where are you training?">
  <button data-do="mode" data-value="gym" aria-pressed="${mode === 'gym'}">Gym</button><button data-do="mode" data-value="set" aria-pressed="${mode === 'set'}">Two minute set</button></div>`;

const crewDays = (store) => html`<div class="card stack" style="gap:12px">
  <div class="row"><h2>${plural(crewStreak(store.data.crew), 'day')} moved together</h2>${store.data.demo && html`<span class="tag">Sample</span>`}</div>
  ${weekStrip(store)}</div>`;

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

export function today(app, params = {}) {
  return app.store.data.mode === 'gym' ? gymToday(app, params) : setToday(app, params);
}

/** The gym side of Today: one workout, already filled in, and the one thing worth knowing about it. */
function gymToday(app, { short = false } = {}) {
  const { store } = app;
  const { live, log } = store.gym;
  const trained = log.at(-1)?.day === store.today;
  const { invite } = store.data;
  const guest = invite?.last === 'gym' ? store.guest() : null;
  const workout = store.workout({ short, guest });
  const mate = store.gymFriends.find((f) => f.workout.name === workout.name);
  const tip = insight(workout, { stage: store.stage });
  const idea = store.stage === 0 && !tip && BASICS[log.length % BASICS.length];
  const [title, subtitle] = live
    ? [`${live.name} is waiting.`, 'Every set you logged is saved.']
    : trained
      ? ['You trained today.', store.friends.length ? 'Pass it on, then rest. That is when you get stronger.' : 'Pass the baton and a friend can do the same workout.']
      : store.data.restDay === store.today
        ? ['Resting today.', 'Your plan waits for you. Nothing moves without you.']
        : guest
          ? [`${guest.sender} passed you ${workout.name}.`, 'Same exercises. The weights fit you.']
          : [log.length ? `${workout.name} is next.` : 'Your first workout is ready.', store.planMates.length ? `You and ${listNames(store.planMates)} are on the same plan. The weights are your own.` : log.length ? 'Your weights are filled in. Just log what you do.' : STAGES[store.stage].promise];

  return {
    nav: 'today',
    html: html`
      <section class="page with-nav">
        ${friendBanner(app)}
        <div class="row">${lockup}<button class="round glass" data-do="settings" aria-label="You and settings">${icons.settings}</button></div>
        ${modeSwitch('gym')}
        <div class="stack"><h1>${title}</h1><p class="muted">${subtitle}</p></div>
        <div class="card flush">
          <canvas id="mates" style="height:min(17vh,146px)" role="img" aria-label="A figure slowly showing: ${EXERCISES[workout.lifts[0].id].name}"></canvas>
          <div class="caption stack" style="gap:14px">
            <div class="row"><div><h2>${trained && !live ? `Next time: ${workout.name}` : workout.name}</h2><p class="muted small">${plural(workout.lifts.length, 'exercise')}, about ${workout.minutes} min</p></div>
              <button class="pill quiet" data-do="plan">My plan</button></div>
            ${liftRows(workout.lifts)}
            ${workout.walk > 0 && html`<p class="muted small">Then ${workout.walk} minutes of easy walking.</p>`}
            <div class="segments" role="group" aria-label="Length of today's workout"><button data-do="full" aria-pressed="${!short}">Full</button><button data-do="short" aria-pressed="${short}">Busy day</button></div>
          </div>
        </div>
        ${mate && html`<div class="rival"><b aria-hidden="true">${[...mate.name][0]}</b><p>${mate.workout.dare
          ? html`<strong>${mate.name} did ${mate.workout.name} and left you a challenge:</strong> ${EXERCISES[mate.workout.dare.id].name.toLowerCase()}, ${describe(mate.workout.dare.id, mate.workout.dare.set)}.`
          : html`<strong>${mate.name} did ${mate.workout.name} too.</strong> You will see their sets beside yours.`}</p></div>`}
        ${tip && html`<div class="card tint"><h2>${tip.title}</h2><p class="muted small">${tip.text}</p></div>`}
        ${idea && html`<button class="card stack" data-do="basics" style="text-align:left"><span class="muted small">Worth knowing</span><h2>${idea.title}</h2><p class="muted small">${idea.text}</p></button>`}
        ${crewDays(store)}
        <div class="actions dock">
          ${live
            ? html`<button class="btn main" data-do="resume">Continue workout</button>`
            : trained
              ? html`<button class="btn main" data-do="pass">Pass the baton</button><button class="link" data-do="begin">Train again</button>`
              : html`<button class="btn main" data-do="begin">Start workout</button><button class="link" data-do="rest">Not today</button>`}
        </div>
      </section>`,
    actions: {
      back: () => backToMe(app),
      mode: (el) => switchMode(app, el.dataset.value),
      settings: () => app.go('you'),
      plan: () => app.go('gymPlan'),
      full: () => app.go('today'),
      short: () => app.go('today', { short: true }),
      basics: () => app.go('basics', { back: 'today' }),
      begin() { store.startWorkout(workout); app.go('gymSession'); },
      resume: () => app.go('gymSession'),
      rest: () => app.go('rest'),
      async pass() { app.shared(await passBaton(store, { text: `I did ${log.at(-1).name} today. Your turn.` })); },
    },
    mount(root) {
      const demo = new DemoFigure(root.querySelector('#mates'), workout.lifts[0].id);
      return () => demo.destroy();
    },
  };
}

function switchMode(app, mode) {
  app.store.save({ mode });
  app.go('today');
}

function setToday(app, { size = suggestedSize({ lastDay: lastDay(app.store.me), today: app.store.today }) } = {}) {
  const { store } = app;
  const plan = store.plan(size);
  const move = MOVES[plan.move];
  const mates = store.companions(plan.move);
  const spot = locate(crewMetres(store.data.crew));
  const [title, subtitle] = headline(store, plan);
  const step = nextStep(store.daysMoved);
  const done = store.movedToday;

  return {
    nav: 'today',
    html: html`
      <section class="page with-nav">
        ${friendBanner(app)}
        <div class="row">${lockup}<button class="round glass" data-do="settings" aria-label="You and settings">${icons.settings}</button></div>
        ${modeSwitch('set')}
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
        ${crewDays(store)}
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
      back: () => backToMe(app),
      mode: (el) => switchMode(app, el.dataset.value),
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
