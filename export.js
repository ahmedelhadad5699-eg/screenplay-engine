// تصدير: Fountain (لبرامج السيناريو) + Markdown + HTML للطبع + كروت المشاهد + برومبتات JSON.
import { joinAr } from './core.js';
import { ANIME_STYLE_LOCK } from './kb.js';

export function toFountain(p) {
  const L = [];
  L.push(`Title: ${p.meta.title}`);
  L.push('Credit: محرك السيناريو — Screenplay Engine');
  L.push(`Author: ${p.meta.author || 'أحمد محمد'}`);
  L.push(`Draft date: ${new Date(p.meta.createdAt).toISOString().slice(0, 10)}`);
  L.push(`Genre: ${p.meta.genre}`);
  L.push(`Logline: ${p.meta.logline}`);
  L.push('', '===', '');
  p.scenes.forEach((s, i) => {
    L.push(`${s.slug.intExt}. ${s.slug.location} - ${s.slug.timeAr}`);
    L.push('');
    s.action.forEach((a) => { L.push(a); L.push(''); });
    s.dialogue.forEach((d) => {
      L.push(d.char.toUpperCase());
      L.push(d.line);
      L.push('');
    });
    if (i < p.scenes.length - 1) L.push('> CUT TO:', '');
  });
  return L.join('\n');
}

export function toMarkdown(p, qc) {
  const L = [];
  L.push(`# ${p.meta.title}`);
  L.push('');
  L.push(`**لوجلاين:** ${p.meta.logline}`);
  L.push('');
  L.push(`**النوع:** ${p.meta.genre} · **المدة:** ~${p.meta.runtimeMin} دقيقة · **الصفحات:** ${p.meta.pages} · **Seed:** ${p.meta.seed}`);
  L.push('');
  L.push('## الفكرة');
  L.push(`- السؤال: ${p.theme.question}`);
  L.push(`- الجواب: ${p.theme.answer}`);
  L.push(`- الموتيف: ${p.theme.motif}`);
  L.push(`- المفارقة: ${p.theme.irony}`);
  L.push('');
  L.push('## العالم');
  L.push(`- المكان: ${p.world.setting.join(' · ')}`);
  L.push(`- الزمن: ${p.world.era}`);
  p.world.rules.forEach((r) => L.push(`- ${r}`));
  L.push('');
  L.push('### القوى');
  p.world.factions.forEach((f) => L.push(`- **${f.name}** — عايز: ${f.want} · الوسيلة: ${f.method} · الثمن: ${f.cost}`));
  L.push('');
  L.push('## الشخصيات');
  for (const c of p.cast) {
    L.push(`### ${c.name} — ${c.roleLabel}`);
    L.push(`- عايز: ${c.want}`);
    L.push(`- محتاج: ${c.need}`);
    L.push(`- عيبه: ${c.flaw}`);
    L.push(`- جرحه: ${c.wound}`);
    L.push(`- سره: ${c.secret}`);
    L.push(`- القوس: ${c.arc.start} ← ${c.arc.mid} ← ${c.arc.end}`);
    L.push(`- الشكل (لوك): ${c.look}`);
    L.push('');
  }
  L.push('## جدول النقاط');
  L.push('| # | النقطة | صفحة | مشاهد | الوظيفة |');
  L.push('|---|-------|------|-------|---------|');
  p.structure.beats.forEach((b, i) => L.push(`| ${i + 1} | ${b.nameAr} | ${b.page} | ${b.sceneCount} | ${b.purpose} |`));
  L.push('');
  L.push('## السيناريو');
  L.push('');
  p.scenes.forEach((s) => {
    L.push(`### ${s.slug.intExt}. ${s.slug.location} - ${s.slug.timeAr}  <sub>مشهد ${s.n} · ${s.beatName}</sub>`);
    L.push('');
    s.action.forEach((a) => { L.push(a); L.push(''); });
    s.dialogue.forEach((d) => { L.push(`**${d.char}**`); L.push(d.line); L.push(''); });
    L.push(`> هدف: ${s.goal} · عقبة: ${s.obstacle} · تحول: ${s.turn} · ${s.valueShift}`);
    L.push('');
  });
  if (qc) {
    L.push('## فحص الجودة');
    L.push(`**النتيجة: ${qc.score}/100 — ${qc.verdict}**`);
    L.push('');
    qc.gates.forEach((g) => {
      L.push(`- ${g.status === 'pass' ? '✅' : '⚠️'} ${g.name} (${g.passed}/${g.total})`);
      g.findings.slice(0, 8).forEach((f) => L.push(`  - ${f}`));
    });
  }
  return L.join('\n');
}

