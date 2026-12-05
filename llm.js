// طبقة التحسين الاختيارية: بتحوّل مسودة المشهد لنثر حقيقي جوه نفس الهيكل.
// بتشتغل بمفتاح Gemini مجاني (Google AI Studio). من غير مفتاح، المحرك بيفضل شغال offline زي ما هو.

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

export function keyStore() {
  const K = 'screenplay_gemini_key';
  return {
    get: () => { try { return localStorage.getItem(K) || ''; } catch { return ''; } },
    set: (v) => { try { v ? localStorage.setItem(K, v) : localStorage.removeItem(K); } catch {} },
    has: () => { try { return !!localStorage.getItem(K); } catch { return false; } }
  };
}

const callGemini = async (apiKey, model, prompt, schema) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || DEFAULT_MODEL)}:generateContent`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.9,
      responseMimeType: 'application/json',
      ...(schema ? { responseSchema: schema } : {})
    }
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`Gemini ${res.status}: ${t.slice(0, 200)}`);
  }
  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  if (!text) throw new Error('رد فاضي من الموديل');
  return JSON.parse(text);
};

const SCHEMA = {
  type: 'object',
  properties: {
    action: { type: 'array', items: { type: 'string' } },
    dialogue: {
      type: 'array',
      items: {
        type: 'object',
        properties: { char: { type: 'string' }, line: { type: 'string' } },
        required: ['char', 'line']
      }
    }
  },
  required: ['action', 'dialogue']
};

function scenePrompt(project, scene, styleMemory) {
  const cast = scene.cast.map((c) => {
    const full = project.cast.find((x) => x.id === c.id);
    return `- ${full.name} (${full.roleLabel}): عايز ${full.want}، عيبه ${full.flaw}، صوته ${full.voice.style}، جملة قصيرة (${full.voice.maxWords} كلمة كحد أقصى).`;
  }).join('\n');
  const liked = (styleMemory || []).slice(0, 6).map((l) => `- ${l}`).join('\n');
  return `إنت كاتب سيناريو مصري محترف. اكتب مشهد واحد بس، بجودة فيلم، من غير أي شرح أو تعليق.

الفيلم: ${project.meta.title} — ${project.meta.logline}
الفكرة: ${project.theme.question} / ${project.theme.answer}
العالم: ${project.world.setting.join('، ')}. ${project.world.rules[0]}
النوع والنبرة: ${project.meta.genre} — ${project.meta.tone}

المشهد ${scene.n}: ${scene.slug.intExt}. ${scene.slug.location} — ${scene.slug.timeAr}
وظيفته الدرامية (نقطة ${scene.beatName}): ${scene.goal} / العقبة: ${scene.obstacle} / التحول: ${scene.turn}
الشغل اللي بيظهر في المشهد (نظام ${scene.work.system}): ${scene.work.steps.join(' ثم ')}
اعتماد المشهد على: ${scene.work.dependency}
المواجهة المطلوبة (خير ضد مصلحة): ${scene.work.clash.join(' ضد ')}

الشخصيات في المشهد:
${cast}

قواعد صارمة:
- ${scene.action.length ? scene.action.length + '-' + (scene.action.length + 2) : '3-5'} فقرات حركة قصيرة، كل واحدة جملة أو جملتين، بملمس حسي واحد على الأقل، وممنوع الشرح أو التلخيص.
- حوار مصري طبيعي، ${scene.dialogue.length || 6} سطر تقريبًا، كل سطر لشخصية من الشخصيات اللي فوق بس، وبأسماء كاملة زي ما هي.
- كل شخصية لازم تبان مختلفة في الإيقاع وطول الجملة.
- ممنوع أي سطر يزيد عن 25 كلمة. ممنوع كليشيهات زي "صمت مطبق".
- استخدم تفاصيل الشغل الحقيقية اللي فوق، والمواجهة لازم تتحس في الحوار مش تتوصف.
${liked ? '\nحاجات صاحب الفيلم قال إنه بيحبها (حافظ على الروح دي):\n' + liked : ''}

رجّع JSON بالشكل ده بس: {"action": ["..."], "dialogue": [{"char": "اسم الشخصية", "line": "..."}]}`;
}

export async function polishScene(project, scene, apiKey, opts = {}) {
  const out = await callGemini(apiKey, opts.model, scenePrompt(project, scene, opts.styleMemory), SCHEMA);
  const names = new Set(scene.cast.map((c) => c.name));
  const action = (out.action || []).map((s) => String(s).trim()).filter((s) => s.length > 12).slice(0, 6);
  const dialogue = (out.dialogue || [])
    .map((d) => ({ char: String(d.char || '').trim(), line: String(d.line || '').trim() }))
    .filter((d) => names.has(d.char) && d.line.length > 0 && d.line.split(/\s+/).length <= 30);
  if (action.length < 2 || dialogue.length < 2) throw new Error('رد ناقص');
  return { action, dialogue, polished: true, model: opts.model || DEFAULT_MODEL };
}

export async function polishProject(project, apiKey, opts = {}) {
  const onProgress = opts.onProgress || (() => {});
  const scenes = opts.only ? project.scenes.filter((s) => opts.only.includes(s.n)) : project.scenes;
  let done = 0, failed = 0;
  const concurrency = Math.max(1, Math.min(3, opts.concurrency || 2));
  const queue = scenes.slice();
  const workers = Array.from({ length: concurrency }, async () => {
    while (queue.length) {
      const sc = queue.shift();
      try {
        const res = await polishScene(project, sc, apiKey, opts);
        sc.raw = { action: sc.action, dialogue: sc.dialogue };
        sc.action = res.action;
        sc.dialogue = res.dialogue.map((d) => ({ ...d, charId: (project.cast.find((c) => c.name === d.char) || {}).id }));
        sc.polished = true;
      } catch (e) {
        failed++;
        sc.polishError = e.message;
      }
      done++;
      onProgress(done, scenes.length, failed);
    }
  });
  await Promise.all(workers);
  return { done, failed, total: scenes.length };
}

// ذاكرة الأسلوب: بيتعلم من اللي صاحب الفيلم علّمه "أعجبني"
export function styleMemory() {
  const K = 'screenplay_style_memory';
  const read = () => { try { return JSON.parse(localStorage.getItem(K) || '[]'); } catch { return []; } };
  const write = (v) => { try { localStorage.setItem(K, JSON.stringify(v.slice(-200))); } catch {} };
  return {
    all: read,
    add(entry) { const v = read(); v.push({ ...entry, at: Date.now() }); write(v); },
    clear() { write([]); },
    hints() {
      const v = read();
      return v.slice(-12).map((e) => e.hint).filter(Boolean);
    },
    favouriteStyle() {
      const v = read();
      const counts = {};
      v.forEach((e) => { if (e.styleKey) counts[e.styleKey] = (counts[e.styleKey] || 0) + 1; });
      const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      return best ? best[0] : null;
    }
  };
}
