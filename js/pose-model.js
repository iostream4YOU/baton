// The AI part: Google's MediaPipe pose model, running entirely on this phone.

const LIBRARY = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

/**
 * Load the model and return detect(frame, time) -> 33 landmarks, or null when nobody is there.
 * It runs on the CPU on purpose: the GPU version was only slightly faster per frame in our test,
 * but could freeze for several seconds on its very first one.
 */
export async function loadPoseModel({ inWorker = false } = {}) {
  const { FilesetResolver, PoseLandmarker } = await import(`${LIBRARY}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${LIBRARY}/wasm`, inWorker);
  const model = await PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1,
  });
  return (frame, time) => model.detectForVideo(frame, time).landmarks[0] ?? null;
}