export function toHTML(p, qc) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const body = p.scenes.map((s) => `
    <section class="scene">
      <h3 class="slug">${esc(s.slug.intExt)}. ${esc(s.slug.location)} - ${esc(s.slug.timeAr)}</h3>
      <div class="note">مشهد ${s.n} · ${esc(s.beatName)} · ${esc(s.valueShift)}</div>
      ${s.action.map((a) => `<p class="action">${esc(a)}</p>`).join('')}
      ${s.dialogue.map((d) => `<p class="cue">${esc(d.char)}</p><p class="line">${esc(d.line)}</p>`).join('')}
    </section>`).join('');

  const cast = p.cast.map((c) => `<li><b>${esc(c.name)}</b> — ${esc(c.roleLabel)}: عايز ${esc(c.want)}، محتاج ${esc(c.need)}، عيبه ${esc(c.flaw)}.</li>`).join('');
  const beats = p.structure.beats.map((b, i) => `<tr><td>${i + 1}</td><td>${esc(b.nameAr)}</td><td>${b.page}</td><td>${b.sceneCount}</td><td>${esc(b.purpose)}</td></tr>`).join('');
  const qcHtml = qc ? `<h2>فحص الجودة — ${qc.score}/100 (${esc(qc.verdict)})</h2>` + qc.gates.map((g) => `<p>${g.status === 'pass' ? '✅' : '⚠️'} ${esc(g.name)} — ${g.passed}/${g.total}</p>`).join('') : '';

  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.meta.title)}</title>
