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

// الريجستر المعتمد لكل شخصية (نفس تعليمات العينة اللي عجبته). لو الإخراج اتعارض مع الريجستر، الريجستر يكسب.
const REGISTER = {
  'الراوي': 'Arabic cinematic narrator, deep, measured, dramatic, film trailer tone.',
  'الحاج سليم': 'Arabic elderly male voice, weary, gravelly, slow and bitter.',
  'وليد': 'Arabic young male voice, warm, defiant but respectful.',
  'نور': 'Arabic female voice, calm, cold, warning, low and steady.'
};

const DIRECTION = {
  narration: 'اقرأها كراوي فيلم سينمائي: إيقاع متمهل، وقفة قصيرة بعد أول جملة، شدّة خفيفة على الكلمة اللي بتحمل المعنى، ونهاية السطر تنزل بهدوء. من غير تمثيل زايد.',
  warning: 'قولها بتحذير تقيل ومكتوم: صوت واطي ومسيطر، [sighs] نفس قصير في الأول، وقفة قبل "جاي بدمه"، وشدّة على كلمة "بدمه". متعليش الصوت.',
  defiance: 'قولها بتحدي شاب: إيقاع أسرع شوية، نفس مسموع، شدّة على "رسالة"، والجملة الأخيرة تقف ثابتة من غير ما تنزل. من غير صراخ.',
  whisper: 'قولها همس قريب: ببطء، نفس مسموع، [whispers] شدّة خفيفة على "سرق النهر"، وخلي آخر كلمة تخرج بالكاد.',
  grief: 'قولها بحزن مكتوم: إيقاع بطيء، [sighs] نفس مكتوم في الأول، الصوت بيتكسر في آخر الجملة على "حد تاني"، من غير عياط.',
  breath: 'قولها بنفس تقيل قصير قبل الكلام، هادي، زي اللي بيلم نفسه، وبطء في الإيقاع.',
  pause: null
};

let n = 0;
const table = [];
for (const ln of plan.lines) {
  if ((ln.tone || '').toLowerCase() === 'pause') continue;
  n++;
  const f0 = `${outDir}/${ln.file}`;
  if (fs.existsSync(f0) && fs.statSync(f0).size > 1000) { console.log(n, 'موجود، تخطي', ln.file); table.push(`${ln.speaker} → ${ln.voice} [${ln.tone}] (cached)`); continue; }
  const base = REGISTER[ln.speaker] || '';
  const dir = (plan.registerOnly === true) ? '' : (DIRECTION[(ln.tone || 'narration').toLowerCase()] || DIRECTION.narration);
  const style = [base, dir].filter(Boolean).join(' ');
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
