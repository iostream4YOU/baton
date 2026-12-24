import { html, distance, icons, inside } from '../html.js';
import { clock, pace, kmh, unpackRun } from '../core/track.js';
import { Gps, DemoGps, permission, explainGps, isComputer } from '../gps.js';
import { RunSession } from '../run-session.js';
import { listRuns, loadRun, unfinishedRun, clearLive, toRun } from '../runs.js';
import { newId } from '../core/crew.js';
import { LiveMap } from '../map/map.js';
import { sound } from '../sound.js';

const KINDS = { walk: 'Walk', mix: 'Run-walk', run: 'Run' };
const KIND_HINTS = { walk: 'Any pace counts.', mix: 'Walk 90 seconds, run 60. We tell you when.', run: 'Go as easy as you like.' };

/** Who can run beside you: friends who shared a run, then yourself last time. */
function paceFriends(store) {
  const friends = store.friends.map((m) => ({ id: m.id, name: m.name, run: m.run && unpackRun(m.run) })).filter((f) => f.run);
  friends.sort((a, b) => (b.id === store.data.invite?.from) - (a.id === store.data.invite?.from));
  const mine = store.me.run && unpackRun(store.me.run);
  return mine ? [...friends, { id: 'me', name: 'You, last time', run: mine }] : friends;
}

