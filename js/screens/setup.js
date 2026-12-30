// Setting up a profile. Someone new gets as few questions as possible. Someone who has trained for years
// keeps the split they follow and brings their numbers, so nothing starts from zero.

import { html, plural } from '../html.js';
import { GOALS } from '../core/plan.js';
import { EXERCISES } from '../core/lessons.js';
import { healthy, isBody, suggestAim, aimsFor, LIMITS } from '../core/body.js';
import { AIMS, STAGES, STYLES, KNOWN_LIFTS, LIFTS, strength, describe, kilos } from '../core/gym.js';
import { DemoFigure } from '../demo-figure.js';
import { passBaton } from '../share.js';
import { takeBaton } from './receive.js';
import { liftRows } from './gym-plan.js';

/** Which questions this person needs, given what they already answered. */
function stepsFor({ stage, place }, baton) {
  if (baton) return ['name', 'stage', ...(baton.crew.members[baton.from].last === 'set' ? ['place'] : [])];
  const steps = ['name', 'stage', 'place', 'body'];
  if (place && place !== 'gym') return [...steps, 'goal'];
  steps.push('aim');
  if (stage > 1) steps.push('style');
  if (stage > 0) steps.push('numbers');
  return steps;
}

/** Where a weight sits against the healthy range for that height. A place on a line, never a grade. */
export function rangeCard(body, stage = 0) {
  const { bmi, low, high, middle, where, away } = healthy(body);
  const [from, to] = [low * 0.72, high * 1.42];
  const at = (kg) => Math.max(2, Math.min(98, ((kg - from) / (to - from)) * 100));
  const title = where === 'within' ? 'You are in the healthy range.' : `About ${away} kg ${where} the healthy range.`;
  const text = stage > 1
    ? 'You lift, so read this lightly: BMI cannot tell muscle from fat.'
    : where === 'above' ? 'No rush. Showing up is what changes it.' : where === 'below' ? 'Building some muscle and eating enough is a good place to start.' : 'Now it is about feeling strong.';
  return html`<div class="card stack" style="gap:12px"><div><h2>${title}</h2><p class="muted small">${text}</p></div>
    <div class="range" role="img" aria-label="You weigh ${body.weight} kg. The healthy range for ${body.height} cm is ${low} to ${high} kg."><i style="left:${at(low)}%;right:${100 - at(high)}%"></i><b style="left:${at(body.weight)}%"></b>
      <span style="left:${at(low)}%">${low}</span><span style="left:${at(high)}%">${high} kg</span></div>
    <p class="muted small">Healthy for ${body.height} cm: ${low} to ${high} kg, with ${middle} kg in the middle. Your BMI is ${bmi}. It is a rough guide for adults, not medical advice.</p></div>`;
}

/** Read height and weight from a form. Shows what is wrong and returns null if they do not make sense. */
export function readBody(app, form) {
  const number = (name) => Number(form.elements[name].value.trim().replace(',', '.'));
  const body = { height: Math.round(number('height')), weight: Math.round(number('weight') * 10) / 10 };
  if (isBody(body)) return body;
  app.toast(`Height is ${LIMITS.height.join(' to ')} cm and weight ${LIMITS.weight.join(' to ')} kg.`);
  return null;
}
export const bodyFields = (body) => html`<div class="pair-fields">
  <label><span class="muted small">Height, cm</span><input class="field" name="height" inputmode="numeric" maxlength="5" value="${body?.height ?? ''}" placeholder="170"></label>
  <label><span class="muted small">Weight, kg</span><input class="field" name="weight" inputmode="decimal" maxlength="5" value="${body?.weight ?? ''}" placeholder="65"></label></div>`;

