import { html } from '../html.js';
import { MOVES, movesFor } from '../core/moves.js';
import { LESSONS, EXERCISES, BODY_PARTS, VIDEOS, GYM_DAY, GYM_TIPS } from '../core/lessons.js';
import { PATH } from '../core/plan.js';
import { unpackGhost } from '../core/ghost.js';
import { bodyMap } from '../bodymap.js';
import { DemoFigure } from '../demo-figure.js';
import { FigureScene } from '../stage/figure.js';

function exerciseList(store, part) {
  const open = movesFor({ seated: store.data.me.seated, daysMoved: store.daysMoved });
  const { name, exercises } = BODY_PARTS[part];
  const status = (id) => {
    if (!MOVES[id]) return EXERCISES[id].gear;
    if (open.includes(id)) return 'No equipment. Counts for your crew';
    return store.data.me.seated ? 'No equipment. A standing move' : `No equipment. In your sets from day ${MOVES[id].unlockAt}`;
  };
  return html`<h2>${name}</h2>${exercises.map((id) => html`
    <button class="choice row" data-do="lesson" data-value="${id}"><span>${EXERCISES[id].name}<small>${status(id)}</small></span><span class="lime small">Watch</span></button>`)}`;
}

/** Learn a move, plan a first gym visit, and see the first 12 days. */
export function guide(app, { part = 'legs' } = {}) {
  const { store } = app;
  const { firsts, latest } = store.data;
  const compare = Object.keys(firsts).find((id) => latest[id].day > firsts[id].day);

  return {
    nav: 'guide',
    html: html`
      <section class="page with-nav">
        <div class="stack"><h1>What do you want <span class="lime">to work on?</span></h1><p class="muted">Tap a body part. Every exercise is shown slowly, step by step.</p></div>
        <div class="card" id="map">${bodyMap(part)}</div>
        <div class="choices" id="exercises" aria-live="polite">${exerciseList(store, part)}</div>
        <button class="btn main" data-do="gym">Plan my first gym day</button>
        ${compare && html`
          <div class="card flush">
            <canvas id="compare" style="height:190px" role="img" aria-label="Your first ghost next to your latest one"></canvas>
            <div class="caption"><h2>${MOVES[compare].name}: day one and now</h2><p class="muted small">Progress you can see before the mirror shows it.</p></div>
          </div>`}
        <div class="card stack" style="gap:16px">
          <div class="stack"><h2>Your first 12 days</h2><p class="muted small">Only days you move are counted. A break never takes you back.</p></div>
          ${PATH.map((s) => {
            const reached = store.daysMoved >= s.day;
            return html`<div class="row" style="align-items:start"><div><strong class="${reached && 'lime'}">Day ${s.day}: ${s.title}</strong>
              <p class="muted small">${s.why}${s.opens && ` Opens ${MOVES[s.opens].name.toLowerCase()}.`}</p></div>${reached && html`<span class="lime small">Done</span>`}</div>`;
          })}
        </div>
      </section>`,
    actions: {
      part(el) {
        part = el.dataset.value;
        const map = document.getElementById('map');
        const scrolled = map.querySelector('.parts').scrollLeft;
        map.innerHTML = bodyMap(part);
        const strip = map.querySelector('.parts');
        const chip = strip.querySelector('[aria-pressed=true]');
        strip.scrollLeft = scrolled;
        strip.scrollTo({ left: chip.offsetLeft - strip.clientWidth / 2 + chip.offsetWidth / 2, behavior: 'smooth' });
        document.getElementById('exercises').innerHTML = html`${exerciseList(store, part)}`;
      },
      lesson: (el) => app.go('lesson', { move: el.dataset.value, part }),
      gym: () => app.go('gymDay'),
    },
    mount(root) {
      const canvas = root.querySelector('#compare');
      if (!canvas) return null;
      const scene = new FigureScene(canvas, { actors: [
        { ghost: unpackGhost(firsts[compare].ghost), kind: 'ghost', label: 'Day one' },
        { ghost: unpackGhost(latest[compare].ghost), kind: 'you', label: 'Now' }] });
      return () => scene.destroy();
    },
  };
}

