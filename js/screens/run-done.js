import { html, distance } from '../html.js';
import { clock, pace, kmh, pointAtDistance } from '../core/track.js';
import { bearing } from '../core/geo.js';
import { crewStreak } from '../core/crew.js';
import { deleteRun } from '../runs.js';
import { passBaton, shareImage } from '../share.js';
import { drawRunCard, cardBlob } from '../card.js';
import { paceChart, splitsTable } from '../chart.js';
import { LiveMap } from '../map/map.js';
import { icons } from '../html.js';

const REPLAY_S = 14;

/** After a run, and for looking back: the route as a wall of light, a replay, the numbers and the graph. */
export function runDone(app, { run, past = false, saved = true, demo = false, removing = false }) {
  const { store } = app;
  const { points, metres, seconds } = run;
  const chart = points.length > 5 && seconds > 0 ? paceChart(points) : null;
  const stat = (value, label) => html`<div><b>${value}</b><span>${label}</span></div>`;
  let map;
  let replay;

  /** Fly along the whole run in a few seconds. */
  function play() {
    if (!map) return;
    cancelAnimationFrame(replay);
    const total = points.at(-1).d;
    const began = performance.now();
    map.setRunner('me', points[0], { speed: 3 });
    map.follow('me', { zoom: 16.4 });
    const step = (now) => {
      const share = Math.max(0, Math.min(1, (now - began) / (REPLAY_S * 1000)));
      const spot = pointAtDistance(points, total * share);
      const next = pointAtDistance(points, Math.min(total, total * share + 25));
      map.setRunner('me', spot, { speed: share < 1 ? 3 : 0, heading: share < 0.99 ? bearing(spot, next) : undefined });
      if (share < 1) replay = requestAnimationFrame(step);
      else { map.setFollowing(false); map.frameRoute(points, { bearing: 20 }); }
    };
    replay = requestAnimationFrame(step);
  }

  return {
    html: html`
      <section class="page run-done">
        ${points.length > 1 && html`<div class="hero-map"><div id="map" class="map3d"></div>
          <div class="live-top"><button class="round glass" data-do="back" aria-label="Back">${icons.close}</button><div class="tools"><button class="round glass" data-do="play" aria-label="Replay the run">${icons.play}</button><button class="round glass" data-do="card" aria-label="Save a picture of this run">${icons.picture}</button></div></div>
          <a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenFreeMap, OpenMapTiles, OpenStreetMap</a></div>`}
        ${points.length < 2 && html`<div style="padding-top:24px"><button class="link" data-do="back">Back</button><p class="muted small">The detailed route was removed to make room for newer runs.</p></div>`}
        <div class="stack over-map"><div class="big lime">${metres < 1000 ? distance(metres) : `${(metres / 1000).toFixed(2)} km`}</div>
          <p class="muted">${demo ? (saved ? 'Demo run, added to your sample crew.' : 'Demo run. It is not saved, because you did not run it.') : past ? new Date(run.startedAt).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' }) : 'Every one of those metres moved your crew forward.'}</p></div>
        <div class="card stats">
          ${stat(clock(seconds), 'moving time')}${stat(pace(metres / seconds), 'min per km')}${stat(kmh(metres / seconds), 'km per hour')}
          ${run.splits.length > 1 && stat(clock(Math.min(...run.splits)), 'best km')}${run.climb >= 1 && stat(`${Math.round(run.climb)} m`, 'climbed')}
        </div>
        ${chart && html`<div class="card">${chart.html}</div>`}
        ${metres > 1000 && html`<div class="card">${splitsTable(run)}</div>`}
        ${run.estimated > 30 && html`<p class="muted small">Signal was lost for a while. ${distance(run.estimated)} is a straight-line estimate, shown as dots on the map.</p>`}
        <p class="muted small">Taller walls of light mean you moved faster. Your route stays on this phone. Friends get your pace, never your places.</p>
        ${past && html`<button class="link" data-do="remove">${removing ? 'Tap again to delete this run' : 'Delete this run'}</button>`}
        <div class="actions push foot">
          ${past || !saved ? html`<button class="btn main" data-do="again">Go again</button>` : html`<button class="btn main" data-do="pass">Pass the baton</button>`}
        </div>
      </section>`,
    actions: {
      back: () => app.go(past ? 'runs' : 'today'),
      play,
      again: () => app.go('run'),
      async pass() {
        const how = await passBaton(store, { text: `I just did ${distance(metres)}. My ghost will run it beside you on Baton.` });
        if (!app.shared(how)) return;
        app.go('today');
        if (how === 'shared') app.toast('Baton passed.');
      },
      async card(button) {
        button.disabled = true;
        const canvas = document.createElement('canvas');
        await document.fonts?.ready;
        drawRunCard(canvas, { run, days: crewStreak(store.data.crew) });
        app.shared(await shareImage(await cardBlob(canvas), `${distance(metres)} on Baton.`));
        button.disabled = false;
      },
      remove() {
        if (!removing) return app.go('runDone', { run, past, removing: true });
        deleteRun(run.id);
        app.go('runs');
      },
    },
    mount(root) {
      if (points.length < 2) return null;
      let gone = false;
      LiveMap.create(root.querySelector('#map'), { center: points[Math.floor(points.length / 2)], zoom: 13, pitch: 55, day: store.data.mapDay }).then((created) => {
        if (gone) { created.destroy(); return; }
        map = created;
        root.querySelector('#map').classList.add('shown');
        map.setTrail(points);
        map.setRibbon(points);
        map.setRunner('me', points[0], { speed: 0 });
        map.frameRoute(points, { bearing: 20, seconds: 2.2 }).then(() => { if (!gone && !past) play(); });
      }).catch(() => root.querySelector('.hero-map')?.remove());
      chart?.connect(root, (spot) => {
        if (!map || !spot) return;
        cancelAnimationFrame(replay);
        map.setFollowing(false);
        map.setRunner('me', spot, { speed: spot.v });
      });
      return () => { gone = true; cancelAnimationFrame(replay); map?.destroy(); };
    },
  };
}
