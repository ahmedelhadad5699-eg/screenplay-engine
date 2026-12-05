// بناء الأساس: العنوان، الفكرة، العالم، الشخصيات، جدول النقاط، لوك الأسلوب.
import { makeRng, fill, hashStr } from './core.js';
import { GENRES, genreOf, STYLE_PRESETS, BEATS, ARCHETYPES, NAMES_M, NAMES_F, SURNAMES, VOICE_PROFILES, VOICE_CAST, GEMINI_VOICES, promptName } from './kb.js';

// صوت ثابت لكل شخصية: نفس الشخصية تاخد نفس صوت Gemini كل مرة (مفيش انزلاق)،
// ومفيش صوتين لشخصيتين مختلفتين، والأنثى تاخد من قائمة الأصوات الأنثوية فقط.
function pickGeminiVoice(roleId, female, idx, used) {
  const pool = female ? GEMINI_VOICES.female : GEMINI_VOICES.male;
  const key = String(roleId) + '|' + String(idx ?? 0);
  let h = 0;
  for (let k = 0; k < key.length; k++) h = (h * 31 + key.charCodeAt(k)) >>> 0;
  const taken = used && used[female ? 'female' : 'male'];
  for (let step = 0; step < pool.length; step++) {
    const v = pool[(h + step) % pool.length];
    if (!taken || !taken.has(v)) {
      if (taken) taken.add(v);
      return v;
    }
  }
  return pool[h % pool.length];
}


const TITLE_PATTERNS = [
  'آخر {noun}', 'اللي فاضل من {noun}', '{noun} في الليل', 'ظل {noun}', 'بعد {noun}', '{noun} الأخير',
  'حكاية {noun}', 'دم {noun}', 'صوت {noun}'
];

const TITLE_NOUNS = ['الفانوس', 'الملح', 'المركب', 'الخريطة', 'الصوت', 'الباب', 'المفتاح', 'الرمال', 'الحبل', 'الضوء', 'الوعد', 'الأثر'];

const THEME_QUESTIONS = [
  'هل الحقيقة بتنجّي ولا بتوجع؟',
  'هل ينفع تبني بيت على كدبة؟',
  'إمتى السكوت بيبقى خيانة؟',
  'هل الحق بيتاخد ولا بيتمنح؟',
  'هل اللي بيسيب بيقدر يرجع؟'
];
const THEME_ANSWERS = [
  'الحقيقة بتوجع، بس هي الطريق الوحيد.',
  'البيت اللي على كدبة بيسقط بأول ريح.',
  'السكوت خيانة لما يكون في حد بيستنى.',
  'الحق بياخد وقت، ومحدش بيديه.',
  'الرجوع مش رجوع للمكان، رجوع للإنسان.'
];

const MOTIFS = ['الملح', 'الفانوس', 'المفتاح', 'المركب', 'الخريطة', 'الصوت', 'الباب', 'الضوء'];

const JOBS = ['صياد', 'نجار', 'سواق', 'مدرّس', 'بائع سمك', 'عامل في المخزن', 'ممرض', 'بحّار', 'كهربائي'];

const LOOKS_M = [
  'weathered face, deep-set eyes, salt-and-pepper stubble, navy fisherman sweater, rope-burned hands',
  'thin frame, short cropped hair, faded blue shirt, old leather watch, tired eyes',
  'broad shoulders, shaved head, grey galabeya with rolled sleeves, calloused palms',
  'late thirties, curly dark hair, sand-coloured jacket, cracked knuckles, watchful gaze'
];
const LOOKS_F = [
  'strong oval face, dark hair tied back, olive-green cardigan, silver ring, steady eyes',
  'early forties, short grey-streaked hair, black abaya with embroidered hem, thin gold necklace',
  'wide brown eyes, long braid, faded floral dress, canvas tote, quiet presence'
];