/** One move, demonstrated step by step. `back` is the screen to return to. */
export function lesson(app, { move: id, back = 'guide', part }) {
  const move = EXERCISES[id];
  const counted = Boolean(MOVES[id]);
  const info = LESSONS[id];
  const video = VIDEOS[id];
  let demo;
  const show = (step) => document.querySelectorAll('[data-step]').forEach((el) => el.setAttribute('aria-pressed', String(Number(el.dataset.step) === step)));
  return {
    html: html`
      <section class="page">
        <div class="row"><button class="link" data-do="back">Back</button>${move.side && move.ideal && html`<button class="pill" data-do="view">${move.bestView ? 'Front' : 'Side'} view</button>`}</div>
        <h1>${move.name}</h1>
        <div class="card flush"><canvas id="demo" style="height:min(36vh,300px)" role="img" aria-label="A figure slowly showing a ${move.name.toLowerCase()}"></canvas></div>
        <div class="choices">
          ${info.steps.map((s, i) => html`<button class="choice" data-do="hold" data-step="${i}" aria-pressed="${i === 0}" style="font-weight:600">${i + 1}. ${s.text}</button>`)}
        </div>
        <p class="muted small">Tap a step to pause there. Tap it again to keep playing.</p>
        <div class="card stack" style="gap:14px">
          <div><h2>You should feel it here</h2><p class="muted">${info.feel}</p></div>
          ${info.fixes.map(([problem, fix]) => html`<div><h2>${problem}</h2><p class="muted">${fix}</p></div>`)}
        </div>
        <div class="card stack" style="gap:14px">
          <div><h2>Make it easier</h2><p class="muted">${move.easier.replace(/^Easier: /, '')}</p></div>
          <div><h2>At the gym</h2><p class="muted">${info.gym}</p></div>
        </div>
        <div class="card flush" id="video">
          <button class="caption row" data-do="video" style="width:100%;border:0;background:none;text-align:left">
            <span><h2>Watch a real person</h2><span class="muted small">Short clip by ${video.by}, played by YouTube. ${video.note}</span></span><span class="pill" style="display:grid;place-items:center">Play</span>
          </button>
        </div>
        <p class="muted small">Stop if something hurts. If you have an injury or a health condition, check with a professional first.</p>
        ${counted
          ? html`<button class="btn main" data-do="try">Try three reps</button>`
          : html`<p class="muted">Do 8 slow reps at your own pace. Your phone cannot see this one well enough to count it.</p><button class="btn main" data-do="back">Got it</button>`}
      </section>`,
    actions: {
      back: () => app.go(back, { part }),
      try: () => app.go('workout', { move: id, reps: 3 }),
      view(el) {
        const side = demo.view === 'front';
        demo.setView(side ? 'side' : 'front');
        el.textContent = side ? 'Front view' : 'Side view';
      },
      video() {
        document.getElementById('video').innerHTML = html`<iframe style="display:block;width:100%;aspect-ratio:16/9;border:0" title="${move.name} by ${video.by}"
          src="https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
      },
      hold(el) {
        const step = Number(el.dataset.step);
        if (!demo.playing && demo.step === step) return demo.play();
        demo.hold(step);
      },
    },
    mount(root) {
      demo = new DemoFigure(root.querySelector('#demo'), id, { onStep: show });
      return () => demo.destroy();
    },
  };
}

export function gymDay(app) {
  return {
    html: html`
      <section class="page">
        <div><button class="link" data-do="back">Back</button></div>
        <div class="stack"><h1>Your first gym day</h1><p class="muted">About 20 minutes. Once through is enough. Rest about a minute between moves.</p></div>
        <div class="choices">
          ${GYM_DAY.map((s, i) => s.move
            ? html`<button class="choice row" data-do="lesson" data-value="${s.move}"><span>${i + 1}. ${s.title}<small>${s.amount}</small></span><span class="lime small">Watch</span></button>`
            : html`<div class="choice">${i + 1}. ${s.title}<small>${s.amount}</small></div>`)}
        </div>
        <div class="card stack" style="gap:14px">${GYM_TIPS.map(([q, a]) => html`<div><h2>${q}</h2><p class="muted">${a}</p></div>`)}</div>
        <p class="muted small">This is general guidance for beginners, not medical advice. Stop if something hurts.</p>
      </section>`,
    actions: { back: () => app.go('guide'), lesson: (el) => app.go('lesson', { move: el.dataset.value, back: 'gymDay' }) },
  };
}
