// Baton's own map look: the whole world at night, in the colours of the brief.
// Map data comes from OpenFreeMap (OpenStreetMap), which needs no key and no account.

const [ink, land, park, raised, lime, white, grey] = ['#050706', '#0E1410', '#101A10', '#151F16', '#B7FF00', '#F4F7F2', '#A4AEA5'];
const zoom = (...stops) => ['interpolate', ['exponential', 1.6], ['zoom'], ...stops];
const roads = (classes) => ['in', ['get', 'class'], ['literal', classes]];
const source = { source: 'world' };
const name = ['coalesce', ['get', 'name:en'], ['get', 'name']];
const text = (size, font = 'Noto Sans Regular') => ({ 'text-field': name, 'text-font': [font], 'text-size': size, 'text-max-width': 8 });
const halo = { 'text-color': grey, 'text-halo-color': ink, 'text-halo-width': 1.4 };

const road = (id, classes, color, width, minzoom = 5) => ({
  id, type: 'line', ...source, 'source-layer': 'transportation', minzoom, filter: roads(classes),
  layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width },
});

export const mapStyle = {
  version: 8,
  projection: { type: 'globe' },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { world: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  light: { anchor: 'viewport', color: white, intensity: 0.38, position: [1.3, 215, 45] },
  sky: { 'sky-color': ink, 'horizon-color': '#26370B', 'fog-color': '#0B110C', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.55, 'atmosphere-blend': 0 },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': ['interpolate', ['linear'], ['zoom'], 0, '#1C2A16', 6, land] } },
    { id: 'green', type: 'fill', ...source, 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': park, 'fill-opacity': 0.9 } },
    { id: 'parks', type: 'fill', ...source, 'source-layer': 'park', paint: { 'fill-color': '#18270F', 'fill-opacity': 0.8 } },
    { id: 'water', type: 'fill', ...source, 'source-layer': 'water', filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': ink } },
    // Two soft strokes make every coastline and lake edge glow.
    { id: 'shore-glow', type: 'line', ...source, 'source-layer': 'water', paint: { 'line-color': lime, 'line-opacity': zoom(0, 0.3, 12, 0.1, 17, 0.07), 'line-width': zoom(0, 5, 12, 9, 17, 26), 'line-blur': zoom(0, 5, 12, 9, 17, 26) } },
    { id: 'shore', type: 'line', ...source, 'source-layer': 'water', paint: { 'line-color': lime, 'line-opacity': zoom(0, 0.95, 8, 0.4, 14, 0.18, 17, 0.12), 'line-width': zoom(0, 0.6, 14, 1) } },
    { id: 'streams', type: 'line', ...source, 'source-layer': 'waterway', minzoom: 12, paint: { 'line-color': ink, 'line-width': zoom(12, 1, 17, 6) } },
    road('paths', ['path', 'track'], '#2C3A2B', zoom(14, 0.6, 17, 2.4, 19, 7), 14),
    road('small-roads', ['minor', 'service'], '#212D21', zoom(12, 0.4, 15, 2.6, 17, 9, 19, 30), 12),
    road('roads', ['secondary', 'tertiary'], '#2B392B', zoom(9, 0.5, 14, 3, 17, 14, 19, 42), 9),
    road('main-roads', ['motorway', 'trunk', 'primary'], '#38483A', zoom(5, 0.4, 12, 2.4, 15, 6, 17, 18, 19, 52)),
    { id: 'rail', type: 'line', ...source, 'source-layer': 'transportation', minzoom: 12, filter: roads(['rail', 'transit']), paint: { 'line-color': grey, 'line-opacity': 0.22, 'line-width': zoom(12, 0.6, 17, 2), 'line-dasharray': [3, 3] } },
    // Our own route layers are added here, under the buildings.
    { id: 'buildings', type: 'fill-extrusion', ...source, 'source-layer': 'building', minzoom: 14, filter: ['!=', ['get', 'hide_3d'], true], paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'render_height'], 0, '#1B271C', 40, '#2A382B', 160, '#55654F'],
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.2, ['get', 'render_height']],
      'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.2, ['get', 'render_min_height']],
      'fill-extrusion-opacity': 0.88, 'fill-extrusion-vertical-gradient': true } },
    { id: 'road-names', type: 'symbol', ...source, 'source-layer': 'transportation_name', minzoom: 14.5, layout: { ...text(12), 'symbol-placement': 'line', 'text-letter-spacing': 0.03 }, paint: { ...halo, 'text-opacity': 0.85 } },
    { id: 'water-names', type: 'symbol', ...source, 'source-layer': 'water_name', minzoom: 9, layout: { ...text(13), 'text-letter-spacing': 0.12 }, paint: { ...halo, 'text-opacity': 0.6 } },
    { id: 'areas', type: 'symbol', ...source, 'source-layer': 'place', minzoom: 11, filter: ['in', ['get', 'class'], ['literal', ['suburb', 'neighbourhood', 'quarter', 'village']]], layout: text(13), paint: { ...halo, 'text-opacity': 0.8 } },
    { id: 'cities', type: 'symbol', ...source, 'source-layer': 'place', minzoom: 3.5, maxzoom: 14, filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]], layout: { ...text(zoom(4, 11, 12, 17), 'Noto Sans Bold'), 'symbol-sort-key': ['get', 'rank'] }, paint: { ...halo, 'text-color': white } },
  ],
};
const ground = (near) => ['interpolate', ['linear'], ['zoom'], 0, '#1C2A16', 7, '#1C2A16', 11, near]; // from space the land always glows softly
const heights = (low, middle, high) => ['interpolate', ['linear'], ['get', 'render_height'], 0, low, 40, middle, 160, high];
const labels = (color, edge, strong) => ['road-names', 'water-names', 'areas', 'cities'].flatMap((id) => [[id, 'text-color', id === 'cities' ? strong : color], [id, 'text-halo-color', edge]]);

