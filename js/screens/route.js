import { html, distance, icons } from '../html.js';
import { PATH, STOPS, ROUTE_LENGTH, locate, pointAt, pathBetween } from '../core/route.js';
import { bearing, project } from '../core/geo.js';
import { crewMetres, lastDay } from '../core/crew.js';
import { METRES_PER_REP } from '../core/plan.js';
import { passBaton } from '../share.js';
import { LiveMap } from '../map/map.js';

const FLIGHT_S = 26;

/** The crew's shared route up the Mumbai coast, on the 3D map. Everyone stands where the crew has got to. */
export function route(app, { replay = false } = {}) {
  const { store } = app;
  const total = crewMetres(store.data.crew);
  const spot = locate(total);
  const crew = [store.me, ...store.friends.sort((a, b) => (lastDay(b) ?? 0) - (lastDay(a) ?? 0))].slice(0, 4);
  let map;
  let flight;
  let root;

  /** Glide along the route from the start: all of it, or only what the crew has covered so far. */
  function fly({ until = ROUTE_LENGTH, seconds = FLIGHT_S } = {}) {
    cancelAnimationFrame(flight);
    const began = performance.now();
    let facing = map.map.getBearing();
    const step = (now) => {
      if (map.gone) return;
      const share = Math.max(0, Math.min(1, (now - began) / (seconds * 1000))); // the first frame can be dated just before we began
      const at = until * share;
      const [here, ahead] = [pointAt(at), pointAt(Math.min(ROUTE_LENGTH, at + 700))];
      if (share < 0.98) facing += ((((bearing(here, ahead) - facing) % 360) + 540) % 360 - 180) * 0.02;
      map.map.jumpTo({ center: [here.lon, here.lat], zoom: 15.1, pitch: 66, bearing: facing });
      const near = STOPS.findLast((s) => s.at <= at);
      root.querySelector('#flying').textContent = near.name;
      if (share < 1) flight = requestAnimationFrame(step); else land();
    };
    root.querySelector('#fly').innerHTML = icons.close;
    flight = requestAnimationFrame(step);
  }

  function land() {
    cancelAnimationFrame(flight);
    flight = 0;
    root.querySelector('#fly').innerHTML = icons.play;
    root.querySelector('#flying').textContent = spot.last.name;
    showCrew();
  }

  const showCrew = () => map.flyTo(spot, { zoom: 17.5, pitch: 66, bearing: bearing(spot, pointAt(Math.min(ROUTE_LENGTH, spot.at + 250))), seconds: 2.6 });

  function furnish() {
    map.setPlan(PATH);
    if (spot.at > 1) map.setTrail(pathBetween(0, spot.at));
    map.setBeams(STOPS.map((s) => ({ ...s, reached: s.at <= spot.at })));
    for (const stop of STOPS) {
      const sign = document.createElement('div');
      sign.className = `place ${stop.name === spot.next.name ? 'next' : 'glass'}`;
      sign.textContent = stop.name;
      map.addMarker(sign, stop);
    }
    const facing = bearing(spot, pointAt(Math.min(ROUTE_LENGTH, spot.at + 250)));
    crew.forEach((m, i) => {
      // Stand side by side across the path, you in the middle.
      const side = [0, -1, 1, 2][i] * 17;
      map.setRunner(m.id, project(spot, facing + 90, side), { kind: i ? 'ghost' : 'you', label: i ? m.name : 'You', heading: facing });
    });
  }

  return {
    nav: 'route',
    html: html`
      <section class="live route-screen">
        <div class="space" aria-hidden="true"></div>
        <div id="map" class="map3d"></div>
        <div class="live-top end"><button class="round glass" id="fly" data-do="fly" aria-label="Fly along the route" disabled>${icons.play}</button></div>
        <div class="title stack"><h1>${replay ? 'Your first week' : `${distance(spot.toNext)} to ${spot.next.name}`}</h1><p class="muted" id="flying">${spot.last.name}</p></div>
        <a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenFreeMap, OpenMapTiles, data from OpenStreetMap</a>
        <div class="panel glass above-nav">
          <div class="bar"><i style="width:${Math.max(1.5, (spot.at / ROUTE_LENGTH) * 100)}%"></i></div>
          <p class="small muted">${spot.lap > 0 && `Lap ${spot.lap + 1}. `}${distance(total)} of ${distance(ROUTE_LENGTH)} together. One rep is ${METRES_PER_REP} m. Real metres count as they are.</p>
          <div class="actions">${store.movedToday ? html`<button class="btn main" data-do="pass">Pass the baton</button>` : html`<button class="btn main" data-do="start">Move the crew</button>`}</div>
        </div>
      </section>`,
    actions: {
      start: () => app.go('workout'),
      async pass() { app.shared(await passBaton(store)); },
      fly: () => (flight ? land() : fly()),
    },
    mount(element) {
      root = element;
      let gone = false;
      LiveMap.create(root.querySelector('#map'), { center: spot, zoom: 13.2, pitch: 40, day: store.data.mapDay }).then((created) => {
        if (gone) { created.destroy(); return; }
        map = created;
        map.map.setPadding({ top: 90, bottom: 250, left: 0, right: 0 });
        furnish();
        root.querySelector('#map').classList.add('shown');
        root.querySelector('#fly').disabled = false;
        if (replay) fly({ until: Math.max(200, spot.at), seconds: 14 }); else showCrew();
      }).catch((error) => {
        console.warn('Map unavailable, using the drawn route:', error);
        if (gone) return;
        root.querySelector('#map').innerHTML = drawnRoute(spot);
        root.querySelector('#map').classList.add('shown');
      });
      return () => { gone = true; cancelAnimationFrame(flight); map?.destroy(); };
    },
  };
}

/** Without a connection the route is still there, as a simple drawing. */
function drawnRoute(spot) {
  const [W, H] = [350, 560];
  const squash = Math.cos((19 * Math.PI) / 180);
  const [south, north] = [PATH[0].lat, STOPS.at(-1).lat];
  const scale = (H - 80) / (north - south);
  const x = (p) => (190 + (p.lon - PATH[0].lon) * squash * scale).toFixed(1);
  const y = (p) => (H - 40 - (p.lat - south) * scale).toFixed(1);
  const line = (points) => points.map((p) => `${x(p)},${y(p)}`).join(' ');
  return html`<svg class="map" viewBox="0 0 ${W} ${H}" style="margin-top:110px" role="img" aria-label="Route from Gateway of India to Juhu Beach">
    <polyline points="${line(PATH)}" fill="none" stroke="#A4AEA5" stroke-opacity=".35" stroke-width="4" stroke-linejoin="round"/>
    <polyline points="${line(pathBetween(0, Math.max(1, spot.at)))}" fill="none" stroke="#B7FF00" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
    ${STOPS.filter((s) => s.at === 0 || s.at > 2500).map((s) => html`<circle cx="${x(s)}" cy="${y(s)}" r="5" fill="${s.at <= spot.at ? '#B7FF00' : '#0E1410'}" stroke="#A4AEA5" stroke-width="2"/><text x="${Number(x(s)) + 16}" y="${Number(y(s)) + 5}">${s.name}</text>`)}
    <circle cx="${x(spot)}" cy="${y(spot)}" r="8" fill="#F4F7F2" stroke="#050706" stroke-width="3"/></svg>`;
}