/** `baton` is set when a friend's link brought them here. `then` is where that link leads. */
export function questions(app, { baton = null, then = 'workout', at = 0, answers = {} } = {}) {
  const step = stepsFor(answers, baton)[at];

  const next = (change) => {
    const all = { ...answers, ...change };
    if (at + 1 < stepsFor(all, baton).length) return app.go('questions', { baton, then, at: at + 1, answers: all });
    const { stage, place, style, known } = all;
    app.store.signUp({ ...all, level: STAGES[stage].level, seated: place === 'seated', style: style === 'own' ? 'ppl' : style ?? null, known: known ?? {} });
    if (baton) return takeBaton(app, baton, then);
    return app.go(place === 'gym' ? 'ready' : 'today', { own: style === 'own' });
  };
  const suggested = suggestAim(answers.body, answers.stage);
  const choice = (action, value, title, hint, fits = false) => html`<button class="choice" data-do="${action}" data-value="${value}">${title}${fits && html`<span class="tag fits">Suggested</span>`}${hint && html`<small>${hint}</small>`}</button>`;

  const screens = {
    name: () => html`
      <div class="face" aria-hidden="true"><b id="initial">${[...(answers.name ?? '')][0]?.toUpperCase() ?? '?'}</b></div>
      <div class="stack"><h1>Set up your profile</h1><p class="muted">Your nickname is what friends see when you pass the baton. No email, no password.</p></div>
      <form class="stack" style="gap:16px">
        <input class="field" name="name" maxlength="16" value="${answers.name ?? ''}" autocomplete="nickname" enterkeyhint="next" placeholder="Nickname" aria-label="Nickname" required>
        <button class="btn main">Next</button>
      </form>
      ${!baton && html`<button class="link" data-do="before">I already have a profile</button>`}`,
    stage: () => html`
      <div class="stack"><h1>How long have you been training?</h1><p class="muted">Your start depends on this. Friends keep their own.</p></div>
      <div class="choices">${STAGES.map((s, i) => choice('stage', i, s.span, s.promise))}</div>`,
    place: () => html`
      <div class="stack"><h1>Where will you train most?</h1><p class="muted">Both are always one tap away.</p></div>
      <div class="choices">${choice('place', 'gym', 'At a gym', 'A plan that remembers your weights')}${choice('place', 'home', 'At home', 'Two minute sets, no equipment')}${choice('place', 'seated', 'Seated only', 'Everything works from a chair or a machine')}</div>`,
    body: () => html`
      <div class="stack"><h1>Your height and weight</h1><p class="muted">So your plan and first weights fit you. This stays on your phone. Friends never see it.</p></div>
      <form class="stack" style="gap:16px">${bodyFields(answers.body)}<button class="btn main">Next</button></form>
      <button class="link" data-do="noBody">I would rather not say</button>`,
    aim: () => html`
      <h1>What do you want most?</h1>
      ${answers.body && rangeCard(answers.body, answers.stage)}
      <div class="choices">${suggestedFirst(aimsFor(answers.body, AIMS), suggested).map(([id, a]) => choice('aim', id, a.name, a.hint, id === suggested))}</div>`,
    goal: () => html`
      <h1>What would you like most?</h1>
      ${answers.body && rangeCard(answers.body, answers.stage)}
      <div class="choices">${suggestedFirst(Object.entries(GOALS), AT_HOME[suggested]).map(([id, g]) => choice('goal', id, g.name, g.hint, id === AT_HOME[suggested]))}</div>`,
    style: () => html`
      <div class="stack"><h1>How do you split your week?</h1><p class="muted">Keep what works. You can change any exercise later.</p></div>
      <div class="choices">${Object.entries(STYLES).map(([id, s]) => choice('style', id, s.name, s.days.map(([name]) => name).join(', ')))}${choice('style', 'own', 'My own', 'Build it yourself, starting from push, pull, legs')}</div>`,
    numbers: () => html`
      <div class="stack"><h1>Bring your numbers</h1><p class="muted">A good recent set for each lift. Baton fills in every other weight from these.</p></div>
      <form class="stack" style="gap:16px">
        <div class="card known">
          <span></span><small>kg</small><small>reps</small>
          ${KNOWN_LIFTS.map((id) => html`<strong>${EXERCISES[id].name}${id === 'dbpress' && html`<small class="muted">each dumbbell</small>`}</strong>
            <input name="${id}-kg" inputmode="decimal" maxlength="6" placeholder="–" aria-label="${EXERCISES[id].name}, kilograms">
            <input name="${id}-reps" inputmode="numeric" maxlength="2" placeholder="–" aria-label="${EXERCISES[id].name}, reps">`)}</div>
        <p class="muted small">Leave out any you do not do.</p>
        <button class="btn main">Fill in my weights</button>
      </form>
      <button class="link" data-do="skip">I will find them as I go</button>`,
  };

  /** Only complete, believable sets are used. Returns null if something was half filled in. */
  function readNumbers(form) {
    const known = {};
    for (const id of KNOWN_LIFTS) {
      const [kgText, repsText] = ['kg', 'reps'].map((f) => form.elements[`${id}-${f}`].value.trim().replace(',', '.'));
      if (!kgText && !repsText) continue;
      const [kg, reps] = [Math.round(Number(kgText) * 4) / 4, Number(repsText)];
      if (!(kg > 0 && kg <= 500 && Number.isInteger(reps) && reps >= 1 && reps <= 30)) { app.toast(`Check ${EXERCISES[id].name.toLowerCase()}: it needs a weight and 1 to 30 reps.`); return null; }
      known[id] = [kg, reps];
    }
    return known;
  }

  return {
    html: html`<section class="page">
      <div class="row"><button class="link" data-do="previous">Back</button><span class="muted small">Step ${at + 1}</span></div>${screens[step]()}</section>`,
    actions: {
      previous: () => (at ? app.go('questions', { baton, then, at: at - 1, answers }) : baton ? app.go('receive', { baton }) : app.go('welcome')),
      before: () => app.go('welcomeBack'),
      submit(form) {
        if (step === 'numbers') { const known = readNumbers(form); if (known) next({ known }); return; }
        if (step === 'body') { const body = readBody(app, form); if (body) next({ body }); return; }
        const name = form.elements.name.value.trim();
        if (name) next({ name });
      },
      stage: (el) => next({ stage: Number(el.dataset.value) }),
      place: (el) => next({ place: el.dataset.value }),
      goal: (el) => next({ goal: el.dataset.value }),
      aim: (el) => next({ aim: el.dataset.value }),
      noBody: () => next({ body: null }),
      style: (el) => next({ style: el.dataset.value }),
      skip: () => next({ known: {} }),
    },
    mount(root) {
      root.querySelector('[name=name]')?.addEventListener('input', (e) => { root.querySelector('#initial').textContent = [...e.target.value.trim()][0]?.toUpperCase() ?? '?'; });
    },
  };
}

