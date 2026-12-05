// تنفيذ مشهد بالكامل: إخراج سطر بسطر (نبرة لكل سطر) بكاست المحرك المقفول ← wav لكل سطر ← ميكس سينمائي.
//   node render_scene.mjs --plan plan.json --key-file /tmp/gemini-key.txt --out-dir /tmp/lines
//       --out-voice out/scene-voice.ogg --out-mix out/scene-mix.ogg
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { geminiSpeak } from './export.js';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const plan = JSON.parse(fs.readFileSync(arg('plan'), 'utf8'));
const key = fs.readFileSync(arg('key-file'), 'utf8').trim();
const outDir = arg('out-dir', '/tmp/lines');
fs.mkdirSync(outDir, { recursive: true });

// إخراج كل نبرة: تعليمة تمثيل تروح لموديل الصوت مع السطر بتاعه بس
const DIRECTION = {
  narration: 'اقرأها بصوت راوي سينمائي هادي، إيقاع متمهل، من غير تمثيل زايد، ووضوح كامل في المخارج.',
  warning: 'قولها بتحذير تقيل: صوت واطي ومسيطر، وقفة قصيرة قبل آخر جملة، من غير ما تعلى.',
  defiance: 'قولها بتحدي: صوت مرفوع شوية وثابت، تنفّس مسموع، من غير صراخ.',
  whisper: 'قولها بصوت خافت قريب من الهمس، ببطء، والنفس مسموع، وخليها مسموعة وواضحة.',
  grief: 'قولها بحزن مكتوم: الصوت بيتكسر في آخر الجملة، إيقاع بطيء، من غير عياط.',
  breath: 'قولها بنفس تقيل قصير قبل الكلام، هادي، زي اللي بيلم نفسه.',
  pause: null
};

let n = 0;
const table = [];
for (const ln of plan.lines) {
  if ((ln.tone || '').toLowerCase() === 'pause') continue;
  n++;
  const f0 = `${outDir}/${ln.file}`;
  if (fs.existsSync(f0) && fs.statSync(f0).size > 1000) { console.log(n, 'موجود، تخطي', ln.file); table.push(`${ln.speaker} → ${ln.voice} [${ln.tone}] (cached)`); continue; }
  const style = DIRECTION[(ln.tone || 'narration').toLowerCase()] || DIRECTION.narration;
  const res = await geminiSpeak([{ speaker: ln.speaker, text: ln.text, voiceName: ln.voice }], { key, style });
  const f = `${outDir}/${ln.file}`;
  fs.writeFileSync(f, Buffer.from(await res.wav.arrayBuffer()));
  table.push(`${ln.speaker} → ${ln.voice} [${ln.tone}] ${res.seconds}s`);
  console.log(n, ln.speaker, ln.voice, ln.tone, res.seconds + 's');
}
fs.writeFileSync(outDir + '/cast.txt', table.join('\n'));

const voice = arg('out-voice'), mix = arg('out-mix');
if (voice && mix) {
  execFileSync('python3', ['mix.py', '--lines-dir', outDir, '--plan', arg('plan'), '--out-voice', voice, '--out-mix', mix], { stdio: 'inherit' });
}
