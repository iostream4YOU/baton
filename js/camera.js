// Camera in, joint positions out. Each frame is read once and dropped. Nothing is shown, saved or sent.

import { loadPoseModel } from './pose-model.js';

let detector; // loaded once, then reused for every set

/** Prefer a background worker. Older browsers fall back to running on the page itself. */
function loadDetector() {
  detector ??= startWorker()
    .catch(async (error) => {
      console.warn('Pose worker unavailable, using the page instead:', error);
      const detect = await loadPoseModel();
      return async (video, time) => detect(video, time);
    })
    .catch((error) => { detector = undefined; throw error; }); // offline, for example: let the next try start fresh
  return detector;
}

function startWorker() {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./pose-worker.js', import.meta.url), { type: 'module' });
    let answer;
    const fail = (reason) => { worker.terminate(); reject(new Error(reason)); };
    worker.onerror = (event) => fail(event.message);
    worker.onmessage = ({ data }) => {
      if (data.failed) return fail(data.failed);
      if (!data.ready) return answer(data.landmarks);
      resolve(async (video, time) => {
        const frame = await createImageBitmap(video);
        return new Promise((done) => { answer = done; worker.postMessage({ frame, time }, [frame]); });
      });
    };
  });
}

export class Camera {
  constructor(video) { this.video = video; }

  /** Ask for the camera and load the model side by side. Throws if either fails. */
  async start() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser has no camera access');
    const stream = navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } })
      .then((media) => {
        this.stream = media;
        if (this.stopped) this.stop();
        return media;
      });
    const [detect, media] = await Promise.all([loadDetector(), stream]);
    if (this.stopped) return;
    this.video.srcObject = media;
    await this.video.play();
    this.#watch(detect);
  }

  /** Always work on the newest frame, one at a time, so a slow phone never builds up a queue. */
  async #watch(detect) {
    const { video } = this;
    let lastTime;
    while (!this.stopped) {
      await new Promise(requestAnimationFrame);
      if (this.stopped || video.readyState < 2 || video.currentTime === lastTime) continue;
      lastTime = video.currentTime;
      try {
        const landmarks = await detect(video, performance.now());
        this.latest = landmarks && { landmarks, aspect: video.videoWidth / video.videoHeight };
      } catch (error) {
        console.warn('Skipped a camera frame:', error);
      }
    }
  }

  /** The newest result once: landmarks, null when nobody is visible, or undefined when there is nothing new. */
  read() {
    const { latest } = this;
    this.latest = undefined;
    return latest;
  }

  stop() {
    this.stopped = true;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.video.srcObject = null;
  }
}
