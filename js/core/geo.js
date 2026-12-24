// Small map maths. Accurate to well under a metre over the distances people run.

const EARTH = 6_371_008.8;
const rad = (degrees) => (degrees * Math.PI) / 180;

export function metresBetween(a, b) {
  const x = rad(b.lon - a.lon) * Math.cos(rad((a.lat + b.lat) / 2));
  return Math.hypot(x, rad(b.lat - a.lat)) * EARTH;
}

/** Compass direction from a to b: 0 is north, 90 is east. */
export function bearing(a, b) {
  const x = (b.lon - a.lon) * Math.cos(rad((a.lat + b.lat) / 2));
  return (Math.atan2(x, b.lat - a.lat) * 180) / Math.PI;
}

/** The point `metres` away from p in a compass direction. */
export function project(p, degrees, metres) {
  const north = (metres * Math.cos(rad(degrees))) / EARTH;
  const east = (metres * Math.sin(rad(degrees))) / (EARTH * Math.cos(rad(p.lat)));
  return { lat: p.lat + (north * 180) / Math.PI, lon: p.lon + (east * 180) / Math.PI };
}

/** Shortest way to turn from one direction to another, -180..180. */
export const turn = (from, to) => ((((to - from) % 360) + 540) % 360) - 180;
