// توليد المشاهد: بطاقات درامية + حوار + شوتات (فريم أول وفريم أخير + برومبت فيديو).
import { makeRng, fill, hashStr, joinAr, sheetToEnglish } from './core.js';
import { CONFLICTS, DIALOGUE, EXTRA_DIALOGUE, MONOLOGUE, ACTION_TPL, EXTRA_ACTION, EXTRA_ACTION_2, ACTION_TAILS, GENERIC_DIALOGUE, PROVERBS, promptName, WORK_SYSTEMS, WORK_LINES, DEPEND_LINES, CLASH_LINES } from './kb.js';

const LOCATION_EN = {
  'بيت قديم في بحري': 'an old apartment in Bahary, Alexandria',
  'مرسى الميناء': 'the fishing harbour docks',
  'سوق السمك': 'the fish market',
  'ورشة نجارة': 'a carpentry workshop',
  'مقهى على الناصية': 'a corner ahwa (coffeehouse)',
  'كوبري محرم بك': 'Moharam Bek bridge',
  'شقة الإيجار الجديد': 'a bare rented flat',
  'المقبرة': 'the cemetery',
  'محطة مصر': 'Misr railway station',
  'سطح العمارة': 'a rooftop above the city',
  'مخزن في الميناء': 'a warehouse by the port',
  'جراج تحت الأرض': 'an underground garage',
  'طريق صحراوي': 'a desert highway',
  'شقة مفروشة': 'a furnished flat',
  'مكتب التاجر': 'the merchant\u2019s office',
  'مستشفى حكومي': 'a public hospital corridor',
  'كوبري معلق': 'a suspended bridge',
  'محطة بنزين ليل': 'a night petrol station',
  'مخبز آلي': 'an automated bakery',
  'بيت مهجور': 'an abandoned house',
  'معبد مهجور': 'a ruined temple',
  'سوق الغرباء': 'the strangers\u2019 market',
  'برج الحكيم': 'the sage\u2019s tower',
  'صحراء الملح': 'the salt desert',
  'مدينة تحت الأرض': 'an underground city',
  'بوابة الحديد': 'the iron gate',
  'بحيرة سوداء': 'a black lake',
  'قلعة الخصم': 'the enemy keep',
  'مكتبة محروقة': 'a burned library',
  'ميدان المحطة': 'the station square',
  'دكان العطار': 'the spice shop',
  'قصر الباشا': 'the pasha\u2019s palace',
  'مدرسة البنات': 'the girls\u2019 school',
  'مكتب الجريدة': 'the newspaper office',
  'بيت الحاج': 'the merchant\u2019s house',
  'الترام': 'the tram carriage',
  'ميناء الإسكندرية': 'Alexandria port',
  'دار القضاء': 'the courthouse',
  'سطح جراج': 'a parking rooftop',
  'طريق سريع': 'a ring road at speed',
  'مستودع': 'a storage depot',
  'محطة مترو': 'a metro platform',
  'سوق شعبي': 'a crowded street market',
  'ميناء الحاويات': 'the container yard'
};

const TIME_AR = { day: 'نهار', night: 'ليل', dawn: 'فجر', dusk: 'مغرب', continuous: 'متصل' };
const TIME_EN = { day: 'midday', night: 'night', dawn: 'pre-dawn blue hour', dusk: 'dusk', continuous: 'continuous' };
const WHEN_AR = { day: 'في نص النهار', night: 'بالليل', dawn: 'قبل الفجر', dusk: 'عند المغرب', continuous: 'على طول' };
const LIGHT_EN = {
  day: 'hard Egyptian sun, deep shadow pockets, bounced light off white walls',
  night: 'single practical lamp, cold ambient spill, deep blacks',
  dawn: 'low blue light, mist, soft rim on faces',
  dusk: 'orange backlight, long shadows, dust in the air',
  continuous: 'matching light from the previous shot'
};

