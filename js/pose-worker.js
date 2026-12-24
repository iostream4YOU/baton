// Runs the pose model away from the screen's thread, so the animation stays smooth while it thinks.

import { loadPoseModel } from './pose-model.js';

const ready = loadPoseModel({ inWorker: true });
ready.then(() => postMessage({ ready: true }), (error) => postMessage({ failed: String(error) }));

onmessage = async ({ data: { frame, time } }) => {
  const detect = await ready;
  let landmarks = null;
  try { landmarks = detect(frame, time); } finally { frame.close(); }
  postMessage({ landmarks });
};