/** The same suggestion, for someone who trains at home. */
const AT_HOME = { lean: 'energy', muscle: 'strong', strong: 'strong', fit: 'habit' };
const suggestedFirst = (options, first) => [...options].sort(([a], [b]) => (b === first) - (a === first));

/** In plain words, what the answers changed. */
function whyThisPlan({ aim, body }, workout, stage) {
  const rules = AIMS[aim];
  if (!rules) return null;
  const main = workout.lifts.find((l) => !LIFTS[l.id].hold);
  return html`<div class="card stack" style="gap:10px"><h2>Made for you: ${rules.name.toLowerCase()}</h2>
    <ul class="why"><li>${main.lo} to ${main.hi} reps a set, ${main.rest < 120 ? `${main.rest} seconds` : `about ${Math.round(main.rest / 60)} minutes`} of rest${!stage && ', while you learn the moves'}</li>
      ${body && workout.lifts.some((l) => l.target.why === 'first') && html`<li>First weights scaled to your size</li>`}
      ${workout.walk > 0 && html`<li>${workout.walk} minutes of easy walking to finish</li>`}
      ${aim === 'muscle' && html`<li>${stage > 1 ? 'An extra set on the bigger exercises' : 'Three sets, because muscle needs the practice'}</li>`}</ul></div>`;
}

