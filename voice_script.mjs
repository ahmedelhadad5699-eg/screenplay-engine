// يحوّل مشهد مكتوب بصيغة "المتكلم: السطر" لصوت واحد متصل من المحرك.
//   node voice_script.mjs --script scene.txt --key-file /path/key --out /downloads/scene.ogg
//   --voices "حسام=Achird,عماد=Charon,زينب=Kore,الراوي=Schedar"   (اختياري: يقفل الأصوات يدوي)
//   --gap 0.35   --lang ar-EG
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { geminiSpeak } from './export.js';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const scriptPath = arg('script');
const keyPath = arg('key-file');
const out = arg('out', '/downloads/scene.ogg');
const gap = Number(arg('gap', 0.35));
const voiceArg = arg('voices', '');
if (!scriptPath || !keyPath) { console.error('محتاج --script و --key-file'); process.exit(2); }

const text = fs.readFileSync(scriptPath, 'utf8');
const lines = [];
for (const raw of text.split(/\r?\n/)) {
  const l = raw.trim();
  if (!l || l.startsWith('#') || l.startsWith('//')) continue;
  const m = l.match(/^([^:：]{1,40})[:：]\s*(.+)$/);
  if (!m) { console.error('سطر مش مفهوم (لازم "المتكلم: الكلام"):', l.slice(0, 40)); process.exit(3); }
  lines.push({ speaker: m[1].trim(), text: m[2].trim() });
}
if (!lines.length) { console.error('السكربت فاضي'); process.exit(3); }

const manual = {};
for (const part of voiceArg.split(',').map((s) => s.trim()).filter(Boolean)) {
  const [k, v] = part.split('=').map((s) => (s || '').trim());
  if (k && v) manual[k] = v;
}
const FEMALE = new Set(['Kore', 'Leda', 'Aoede', 'Callirrhoe', 'Autonoe', 'Despina', 'Erinome', 'Achernar', 'Pulcherrima', 'Vindemiatrix', 'Sadachbia', 'Sulafat']);
const pool = ['Orus', 'Charon', 'Fenrir', 'Puck', 'Enceladus', 'Iapetus', 'Alnilam', 'Schedar', 'Achird', 'Rasalgethi', 'Kore', 'Aoede', 'Leda', 'Callirrhoe'];
const assigned = {};
const pickFor = (speaker) => {
  if (assigned[speaker]) return assigned[speaker];
  if (manual[speaker]) return (assigned[speaker] = manual[speaker]);
  const usedVoices = new Set(Object.values(assigned));
  const v = pool.find((x) => !usedVoices.has(x)) || pool[Object.keys(assigned).length % pool.length];
  return (assigned[speaker] = v);
};

const key = fs.readFileSync(keyPath, 'utf8').trim();
fs.rmSync('/tmp/vs2', { recursive: true, force: true });
fs.mkdirSync('/tmp/vs2', { recursive: true });
const table = [];
let total = 0, n = 0;
for (const l of lines) {
  n++;
  const voice = pickFor(l.speaker);
  const res = await geminiSpeak([{ speaker: l.speaker, text: l.text, voiceName: voice }], { key, style: 'بصوت سينمائي مصري طبيعي، تمثيل هادي.' });
  const f = `/tmp/vs2/${String(n).padStart(3, '0')}.wav`;
  fs.writeFileSync(f, Buffer.from(await res.wav.arrayBuffer()));
  table.push(`${l.speaker} → ${voice}`);
  total += res.seconds;
  console.log(n, l.speaker, voice, res.seconds + 's');
}
fs.writeFileSync('/tmp/vs2/gap.wav', silence(gap));
const list = [];
for (const f of fs.readdirSync('/tmp/vs2').filter((x) => /^\d+\.wav$/.test(x)).sort()) { list.push(`file '/tmp/vs2/${f}'`); list.push("file '/tmp/vs2/gap.wav'"); }
fs.writeFileSync('/tmp/vs2/list.txt', list.join('\n'));
execFileSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', '/tmp/vs2/list.txt', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '64k', out], { stdio: 'inherit' });
const cast = [...new Set(table)];
console.log('OUT', out, '| speech', Math.round(total * 10) / 10 + 's', '|', cast.join(' | '));

function silence(sec, rate = 24000) {
  const bytes = Math.round(sec * rate) * 2;
  const b = Buffer.alloc(44 + bytes);
  b.write('RIFF', 0); b.writeUInt32LE(36 + bytes, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(bytes, 40);
  return b;
}