/** The two looks of the map, as [layer, property, value]. */
export const LOOKS = {
  night: {
    paint: [
      ['land', 'background-color', ground(land)], ['green', 'fill-color', park], ['parks', 'fill-color', '#18270F'], ['water', 'fill-color', ink], ['streams', 'line-color', ink],
      ['shore', 'line-color', lime], ['shore-glow', 'line-color', lime],
      ['paths', 'line-color', '#2C3A2B'], ['small-roads', 'line-color', '#212D21'], ['roads', 'line-color', '#2B392B'], ['main-roads', 'line-color', '#38483A'],
      ['buildings', 'fill-extrusion-color', heights('#1B271C', '#2A382B', '#55654F')], ...labels(grey, ink, white),
    ],
    sky: { 'sky-color': ink, 'horizon-color': '#26370B', 'fog-color': ink },
  },
  day: {
    paint: [
      ['land', 'background-color', ground('#D9DFD7')], ['green', 'fill-color', '#C4D3AE'], ['parks', 'fill-color', '#BCD295'], ['water', 'fill-color', '#A4AEA5'], ['streams', 'line-color', '#A4AEA5'],
      ['shore', 'line-color', white], ['shore-glow', 'line-color', white],
      ['paths', 'line-color', '#E9EDE7'], ['small-roads', 'line-color', '#EDF1EB'], ['roads', 'line-color', white], ['main-roads', 'line-color', white],
      ['buildings', 'fill-extrusion-color', heights('#E6EAE4', '#EDF0EB', white)], ...labels('#3C463D', white, raised),
    ],
    sky: { 'sky-color': '#C3CCC2', 'horizon-color': white, 'fog-color': '#E3E8E1' },
  },
};

/** Layers we add ourselves go below this one, so buildings can stand in front of the route. */
export const BELOW_BUILDINGS = 'buildings';
