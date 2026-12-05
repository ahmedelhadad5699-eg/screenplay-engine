// عيّنة صوت من المحرك: Gemini TTS، كاست مقفول، مخرج .ogg أوبوس 48k مونو
//   node voice_sample.mjs --key-file /path/to/keyfile --out /downloads/engine-voice.ogg [--seconds 60]
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { run } from './pipeline.js';
import { geminiSpeak } from './export.js';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const key = fs.readFileSync(arg('key-file'), 'utf8').trim();
const out = arg('out', '/downloads/engine-voice.ogg');
const target = Number(arg('seconds', 60));
const NARRATOR = { name: 'الراوي', voice: 'Schedar' };

const concept = 'مملكة الكريستال: مدينة من الكريستال فوق هاوية، نهر شرياني أحمر بيجري تحتها، بوابة المدينة عند الفجر ورجل عجوز واقف عليها بيستقبل القادمين، ووليد صغير بيوصل حامل رسالة.';
const { project: P } = run(concept, { genre: 'فانتازيا', pages: 110, seed: 4242 });

const voiceOf = (name) => {
  const c = P.cast.find((x) => x.name === name);
  return c && c.voiceCast ? c.voiceCast.voice : 'Orus';
};

const est = (t) => Math.max(1.2, String(t).length / 13) + 0.35;
const jobs = [];
const add = (j) => { if (!jobs.find((x) => x.text === j.text)) jobs.push(j); };
add({ speaker: NARRATOR.name, voice: NARRATOR.voice, text: 'مملكة الكريستال. الفجر على المدينة، والبوابة لسه نايمة، والرجل العجوز واقف عليها.' });

const want = [];
const femaleName = (P.cast.find((c) => c.gender === 'female') || {}).name;
for (const sc of P.scenes.slice(0, 3)) {
  want.push({ speaker: NARRATOR.name, voice: NARRATOR.voice, text: `مشهد ${sc.n}: ${sc.slug.intExt} ${sc.slug.location}، ${sc.slug.timeAr}.` });
  for (const d of sc.dialogue) want.push({ speaker: d.char, voice: voiceOf(d.char), text: d.line });
}
if (femaleName) {
  const scF = P.scenes.find((sc) => sc.dialogue.some((d) => d.char === femaleName));
  if (scF) {
    want.push({ speaker: NARRATOR.name, voice: NARRATOR.voice, text: `مشهد ${scF.n}: ${scF.slug.intExt} ${scF.slug.location}، ${scF.slug.timeAr}.` });
    for (const d of scF.dialogue.filter((x) => x.char === femaleName).slice(0, 3)) want.push({ speaker: d.char, voice: voiceOf(d.char), text: d.line });
  }
}
let budget = 0;
for (const j of want) {
  if (budget + est(j.text) > target) break;
  add(j); budget += est(j.text);
}

fs.rmSync('/tmp/vs', { recursive: true, force: true });
fs.mkdirSync('/tmp/vs', { recursive: true });
let total = 0, i = 0;
const used = [];
for (const j of jobs) {
  if (total >= target) break;
  i++;
  const res = await geminiSpeak([{ speaker: j.speaker, text: j.text, voiceName: j.voice }], { key, style: 'بصوت سينمائي مصري طبيعي.' });
  const f = `/tmp/vs/${String(i).padStart(2, '0')}.wav`;
  fs.writeFileSync(f, Buffer.from(await res.wav.arrayBuffer()));
  total += res.seconds + 0.35;
  used.push(`${j.speaker} → ${j.voice} (${res.seconds}s)`);
  console.log(i, j.speaker, j.voice, res.seconds + 's', 'total', Math.round(total * 10) / 10);
}
// فاصل 0.35 ثانية بين السطور
fs.writeFileSync('/tmp/vs/gap.wav', wavSilence(0.35));
const list = [];
const files = fs.readdirSync('/tmp/vs').filter((f) => /^\d+\.wav$/.test(f)).sort();
for (const f of files) { list.push(`file '/tmp/vs/${f}'`); list.push("file '/tmp/vs/gap.wav'"); }
fs.writeFileSync('/tmp/vs/list.txt', list.join('\n'));
execFileSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', '/tmp/vs/list.txt', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '64k', out], { stdio: 'inherit' });
console.log('OUT', out, 'cast:', used.join(' | '));

function wavSilence(sec, rate = 24000) {
  const n = Math.round(sec * rate) * 2;
  const b = Buffer.alloc(44 + n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}