export function buildFoundation(concept, opts = {}) {
  const seed = opts.seed || hashStr(concept + (opts.genre || '') + (opts.pages || 110));
  const rng = makeRng(seed);
  const g = genreOf(opts.genre);
  const genreKey = opts.genre && GENRES[opts.genre] ? opts.genre : g.key;
  const G = GENRES[genreKey];
  const pages = opts.pages || 110;
  const runtimeMin = opts.runtimeMin || pages;

  const title = opts.title || fill(rng.pick(TITLE_PATTERNS), { noun: rng.pick(TITLE_NOUNS) });
  const stylePreset = STYLE_PRESETS[G.styleKey] || STYLE_PRESETS['واقعي-مصري'];
  const styleId = `${stylePreset.key}-${(seed % 9973).toString(36)}`;

  const theme = {
    question: opts.theme || rng.pick(THEME_QUESTIONS),
    answer: rng.pick(THEME_ANSWERS),
    motif: rng.pick(MOTIFS),
    irony: 'البطل بيدوّر على حاجة برّه، والحاجة اللي محتاجها جواه.'
  };

  const heroName = opts.hero || `${rng.pick(NAMES_M)} ${rng.pick(SURNAMES)}`;
  const cast = buildCast(rng, G, heroName, opts);

  const world = {
    setting: G.locations.slice(0, 4),
    era: opts.era || 'مصر، الزمن الحالي',
    rules: [
      'الفلوس بتحكم كل حاجة، ومحدش بيعمل حاجة ببلاش.',
      'السمعة أهم من الحقيقة، واللي بيسأل كتير بيفقدها.',
      'المرسى بيسيب أثر على كل واحد اشتغل فيه.'
    ],
    factions: [
      { name: 'أهل المرسى', want: 'يعيشوا يوم بيوم', method: 'السكوت والصبر', cost: 'بيخسروا صوتهم' },
      { name: 'أصحاب المصالح', want: 'يكبروا بسرعة', method: 'الورق والدين', cost: 'بياخدوا أرض الناس' },
      { name: 'السلطة', want: 'الهدوء', method: 'التقارير', cost: 'بتتجاهل اللي تحت' }
    ],
    textures: G.textures,
    props: G.props,
    threats: G.threats,
    locations: G.locations
  };

  const beats = buildBeats(rng, pages, runtimeMin);

  return {
    meta: {
      title,
      concept: concept.trim(),
      logline: buildLogline(cast, world, concept),
      genre: genreKey,
      tone: G.tone.join(' / '),
      pages,
      runtimeMin,
      seed,
      styleId,
      language: 'ar',
      createdAt: new Date().toISOString()
    },
    theme,
    world,
    cast,
    beats,
    styleLock: {
      id: styleId,
      key: stylePreset.key,
      palette: stylePreset.palette,
      lens: stylePreset.lens,
      ratio: stylePreset.ratio,
      block: stylePreset.block
    }
  };
}

function buildLogline(cast, world, concept) {
  const A = cast[0];
  const B = cast.find((c) => c.id !== A.id && (c.role === 'خصم' || c.role === 'حليف مزدوج')) || cast[1];
  const place = (world.setting && world.setting[0]) || 'البلد';
  const first = `${A.name}، ${A.job} في ${place}، عايز ${A.want}، لكن ${B.name} واقف في طريقه.`;
  const c = String(concept || '').replace(/^[\s،.]*/, '').trim();
  const clean = c.length > 0 && c.length <= 80 && !/[،,؛;:]$/.test(c);
  const prop = (world.props && world.props[0]) || 'المفتاح';
  const seed = clean
    ? `لما ${c}، يبقى لازم يختار بين اللي بيعرفه واللي بيخاف يعترف بيه.`
    : `لما ${prop} يظهر في ${place} و${B.name} بيحاول ياخده، ${A.name} يبقى لازم يختار بين اللي بيعرفه واللي بيخاف يعترف بيه.`;
  return `${first} ${seed}`;
}