/** Record a walk or run on a live 3D map: globe, permission, your street, go. */
export function run(app) {
  const { store } = app;
  const friends = paceFriends(store);
  const unfinished = unfinishedRun();
  let kind = 'run';
  let friend = friends[0] ?? null;
  let demo = false;
  let session;
  let map;
  let placed = false;
  let root;
  const $ = (selector) => root.querySelector(selector);

  // ---------- panels ----------

  const show = (panel) => { $('#panel').innerHTML = panel; clearView(); };
  /** Keep the runner in the open part of the map, above the panel. */
  const clearView = () => { if (map && placed) map.setInsets(70, $('#panel').offsetHeight + 4); };

  const askPanel = (problem) => html`
    <div class="stack"><h1>${problem ? 'We cannot see you yet' : 'Where are you today?'}</h1>
      <p class="muted">${problem ?? 'Baton uses your location to draw your route. The route stays on this phone, and friends only get your pace. The map service, OpenFreeMap, can tell roughly which area you are viewing.'}</p></div>
    <button class="btn main" data-do="locate">${problem ? 'Try again' : 'Show me on the map'}</button>
    <button class="btn glass" data-do="demo">Watch a demo run</button>`;

  const readyPanel = () => html`
    <div class="row"><h2 id="signal" aria-live="polite">${demo ? 'Demo on Marine Drive' : 'Finding you'}</h2>${demo && html`<span class="tag">${DemoGps.speedUp}x speed</span>`}</div>
    <div class="segments" role="group" aria-label="What are you doing">${Object.entries(KINDS).map(([id, label]) => html`<button data-do="kind" data-value="${id}" aria-pressed="${id === kind}">${label}</button>`)}</div>
    <p class="muted small" id="hint">${KIND_HINTS[kind]}</p>
    <div id="vague" class="vague" hidden></div>
    ${friends.length > 0 && html`<div class="parts flat" role="group" aria-label="Who to go with">
      ${friends.map((f) => html`<button class="choice" data-do="friend" data-value="${f.id}" aria-pressed="${f.id === friend?.id}">With ${f.name === 'You, last time' ? 'yourself, last time' : inside(f.name)}</button>`)}
      <button class="choice" data-do="friend" data-value="" aria-pressed="${!friend}">Alone</button></div>`}
    <button class="record" data-do="go" aria-label="Start recording"><i></i><span>Start</span></button>`;

  const livePanel = () => html`
    <p id="status" class="status" aria-live="polite"></p>
    <div class="numbers"><div class="wide"><b id="metres">0.00</b><span>km</span></div>
      <div><b id="time">0:00</b><span>time</span></div><div><b id="pace">--</b><span>min per km</span></div><div><b id="speed">0.0</b><span>km per hour</span></div></div>
    <div class="actions" id="controls">${liveControls()}</div>`;
  const liveControls = () => html`<button class="btn main" data-do="pause">Pause</button>`;
  const pausedControls = () => html`<button class="btn main" data-do="resume">Resume</button><button class="btn glass" data-do="finish">Finish</button>`;
  const setControls = (controls) => { $('#controls').innerHTML = controls; clearView(); };

  // ---------- map ----------

  async function openMap() {
    try {
      map = await LiveMap.create($('#map'), { zoom: 1.75, center: { lat: 6, lon: 70 }, day: store.data.mapDay, onFollow: (on) => { $('#recentre').hidden = on || !placed; } });
      if (!root.isConnected) return map.destroy();
      if (session?.lastFix) place(session.lastFix); else map.spin();
      $('#map').classList.add('shown');
    } catch (error) {
      // Recording matters more than the picture: keep going without a map.
      console.warn('Map unavailable:', error);
      root.querySelector('.live')?.classList.add('no-map');
    }
  }

  /** The first fix flies from space to the street. Later ones just move the runner. */
  async function place(fix) {
    if (!map) return;
    map.setRunner('me', fix, { speed: 0 });
    if (placed) return;
    placed = true;
    map.map.setPadding({ top: 70, bottom: $('#panel').offsetHeight + 4, left: 0, right: 0 });
    await map.flyTo(fix, { seconds: 4.2 });
    if (map.gone) return;
    map.follow('me', { zoom: demo ? 16.6 : 17.3 });
    $('#tools').hidden = false;
    $('#light').innerHTML = map.isDay ? icons.moon : icons.sun;
  }

  function onFix(fix) {
    const { track, phase } = session;
    const point = track.points.at(-1);
    if (phase === 'ready') {
      place(fix);
      if (!demo) showSignal(fix);
    } else if (map && point) {
      map.setRunner('me', point, { speed: phase === 'paused' ? 0 : track.speedNow(session.source.now()), heading: track.heading ?? undefined });
      map.setTrail(track.points);
    }
    map?.setAccuracy(point && phase !== 'ready' ? point : fix, Math.min(fix.accuracy, 120));
  }

  /** Say how good the signal is, and what to do about it. Never a reason to block the Start button. */
  function showSignal({ accuracy }) {
    if (!$('#signal')) return;
    $('#signal').textContent = session.vague ? `You are somewhere within ${Math.round(accuracy)} m` : `Found you, to within ${Math.round(accuracy)} m`;
    $('#vague').hidden = !session.vague;
    if (!session.vague || $('#vague').innerHTML) return;
    $('#vague').innerHTML = isComputer()
      ? html`<p class="small">Computers have no GPS, so this is a guess from Wi-Fi. Open Baton on your phone to track a real run.</p><button class="pill" data-do="demo">Demo run</button>`
      : html`<p class="small">Step outside for a sharper signal. You can start now, and your distance begins as soon as it is precise.</p>`;
  }

  function onUpdate({ metres, seconds, speed, standing, ghost, interval }) {
    if (!$('#metres')) return;
    $('#metres').textContent = (metres / 1000).toFixed(2);
    $('#time').textContent = clock(seconds);
    $('#pace').textContent = pace(speed);
    $('#speed').textContent = kmh(speed);
    const pocket = $('#pocket-km');
    if (pocket) { pocket.textContent = (metres / 1000).toFixed(2); $('#pocket-time').textContent = clock(seconds); }
    $('#status').textContent = statusText({ metres, standing, ghost, interval });
    if (map) map.setRunner('me', session.track.points.at(-1) ?? session.lastFix, { speed, heading: session.track.heading ?? undefined });
    if (map && ghost && session.track.points.length > 2) {
      const spot = session.ghostPlace(ghost);
      map.setRunner('friend', spot, { kind: 'ghost', label: friend.name, speed: ghost.waiting || ghost.finished ? 0 : 2.6, heading: spot.heading ?? undefined });
    }
  }

  function statusText({ metres, standing, ghost, interval }) {
    if (session.phase === 'paused') return 'Paused. Your distance is safe.';
    if (interval) return `${interval.name}, ${clock(interval.left)} left`;
    if (!session.track.points.length) return isComputer() ? 'No GPS on a computer, so nothing to measure yet' : `Waiting for a precise signal, now within ${Math.round(session.lastFix.accuracy)} m`;
    if (session.lost) return 'Waiting for GPS. Keep going, your line will join up.';
    if (session.vague) return 'Weak signal. Waiting for a better one.';
    if (standing) return 'Standing still, so the clock is waiting too';
    if (!ghost || metres < 20) return '';
    const name = friend.id === 'me' ? 'Last time you' : friend.name;
    if (ghost.finished) return `${name} finished here. Keep going if it feels good.`;
    if (ghost.waiting) return `${name} is waiting for you just ahead`;
    const gap = Math.round(Math.abs(ghost.ahead) / 5) * 5;
    return gap < 10 ? `Side by side with ${friend.id === 'me' ? 'yourself, last time' : inside(friend.name)}` : `${name} is ${gap} m ${ghost.ahead > 0 ? 'ahead' : 'behind'}`;
  }

  // ---------- flow ----------

  function locate(useDemo) {
    demo = useDemo;
    session?.stop();
    session = new RunSession({ source: demo ? new DemoGps() : new Gps(), on: { fix: onFix, update: onUpdate } });
    show(readyPanel());
    session.locate((error) => {
      if (session.phase !== 'ready' || session.lastFix) return; // a hiccup later on is not a reason to stop
      session.stop();
      show(askPanel(explainGps(error)));
    });
  }

  async function countDown() {
    if (!session.lastFix) { app.toast('Still finding you. One moment.'); return; }
    session.setup({ kind, friend });
    for (const word of ['3', '2', '1']) {
      show(html`<div class="count center" style="font-size:96px;line-height:1;font-weight:800">${word}</div>`);
      sound.count(false);
      await new Promise((done) => { setTimeout(done, 750); });
      if (!root.isConnected) return;
    }
    sound.count(true);
    navigator.vibrate?.(60);
    root.querySelector('.live').classList.add('going');
    $('#pocket-button').hidden = false;
    $('#history')?.remove();
    show(livePanel());
    session.go();
    map?.setFollowing(true);
  }

  function finish(track, { startedAt, isDemo }) {
    if (track.distance < 50) {
      clearLive();
      app.go('today');
      app.toast('That was under 50 m, so nothing was saved.');
      return;
    }
    const result = store.finishRun(toRun(track, { id: newId(8), startedAt, kind }), track.profile(), { save: !isDemo || store.data.demo, demo: isDemo });
    if (result.kept) clearLive();
    app.go(result.saved ? 'arrive' : 'runDone', result);
    if (result.saved && !result.kept) app.toast('Your phone is full, so the route could not be kept. The distance counts.');
  }

  return {
    html: html`
      <section class="live">
        <div class="space" aria-hidden="true"></div>
        <div id="map" class="map3d"></div>
        <div class="live-top">
          <button class="round glass" data-do="close" aria-label="Close">${icons.close}</button>
          <div class="tools">${listRuns().length > 0 && !store.friendView && html`<button class="round glass" id="history" data-do="history" aria-label="Your runs">${icons.history}</button>`}
          <div id="tools" class="tools" hidden>
            <button class="round glass" data-do="flat" aria-label="Switch between 3D and flat map"><b>2D</b></button>
            <button class="round glass" id="light" data-do="light" aria-label="Switch between bright and dark map">${icons.sun}</button>
            <button class="round glass" id="recentre" data-do="recentre" aria-label="Follow me again" hidden>${icons.locate}</button>
            <button class="round glass" id="pocket-button" data-do="pocket" aria-label="Pocket mode: black screen, no accidental taps" hidden>${icons.lock}</button>
          </div></div>
        </div>
        <div id="panel" class="panel glass">${unfinished
          ? html`<div class="stack"><h1>Your last run is safe</h1><p class="muted">Baton closed before you finished. ${distance(unfinished.distance)} in ${clock(unfinished.moving)} was kept.</p></div>
            <button class="btn main" data-do="recover">Save that run</button><button class="btn glass" data-do="discard">Throw it away</button>`
          : askPanel()}</div>
        <a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenFreeMap, OpenMapTiles, data from OpenStreetMap</a>
      </section>`,
    actions: {
      locate: () => locate(false),
      demo: () => locate(true),
      kind(el) {
        kind = el.dataset.value;
        el.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
        $('#hint').textContent = KIND_HINTS[kind];
      },
      friend(el) {
        friend = friends.find((f) => f.id === el.dataset.value) ?? null;
        el.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
      },
      go: countDown,
      pause() { session.pause(); setControls(pausedControls()); },
      resume() { session.resume(); setControls(liveControls()); },
      finish: () => finish(session.finish(), { startedAt: session.startedAt, isDemo: demo }),
      recover: () => finish(unfinished.track, { startedAt: unfinished.startedAt, isDemo: false }),
      discard() { clearLive(); show(askPanel()); },
      flat(el) {
        const flat = el.textContent === '2D';
        map?.set3d(!flat);
        el.innerHTML = `<b>${flat ? '3D' : '2D'}</b>`;
      },
      recentre: () => map?.setFollowing(true),
      light(el) {
        if (!map) return;
        map.setDay(!map.isDay);
        store.save({ mapDay: map.isDay });
        el.innerHTML = map.isDay ? icons.moon : icons.sun;
      },
      pocket: () => pocketMode(root, app),
      history: () => app.go('runs'),
      close() {
        if (session && ['going', 'paused'].includes(session.phase)) { session.pause(); setControls(pausedControls()); app.toast('Paused. Tap Finish to save it.'); return; }
        app.go('today');
      },
    },
    mount(element) {
      root = element;
      openMap();
      // Already allowed before? Skip the question.
      if (!unfinished) permission().then((state) => { if (state === 'granted' && !session && root.isConnected && $('.live')) locate(false); });
      return () => { session?.stop(); map?.destroy(); };
    },
  };
}

