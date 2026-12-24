import { html } from '../html.js';
import { MOVES } from '../core/moves.js';
import { LESSONS } from '../core/lessons.js';
import { STOPS, locate, ROUTE_LENGTH } from '../core/route.js';
import { crewMetres } from '../core/crew.js';
import { DemoFigure } from '../demo-figure.js';
import { Session } from '../session.js';
import { Stage } from '../stage/stage.js';

/** First learn the move, then choose camera or tapping, then do the set. */
export function workout(app, params = {}) {
  const planned = app.store.plan(params.size);
  const plan = { ...planned, move: params.move ?? planned.move, reps: params.reps ?? planned.reps };
  return params.mode ? liveSet(app, params, plan) : getReady(app, params, plan);
}

function getReady(app, params, plan) {
  const move = MOVES[plan.move];
  const mates = app.store.companions(plan.move);
  const { steps } = LESSONS[plan.move];
  let demo;
  // Someone trying the sample is holding the phone, so tapping comes first. Otherwise the camera does.
  const tapFirst = Boolean(params.problem) || app.store.data.demo;
  const [first] = mates;
  const beside = first.friend
    ? `${first.name} did ${first.ghost.beats.length}. Do yours together, at your own pace.`
    : first.name === 'Guide' ? 'Your guide moves with you, at your pace.' : 'Beside yourself, on your first day.';
  return {
    html: html`
      <section class="page">
        <div class="row"><button class="link" data-do="back">Back</button><button class="link" data-do="lesson">See every step</button></div>
        <div class="stack"><h1>${plan.reps} ${move.plural}</h1><p class="muted">${beside}</p></div>
        <div class="card flush">
          <canvas id="demo" style="height:min(34vh,280px)" role="img" aria-label="A figure slowly showing a ${move.name.toLowerCase()}"></canvas>
          <div class="caption" style="min-height:78px"><p id="step" style="font-weight:700">${steps[0].text}</p></div>
        </div>
        ${params.problem
          ? html`<div class="card tint"><h2>The camera did not start</h2><p class="muted">${params.problem} You can tap instead and still make your ghost.</p></div>`
          : tapFirst
            ? html`<p class="muted small">Tapping records your rhythm. The camera counts your real movement on this phone, and no picture is shown, saved or sent.</p>`
            : html`<p class="muted small">Stand your phone up and step back until it sees ${move.seated ? 'your upper body' : 'your whole body'}. It counts on this phone. No picture is shown, saved or sent. First use loads about 9 MB.</p>`}
        <div class="actions push foot">
          ${tapFirst
            ? html`<button class="btn main" data-do="tap">Tap them out</button><button class="btn second" data-do="camera">Count with my camera</button>`
            : html`<button class="btn main" data-do="camera">Count with my camera</button><button class="btn second" data-do="tap">Tap to count instead</button>`}
        </div>
      </section>`,
    actions: {
      back: () => app.go('today', { size: params.size }),
      lesson: () => app.go('lesson', { move: plan.move, back: 'workout' }),
      camera: () => app.go('workout', { ...params, mode: 'camera' }),
      tap: () => app.go('workout', { ...params, mode: 'tap' }),
    },
    mount(root) {
      const caption = root.querySelector('#step');
      demo = new DemoFigure(root.querySelector('#demo'), plan.move, { onStep: (i) => { caption.textContent = steps[i].text; } });
      return () => demo.destroy();
    },
  };
}

function liveSet(app, params, plan) {
  const move = MOVES[plan.move];
  const { store } = app;
  const camera = params.mode === 'camera';
  let session;
  return {
    html: html`
      <section class="stage">
        <canvas id="stage" role="img" aria-label="You and your crew's ghosts on the route"></canvas>
        ${camera && html`<video id="camera" playsinline muted aria-hidden="true"></video>`}
        <div class="hud"><div id="count" class="count word" aria-live="polite"></div><p id="goal" class="muted"></p><p id="cue" class="cue" aria-live="polite"></p></div>
        <div class="actions">
          ${!camera && html`<button class="btn main" id="tap" style="min-height:84px;touch-action:none">Tap once for each ${move.count}</button>`}
          <button class="btn second" id="end" data-do="finish">Go back</button>
        </div>
      </section>`,
    actions: {
      finish() {
        if (!session.end()) app.go('today', { size: params.size });
      },
    },
    mount(root) {
      const [count, goal, cue] = ['#count', '#goal', '#cue'].map((id) => root.querySelector(id));
      const spot = locate(crewMetres(store.data.crew));
      const signs = STOPS.filter((s) => s.at > 0).map((s) => ({ name: s.name, inMetres: s.at - spot.at })).map((s) => (s.inMetres > 0 ? s : { ...s, inMetres: s.inMetres + ROUTE_LENGTH }));
      const mates = store.companions(plan.move);
      const stage = new Stage(root.querySelector('#stage'), {
        ghosts: mates,
        signs,
        metresPerRep: plan.metresPerRep,
        bottom: camera ? 128 : 218,
        onGhostBeat: (index, t) => session.onGhostBeat(index, t),
      });
      session = new Session({
        stage, moveId: plan.move, target: plan.reps, video: root.querySelector('#camera'),
        show: {
          word(text) { count.className = 'count word'; count.textContent = text; goal.textContent = ''; },
          count(n) {
            count.className = 'count';
            void count.offsetWidth; // restart the pop animation
            if (n) count.classList.add('pop');
            count.textContent = n;
            goal.textContent = n ? `of ${plan.reps}, ${n * plan.metresPerRep} m forward` : `of ${plan.reps} ${move.plural}`;
          },
          cue(text) { cue.textContent = text; },
          started() { root.querySelector('#end').textContent = 'Finish here'; },
        },
        onCameraError: (error) => app.go('workout', { ...params, mode: undefined, problem: explain(error) }),
        onDone: (result) => finished(app, plan, { ...result, partner: closest(mates, result.matches) }),
      });
      root.querySelector('#tap')?.addEventListener('pointerdown', () => session.tap());
      root.querySelector('#tap')?.addEventListener('click', (e) => e.detail === 0 && session.tap()); // keyboard and screen readers
      session.start();
      return () => { session.destroy(); stage.destroy(); };
    },
  };
}

/** Whose rhythm you matched. The friend who invited you comes first in the list, so they are preferred. */
function closest(mates, matches = []) {
  const friends = mates.map((m, i) => ({ ...m, times: matches[i] ?? 0 })).filter((m) => m.friend);
  return friends.find((m) => m.times > 0) ?? friends[0] ?? null;
}

function finished(app, plan, result) {
  if (!result.reps) {
    app.go('today');
    app.toast('No problem. It is here when you are ready.');
    return;
  }
  const streakDay = !app.store.movedToday;
  const { before, after } = app.store.finishSet({ ...result, metresPerRep: plan.metresPerRep });
  app.go('arrive', { ...result, metres: after - before, before, after, streakDay });
}

function explain(error) {
  if (error.name === 'NotAllowedError') return 'Baton does not have permission to use it.';
  if (error.name === 'NotFoundError') return 'No camera was found on this device.';
  if (error.name === 'NotReadableError') return 'Another app may be using it.';
  return 'It may be your connection or this browser.';
}
