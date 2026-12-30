// Height and weight, used for two things only: a healthy range to look at, and a plan that fits better.
// BMI is a rough guide for adults. It cannot tell muscle from fat, and the app says so wherever it is shown.

const HEALTHY = [18.5, 24.9]; // World Health Organization range for adults
const MIDDLE = 22;

export const LIMITS = { height: [120, 230], weight: [30, 300] };
export const isBody = (b) => Boolean(b) && ['height', 'weight'].every((k) => Number.isFinite(b[k]) && b[k] >= LIMITS[k][0] && b[k] <= LIMITS[k][1]);

/** @param body { height in cm, weight in kg } */
export function healthy({ height, weight }) {
  const square = (height / 100) ** 2;
  const bmi = weight / square;
  const [low, high] = HEALTHY.map((n) => Math.round(n * square));
  const where = weight < low ? 'below' : weight > high ? 'above' : 'within';
  return { bmi: Math.round(bmi * 10) / 10, low, high, middle: Math.round(MIDDLE * square), where, away: Math.round(where === 'below' ? low - weight : where === 'above' ? weight - high : 0) };
}

/** Which goal to suggest first. Only a suggestion: people choose for themselves. */
export function suggestAim(body, stage) {
  if (!isBody(body)) return null;
  const { where } = healthy(body);
  // Someone who has lifted for years may weigh more because of muscle, so BMI does not get a say.
  if (where === 'above' && stage < 2) return 'lean';
  if (where === 'below') return 'muscle';
  return stage > 1 ? 'strong' : 'fit';
}

/** Losing weight is not offered to someone who is already under the healthy range. */
export const aimsFor = (body, aims) => Object.entries(aims).filter(([id]) => id !== 'lean' || !isBody(body) || healthy(body).where !== 'below');

/** Scales the first light guess for each lift. Measured against 70 kg, and never above the healthy range. */
export function sizeFactor(body) {
  if (!isBody(body)) return 1;
  const { high } = healthy(body);
  return Math.max(0.7, Math.min(1.3, Math.min(body.weight, high) / 70));
}