const SHOT_TYPES = [
  { type: 'wide establishing', move: 'slow push in', dur: 6 },
  { type: 'medium two-shot', move: 'static, subject motion only', dur: 5 },
  { type: 'over-the-shoulder', move: 'subtle handheld drift', dur: 4 },
  { type: 'close-up', move: 'slow dolly in', dur: 4 },
  { type: 'insert / extreme close-up', move: 'static macro', dur: 3 },
  { type: 'low angle', move: 'crane up', dur: 6 },
  { type: 'tracking follow', move: 'lateral tracking with subject', dur: 6 }
];

const VALUES = {
  'هادئ': ['سكون → قلق', 'أمان → شك'],
  'دافي': ['برود → دفء', 'وحدة → قرب'],
  'عادي': ['روتين → تصدع', 'استقرار → ضغط'],
  'مفاجئ': ['أمان → صدمة', 'جهل → معرفة'],
  'متوتر': ['تردد → خوف', 'ضغط → قرار'],
  'حاسم': ['خوف → إقدام', 'انتظار → فعل'],
  'قريب': ['غربة → ثقة', 'خوف → اعتراف'],
  'متحمس': ['خطر → إنجاز', 'عجز → سيطرة'],
  'صادم': ['ثقة → خيانة', 'وضوح → انقلاب'],
  'خانق': ['ضغط → انسداد', 'أمل → يأس'],
  'مكسور': ['خسارة → فراغ', 'صمود → انهيار'],
  'ساكن': ['فراغ → بصيرة', 'ذنب → قبول'],
  'واضح': ['ارتباك → خطة', 'ضعف → عزيمة'],
  'مشحون': ['مواجهة → حسم', 'خطر → تضحية'],
  'هادي': ['فراغ → امتلاء', 'نهاية → بداية']
};