/** Black screen, big numbers, no accidental taps. Web pages only track while open, so this saves the battery instead. */
function pocketMode(root, app) {
  const cover = document.createElement('div');
  cover.className = 'pocket';
  cover.innerHTML = '<b id="pocket-km">0.00</b><span>km</span><b id="pocket-time">0:00</b><p>Hold anywhere to unlock</p>';
  let hold;
  const release = () => { clearTimeout(hold); cover.classList.remove('holding'); };
  cover.addEventListener('pointerdown', () => { cover.classList.add('holding'); hold = setTimeout(() => cover.remove(), 900); });
  for (const event of ['pointerup', 'pointercancel', 'pointerleave']) cover.addEventListener(event, release);
  root.querySelector('.live').append(cover);
  app.toast('Keep Baton open. It cannot track with the screen locked.');
}

/** Every run on this phone, newest first. */
export function runs(app) {
  const list = listRuns();
  return {
    html: html`
      <section class="page">
        <div><button class="link" data-do="back">Back</button></div>
        <div class="stack"><h1>Your runs</h1><p class="muted">${list.length ? 'Kept on this phone only.' : 'Nothing here yet. Your first one can be a walk around the block.'}</p></div>
        ${list.map((r) => html`<button class="card run-row" data-do="open" data-value="${r.id}">${outline(r.outline)}
          <span><h2>${distance(r.metres)}</h2><span class="muted small">${new Date(r.startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock(r.seconds)}, ${pace(r.metres / r.seconds)} per km</span></span></button>`)}
        <div class="actions push foot"><button class="btn main" data-do="record">${list.length ? 'Start a new one' : 'Start'}</button></div>
      </section>`,
    actions: { back: () => app.go('run'), record: () => app.go('run'), open: (el) => app.go('runDone', { run: loadRun(el.dataset.value), past: true }) },
  };
}

/** The shape of a route as a small drawing. */
export function outline(points, size = 64) {
  if (!points?.length) return '';
  const [lats, lons] = [points.map((p) => p[0]), points.map((p) => p[1])];
  const squash = Math.cos((lats[0] * Math.PI) / 180);
  const [w, h] = [(Math.max(...lons) - Math.min(...lons)) * squash, Math.max(...lats) - Math.min(...lats)];
  const scale = (size - 16) / (Math.max(w, h) || 1);
  const at = ([lat, lon]) => `${(size / 2 + ((lon - Math.min(...lons)) * squash - w / 2) * scale).toFixed(1)},${(size / 2 - (lat - Math.min(...lats) - h / 2) * scale).toFixed(1)}`;
  return html`<svg class="outline" viewBox="0 0 ${size} ${size}" aria-hidden="true"><polyline points="${points.map(at).join(' ')}"/></svg>`;
}
