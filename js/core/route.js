// The shared route: a real walking path up the Mumbai coast, past eleven landmarks.
// Path data (c) OpenStreetMap contributors, ODbL, fetched once and simplified to 312 points.

import { metresBetween } from './geo.js';

// Longitude and latitude steps from point to point, in units of 0.00001 degrees.
const STEPS = [
  7283476,1892192,10,8,-62,85,-173,213,-5,-10,-41,11,-19,44,-174,34,-108,46,-198,21,-24,14,-127,-95,-83,-14,-97,19,-72,29,-77,-89,-106,82,-34,-40,34,40,
  -60,46,111,128,-15,73,7,78,75,120,54,111,-20,8,82,223,38,225,10,219,-11,143,-25,141,-47,147,-29,63,21,-46,35,10,-36,81,32,20,-6,11,-24,7,-106,196,
  -129,195,-93,114,-38,25,-25,36,92,84,-74,70,-175,132,11,17,-89,59,-16,16,-10,30,-38,-2,-46,45,9,-17,-46,-43,5,-12,-31,53,-120,89,-82,45,-158,53,
  -154,5,-3,26,14,0,19,87,93,165,142,38,18,12,22,44,4,27,-19,94,26,41,11,4,3,43,-16,21,29,27,10,31,-4,80,-12,43,9,3,-45,88,-1,73,14,61,62,74,32,81,
  72,88,37,63,2,58,-17,60,-2,162,-29,104,-154,179,-149,234,-33,61,-11,33,3,31,-84,22,-36,27,-26,139,-96,188,1,37,-1,-37,96,-188,26,-139,36,-27,72,-17,
  24,49,38,-24,308,379,32,76,9,89,-7,37,-87,199,-7,-3,-6,12,7,22,-26,39,-9,50,-27,1,36,435,17,66,45,101,-118,164,-8,-5,-31,39,-29,43,9,5,-83,117,11,6,
  -41,77,-8,51,-1,231,15,91,114,194,-24,13,34,83,81,275,27,25,14,32,13,50,-8,29,34,-5,10,16,14,-5,45,77,151,263,15,76,-2,171,25,37,-10,5,-2,17,83,80,
  34,18,33,-2,10,11,66,26,90,17,130,-38,129,22,9,-32,163,41,143,58,52,-52,73,-113,5,-21,14,-9,78,63,101,51,61,44,303,375,8,-5,149,203,62,-42,107,175,
  93,28,61,28,25,79,75,6,71,44,25,30,22,52,30,132,-8,-3,-31,28,74,736,-22,4,-13,32,3,93,-4,13,-21,7,-6,69,6,70,38,140,16,219,-207,419,-13,49,-3,354,
  -31,-24,-55,1,-21,8,-49,63,-23,51,3,31,-66,58,-63,26,-56,6,-110,-2,-78,-17,-47,84,-288,-148,-152,-51,-39,-22,-83,-57,-65,-177,-6,-50,-11,-22,-40,-24,
  -17,-145,-12,-30,-47,-37,-53,-74,-85,-27,-80,15,-6,-26,-54,-56,7,-51,-62,-18,-93,-73,-47,-8,-66,-30,-65,-17,155,53,-3,22,-22,3,-4,23,-130,1,42,170,
  68,167,51,89,73,93,57,134,43,284,12,54,30,67,47,58,56,15,119,5,13,29,73,20,-17,39,-55,17,-15,21,-43,147,-42,87,52,247,40,94,1,145,-13,30,38,147,
  -8,144,-52,11,-42,43,13,23,-16,30,-1,34,-30,6,-1,58,-28,105,-29,21,-5,30,-69,137,-17,55,-10,-2,23,-73,51,-83,11,-38,-1,-49,-24,-63,-8,-45,62,-237,
  -16,-102,16,102,-62,237,8,45,24,63,1,49,-11,38,-51,83,-16,45,-7,28,10,2,-24,148,16,71,97,114,-44,105,2,64,24,120,15,35,23,15,-24,45,76,80,56,31,
  -28,31,69,124,23,77,45,-15,-8,220,118,321,37,209,9,81,3,299,-39,343,-63,205,
];
const NAMES = ['Gateway of India', 'Nariman Point', 'Marine Drive', 'Girgaon Chowpatty', 'Haji Ali', 'Worli Sea Face', 'Bandra Fort', 'Carter Road', 'Juhu Beach'];
const STOP_INDEXES = [0, 17, 32, 57, 99, 143, 229, 279, 311]; // which path points are landmarks

/** Every point of the path, with `at`: metres from the start. */
export const PATH = [];
for (let i = 0, lon = 0, lat = 0; i < STEPS.length; i += 2) {
  lon += STEPS[i];
  lat += STEPS[i + 1];
  const point = { lon: lon / 1e5, lat: lat / 1e5 };
  const previous = PATH.at(-1);
  PATH.push({ ...point, at: previous ? previous.at + metresBetween(previous, point) : 0 });
}

// Two closer ones, so someone starting alone reaches a real place on day 2 and again on day 6.
const EARLY = [{ name: 'Royal Bombay Yacht Club', at: 250 }, { name: 'Cooperage Garden', at: 836 }];

export const STOPS = [
  ...STOP_INDEXES.map((index, i) => ({ ...PATH[index], at: Math.round(PATH[index].at), name: NAMES[i] })),
  ...EARLY.map(({ name, at }) => ({ ...pointAt(at), name })),
].sort((a, b) => a.at - b.at);
export const stopNamed = (name) => STOPS.find((s) => s.name === name);
export const ROUTE_LENGTH = STOPS.at(-1).at;

/** The point `metres` along the path (within one lap). */
export function pointAt(metres) {
  const next = Math.max(1, PATH.findIndex((p) => p.at > metres));
  const [a, b] = metres >= PATH.at(-1).at ? PATH.slice(-2) : [PATH[next - 1], PATH[next]];
  const share = Math.max(0, Math.min(1, (metres - a.at) / (b.at - a.at || 1)));
  return { lon: a.lon + (b.lon - a.lon) * share, lat: a.lat + (b.lat - a.lat) * share, at: metres };
}

/** The part of the path between two distances, for drawing. */
export const pathBetween = (from, to) => [pointAt(from), ...PATH.filter((p) => p.at > from && p.at < to), pointAt(to)];

/** Where the crew is. After the last landmark a new lap begins. */
export function locate(metres) {
  const lap = Math.floor(metres / ROUTE_LENGTH);
  const at = metres - lap * ROUTE_LENGTH;
  const nextIndex = STOPS.findIndex((s) => s.at > at);
  const next = STOPS[nextIndex];
  return { ...pointAt(at), lap, last: STOPS[nextIndex - 1], next, toNext: Math.ceil(next.at - at) };
}

/** The last landmark crossed when going from one total to another, or null. */
export function crossed(before, after) {
  const [a, b] = [locate(before), locate(after)];
  return a.next.name !== b.next.name || a.lap !== b.lap ? (b.last.at === 0 ? STOPS.at(-1) : b.last) : null;
}