// سحب بدون تكرار: كل عنصر بيتسحب مرة قبل ما الدكة تتقلب من جديد
function makeDeck(rng) {
  const decks = {};
  const last = {};
  return function draw(key, items) {
    if (!decks[key] || decks[key].length === 0) {
      const shuffled = rng.shuffle(items.slice());
      if (shuffled.length > 1 && last[key] !== undefined && shuffled[0] === last[key]) {
        [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      }
      decks[key] = shuffled;
    }
    const v = decks[key].shift();
    last[key] = v;
    return v;
  };
}

const exState = {};
function nextExchange(type, bank, rng) {
  const st = exState[type] || (exState[type] = { queue: [], cycle: 0 });
  if (st.queue.length === 0) {
    st.cycle++;
    st.queue = st.cycle === 1
      ? rng.shuffle(bank.slice())
      : rng.shuffle([...bank, ...GENERIC_DIALOGUE]);
  }
  return st.queue.shift();
}

export function buildScenes(foundation, opts = {}) {
  const { meta, world, cast, beats, styleLock } = foundation;
  const scenes = [];
  const ledger = { props: {}, characters: {}, day: 1, timeOfDay: 'day' };
  const sceneSpecs = beats.scenePages;
  const draw = makeDeck(makeRng(`${meta.seed}:decks`));
  let prevLocation = null;
  let prevTime = null;

  sceneSpecs.forEach((spec, idx) => {
    const beat = beats.list.find((b) => b.id === spec.beatId);
    const seed = hashStr(`${meta.seed}:scene:${spec.n}`);
    const rng = makeRng(seed);
    const conflictType = draw(`conflict:${beat.id}`, beat.conflicts);
    const conflict = CONFLICTS[conflictType];

    // المكان
    let location = draw('location', world.locations);
    let guard = 0;
    while (location === prevLocation && guard++ < 8) location = draw('location', world.locations);

    // الزمن
    let time;
    if (idx === 0) time = 'day';
    else if (beat.id === 'darknight') time = 'night';
    else time = rng.weighted([['day', 4], ['night', 4], ['dusk', 2], ['dawn', 1]]);
    if (time === prevTime) {
      const order = ['day', 'dusk', 'night', 'dawn'];
      time = order[(order.indexOf(time) + 1) % order.length];
    }
    if (prevTime === 'night' && time === 'day') ledger.day += 1;

    // الموجودين (مع استبعاد اللي ماتوا قبل المشهد ده)
    const excludeFor = opts.excludeFor || (() => false);
    const pool = cast.filter((c) => !excludeFor(spec.n, c.id));
    const lead = pool[0] || cast[0];
    const others = pool.filter((c) => c.id !== lead.id);
    const castIds = [lead.id];
    const nOthers = rng.weighted([[0, 1], [1, 5], [2, 3]]);
    for (const c of rng.picks(others, nOthers)) castIds.push(c.id);
    const sceneCast = castIds.map((id) => cast.find((c) => c.id === id));
    const A = sceneCast[0];
    const B = sceneCast.find((c) => c.id !== A.id) || pool.find((c) => c.role === 'خصم') || pool.find((c) => c.id !== A.id) || A;

    const systems = WORK_SYSTEMS[meta.genre] || WORK_SYSTEMS['دراما'];
    const sys = draw('system', systems);
    const prop = draw('prop', world.props);
    const dayTextures = world.textures.filter((t) => !/شمس|نهار/.test(t));
    const texturePool = (time === 'night' || time === 'dawn') && dayTextures.length ? dayTextures : world.textures;
    const texture = rng.pick(texturePool);
    const vars = {
      A: A.name.split(' ')[0],
      B: B.name.split(' ')[0],
      thing: prop,
      THING: prop,
      place: location,
      PLACE: location,
      stake: A.want,
      threat: rng.pick(world.threats),
      O: prop,
      P: location,
      T: texture,
      when: WHEN_AR[time]
    };

    const goal = fill(draw(`goal:${conflictType}`, conflict.goals), vars);
    const obstacle = fill(draw(`obs:${conflictType}`, conflict.obstacles), vars);
    const turn = fill(draw(`turn:${conflictType}`, conflict.turns), vars);
    const outcome = fill(draw(`out:${conflictType}`, conflict.outcomes), vars);
    const valueShift = draw(`value:${beat.register}`, VALUES[beat.register] || VALUES['عادي']);

    // الحركة (من غير تكرار داخل المشهد)
    const action = [];
    const seenAction = new Set();
    const nAction = rng.weighted([[1, 3], [2, 5], [3, 2]]);
    let tries = 0;
    while (action.length < nAction && tries++ < 12) {
      let line = fill(draw('action', [...ACTION_TPL, ...EXTRA_ACTION, ...EXTRA_ACTION_2]), { ...vars, obj2: rng.pick(world.props) });
      if (rng.chance(0.4)) line += ' ' + draw('tail', ACTION_TAILS);
      if (seenAction.has(line)) continue;
      seenAction.add(line);
      action.push(line);
    }

    // الحوار
    const bank = [...(DIALOGUE[conflictType] || []), ...((EXTRA_DIALOGUE && EXTRA_DIALOGUE[conflictType]) || [])];
    const dialogue = [];
    const nEx = rng.weighted([[1, 2], [2, 4], [3, 3]]);
    for (let e = 0; e < nEx; e++) {
      const ex = nextExchange(conflictType, bank, rng);
      const responder = sceneCast.length > 1
        ? sceneCast[1 + rng.int(sceneCast.length - 1)]
        : (rng.chance(0.5) ? B : A);
      ex.forEach((line, li) => {
        const speaker = li % 2 === 0 ? A : responder;
        const text = applyVoice(fill(line, vars), speaker, rng);
        if (text && text.trim()) dialogue.push({ char: speaker.name, charId: speaker.id, line: text });
      });
    }
    if (beat.id === 'darknight' || (beat.id === 'finalimage' && rng.chance(0.5))) {
      dialogue.push({ char: A.name, charId: A.id, line: draw('mono', MONOLOGUE) });
    }

    // الشغل: خطوات حقيقية + اعتماد على نظام تاني + مواجهة
    const steps = rng.picks(sys.steps, rng.weighted([[2, 4], [3, 4]]));
    const work = {
      system: sys.name,
      steps,
      dependency: fill(rng.pick(DEPEND_LINES), { dep: sys.depends }),
      clash: sys.clash,
      clashUsed: false
    };
    const workLine = fill(rng.pick(WORK_LINES), { A: A.name.split(' ')[0], steps: joinAr(steps, '، ثم ') });
    action.splice(Math.min(1, action.length), 0, workLine);
    const clashEx = rng.pick(CLASH_LINES);
    const clashResponder = sceneCast.length > 1 ? sceneCast[1 + rng.int(sceneCast.length - 1)] : A;
    clashEx.forEach((line, li) => {
      const speaker = li % 2 === 0 ? A : clashResponder;
      const text = applyVoice(fill(line, { ...vars, dep: sys.depends }), speaker, rng);
      if (text && text.trim()) dialogue.push({ char: speaker.name, charId: speaker.id, line: text, kind: 'clash' });
    });
    work.clashUsed = true;

    // دفتر الاستمرارية
    if (!ledger.props[prop]) ledger.props[prop] = { introduced: spec.n, used: [] };
    ledger.props[prop].used.push(spec.n);
    sceneCast.forEach((c) => {
      ledger.characters[c.id] = ledger.characters[c.id] || { first: spec.n, scenes: [] };
      ledger.characters[c.id].scenes.push(spec.n);
    });

    const scene = {
      n: spec.n,
      beatId: beat.id,
      beatName: beat.nameAr,
      startPage: spec.startPage,
      conflictType,
      slug: { intExt: pickIntExt(location, rng), location, time, timeAr: TIME_AR[time] },
      cast: sceneCast.map((c) => ({ id: c.id, name: c.name, role: c.role })),
      goal, obstacle, turn, outcome, valueShift,
      summary: `${goal}. ${obstacle}. ${turn}.`,
      action,
      dialogue,
      work,
      props: [prop],
      ledgerDelta: { props: [prop], day: ledger.day },
      shots: []
    };

    scene.shots = buildShots(scene, { cast, styleLock, world, rng, sheets: opts.sheets || [], prev: scenes[scenes.length - 1] });
    scenes.push(scene);
    prevLocation = location;
    prevTime = time;
  });

  return { scenes, ledger };
}

function pickIntExt(location, rng) {
  const outdoor = ['مرسى', 'سوق', 'كوبري', 'طريق', 'محطة', 'ميناء', 'شاطئ', 'صحراء', 'ميدان', 'سطح', 'بوابة', 'بحيرة', 'ترام', 'مترو', 'جراج'];
  return outdoor.some((k) => location.includes(k)) ? 'EXT' : 'INT';
}

function applyVoice(line, character, rng) {
  let out = String(line).trim();
  const v = character.voice || { maxWords: 18, tics: [], style: 'مستقيم' };
  if (v.tics && v.tics.length && out.split(/\s+/).length > 5 && rng.chance(0.22)) {
    const tic = rng.pick(v.tics);
    if (!out.startsWith(tic)) out = `${tic}، ${out}`;
  }
  if (v.style === 'حكيم' && rng.chance(0.25)) {
    out = `${out} ${rng.pick(PROVERBS)}`;
  }
  const parts = out.split(/\s+/);
  if (parts.length > v.maxWords) {
    out = parts.slice(0, v.maxWords).join(' ').replace(/[،,]$/, '') + '…';
  }
  return out;
}

function buildShots(scene, ctx) {
  const { cast, styleLock, world, rng, prev } = ctx;
  const sheets = ctx.sheets || [];
  const sceneCast = scene.cast.map((c) => cast.find((x) => x.id === c.id)).filter(Boolean);
  const A = sceneCast[0];
  const B = sceneCast[1];
  const locationEn = LOCATION_EN[scene.slug.location] || scene.slug.location;
  const timeEn = TIME_EN[scene.slug.time] || 'day';
  const light = LIGHT_EN[scene.slug.time] || LIGHT_EN.day;
  const charIds = sceneCast.map((c) => promptName(c.name)).join(', ');
  const sheetFor = (c) => sheets.find((sh) => c.name.includes(sh.name) || sh.name.includes(c.name.split(' ')[0]));
  const sheetLine = sceneCast.map((c) => { const sh = sheetFor(c); return sh ? `${sh.name}: ${sh.tokens.join(', ')}` : null; }).filter(Boolean).join(' | ');
  const sheetDesc = sceneCast.filter((c) => sheetFor(c)).map((c) => ({ id: c.id, name: c.name, en: sheetToEnglish(sheetFor(c).tokens) }));
  const charDesc = (c) => { const sh = sheetFor(c); return sh ? `${promptName(c.name)} (sheet: ${sheetToEnglish(sh.tokens)})` : `${promptName(c.name)} (${c.look})`; };
  const chars = sceneCast.map(charDesc).join('; ');

  const nShots = rng.weighted([[3, 3], [4, 5], [5, 2]]);
  const pool = rng.shuffle(SHOT_TYPES.slice(1));
  const plan = [SHOT_TYPES[0]];
  for (let i = 1; i < nShots; i++) plan.push(pool[(i - 1) % pool.length]);

  const shots = [];
  for (let i = 0; i < nShots; i++) {
    const st = plan[i];
    const subject = i === 0
      ? `${locationEn}, empty frame`
      : B
        ? `${promptName(A.name)} facing ${promptName(B.name)}, both in frame`
        : promptName(A.name);
    const startAction = i === 0 ? 'the place before anything happens' : 'mid-sentence, jaw tight, weight on the back foot';
    const endAction = i === 0
      ? 'a figure enters the frame edge, out of focus'
      : (i % 2 === 0 ? 'eyes drop, breath held, hand closing' : 'turns half away, shoulder dropping');

    const head = `[${scene.n}.${i + 1} | ${st.type} | ${st.dur}s]`;
    const frame = (label, act) =>
      `${head} ${label} — ${subject}, ${act}. ${locationEn}, ${timeEn}, ${light}. ` +
      `${styleLock.lens}, ${styleLock.palette} palette, ${styleLock.ratio}.\n` +
      `STYLE: ${styleLock.block}\n` +
      `CONTINUITY: characters ${chars || 'none'}; wardrobe locked to character sheet; ` +
      `lighting and palette locked; style ${styleLock.id}; follows shot ${i === 0 ? (prev ? `${prev.n}.${prev.shots.length}` : 'none') : `${scene.n}.${i}`}.` +
      (sheetLine ? `\nSHEET LOCK (every token, both frames): ${sheetLine}` : '');

    const firstFramePrompt = frame('FIRST FRAME', startAction);
    const lastFramePrompt = frame('LAST FRAME', endAction);
    const videoPrompt =
      `${st.dur}s ${st.move}. Animate from FIRST FRAME to LAST FRAME: ` +
      `${i === 0 ? 'the place holds still, then a figure enters' : `${promptName(A.name)} moves from mid-sentence to ${endAction}`}. ` +
      `Environment: ${world.textures[(scene.n + i) % world.textures.length]}. ${light}. ` +
      `Use the two supplied frames as start and end keyframes; keep wardrobe, palette and lighting identical in both frames and continuous with the previous shot. ` +
      `STYLE: ${styleLock.block}`;

    shots.push({
      id: `${scene.n}.${i + 1}`,
      index: i + 1,
      type: st.type,
      cameraMove: st.move,
      durationSec: st.dur,
      firstFrame: { prompt: firstFramePrompt, image: null, status: 'pending' },
      lastFrame: { prompt: lastFramePrompt, image: null, status: 'pending' },
      videoPrompt,
      continuity: {
        scene: scene.n,
        location: scene.slug.location,
        time: scene.slug.time,
        characters: sceneCast.map((c) => c.id),
        styleId: styleLock.id,
        sheetTokens: sceneCast.filter((c) => sheetFor(c)).map((c) => sheetFor(c).tokens).flat(),
        sheetDesc,
        followsShot: i === 0 ? (prev ? `${prev.n}.${prev.shots.length}` : null) : `${scene.n}.${i}`
      }
    });
  }
  return shots;
}