function buildCast(rng, G, heroName, opts) {
  const roles = ['protagonist', 'antagonist', 'ally', 'mentor', 'love', 'mirror', 'double'];
  const used = new Set();
  const usedVoices = { male: new Set(), female: new Set() };
  return roles.map((roleId, idx) => {
    const arch = ARCHETYPES.find((a) => a.id === roleId);
    const female = idx === 0 ? false : (roleId === 'love' || (rng.chance(0.35) && roleId !== 'antagonist'));
    let name;
    if (idx === 0) name = heroName;
    else {
      const pool = female ? NAMES_F : NAMES_M;
      do { name = `${rng.pick(pool)} ${rng.pick(SURNAMES)}`; } while (used.has(name));
    }
    used.add(name);
    const look = female ? rng.pick(LOOKS_F) : rng.pick(LOOKS_M);
    const vprof = VOICE_CAST[roleId] || VOICE_CAST.protagonist;
    const voiceCast = {
      engine: 'gemini',
      voice: pickGeminiVoice(roleId, female, idx, usedVoices),
      gender: female ? 'female' : 'male',
      rate: vprof.rate,
      pitch: vprof.pitch,
      feel: vprof.feel
    };
    const vp = VOICE_PROFILES[arch.role] || VOICE_PROFILES['بطل'];
    return {
      id: `C${idx + 1}`,
      name,
      role: arch.role,
      roleLabel: arch.label,
      job: roleId === 'protagonist' ? rng.pick(JOBS) : rng.pick(JOBS),
      age: roleId === 'protagonist' ? 38 + rng.int(12) : 25 + rng.int(35),
      want: arch.want,
      need: arch.need,
      flaw: arch.flaw,
      wound: arch.wound,
      secret: rng.pick([
        'عنده ورق يثبت إن الأرض مش بتاعته',
        'شاف حاجة ليلة الحادثة ومقالش',
        'خد فلوس من حد مش من حقه',
        'بيعرف مكان حاجة الناس بتدوّر عليها'
      ]),
      voice: { style: vp.style, maxWords: vp.maxWords, tics: vp.tics, taboo: vp.taboo },
      gender: female ? 'female' : 'male',
      voiceCast,
      look,
      lookTokens: `${promptName(name)} (${look})`,
      arc: {
        start: `بيصدّق إن ${arch.flaw}`,
        mid: 'الخسارة بتكسّر الطريقة اللي كان بيعمل بيها كل حاجة',
        end: `بيختار ${arch.need} بدل ${arch.want}`
      }
    };
  });
}

function buildBeats(rng, pages, runtimeMin) {
  const beats = BEATS.map((b) => ({
    id: b.id,
    nameAr: b.nameAr,
    en: b.en,
    frac: b.frac,
    page: Math.max(1, Math.round(b.frac * pages)),
    purpose: b.purpose,
    conflicts: b.conflicts,
    register: b.register,
    scenes: []
  }));

  // توزيع المشاهد: كل نقطة تاخد عدد مشاهد بحسب طولها، بحد أدنى 1 وأقصى 5
  const targetScenes = Math.max(12, Math.round(runtimeMin * 0.55));
  const spans = beats.map((b, i) => {
    const next = beats[i + 1] ? beats[i + 1].frac : 1;
    return Math.max(0.01, next - b.frac);
  });
  const total = spans.reduce((a, b) => a + b, 0);
  let allocated = beats.map((b, i) => Math.max(1, Math.round((spans[i] / total) * targetScenes)));
  // ضبط العدد الكلي
  let sum = allocated.reduce((a, b) => a + b, 0);
  let i = 0;
  while (sum > targetScenes && allocated.some((n) => n > 1)) {
    if (allocated[i % allocated.length] > 1) { allocated[i % allocated.length]--; sum--; }
    i++;
  }
  while (sum < targetScenes) { allocated[i % allocated.length]++; sum++; i++; }
  allocated.forEach((n, idx) => { beats[idx].sceneCount = Math.min(6, n); });

  // توزيع الصفحات على المشاهد
  let sceneNo = 0;
  const scenePages = [];
  beats.forEach((b, bi) => {
    const next = beats[bi + 1] ? beats[bi + 1].page : pages;
    const span = Math.max(1, next - b.page);
    for (let k = 0; k < b.sceneCount; k++) {
      sceneNo++;
      const start = b.page + Math.round((span * k) / b.sceneCount);
      scenePages.push({ n: sceneNo, beatId: b.id, startPage: start });
      b.scenes.push(sceneNo);
    }
  });

  return { list: beats, scenePages, sceneCount: sceneNo };
}