<style>
  :root{--ink:#141414;--muted:#6b6b6b;--line:#dcd6c8;--paper:#fbf8f1}
  *{box-sizing:border-box}
  body{margin:0;background:var(--paper);color:var(--ink);font-family:"Amiri","Noto Naskh Arabic",Georgia,serif;line-height:1.9}
  .page{max-width:820px;margin:0 auto;padding:56px 32px}
  h1{font-size:40px;margin:0 0 8px}
  h2{font-size:22px;margin:40px 0 12px;border-bottom:1px solid var(--line);padding-bottom:6px}
  .logline{font-size:18px;color:#333;margin:12px 0 24px}
  .meta{color:var(--muted);font-size:14px}
  table{width:100%;border-collapse:collapse;font-size:14px}
  td,th{border-bottom:1px solid var(--line);padding:6px;text-align:right}
  .scene{margin:26px 0;page-break-inside:avoid}
  .slug{font-weight:700;letter-spacing:.5px;margin:0 0 2px;font-size:16px}
  .note{color:var(--muted);font-size:12px;margin-bottom:8px}
  .action{margin:10px 0}
  .cue{margin:14px 0 0;font-weight:700;color:#222}
  .line{margin:0 0 6px}
  @media print{body{background:#fff}.page{padding:0}h2{page-break-after:avoid}}
</style></head><body><div class="page">
<h1>${esc(p.meta.title)}</h1>
<div class="logline">${esc(p.meta.logline)}</div>
<div class="meta">${esc(p.meta.genre)} · ~${p.meta.runtimeMin} دقيقة · ${p.meta.pages} صفحة · Seed ${p.meta.seed}</div>
<h2>الفكرة</h2><p>${esc(p.theme.question)} — ${esc(p.theme.answer)}</p>
<h2>العالم</h2><p>${esc(p.world.setting.join(' · '))} — ${esc(p.world.era)}</p>
<h2>الشخصيات</h2><ul>${cast}</ul>
<h2>جدول النقاط</h2><table><tr><th>#</th><th>النقطة</th><th>صفحة</th><th>مشاهد</th><th>الوظيفة</th></tr>${beats}</table>
<h2>السيناريو</h2>${body}
${qcHtml}
</div></body></html>`;
}

export function toSceneCards(p) {
  const L = [];
  L.push(`# كروت مشاهد — ${p.meta.title}`);
  L.push('');
  p.scenes.forEach((s) => {
    L.push(`## مشهد ${s.n} — ${s.slug.intExt}. ${s.slug.location} — ${s.slug.timeAr}`);
    L.push(`**النقطة:** ${s.beatName} · **الصراع:** ${s.conflictType} · **القيمة:** ${s.valueShift}`);
    L.push('');
    L.push(`- الهدف: ${s.goal}`);
    L.push(`- العقبة: ${s.obstacle}`);
    L.push(`- التحول: ${s.turn}`);
    L.push(`- النتيجة: ${s.outcome}`);
    L.push(`- الموجودين: ${s.cast.map((c) => c.name).join('، ')}`);
    L.push('');
    s.shots.forEach((sh) => {
      L.push(`### شوت ${sh.id} — ${sh.type} · ${sh.cameraMove} · ${sh.durationSec}ث`);
      L.push('**الفريم الأول**');
      L.push('```');
      L.push(sh.firstFrame.prompt);
      L.push('```');
      L.push('**الفريم الأخير**');
      L.push('```');
      L.push(sh.lastFrame.prompt);
      L.push('```');
      L.push('**برومبت الفيديو**');
      L.push('```');
      L.push(sh.videoPrompt);
      L.push('```');
      L.push('');
    });
  });
  return L.join('\n');
}

export function toPromptsJSON(p) {
  const shots = [];
  p.scenes.forEach((s) => s.shots.forEach((sh) => shots.push({
    shot_id: sh.id,
    scene: s.n,
    beat: s.beatId,
    type: sh.type,
    camera_move: sh.cameraMove,
    duration_sec: sh.durationSec,
    first_frame_prompt: sh.firstFrame.prompt,
    last_frame_prompt: sh.lastFrame.prompt,
    video_prompt: sh.videoPrompt,
    first_frame_image: sh.firstFrame.image,
    last_frame_image: sh.lastFrame.image,
    continuity: sh.continuity
  })));
  return JSON.stringify({
    project: p.meta.title,
    style_lock: p.styleLock,
    character_locks: p.cast.map((c) => ({ id: c.id, name: c.name, tokens: c.lookTokens })),
    shots
  }, null, 2);
}

export function qcToMarkdown(qc, meta) {
  const L = [];
  L.push(`# فحص الجودة — ${meta ? meta.title : ''}`);
  L.push('');
  L.push(`**النتيجة: ${qc.score}/100 — ${qc.verdict}**`);
  L.push('');
  qc.gates.forEach((g) => {
    L.push(`## ${g.status === 'pass' ? '✅' : '⚠️'} ${g.name} — ${g.passed}/${g.total}`);
    if (g.findings.length) {
      g.findings.slice(0, 25).forEach((f) => L.push(`- ${f}`));
      if (g.findings.length > 25) L.push(`- ... و${g.findings.length - 25} ملاحظة تانية`);
    }
    L.push('');
  });
  return L.join('\n');
}

export function toVideoPackage(p) {
  const items = [];
  let order = 1;
  p.scenes.forEach((s) => s.shots.forEach((sh) => {
    items.push({
      order: order++,
      shot_id: sh.id,
      scene: s.n,
      scene_slug: `${s.slug.intExt}. ${s.slug.location} - ${s.slug.timeAr}`,
      duration_sec: sh.durationSec,
      camera_move: sh.cameraMove,
      characters: (sh.continuity.characters || []).map((id) => (p.cast.find((c) => c.id === id) || {}).name || id),
      first_frame: { file: `${sh.id}-first.png`, prompt: sh.firstFrame.prompt },
      last_frame: { file: `${sh.id}-last.png`, prompt: sh.lastFrame.prompt },
      video_prompt: sh.videoPrompt,
      continuity: sh.continuity
    });
  }));
  return JSON.stringify({
    project: p.meta.title,
    style_lock: p.styleLock,
    character_sheets: p.sheets || [],
    pipeline: { consumes_in_order: ['first_frame.file', 'last_frame.file', 'video_prompt', 'duration_sec'], ordering: 'ascending shot order, scene by scene' },
    shot_count: items.length,
    shots: items
  }, null, 2);
}

const AR_CHARS_PER_SEC = 13;

export function sceneVoice(scene, cast = []) {
  let t = 0;
  const lines = [];
  for (const d of scene.dialogue) {
    const chars = String(d.line || '').length;
    const sec = Math.max(1.2, Math.round((chars / AR_CHARS_PER_SEC) * 10) / 10);
    lines.push({
      speaker: d.char,
      text: d.line,
      voice: (cast.find((c) => c.name === d.char) || {}).voiceCast || null,
      chars,
      start_sec: Math.round(t * 10) / 10,
      duration_sec: sec,
      file: `${scene.n}-${lines.length + 1}-${String(d.char || 'voice').replace(/\s+/g, '-')}.wav`
    });
    t += sec;
  }
  return { lines, total_sec: Math.round(t * 10) / 10 };
}

function sagaShape(saga) {
  return {
    canon: saga.canon,
    timeline: saga.timeline || [],
    continuity: saga.continuity || { status: 'pass', findings: [], dead: [] },
    parts: saga.parts
  };
}

export function toProductionPackage(saga) {
  const shape = sagaShape(saga);
  const parts = shape.parts.map((p) => {
    const project = p.project;
    const scenes = project.scenes.map((s) => {
      const voice = sceneVoice(s, project.cast);
      const shots = s.shots.map((sh) => ({
        shot_id: sh.id,
        scene: s.n,
        duration_sec: sh.durationSec,
        camera_move: sh.cameraMove,
        characters: (sh.continuity.characters || []).map((id) => (project.cast.find((c) => c.id === id) || {}).name || id),
        image_prompt: sh.firstFrame.prompt,
        first_frame: { file: `${sh.id}-first.png`, prompt: sh.firstFrame.prompt },
        last_frame: { file: `${sh.id}-last.png`, prompt: sh.lastFrame.prompt },
        video_prompt: sh.videoPrompt,
        sheet_lock: sh.continuity.sheetTokens || []
      }));
      return {
        scene: s.n,
        beat: s.beatName,
        slug: `${s.slug.intExt}. ${s.slug.location} - ${s.slug.timeAr}`,
        cast: s.cast.map((c) => c.name),
        value_shift: s.valueShift,
        goal: s.goal,
        obstacle: s.obstacle,
        turn: s.turn,
        death: s.death || null,
        open_ending: !!s.openEnding,
        voice_script: voice,
        shots
      };
    });
    return {
      part: p.index, label: p.label, status: p.status, title: project.meta.title, scene_count: scenes.length,
      voice_cast: project.cast.map((c) => ({ id: c.id, name: c.name, role: c.role, gender: c.gender, ...c.voiceCast })),
      scenes
    };
  });
  let order = 1;
  for (const part of parts) for (const sc of part.scenes) for (const sh of sc.shots) sh.order = order++;
  const shots = parts.reduce((a, p) => a + p.scenes.reduce((x, s) => x + s.shots.length, 0), 0);
  const voiceSec = parts.reduce((a, p) => a + p.scenes.reduce((x, s) => x + s.voice_script.total_sec, 0), 0);
  return JSON.stringify({
    engine: 'screenplay-engine',
    package: 'production',
    created_at: new Date().toISOString(),
    saga: { title: shape.canon.title, concept: shape.canon.concept, parts: shape.parts.length, genre: shape.canon.genre },
    canon: {
      kingdoms: shape.canon.kingdoms,
      rulers: shape.canon.rulers,
      laws: shape.canon.laws,
      places: shape.canon.places,
      style_lock: shape.canon.styleLock
    },
    timeline: shape.timeline,
    continuity: shape.continuity,
    character_sheets: (shape.parts[0] && shape.parts[0].project.sheets) || [],
    voice_cast: (shape.parts[0] && shape.parts[0].project.cast) ? shape.parts[0].project.cast.map((c) => ({ id: c.id, name: c.name, role: c.role, gender: c.gender, ...c.voiceCast })) : [],
    voices_available: { engine: 'edge-tts (free, no key)', egyptian_male: 'ar-EG-ShakirNeural', egyptian_female: 'ar-EG-SalmaNeural' },
    pipeline: {
      image: 'لكل شوت: image_prompt جاهز كستيل ثابت، وأول/آخر فريم برومبت منفصلين لنفس اللقطة',
      video: 'غذّي أول فريم ثم آخر فريم ثم video_prompt ثم duration_sec بالترتيب التصاعدي',
      voice: 'سجّل كل سطر في voice_script لملف wav، وحطه في المشهد عند start_sec'
    },
    totals: {
      parts: parts.length,
      scenes: parts.reduce((a, p) => a + p.scene_count, 0),
      shots,
      frames: shots * 2,
      voice_sec: Math.round(voiceSec)
    },
    parts
  }, null, 2);
}

export function toFilmPackage(project) {
  const canon = {
    title: project.meta.title,
    concept: project.meta.concept,
    genre: project.meta.genre,
    kingdoms: (project.world.factions || []).map((x, i) => ({ id: `k${i + 1}`, name: x.name, want: x.want, method: x.method, cost: x.cost })),
    rulers: project.cast.map((c) => ({ id: c.id, name: c.name, role: c.role, job: c.job, want: c.want })),
    laws: project.world.rules || [],
    places: project.world.setting || [],
    styleLock: project.styleLock
  };
  return toProductionPackage({ canon, timeline: [], continuity: { status: 'pass', findings: [], dead: [] }, parts: [{ index: 1, label: 'فيلم واحد', status: 'closed', project }] });
}

// ===== توليد الصور: نفس المزوّد المجاني ونفس السيد اللي img_gen.py بيستخدمهم =====
export const STILL_DEFAULTS = { width: 1280, height: 536, model: 'flux' };

export function stillSeed(shotId, which) {
  let h = 0x811c9dc5;
  const s = String(shotId) + ':' + which;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h % 2000000000;
}

export function stillPromptUrl(prompt, opts = {}) {
  const o = { ...STILL_DEFAULTS, ...opts };
  const q = new URLSearchParams({
    width: o.width, height: o.height, seed: o.seed ?? 0,
    model: o.model, nologo: 'true', enhance: 'false'
  });
  return 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) + '?' + q.toString();
}

export async function genStill(prompt, opts = {}) {
  const url = stillPromptUrl(prompt, opts);
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error('المزوّد رجّع ' + res.status);
  const blob = await res.blob();
  if (!blob.type.startsWith('image/')) throw new Error('الرد مش صورة (' + blob.type + ')');
  return { url, objectUrl: URL.createObjectURL(blob), blob, bytes: blob.size,
           meta: { provider: 'pollinations', model: (opts.model || STILL_DEFAULTS.model),
                   seed: opts.seed ?? 0, width: opts.width || STILL_DEFAULTS.width,
                   height: opts.height || STILL_DEFAULTS.height, bytes: blob.size } };
}

// ===== Gemini TTS: صوت المحرك الرسمي (بدل edge-tts) =====
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export function geminiSpeechBody(lines, opts = {}) {
  // lines: [{speaker, text, voiceName}] — متكلم واحد أو أكتر
  const speakers = [...new Set(lines.map((l) => l.speaker))];
  const style = opts.style ? opts.style + ' ' : '';
  if (speakers.length === 1) {
    const voice = lines[0].voiceName || 'Kore';
    return {
      contents: [{ parts: [{ text: style + lines.map((l) => l.text).join('\n') }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
      }
    };
  }
  const script = 'اقرأ الحوار ده بصوت درامي طبيعي، كل متكلم بصوته:\n' +
    lines.map((l) => `${l.speaker}: ${l.text}`).join('\n');
  return {
    contents: [{ parts: [{ text: style + script }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        multiSpeakerVoiceConfig: {
          speakerVoiceConfigs: speakers.map((s) => ({
            speaker: s,
            voiceConfig: { prebuiltVoiceConfig: { voiceName: (lines.find((l) => l.speaker === s) || {}).voiceName || 'Kore' } }
          }))
        }
      }
    }
  };
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function pcmToWavBlob(pcm, rate = 24000, channels = 1) {
  const bytes = pcm instanceof Uint8Array ? pcm : new Uint8Array(pcm);
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const wr = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  wr(0, 'RIFF'); v.setUint32(4, 36 + bytes.length, true); wr(8, 'WAVE');
  wr(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, channels, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * channels * 2, true);
  v.setUint16(32, channels * 2, true); v.setUint16(34, 16, true);
  wr(36, 'data'); v.setUint32(40, bytes.length, true);
  return new Blob([header, bytes], { type: 'audio/wav' });
}

export function pcmSeconds(bytes, rate = 24000, channels = 1) {
  return Math.round((bytes / (rate * channels * 2)) * 100) / 100;
}

// بيسأل مفتاحه (نفس مفتاح الـpolish) على موديلات TTS بالترتيب لحد ما واحد يرد.
export async function geminiSpeak(lines, opts = {}) {
  const key = opts.key;
  if (!key) throw new Error('محتاج مفتاح Google AI Studio في خانة المفتاح فوق');
  const models = opts.models || ['gemini-2.5-flash-preview-tts', 'gemini-3.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'];
  const body = geminiSpeechBody(lines, opts);
  let lastErr = null;
  for (const model of models) {
    try {
      const res = await fetch(`${GEMINI_BASE}/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      if (!res.ok) { lastErr = new Error(model + ': ' + res.status + ' ' + (await res.text()).slice(0, 160)); continue; }
      const j = await res.json();
      const part = (((j.candidates || [])[0] || {}).content || {}).parts || [];
      const audio = part.find((p) => p.inlineData && String(p.inlineData.mimeType || '').includes('audio'));
      if (!audio) { lastErr = new Error(model + ': مفيش صوت في الرد'); continue; }
      const pcm = b64ToBytes(audio.inlineData.data);
      return { model, pcm, wav: pcmToWavBlob(pcm), seconds: pcmSeconds(pcm.length), bytes: pcm.length };
    } catch (err) { lastErr = err; }
  }
  throw lastErr || new Error('Gemini TTS فشل');
}

// ===== قفل الستايل: أي برومبت يبعد عن البلوك يتترفض قبل التوليد =====
export function styleLockFindings(prompt, lock = ANIME_STYLE_LOCK) {
  const p = String(prompt || '').toLowerCase();
  const missing = lock.tokens.filter((t) => !p.includes(t.toLowerCase()));
  const forbidden = lock.forbid.filter((t) => p.includes(t.toLowerCase()));
  return { pass: missing.length === 0 && forbidden.length === 0, missing, forbidden, key: lock.key };
}

export function lockShotPrompt(prompt, lock = ANIME_STYLE_LOCK) {
  const base = String(prompt || '').replace(/\s+STYLE:[^\n]*/i, '').trim();
  return `${base}\n${lock.block}\nCONTINUITY: style locked to ${lock.key}; reference frame ${lock.reference_frame}; same world, same light, same palette.`;
}
