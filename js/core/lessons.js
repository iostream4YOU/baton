import { MOVES } from './moves.js';
import { EXTRAS } from './extras.js';

// What the Guide teaches. `p` is how far into the move the figure stands while a step is explained (0 rest, 1 full).

export const LESSONS = {
  squat: {
    feel: 'Front of your legs and your glutes',
    steps: [
      { p: 0, text: 'Feet about shoulder width. Toes point slightly out.' },
      { p: 0.5, text: 'Sit back and down, as if reaching for a chair. Chest stays up.' },
      { p: 1, text: 'Stop where it still feels comfortable. Heels stay down.' },
      { p: 0, text: 'Push the floor away and stand tall. Breathe out.' },
    ],
    fixes: [
      ['Heels lifting?', 'Sit further back and do not go as low.'],
      ['Knees falling in?', 'Point them the same way as your toes.'],
    ],
    gym: 'Hold one light dumbbell against your chest.',
  },
  knee: {
    feel: 'Front of your hips and your middle',
    steps: [
      { p: 0, text: 'Stand tall with your weight even on both feet.' },
      { p: 1, text: 'Lift one knee towards hip height. Swing the opposite arm.' },
      { p: 0, text: 'Place the foot down softly, then switch sides.' },
    ],
    fixes: [
      ['Leaning back?', 'Lift the knee less and stay tall.'],
      ['Wobbling?', 'Keep one hand on a wall and slow down.'],
    ],
    gym: 'A good warm-up beside the treadmill.',
  },
  reach: {
    feel: 'Shoulders and upper back',
    steps: [
      { p: 0, text: 'Hands beside your shoulders, elbows under your wrists.' },
      { p: 1, text: 'Reach straight up. Ears between your arms. Breathe out.' },
      { p: 0, text: 'Lower slowly, back to your shoulders.' },
    ],
    fixes: [
      ['Lower back arching?', 'Gently tighten your stomach and reach a little less high.'],
      ['Shoulders at your ears?', 'Relax them down before the next one.'],
    ],
    gym: 'Hold a light dumbbell in each hand. This becomes a shoulder press.',
  },
  curl: {
    feel: 'Front of your upper arms',
    steps: [
      { p: 0, text: 'Arms long, palms facing forward, elbows by your ribs.' },
      { p: 1, text: 'Bend only your elbows. Bring your hands to your shoulders.' },
      { p: 0, text: 'Take about two seconds to lower. Slow is where it works.' },
    ],
    fixes: [
      ['Body swinging?', 'Go lighter, or lean your back on a wall.'],
      ['Elbows drifting forward?', 'Imagine holding a book under each arm.'],
    ],
    gym: 'Hold a light dumbbell in each hand.',
  },
  raise: {
    feel: 'The sides of your shoulders',
    steps: [
      { p: 0, text: 'Arms by your sides with a tiny bend in the elbows.' },
      { p: 1, text: 'Lift out to the sides. Stop at shoulder height.' },
      { p: 0, text: 'Lower slowly. Do not let your arms drop.' },
    ],
    fixes: [
      ['Shrugging?', 'Lift a little lower and keep your neck long.'],
      ['Swinging up?', 'Pause for a moment at the bottom.'],
    ],
    gym: 'Use the lightest dumbbells. This one gets hard quickly.',
  },
  jack: {
    feel: 'Your whole body, and your breathing',
    steps: [
      { p: 0, text: 'Stand with your feet together and arms down.' },
      { p: 1, text: 'Step wide and sweep both arms overhead.' },
      { p: 0, text: 'Step back in as your arms come down.' },
    ],
    fixes: [
      ['Out of breath?', 'Slow down. You should still be able to talk.'],
      ['Landing loudly?', 'Step instead of jumping.'],
    ],
    gym: 'A warm-up that needs only a small, clear space.',
  },
};

/** Everything the Guide can demonstrate: the counted moves plus a few to do at your own pace. */
export const EXERCISES = { ...MOVES, ...EXTRAS };
for (const [id, extra] of Object.entries(EXTRAS)) LESSONS[id] = extra.lesson;

/** Tap a body part, see what works it. The first exercise listed is the easiest to start with. */
export const BODY_PARTS = {
  shoulders: { name: 'Shoulders', exercises: ['reach', 'raise'] },
  chest: { name: 'Chest', exercises: ['wallpush'] },
  back: { name: 'Back', exercises: ['row'] },
  arms: { name: 'Arms', exercises: ['curl', 'wallpush'] },
  core: { name: 'Core', exercises: ['knee', 'bridge'] },
  glutes: { name: 'Glutes', exercises: ['bridge', 'squat'] },
  legs: { name: 'Upper legs', exercises: ['squat', 'knee', 'jack'] },
  calves: { name: 'Calves', exercises: ['calf', 'jack'] },
};

/** Short clips of real people, played by YouTube's own player. No API key. Loaded only when tapped. */
export const VIDEOS = {
  squat: { id: 'ZLJBfYF_oO0', by: 'Born Fitness' },
  knee: { id: '9wl_AiNhYP0', by: 'Rehab My Patient' },
  reach: { id: 'dmCS6qXmd30', by: 'Vytrix Fitness', note: 'Shown with dumbbells, as a shoulder press.' },
  curl: { id: 'AynDk444XZ4', by: 'Whats Up Dude' },
  raise: { id: 'OK1k6NdNo1I', by: "Germain Craddock's EVA" },
  jack: { id: 'Iz5RhNBCEAA', by: 'Borphe Fit' },
  wallpush: { id: '-KVhapnEtuk', by: 'CSIRO Total Wellbeing Diet' },
  row: { id: 'cBJhxdgmNh4', by: 'Operation Badass' },
  bridge: { id: 'bpUudcsZQ8g', by: 'WashU Medicine Orthopedics' },
  calf: { id: 'KRJIKsY02nE', by: 'Strength, Verified' },
};

/** One gentle visit made only of moves the app already taught. */
export const GYM_DAY = [
  { title: 'Walk on the treadmill', amount: '5 minutes, easy pace' },
  { title: 'Squat', amount: '8 reps, no weight', move: 'squat' },
  { title: 'Sky reach', amount: '8 reps, light dumbbells or none', move: 'reach' },
  { title: 'Arm curl', amount: '8 reps, light dumbbells', move: 'curl' },
  { title: 'Knee lift', amount: '10 reps', move: 'knee' },
  { title: 'Walk slowly to finish', amount: '3 minutes' },
];

export const GYM_TIPS = [
  ['Which weight?', 'Pick one you could lift about 15 times. If the last reps change your shape, go lighter.'],
  ['How do I use this machine?', 'Ask the staff to show you once. Beginners ask this every day.'],
  ['What do I say?', '"Are you using this?" is all you need. Wipe it down when you finish.'],
  ['Feeling nervous?', 'Go at a quiet hour, bring a friend, or stay for ten minutes. That is still a visit.'],
];
