import { html, plural, listNames } from '../html.js';
import { EXERCISES, BODY_PARTS } from '../core/lessons.js';
import { STAGES, MAX_LIFTS, MAX_DAYS, describe, trend, liftsFor, cleanName } from '../core/gym.js';
import { BASICS } from '../core/basics.js';
import { passBaton } from '../share.js';

/** The exercises of a workout, each with today's target. */
export const liftRows = (lifts) => html`<ul class="lifts">${lifts.map((l) => html`<li><span>${EXERCISES[l.id].name}</span><span class="muted">${l.sets} × ${describe(l.id, [l.target.kg, l.target.reps]).replace(' seconds', ' s')}</span></li>`)}</ul>`;

/** A small line of best sets over time. The words beside it carry the numbers, so the line needs no axis. */
function sparkline(points) {
  const values = points.map((p) => p.value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const at = (v, i) => [4 + (i / (values.length - 1)) * 92, 30 - ((v - low) / (high - low || 1)) * 24];
  const [x, y] = at(values.at(-1), values.length - 1);
  return html`<svg class="spark" viewBox="0 0 100 36" aria-hidden="true"><polyline points="${values.map((v, i) => at(v, i).map((n) => n.toFixed(1)).join(',')).join(' ')}"/><circle cx="${x}" cy="${y}" r="4"/></svg>`;
}

/** The whole plan: pick a day, change it, share it, and see each lift grow. */
export function gymPlan(app) {
  const { store } = app;
  const { plan, next, log } = store.gym;
  const stage = STAGES[store.stage];
  const own = Boolean(store.data.gym?.plan);
  const together = store.planMates;
  const grown = [...new Set(log.flatMap((w) => w.lifts.map((l) => l.id)))].map((id) => ({ id, points: trend(log, id) })).filter((g) => g.points.length > 1 && g.points[0].value > 0);

  return {
    html: html`
      <section class="page">
        <div class="row"><button class="link" data-do="back">Back</button><button class="link" data-do="stage">Change experience</button></div>
        <div class="stack"><h1>Your gym plan</h1>
          <p class="muted">${together.length > 0 ? `You and ${listNames(together)} are on this plan, each with your own weights.` : own ? 'Your own mix of days.' : stage.promise}</p></div>
        ${plan.map((day, i) => html`
          <div class="card stack" style="gap:12px">
            <div class="row"><div><h2>${day.name}</h2><p class="muted small">${i === next % plan.length ? 'Up next' : plural(day.lifts.length, 'exercise')}</p></div>
              <div class="row" style="gap:8px"><button class="pill quiet" data-do="edit" data-value="${i}">Edit</button><button class="pill" data-do="day" data-value="${i}">Open</button></div></div>
            <p class="muted small">${day.lifts.map((id) => EXERCISES[id].name).join(', ')}</p>
          </div>`)}
        ${plan.length < MAX_DAYS && html`<button class="btn second" data-do="add">Add a day</button>`}
        ${grown.length > 0 && html`<div class="card stack" style="gap:16px"><div><h2>How your lifts are growing</h2><p class="muted small">Your first best set, and your latest.${store.stage > 1 && ' The weight for one is an estimate from that set.'}</p></div>
          ${grown.map(({ id, points }) => html`<div class="row grow"><div><strong>${EXERCISES[id].name}</strong><p class="muted small">${describe(id, points[0].set)} to ${describe(id, points.at(-1).set)}${store.stage > 1 && `. About ${Math.round(points.at(-1).value)} kg for one.`}</p></div>${sparkline(points)}</div>`)}</div>`}
        ${own && html`<button class="link" data-do="fresh">Go back to the suggested plan</button>`}
        <div class="actions push foot"><button class="btn main" data-do="share">Share this plan with a friend</button></div>
      </section>`,
    actions: {
      back: () => app.go('today'),
      stage: () => app.go('you'),
      day: (el) => app.go('gymDay', { index: Number(el.dataset.value) }),
      edit: (el) => app.go('gymEdit', { index: Number(el.dataset.value) }),
      add() { store.saveGym({ plan: [...plan, { name: `Day ${plan.length + 1}`, lifts: [liftsFor(store.data.me)[0]] }] }); app.go('gymEdit', { index: plan.length }); },
      fresh() { store.saveGym({ plan: null, next: 0 }); app.go('gymPlan'); },
      async share() {
        store.sharePlan();
        app.shared(await passBaton(store, { text: `Let's follow the same gym plan: ${plan.map((d) => d.name).join(', ')}. We each use our own weights.` }));
      },
    },
  };
}

/** Choose the exercises of one day. Tap to add, tap again to remove. */
export function gymEdit(app, { index }) {
  const { store } = app;
  const { plan } = store.gym;
  const day = plan[index];
  const allowed = new Set(liftsFor(store.data.me));
  const save = (changes) => store.saveGym({ plan: plan.map((d, i) => (i === index ? { ...d, ...changes } : d)) });
  const name = () => cleanName(document.getElementById('day-name')?.value ?? '', 24, day.name);
  return {
    html: html`
      <section class="page">
        <div class="row"><button class="link" data-do="done">Back</button>${plan.length > 1 && html`<button class="link" data-do="remove">Delete day</button>`}</div>
        <input class="field" id="day-name" value="${day.name}" maxlength="24" aria-label="Name of this day" enterkeyhint="done">
        <p class="muted">${plural(day.lifts.length, 'exercise')}, in the order you add them. Put the hardest first.</p>
        ${Object.values(BODY_PARTS).map((part, p, all) => {
          // An exercise can train two parts. List it once, where it appears first.
          const lifts = part.exercises.filter((id) => allowed.has(id) && !all.slice(0, p).some((earlier) => earlier.exercises.includes(id)));
          return lifts.length > 0 && html`<div class="stack" style="gap:10px"><h2>${part.name}</h2><div class="notes">
            ${lifts.map((id) => html`<button class="choice" data-do="toggle" data-value="${id}" aria-pressed="${day.lifts.includes(id)}">${day.lifts.includes(id) ? `${day.lifts.indexOf(id) + 1}. ` : ''}${EXERCISES[id].name}</button>`)}</div></div>`;
        })}
        <div class="actions push foot"><button class="btn main" data-do="done">Save ${day.name}</button></div>
      </section>`,
    actions: {
      toggle(el) {
        const id = el.dataset.value;
        const has = day.lifts.includes(id);
        if (has && day.lifts.length === 1) return app.toast('Keep at least one exercise.');
        if (!has && day.lifts.length >= MAX_LIFTS) return app.toast(`${MAX_LIFTS} exercises is plenty for one day.`);
        save({ name: name(), lifts: has ? day.lifts.filter((l) => l !== id) : [...day.lifts, id] });
        app.go('gymEdit', { index });
      },
      remove() { store.saveGym({ plan: plan.filter((_, i) => i !== index), next: 0 }); app.go('gymPlan'); },
      done() { if (name() !== day.name) save({ name: name() }); app.go('gymPlan'); },
    },
  };
}

/** One workout before it starts: a day of the plan, or the one a friend passed you. */
export function gymDay(app, { index, short = false, from = app.store.data.invite?.from } = {}) {
  const { store } = app;
  const guest = index === undefined ? store.guest(from) : null;
  const workout = store.workout({ index, short, guest });
  const running = Boolean(store.gym.live);
  return {
    html: html`
      <section class="page">
        <div><button class="link" data-do="back">Back</button></div>
        <div class="stack"><h1>${workout.name}</h1><p class="muted">${guest ? `${guest.sender}'s workout, with weights that fit you. ` : ''}${plural(workout.lifts.length, 'exercise')}, about ${workout.minutes} minutes.</p></div>
        <div class="segments" role="group" aria-label="Length"><button data-do="full" aria-pressed="${!short}">Full</button><button data-do="short" aria-pressed="${short}">Busy day</button></div>
        <div class="choices">${workout.lifts.map((l) => html`<button class="choice row" data-do="lesson" data-value="${l.id}"><span>${EXERCISES[l.id].name}<small>${l.sets} × ${describe(l.id, [l.target.kg, l.target.reps])}</small></span><span class="lime small">How to</span></button>`)}</div>
        ${workout.walk > 0 && html`<p class="muted small">Finish with ${workout.walk} minutes of easy walking, on a treadmill or outside.</p>`}
        ${running && html`<p class="muted small">You have a workout open. Starting this one replaces it.</p>`}
        <div class="actions push foot"><button class="btn main" data-do="start">Start workout</button>${store.gym.log.length > 0 && !guest && !running && html`<button class="link" data-do="already">I already did this one</button>`}</div>
      </section>`,
    actions: {
      back: () => app.go(guest ? 'today' : 'gymPlan'),
      full: () => app.go('gymDay', { index, from }),
      short: () => app.go('gymDay', { index, from, short: true }),
      lesson: (el) => app.go('lesson', { move: el.dataset.value, back: 'gymDay', backTo: { index, short, from } }),
      start() { store.startWorkout(workout); app.go('gymSession'); },
      /** Trained without the phone? Log the whole workout as planned. */
      already() {
        store.startWorkout(workout);
        app.go('gymDone', store.finishWorkout({ planned: true }));
        app.toast('Logged as planned.');
      },
    },
  };
}

/** The ideas every beginner wonders about, in the order they usually come up. */
export function basics(app, { back = 'guide' } = {}) {
  return {
    html: html`
      <section class="page">
        <div><button class="link" data-do="back">Back</button></div>
        <div class="stack"><h1>The gym, in plain words</h1><p class="muted">Eight things nobody tells you on day one.</p></div>
        <div class="choices">${BASICS.map((b, i) => html`<details class="card" ${i === 0 ? 'open' : ''}><summary><h2>${b.title}</h2></summary><p class="muted">${b.text}</p></details>`)}</div>
        <p class="muted small">General guidance for healthy adults, not medical advice. If you have an injury or a health condition, ask a professional first.</p>
      </section>`,
    actions: { back: () => app.go(back) },
  };
}
