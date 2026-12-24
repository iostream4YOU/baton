// Where fixes come from: the phone's real GPS, or a demo runner for people testing at a desk.

import { pointAt, stopNamed } from './core/route.js';
import { project } from './core/geo.js';

/** Real position, anywhere in the world. The browser asks the person for permission first. */
export class Gps {
  start(onFix, onError) {
    if (!navigator.geolocation) { onError({ code: 0 }); return; }
    this.watch = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => onFix({
        lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy, speed: coords.speed,
        altitude: coords.altitude, altitudeAccuracy: coords.altitudeAccuracy, time: timestamp,
      }),
      onError,
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
  }

  now() { return Date.now(); }
  stop() { if (this.watch !== undefined) navigator.geolocation?.clearWatch(this.watch); this.watch = undefined; }
}

/** 'granted', 'denied' or 'prompt', without asking. Browsers that cannot tell say 'prompt'. */
export const permission = () => navigator.permissions?.query({ name: 'geolocation' }).then((p) => p.state, () => 'prompt') ?? Promise.resolve('prompt');

/** Laptops and desktops have no GPS chip. They guess from Wi-Fi, often a street or more out. */
export const isComputer = () => matchMedia('(pointer: fine)').matches && navigator.maxTouchPoints === 0;

export const explainGps = ({ code }) => ({
  0: 'This browser cannot share its location.',
  1: 'Location is switched off for Baton. Allow it in your browser\'s site settings, then try again.',
  2: 'Your phone could not find its position. Try near a window or outside.',
  3: 'Finding you is taking too long. Try near a window or outside.',
}[code] ?? 'Your location is not available right now.');

const FROM = stopNamed('Nariman Point').at + 150;

/** A made-up runner on Marine Drive, sped up. It goes through exactly the same tracker as real GPS. */
export class DemoGps {
  static speedUp = 8;
  isDemo = true;

  start(onFix) {
    this.began = performance.now();
    this.offset = Date.now();
    this.moving = false;
    this.along = FROM;
    this.last = this.now();
    this.#send(onFix);
    this.timer = setInterval(() => this.#send(onFix), 1000 / DemoGps.speedUp * 2);
  }

  /** The demo runner stands still until recording starts. */
  go() { this.moving = true; this.last = this.now(); }
  hold() { this.moving = false; }
  now() { return this.offset + (performance.now() - this.began) * DemoGps.speedUp; }
  stop() { clearInterval(this.timer); }

  #send(onFix) {
    const time = this.now();
    const seconds = (time - this.last) / 1000;
    this.last = time;
    const t = time / 1000;
    if (this.moving) this.along += seconds * (2.5 + 0.7 * Math.sin(t / 55) + 0.35 * Math.sin(t / 19));
    const wobble = project(pointAt(this.along), 90 + 60 * Math.sin(t / 30), 1.2 * Math.sin(t / 13));
    onFix({ ...wobble, accuracy: 5, time, altitude: 6 + 5 * Math.sin(this.along / 300), altitudeAccuracy: 6 });
  }

}