/** The moment the profile is ready. Newcomers see what will happen. Experienced lifters see where they stand. */
export function ready(app, { own = false } = {}) {
  const { store } = app;
  const { known, plan } = store.gym;
  const lifts = KNOWN_LIFTS.filter((id) => known[id]);
  const workout = store.workout();
  const single = (id) => strength(known[id]);
  const big = ['bench', 'bsquat', 'deadlift'];
  const total = big.every((id) => known[id]) ? Math.round(big.reduce((sum, id) => sum + single(id), 0)) : null;
  // Challenge with the lift they are strongest at, next to a typical one.
  const best = [...lifts].sort((a, b) => single(b) / RATIO[b] - single(a) / RATIO[a])[0];
  const lower = (id) => EXERCISES[id].name.toLowerCase();

  const newcomer = () => html`
    <div class="stack"><h1>You are ready, ${store.me.name}.</h1><p class="muted">Here is your first visit, start to finish.</p></div>
    <div class="card flush"><canvas id="demo" style="height:min(20vh,170px)" role="img" aria-label="A figure slowly showing a ${lower(workout.lifts[0].id)}"></canvas>
      <ol class="visit caption">
        <li><strong>Walk in with a plan</strong><span class="muted">${plural(workout.lifts.length, 'exercise')}, about ${workout.minutes} minutes. ${EXERCISES[workout.lifts[0].id].name} is first.</span></li>
        <li><strong>See each move before you do it</strong><span class="muted">Step by step, with the mistakes to avoid.</span></li>
        <li><strong>Tap how many you did</strong><span class="muted">Say how it felt, and Baton picks the next weight.</span></li>
        <li><strong>Pass it to a friend</strong><span class="muted">They do the same workout at their own weight.</span></li></ol></div>`;

  const lifter = () => html`
    <div class="stack"><h1>Good to have you, ${store.me.name}.</h1><p class="muted">${lifts.length ? 'This is where you stand today.' : `${plural(plan.length, 'day')}, your way. Your weights settle in after one round.`}</p></div>
    ${lifts.length > 0 && html`<div class="card stack" style="gap:14px">
      ${total && html`<div><div class="big">${total} kg</div><p class="muted small" style="margin-top:8px">Estimated total: bench press, squat and deadlift, one rep of each.</p></div>`}
      ${lifts.map((id) => html`<div class="row"><span>${EXERCISES[id].name}</span><span class="end"><strong>${describe(id, known[id])}</strong>${known[id][1] > 1 && html`<small class="muted">about ${kilos(Math.round(single(id)))} for one</small>`}</span></div>`)}</div>`}
    <div class="card stack" style="gap:12px"><div><h2>First up: ${workout.name}</h2><p class="muted small">${lifts.length ? 'Already filled in from your numbers.' : 'Set each weight once. Baton remembers.'}</p></div>${liftRows(workout.lifts)}</div>`;

  return {
    html: html`<section class="page">${store.stage && (lifts.length || store.stage > 1) ? lifter() : newcomer()}
      ${whyThisPlan(store.data.me, workout, store.stage)}
      <div class="actions push foot">
        ${own ? html`<button class="btn main" data-do="shape">Shape my plan</button>` : html`<button class="btn main" data-do="go">${store.stage ? `Start ${workout.name}` : 'Start my first workout'}</button>`}
        ${best && html`<button class="btn second" data-do="challenge">Challenge a friend to my ${lower(best)}</button>`}
        <button class="link" data-do="look">${store.stage ? 'Look around first' : 'I am not at the gym yet'}</button></div></section>`,
    actions: {
      go() { store.startWorkout(workout); app.go('gymSession'); },
      shape: () => app.go('gymPlan'),
      look: () => app.go('today'),
      async challenge() {
        store.dareKnown(best);
        app.shared(await passBaton(store, { text: `${describe(best, known[best])} on the ${lower(best)}. Beat it, or match my reps at your own weight.` }));
      },
    },
    mount(root) {
      const canvas = root.querySelector('#demo');
      if (!canvas) return null;
      const demo = new DemoFigure(canvas, workout.lifts[0].id);
      return () => demo.destroy();
    },
  };
}
/** Rough share of a squat that people lift on each, only used to choose which lift to show off. */
const RATIO = { bsquat: 1, deadlift: 1.2, bench: 0.75, dbpress: 0.2 };

/** Signing back in. The profile file is the key: there is no password to forget and no server to break into. */
export function welcomeBack(app) {
  return {
    html: html`
      <section class="page">
        <div><button class="link" data-do="back">Back</button></div>
        <div class="stack"><h1>Welcome back.</h1><p class="muted">Bring your profile to this phone. Your crew, plan and every set you logged come with it.</p></div>
        <ol class="visit card">
          <li><strong>On your old phone</strong><span class="muted">Open your profile, top right on Today, and tap Save my profile.</span></li>
          <li><strong>Send yourself the file</strong><span class="muted">AirDrop, email or a chat with yourself all work.</span></li>
          <li><strong>Open it here</strong><span class="muted">Everything is back, just as you left it.</span></li></ol>
        <p class="muted small">Same phone and same browser? You are still signed in. Just open Baton.</p>
        <input type="file" id="file" accept=".json,application/json" hidden>
        <div class="actions push foot"><button class="btn main" data-do="open">Open my profile file</button><button class="link" data-do="fresh">I am new here</button></div>
      </section>`,
    actions: { back: () => app.go('welcome'), fresh: () => app.go('questions'), open: () => document.getElementById('file').click() },
    mount(root) {
      root.querySelector('#file').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (!app.store.restore(await file.text())) { app.toast('That is not a Baton profile file.'); return; }
        app.go('today');
        app.toast(`Welcome back, ${app.store.me.name}.`);
      });
    },
  };
}
