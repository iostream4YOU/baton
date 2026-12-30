// Crew challenges. They need no server: whoever starts one writes it on their own record,
// and progress is counted from the days everyone already shares.

export const CHALLENGES = {
  three: { name: 'Three each', days: 7, text: 'Everyone moves on three days this week.', each: 3 },
  dozen: { name: 'Twelve between us', days: 14, text: 'Twelve active days in two weeks, shared however you like.', total: 12 },
};

/** The challenge a crew is on: the one that started last. A goal is [type, first day]. */
export function currentChallenge(crew, today) {
  const [latest] = Object.values(crew.members).filter((m) => m.goal && CHALLENGES[m.goal[0]] && m.goal[1] <= today).sort((a, b) => b.goal[1] - a.goal[1] || (a.id < b.id ? -1 : 1));
  if (!latest) return null;
  const [type, start] = latest.goal;
  const rules = CHALLENGES[type];
  const end = start + rules.days - 1;
  const people = Object.values(crew.members).map((m) => ({ id: m.id, name: m.name, days: Object.entries(m.days).filter(([d, metres]) => metres > 0 && d >= start && d <= Math.min(end, today)).length }));
  const target = rules.total ?? rules.each * people.length;
  const done = people.reduce((sum, p) => sum + (rules.each ? Math.min(rules.each, p.days) : p.days), 0);
  return { ...rules, type, start, end, by: latest.name, people, target, done, left: Math.max(0, end - today + 1), won: done >= target, over: today > end };
}
