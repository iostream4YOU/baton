// The 3D map: loads the library once, draws routes, and flies the camera behind the runner.

import { mapStyle, BELOW_BUILDINGS, LOOKS } from './style.js';
import { Runner } from './runner.js';
import { project, turn, bearing, metresBetween } from '../core/geo.js';

const LIBRARY = 'https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.1/dist';
const LIME = '#B7FF00';
const EMPTY = { type: 'FeatureCollection', features: [] };
const lngLat = (p) => [p.lon, p.lat];
const line = (points, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: points.map(lngLat) } });
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let library;

function loadLibrary() {
  library ??= (async () => {
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${LIBRARY}/maplibre-gl.css` });
    document.head.prepend(css); // first, so our own styles win
    const maplibre = await import(`${LIBRARY}/maplibre-gl.mjs`);
    maplibre.setWorkerUrl(new URL('./worker.js', import.meta.url).href);
    return maplibre;
  })().catch((error) => { library = undefined; throw error; });
  return library;
}

/** Split a run into solid stretches and the straight lines that bridge lost signal. */
function stretches(points) {
  const solid = [[]];
  const bridges = [];
  points.forEach((p, i) => {
    if (p.gap && i) { bridges.push([points[i - 1], p]); solid.push([]); }
    solid.at(-1).push(p);
  });
  return { solid: solid.filter((s) => s.length > 1), bridges };
}

export class LiveMap {
  /** Resolves when the first picture is on screen. Rejects when the map cannot load, so callers can fall back. */
  static async create(container, options = {}) {
    const maplibre = await loadLibrary();
    const map = new LiveMap(maplibre, container, options);
    try { await map.loaded; } catch (error) { map.destroy(); throw error; } // never leave a half-loaded map running
    return map;
  }

  constructor(maplibre, container, { center = { lat: 16, lon: 72 }, zoom = 1.4, pitch = 0, bearing: facing = 0, padding, day = false, onFollow = () => {} }) {
    this.maplibre = maplibre;
    this.runners = new Map();
    this.markers = [];
    this.onFollow = onFollow;
    this.tilt = 62;
    this.isDay = day;
    this.map = new maplibre.Map({
      container, style: mapStyle, center: lngLat(center), zoom, pitch, bearing: facing,
      maxPitch: 75, attributionControl: false, pixelRatio: Math.min(2, devicePixelRatio), fadeDuration: 150,
      canvasContextAttributes: { antialias: true, powerPreference: 'high-performance' },
    });
    if (padding) this.map.setPadding(padding);
    this.loaded = new Promise((resolve, reject) => {
      this.timeout = setTimeout(() => reject(new Error('The map took too long to load')), 15_000);
      this.map.once('load', () => { clearTimeout(this.timeout); if (this.gone) return; this.#addLayers(); resolve(); });
    });
    // Any touch by the user hands them the camera, until they ask to be followed again.
    for (const event of ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart']) {
      this.map.on(event, (e) => { if (e.originalEvent) { this.spinning = false; this.setFollowing(false); } });
    }
    this.frame = requestAnimationFrame((now) => this.#tick(now));
  }

  #addLayers() {
    const { map } = this;
    const add = (id, paint, options = {}) => map.addLayer({ id, type: 'line', source: options.source ?? id, layout: { 'line-cap': 'round', 'line-join': 'round' }, ...options, paint }, BELOW_BUILDINGS);
    for (const id of ['plan', 'trail', 'bridge', 'accuracy']) map.addSource(id, { type: 'geojson', data: EMPTY });
    for (const id of ['ribbon', 'beams']) map.addSource(id, { type: 'geojson', data: EMPTY });
    map.addSource('here', { type: 'geojson', data: EMPTY });
    const width = (w) => ['interpolate', ['exponential', 1.4], ['zoom'], 9, w * 0.35, 14, w * 0.7, 18, w * 1.6];
    map.addLayer({ id: 'accuracy', type: 'fill', source: 'accuracy', paint: { 'fill-color': LIME, 'fill-opacity': 0.09, 'fill-outline-color': LIME } }, BELOW_BUILDINGS);
    add('plan', { 'line-color': '#A4AEA5', 'line-opacity': 0.4, 'line-width': width(4) });
    add('trail-glow', { 'line-color': LIME, 'line-opacity': 0.32, 'line-width': width(22), 'line-blur': width(18) }, { source: 'trail' });
    add('trail-edge', { 'line-color': '#050706', 'line-width': width(10) }, { source: 'trail' });
    add('trail', { 'line-color': LIME, 'line-width': width(6) });
    add('bridge', { 'line-color': LIME, 'line-opacity': 0.7, 'line-width': width(3), 'line-dasharray': [1, 2.2] });
    map.addLayer({ id: 'here', type: 'circle', source: 'here', paint: { 'circle-color': LIME, 'circle-opacity': 0.25, 'circle-radius': 22, 'circle-pitch-alignment': 'map', 'circle-stroke-color': LIME, 'circle-stroke-width': 1.5, 'circle-stroke-opacity': 0.8 } }, BELOW_BUILDINGS);
    const extrude = (id, opacity) => map.addLayer({ id, type: 'fill-extrusion', source: id, paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-opacity': opacity, 'fill-extrusion-vertical-gradient': true } });
    // The same line again, faintly, on top of the buildings, so a tower can never hide your route.
    map.addLayer({ id: 'trail-through', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': LIME, 'line-opacity': 0.4, 'line-width': width(5) } }, 'road-names');
    extrude('ribbon', 0.86);
    extrude('beams', 0.3);
    this.setDay(this.isDay);
  }

  /** Night is the normal look. Day is a bright version that is easier to read in sunlight. */
  setDay(on) {
    this.isDay = on;
    this.map.getContainer().classList.toggle('is-day', on);
    const { paint, sky } = LOOKS[on ? 'day' : 'night'];
    for (const [layer, property, value] of paint) this.map.setPaintProperty(layer, property, value);
    this.map.setSky({ ...mapStyle.sky, ...sky });
  }

  // ---------- drawing ----------

  setTrail(points) {
    const { solid, bridges } = stretches(points);
    this.map.getSource('trail').setData({ type: 'FeatureCollection', features: solid.map((s) => line(s)) });
    this.map.getSource('bridge').setData({ type: 'FeatureCollection', features: bridges.map((b) => line(b)) });
  }

  setPlan(points) { this.map.getSource('plan').setData(line(points)); }

  setAccuracy(p, metres) {
    const ring = Array.from({ length: 49 }, (_, i) => lngLat(project(p, i * 7.5, metres)));
    this.map.getSource('accuracy').setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } });
  }

  /** The finished run as a wall of light. The faster you moved, the higher it stands. */
  setRibbon(points, top = 70) {
    const speeds = points.map((p) => p.v).filter(Boolean).sort((a, b) => a - b);
    const [slow, fast] = [speeds[Math.floor(speeds.length * 0.05)] ?? 0, speeds[Math.floor(speeds.length * 0.95)] ?? 1];
    const features = points.slice(1).flatMap((p, i) => {
      const a = points[i];
      if (p.gap || metresBetween(a, p) < 0.5) return [];
      // Average with the neighbours, so the top edge flows instead of stepping.
      const near = points.slice(Math.max(1, i - 2), i + 5).filter((q) => q.v);
      const speed = near.reduce((sum, q) => sum + q.v, 0) / (near.length || 1);
      const share = Math.max(0, Math.min(1, (speed - slow) / (fast - slow || 1)));
      const across = bearing(a, p) + 90;
      const corners = [project(a, across, 2.2), project(p, across, 2.2), project(p, across, -2.2), project(a, across, -2.2)];
      return [{ type: 'Feature', properties: { height: 14 + share * (top - 14), color: mixHex('#5C8000', '#DBFF80', share) }, geometry: { type: 'Polygon', coordinates: [[...corners, corners[0]].map(lngLat)] } }];
    });
    this.map.getSource('ribbon').setData({ type: 'FeatureCollection', features });
  }

  /** Tall thin columns of light that mark places. */
  setBeams(places, { radius = 14, height = 260 } = {}) {
    this.map.getSource('beams').setData({ type: 'FeatureCollection', features: places.map((p) => {
      const ring = Array.from({ length: 13 }, (_, i) => lngLat(project(p, i * 30, radius)));
      return { type: 'Feature', properties: { height, color: p.reached ? LIME : '#A4AEA5' }, geometry: { type: 'Polygon', coordinates: [ring] } };
    }) });
  }

  addMarker(element, p, anchor = 'bottom') {
    const marker = new this.maplibre.Marker({ element, anchor }).setLngLat(lngLat(p)).addTo(this.map);
    this.markers.push(marker);
    return marker;
  }

  /** Put a person on the map, or move one that is already there. */
  setRunner(id, p, { kind = 'you', label, speed = 0, heading } = {}) {
    let entry = this.runners.get(id);
    if (!entry) {
      const runner = new Runner(kind, label);
      entry = { runner, shown: { ...p }, marker: new this.maplibre.Marker({ element: runner.element, anchor: 'bottom', offset: [0, 12] }).setLngLat(lngLat(p)).addTo(this.map) };
      this.runners.set(id, entry);
    }
    entry.target = p;
    entry.speed = speed;
    if (Number.isFinite(heading)) entry.runner.heading = heading;
  }

  removeRunner(id) { this.runners.get(id)?.marker.remove(); this.runners.delete(id); }

  // ---------- camera ----------

  /** Keep one runner in view from behind. */
  follow(id, { zoom = 17.2 } = {}) {
    this.followId = id;
    this.followZoom = zoom;
    this.setFollowing(true);
  }

  setFollowing(on) {
    if (!this.followId || this.following === on) return;
    this.following = on;
    this.blend = 0; // ease back in rather than snapping
    this.onFollow(on);
  }

  set3d(on) { this.tilt = on ? 62 : 0; if (!this.following) this.map.easeTo({ pitch: this.tilt, duration: 700 }); }

  spin() { this.spinning = !reduced(); }

  /** From wherever we are down to the street. */
  flyTo(p, { zoom = 17.2, pitch = 62, bearing: facing = 0, seconds = 4.5 } = {}) {
    this.spinning = false;
    const target = { center: lngLat(p), zoom, pitch, bearing: facing };
    if (reduced()) { this.map.jumpTo(target); return Promise.resolve(); }
    return this.#travel(() => this.map.flyTo({ ...target, duration: seconds * 1000, curve: 1.5, essential: true }));
  }

  /** Show a whole route, tilted. */
  frameRoute(points, { pitch = 55, bearing: facing = 0, seconds = 1.6, maxZoom = 16.5 } = {}) {
    const bounds = points.reduce((b, p) => b.extend(lngLat(p)), new this.maplibre.LngLatBounds(lngLat(points[0]), lngLat(points[0])));
    return this.#travel(() => this.map.fitBounds(bounds, { padding: 46, pitch, bearing: facing, maxZoom, duration: reduced() ? 0 : seconds * 1000 }));
  }

  /** Start a camera move and resolve when it ends. Following waits its turn. */
  #travel(start) {
    this.flying = true;
    return new Promise((resolve) => {
      this.map.once('moveend', () => { this.flying = false; this.blend = 0; resolve(); });
      start();
    });
  }

  /** Space covered by buttons and panels, so the runner stays in the part you can see. */
  setInsets(top, bottom) {
    this.map.easeTo({ padding: { top, bottom, left: 0, right: 0 }, duration: 600 });
  }

  destroy() {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timeout);
    this.map.remove();
  }

  // ---------- every frame ----------

  #tick(now) {
    if (this.gone) return;
    this.frame = requestAnimationFrame((t) => this.#tick(t));
    const dt = Math.min(0.1, (now - (this.last ?? now)) / 1000);
    this.last = now;
    this.#keepSmooth(dt);
    const facing = this.map.getBearing();
    if (this.spinning) this.map.jumpTo({ center: [this.map.getCenter().lng + dt * 5, this.map.getCenter().lat] });

    for (const [id, entry] of this.runners) {
      const { shown, target, runner, marker, speed } = entry;
      // Glide between GPS fixes. Without this the runner would hop once a second.
      const ease = 1 - Math.exp(-dt * 2.4);
      const far = metresBetween(shown, target) > 400;
      shown.lat += (target.lat - shown.lat) * (far ? 1 : ease);
      shown.lon += (target.lon - shown.lon) * (far ? 1 : ease);
      marker.setLngLat(lngLat(shown));
      runner.draw(now / 1000, dt, speed, facing);
      if (id === this.followId) { this.#followFrame(entry, dt, facing); }
    }
  }

  /** If this phone struggles, draw slightly fewer pixels rather than fewer frames. */
  #keepSmooth(dt) {
    if (document.hidden || dt > 0.09) return;
    this.pace = (this.pace ?? 1 / 60) * 0.98 + dt * 0.02;
    this.steady = (this.steady ?? 0) + dt;
    const ratio = this.map.getPixelRatio();
    if (this.steady > 3 && this.pace > 1 / 38 && ratio > 1) { this.map.setPixelRatio(Math.max(1, ratio - 0.35)); this.steady = 0; }
  }

  #followFrame({ shown, runner }, dt, facing) {
    this.map.getSource('here')?.setData({ type: 'Point', coordinates: lngLat(shown) });
    if (!this.following || this.flying) return;
    this.blend = Math.min(1, this.blend + dt * 0.7);
    const ease = this.blend * (1 - Math.exp(-dt * 2));
    const centre = this.map.getCenter();
    const step = this.blend >= 1 ? 1 : ease * 2;
    this.map.jumpTo({
      center: [centre.lng + (shown.lon - centre.lng) * step, centre.lat + (shown.lat - centre.lat) * step],
      bearing: facing + turn(facing, this.tilt ? runner.heading : 0) * ease,
      pitch: this.map.getPitch() + (this.tilt - this.map.getPitch()) * ease,
      zoom: this.map.getZoom() + (this.followZoom - this.map.getZoom()) * ease,
    });
  }
}

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function mixHex(a, b, share) {
  const [from, to] = [parse(a), parse(b)];
  return `#${from.map((v, i) => Math.round(v + (to[i] - v) * share).toString(16).padStart(2, '0')).join('')}`;
}
