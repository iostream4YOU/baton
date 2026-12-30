import { html, plural, inside } from '../html.js';
import { EXERCISES, LESSONS } from '../core/lessons.js';
import { LIFTS, MAX_LIFTS, WHY, adjust, warmUp, beside, describe, kilos, suited } from '../core/gym.js';
import { clock } from '../core/track.js';
import { DemoFigure } from '../demo-figure.js';
import { sound } from '../sound.js';
import { board } from './gym-board.js';

const MAX_KG = 500;
const MAX_SETS = 12;

/** "60 kg × 8, 8, 7", with a new weight only where it changes. */
export function setsText(id, sets) {
  if (LIFTS[id].hold) return `${sets.map((s) => s[1]).join(', ')} seconds`;
  let kg;
  const text = sets.map((s) => { const part = s[0] === kg || !s[0] ? `${s[1]}` : `${kilos(s[0])} × ${s[1]}`; kg = s[0]; return part; }).join(', ');
  return sets.some((s) => s[0]) ? text : `${text} reps`;
}

/**
 * Logging a workout. The plan already knows the exercise and the weight, so all that is left is one tap:
 * how many did you do? The planned number sits in the middle, one less and one more beside it.
 * Everything is saved after each tap: lock the phone, close the tab, come back later.
 */
