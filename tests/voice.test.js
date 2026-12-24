import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { LINES, paceLine } from '../js/voice-lines.js';

test('every line has a recording, and nothing is recorded that is never said', () => {
  const files = readdirSync('voice').map((f) => f.replace('.mp3', '')).sort();
  assert.deepEqual(files, Object.keys(LINES).sort());
  for (const name of files) assert.ok(statSync(`voice/${name}.mp3`).size > 2500, name);
});

test('the app only asks for lines that exist, and never uses the robotic built-in voice', () => {
  for (const file of ['js/session.js', 'js/run-session.js', 'js/sound.js']) {
    const code = readFileSync(file, 'utf8');
    assert.ok(!code.includes('speechSynthesis'), file);
    for (const [, args] of code.matchAll(/sound\.(?:say|prepare)\(([^)]*)\)/g)) {
      for (const [, name] of args.matchAll(/'([\w-]+)'/g)) if (name !== 'mix') assert.ok(LINES[name], `${name} in ${file}`);
    }
  }
});

test('kilometre times are said to the nearest ten seconds, or not at all', () => {
  assert.equal(LINES[paceLine(403)[0]], 'Around six minutes forty.');
  assert.equal(LINES[paceLine(360)[0]], 'Around six minutes.');
  assert.deepEqual(paceLine(60), []);
  assert.deepEqual(paceLine(5000), []);
});
