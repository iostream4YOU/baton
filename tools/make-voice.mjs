// Records every line in js/voice-lines.js with Kokoro, an open voice model (Apache 2.0), and saves small MP3s in /voice.
// Only needed when a line or the voice changes. Needs ffmpeg and, in any folder: npm i kokoro-js
//   node tools/make-voice.mjs af_heart        other voices: af_bella, bf_emma

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LINES } from '../js/voice-lines.js';

const voice = process.argv[2] ?? 'af_heart';
const { KokoroTTS } = await import(process.env.KOKORO ?? 'kokoro-js');
const model = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
const rough = mkdtempSync(join(tmpdir(), 'baton-voice-'));
const out = fileURLToPath(new URL('../voice/', import.meta.url));
mkdirSync(out, { recursive: true });

for (const [name, text] of Object.entries(LINES)) {
  const wav = join(rough, `${name}.wav`);
  await (await model.generate(text, { voice, speed: 1 })).save(wav);
  // Cut the silence at both ends, bring every clip to the same loudness, and keep the file small.
  const trim = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse';
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', `${trim},loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.12`, '-ar', '24000', '-ac', '1', '-b:a', '56k', join(out, `${name}.mp3`)]);
}
console.log(`${Object.keys(LINES).length} clips recorded with ${voice}`);