export function gymSession(app, { swapping = false } = {}) {
  const { store } = app;
  if (!store.gym.live) return { html: html``, mount: () => queueMicrotask(() => app.go('today')) };
  const live = () => store.gym.live;
  const { at } = live();
  const { id } = live().lifts[at];
  const lift = LIFTS[id];
  const rival = store.rival(id);
  const by = lift.hold ? 5 : 1;
  let editing = null; // the finished set being corrected
  let draft = null;   // its numbers, kept apart so the next set's weight is not touched
  let sure = false;
  let demo;

  const lifts = () => live().lifts;
  const current = () => ({ ...lifts()[at], ...draft });
  const change = (changes, index = at) => store.updateLive({ lifts: lifts().map((l, i) => (i === index ? { ...l, ...changes } : l)) });
  const dial = (changes) => { if (draft) draft = { ...draft, ...changes }; else change(changes); };
  const allDone = () => lifts().every((l) => l.done.length >= l.sets);
  const nextOpen = () => [...lifts().keys()].map((i) => (at + 1 + i) % lifts().length).find((i) => lifts()[i].done.length < lifts()[i].sets) ?? at;

  const swaps = () => suited(lift.swap, store.data.me).filter((s) => !lifts().some((l) => l.id === s));

  const strip = () => html`${lifts().map((l, i) => html`<button class="choice" data-do="jump" data-value="${i}" ${i === at ? 'aria-current=step' : ''}>${l.done.length >= l.sets && html`<span aria-label="Done">✓</span> `}${EXERCISES[l.id].name}</button>`)}`;

  /** What to say about the set in front of you. A friend's set speaks first. */
  function line() {
    const now = current();
    const i = editing ?? now.done.length;
    if (editing !== null) return `Fixing set ${i + 1}. Tap the right number.`;
    if (now.done.length >= now.sets) return 'All sets done. One more is fine if it feels good.';
    const ghost = rival && beside(rival.sets, now.done).rows[i];
    if (ghost) {
      const who = inside(rival.name);
      if (ghost.missing) return html`<strong>${rival.name} got ${ghost.reps} here.</strong> Can you find the missing ${ghost.missing === 1 ? 'rep' : lift.hold ? 'seconds' : 'reps'}?`;
      return html`<strong>${rival.name} did ${ghost.reps}${rival.sets[i][0] > 0 && ` with ${kilos(rival.sets[i][0])}`}.</strong> Match ${who} at your own weight.`;
    }
    if (!store.stage) return null; // the cue below says enough
    return i ? 'Tap what you really did.' : WHY[now.why];
  }

  /** Someone new learns the move while doing it: the key cue first, then the most common fix. */
  function cue() {
    const now = current();
    const i = now.done.length;
    if (store.stage || editing !== null || i >= now.sets) return null;
    if (!i) return html`<strong>${now.why === 'first' ? 'Start light.' : 'Remember:'}</strong> ${LESSONS[id].steps[1].text}`;
    const [problem, fix] = LESSONS[id].fixes[(i - 1) % LESSONS[id].fixes.length];
    return html`<strong>${problem}</strong> ${fix}`;
  }

  /** Lighter sets before a heavy lift. They are not logged. */
  function warm() {
    const now = current();
    const sets = store.stage && !now.done.length ? warmUp(id, now.kg) : [];
    return sets.length > 0 && html`<strong>Warm up first:</strong> ${sets.map(([kg, reps]) => `${kilos(kg)} × ${reps}`).join(', ')}.`;
  }

  /** After one set at a guessed weight, ask how it felt. Only once for each exercise. */
  const asking = () => { const now = current(); return now.why === 'first' && lift.step > 0 && now.done.length === 1 && now.sets > 1 && !now.felt && editing === null; };

  function panel() {
    const now = current();
    return html`
      ${board({ id, mine: now.done, count: Math.max(now.sets, now.done.length), target: now.reps, rival, now: editing ?? now.done.length, editable: true })}
      ${asking() ? html`<p>Your answer sets the weight for the next set.</p>` : [line(), warm(), cue()].filter(Boolean).map((text) => html`<p>${text}</p>`)}`;
  }

  function foot() {
    const now = current();
    if (allDone() && editing === null) return html`<button class="btn main" data-do="finish">Finish workout</button><button class="link" data-do="log" data-reps="${now.reps}">Log one more set of ${now.reps}</button>`;
    return html`
      <div id="rest" class="rest glass" hidden><b></b><span>Rest</span><button class="link" data-do="undo">Undo</button><button class="pill quiet" data-do="skipRest">Skip</button></div>
      ${asking() && html`<div class="stack center" style="gap:10px"><strong>How did ${kilos(now.done[0][0])} feel?</strong>
        <div class="choices inline">${[['easy', 'Too easy'], ['right', 'Just right'], ['hard', 'Too hard']].map(([value, label]) => html`<button class="choice" data-do="felt" data-value="${value}">${label}</button>`)}</div></div>`}
      <div class="logger" ${asking() ? 'hidden' : ''}>
        ${lift.step > 0 && html`<div class="weight"><button data-do="nudge" data-by="${-lift.step}" aria-label="Lighter">−</button>
          <label><input id="kg" value="${now.kg}" inputmode="decimal" maxlength="6" aria-label="Weight in kilograms"><span>kg</span></label>
          <button data-do="nudge" data-by="${lift.step}" aria-label="Heavier">+</button></div>`}
        <div class="reps" role="group" aria-label="${lift.hold ? 'How many seconds did you hold?' : 'How many reps did you do?'} One tap logs the set.">
          <button data-do="shift" data-by="${-by}" aria-label="Show lower numbers">‹</button>
          ${[-by, 0, by].map((d) => html`<button class="${d === 0 && 'planned'}" data-do="log" data-reps="${now.reps + d}" ${now.reps + d < 1 ? 'disabled' : ''}>${now.reps + d}${d === 0 && html`<small>${lift.hold ? 'seconds' : 'reps'}</small>`}</button>`)}
          <button data-do="shift" data-by="${by}" aria-label="Show higher numbers">›</button></div>
      </div>`;
  }

  function refresh() {
    document.querySelector('#panel').innerHTML = panel();
    document.querySelector('#foot').innerHTML = foot();
    document.querySelector('#strip').innerHTML = strip();
    tick();
  }

  /** Shows the time left to rest. It reads the clock, so it stays right after the phone was locked. */
  let rang = !(live().restUntil > Date.now());
  function tick() {
    const box = document.querySelector('#rest');
    if (!box) return;
    const left = Math.ceil((live().restUntil - Date.now()) / 1000);
    box.hidden = left <= 0;
    if (left > 0) {
      rang = false;
      box.querySelector('b').textContent = clock(left);
    } else if (!rang) {
      rang = true;
      sound.count(true);
      navigator.vibrate?.([120, 80, 120]);
    }
  }

  /** Did this set catch the ghost? Said once, right when it happens. */
  function cheer(index, reps) {
    const theirs = rival?.sets[index]?.[1];
    if (!theirs || reps < theirs) return null;
    sound.sync(index + 1);
    const more = reps - theirs;
    if (!more) return `Level with ${inside(rival.name)}.`;
    if (lift.hold) return `${more} seconds longer than ${inside(rival.name)}.`;
    return more === 1 ? 'You found the extra rep.' : `You found ${more} extra reps.`;
  }

  return {
    html: html`
      <section class="page session">
        <div class="row"><button class="link" data-do="leave">Close</button><strong>${live().name}</strong><button class="link" id="end" data-do="finish">Finish</button></div>
        <div class="parts flat" id="strip" role="group" aria-label="Exercises. Do them in any order.">${strip()}</div>
        <div class="card flush">
          <canvas id="demo" style="height:min(17vh,146px)" role="img" aria-label="A figure slowly showing: ${EXERCISES[id].name}"></canvas>
          <div class="caption row"><h2>${EXERCISES[id].name}</h2>
            <div class="row" style="gap:8px"><button class="pill quiet" data-do="swap" aria-expanded="${swapping}">Swap</button><button class="pill quiet" data-do="how">How to</button></div></div>
        </div>
        ${swapping && html`<div class="choices"><p class="muted small">${swaps().length ? 'Equipment taken? These train the same muscles.' : 'Equipment taken? Its usual swaps are already in this workout. Do another exercise first and come back.'}</p>
          ${swaps().map((s) => html`<button class="choice" data-do="replace" data-value="${s}">${EXERCISES[s].name}<small>${EXERCISES[s].gear ?? 'Dumbbells'}</small></button>`)}
          <button class="choice" data-do="remove">Leave it out today</button></div>`}
        <div class="stack" id="panel" style="gap:12px">${panel()}</div>
        <div class="actions push foot" id="foot">${foot()}</div>
      </section>`,
    actions: {
      leave() { app.go('today'); app.toast('Saved. Continue whenever you like.'); },
      jump(el) { store.updateLive({ at: Number(el.dataset.value) }); app.go('gymSession'); },
      nudge(el) { setKg(current().kg + Number(el.dataset.by)); navigator.vibrate?.(6); refresh(); },
      shift(el) { dial({ reps: Math.max(by, Math.min(600, current().reps + Number(el.dataset.by))) }); refresh(); },
      felt(el) {
        const { kg } = current();
        const next = adjust(id, kg, el.dataset.value);
        change({ felt: el.dataset.value, kg: next });
        refresh();
        app.toast(next === kg ? `Good. ${kilos(kg)} it is.` : `Next sets: ${kilos(next)}.`);
      },
      log(el) {
        const reps = Number(el.dataset.reps);
        const now = current();
        if (editing !== null) {
          change({ done: now.done.map((s, i) => (i === editing ? [now.kg, reps] : s)) });
          editing = null;
          draft = null;
          return refresh();
        }
        if (now.done.length >= MAX_SETS) return app.toast('That is plenty for one exercise.');
        const done = [...now.done, [now.kg, reps]];
        change({ done });
        sound.rep(done.length);
        navigator.vibrate?.(14);
        const message = cheer(done.length - 1, reps);
        store.updateLive({ last: at, restUntil: allDone() ? 0 : Date.now() + (now.rest ?? lift.rest) * 1000 });
        if (done.length === now.sets && !allDone()) {
          store.updateLive({ at: nextOpen() });
          app.go('gymSession');
          app.toast(`${message ?? `${EXERCISES[id].name} done.`} Next: ${EXERCISES[lifts()[live().at].id].name.toLowerCase()}.`);
        } else {
          refresh();
          if (message) app.toast(message);
        }
        return null;
      },
      /** Correct a set in place. It keeps its position. */
      edit(el) {
        const i = Number(el.dataset.value);
        const [kg, reps] = current().done[i];
        [editing, draft] = editing === i ? [null, null] : [i, { kg, reps }];
        refresh();
      },
      /** Take back the set that was just logged, even if the screen already moved to the next exercise. */
      undo() {
        const { last } = live();
        const from = lifts()[last];
        if (!from?.done.length) return;
        const [kg, reps] = from.done.at(-1);
        change({ kg, reps, done: from.done.slice(0, -1), felt: from.done.length > 1 ? from.felt : null }, last);
        store.updateLive({ at: last, restUntil: 0 });
        app.go('gymSession');
      },
      skipRest() { rang = true; store.updateLive({ restUntil: 0 }); tick(); },
      swap: () => app.go('gymSession', { swapping: !swapping }),
      replace(el) {
        // Sets already logged stay: the new exercise is added beside them.
        const fresh = store.liftNow(el.dataset.value);
        const all = lifts();
        const keep = all[at].done.length > 0;
        if (keep && all.length >= MAX_LIFTS) return app.toast(`${MAX_LIFTS} exercises is plenty for one day.`);
        const next = keep ? [...all.slice(0, at), { ...all[at], sets: all[at].done.length }, fresh, ...all.slice(at + 1)] : all.map((l, i) => (i === at ? fresh : l));
        store.updateLive({ lifts: next, at: keep ? at + 1 : at, last: null, restUntil: 0 });
        return app.go('gymSession');
      },
      remove() {
        const done = current().done.length;
        const next = done ? lifts().map((l, i) => (i === at ? { ...l, sets: done } : l)) : lifts().filter((_, i) => i !== at);
        if (!next.length) { store.saveGym({ live: null }); return app.go('today'); }
        store.updateLive({ lifts: next, at: Math.min(at, next.length - 1), last: null, restUntil: 0 });
        return app.go('gymSession');
      },
      how: () => app.go('lesson', { move: id, back: 'gymSession' }),
      finish() {
        const nothing = lifts().every((l) => !l.done.length);
        if (!allDone() && !sure) {
          sure = true;
          const end = document.querySelector('#end');
          end.textContent = nothing ? 'Discard?' : 'End now?';
          setTimeout(() => { sure = false; if (end.isConnected) end.textContent = 'Finish'; }, 3000);
          return;
        }
        const result = store.finishWorkout();
        if (!result) { app.go('today'); app.toast('Nothing logged. It is here when you are ready.'); return; }
        sound.finish();
        document.querySelector('#toast').classList.remove('show'); // about the last set, and that is over
        app.go('gymDone', result);
      },
    },
    mount(root) {
      demo = new DemoFigure(root.querySelector('#demo'), id);
      const page = root.querySelector('.session');
      page.addEventListener('focusin', (e) => e.target.matches('input') && e.target.select());
      page.addEventListener('change', (e) => { if (e.target.id === 'kg') { setKg(Number(e.target.value.replace(',', '.'))); refresh(); } });
      page.addEventListener('keydown', (e) => e.key === 'Enter' && e.target.matches('input') && e.target.blur());
      const chip = root.querySelector('#strip [aria-current]');
      chip.parentElement.scrollLeft = chip.offsetLeft - chip.parentElement.clientWidth / 2 + chip.offsetWidth / 2;
      tick();
      const timer = setInterval(tick, 250);
      let lock;
      let gone = false;
      navigator.wakeLock?.request('screen').then((l) => { lock = l; if (gone) l.release(); }).catch(() => {});
      return () => { gone = true; clearInterval(timer); demo.destroy(); lock?.release().catch(() => {}); };
    },
  };

  /** Quarter kilos are the finest step a link can carry. */
  function setKg(kg) { if (Number.isFinite(kg)) dial({ kg: Math.max(0, Math.min(MAX_KG, Math.round(kg * 4) / 4)) }); }
}
