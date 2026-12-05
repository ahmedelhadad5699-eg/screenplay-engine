// وضع الساغا: ملحمة من أجزاء على قانون واحد + فهرس قانون + فحص تعارض بين الأجزاء.
import { buildFoundation } from './build.js';
import { buildScenes } from './scenes.js';
import { runQC } from './qc.js';
import { normalizeSheets } from './core.js';

const PART_PLAN = [
  { label: 'الوعد', question: 'مين صاحب الحق؟', hook: 'حد من برّه السلسلة عرف بالورقة، والسؤال بقى مين اللي بيحميها' },
  { label: 'الفايدة', question: 'مين اللي بيدفع التمن؟', hook: 'اللي مات في الجزء اللي فات طلع له وريث بيطالب بحق' },
  { label: 'الحساب', question: 'مين هيطلع سليم من الحساب؟', hook: 'صفقة اتقفلت في الضلمة، ومحدش شاف وش اللي دفع' },
  { label: 'الرماد', question: 'إيه اللي بيفضل بعد ما الكل يخسر؟', hook: 'الورقة الأخيرة وصلت لإيد محدش كان متوقع' },
  { label: 'الباب المفتوح', question: 'مين اللي هيقفل الباب؟', hook: null }
];
const DEATH_ROLE = { 1: 'معلم', 2: 'رفيق', 3: 'خصم' };

export function buildCanon(concept, opts = {}) {
  const parts = Math.max(1, Math.min(5, Number(opts.parts) || 3));
  const f = buildFoundation(concept, opts);
  const canon = {
    concept: String(concept).trim(),
    genre: f.meta.genre,
    title: f.meta.title,
    seed: f.meta.seed,
    parts,
    kingdoms: f.world.factions.map((x, i) => ({ id: `k${i + 1}`, name: x.name, want: x.want, method: x.method, cost: x.cost })),
    rulers: f.cast.map((c) => ({ id: c.id, name: c.name, role: c.role, job: c.job, want: c.want })),
    laws: f.world.rules.slice(),
    places: f.world.setting.slice(),
    styleLock: f.styleLock,
    theme: f.theme
  };
  return { canon, foundation: f };
}

function cloneFoundation(foundation, canon, p, plan, prevHook) {
  const f = structuredClone({
    meta: foundation.meta,
    theme: foundation.theme,
    world: foundation.world,
    cast: foundation.cast,
    styleLock: foundation.styleLock,
    beats: foundation.beats
  });
  const thread = prevHook ? `. الخيط المفتوح من الجزء ${p - 1}: ${prevHook}` : '';
  f.meta = {
    ...f.meta,
    seed: `${canon.seed}:part${p}`,
    title: `${canon.title} — الجزء ${p}: ${plan.label}`,
    concept: `${canon.concept} — الجزء ${p}: ${plan.question}${thread}`
  };
  return f;
}

function pickDeathScene(scenes, victim, fromN) {
  return scenes.find((x) => x.n >= fromN && x.cast.some((c) => c.id === victim.id))
    || [...scenes].reverse().find((x) => x.cast.some((c) => c.id === victim.id))
    || null;
}

function markDeath(scenes, victim, at, p) {
  at.death = { id: victim.id, name: victim.name, role: victim.role };
  at.outcome = victim.name + ' بيموت في المشهد ده، ومحدش بيلحق ينقذه.';
  at.turn = victim.name + ' بيدفع التمن بنفسه.';
  const next = scenes.find((x) => x.n === at.n + 1);
  if (next) next.action.unshift(victim.name + ' اتساب على الأرض، ومحدش لحق ياخده.');
  return { part: p, id: victim.id, name: victim.name, role: victim.role, scene: at.n };
}

function recordKnowledge(knowledge, scenes, p) {
  for (const s of scenes) {
    for (const c of s.cast) {
      const arr = (knowledge[c.name] = knowledge[c.name] || []);
      arr.push({ part: p, scene: s.n, knows: s.turn });
      if (arr.length > 40) arr.shift();
    }
  }
}

export function buildSaga(concept, opts = {}) {
  if (!concept || !String(concept).trim()) throw new Error('محتاج فكرة الملحمة (concept)');
  const sheets = normalizeSheets(opts.sheets);
  const { canon, foundation } = buildCanon(concept, opts);
  const parts = [];
  const timeline = [];
  const knowledge = {};
  const openThreads = [];
  const deaths = [];
  let prevHook = null;
  for (let p = 1; p <= canon.parts; p++) {
    const plan = PART_PLAN[p - 1] || { label: `الجزء ${p}`, question: 'مين اللي بيدفع التمن؟', hook: 'حاجة من الجزء اللي فات فضلت مفتوحة' };
    const f = cloneFoundation(foundation, canon, p, plan, prevHook);
    const deadEarlier = new Set(deaths.map((d) => d.id));
    const victim = DEATH_ROLE[p] ? f.cast.find((c) => c.role === DEATH_ROLE[p]) : null;
    const total = f.beats.scenePages.length;
    const deathN = victim ? Math.max(2, Math.min(total, Math.floor(total * 0.72))) : null;
    const build = (dN) => buildScenes(f, {
      ...opts,
      sheets,
      excludeFor: (n, id) => deadEarlier.has(id) || (!!victim && id === victim.id && n > dN)
    });
    let { scenes, ledger } = build(deathN);
    let death = null;
    if (victim) {
      let at = pickDeathScene(scenes, victim, deathN);
      if (at && at.n !== deathN) {
        const rebuilt = build(at.n);
        scenes = rebuilt.scenes;
        ledger = rebuilt.ledger;
        at = pickDeathScene(scenes, victim, at.n);
      }
      if (at) death = markDeath(scenes, victim, at, p);
    }
    if (death) deaths.push(death);
    const last = scenes[scenes.length - 1];
    const open = p < canon.parts;
    if (open && plan.hook) {
      last.openEnding = true;
      last.outcome = `مفيش حسم — ${plan.hook}`;
      last.action.push(`الباب بيفضل مفتوح: ${plan.hook}.`);
      openThreads.push({ part: p, hook: plan.hook });
    }
    const project = {
      engine: { name: 'screenplay-engine', version: (foundation.meta && foundation.meta.engine) || 'saga' },
      meta: f.meta,
      theme: f.theme,
      world: f.world,
      cast: f.cast,
      styleLock: f.styleLock,
      structure: { model: 'save-the-cat-15', beats: f.beats.list, scenePages: f.beats.scenePages, sceneCount: f.beats.sceneCount },
      scenes,
      ledger,
      sheets,
      saga: { part: p, parts: canon.parts, label: plan.label, question: plan.question, status: open ? 'open' : 'closed' }
    };
    const qc = runQC(project);
    project.qc = { score: qc.score, verdict: qc.verdict, blockers: qc.blockers };
    parts.push({ index: p, label: plan.label, question: plan.question, status: open ? 'open' : 'closed', project, qc });
    timeline.push({ part: p, label: plan.label, question: plan.question, open, deaths: death ? [death] : [] });
    recordKnowledge(knowledge, scenes, p);
    prevHook = plan.hook;
  }
  const saga = { canon, parts, timeline, knowledge, openThreads, deaths };
  saga.continuity = checkSaga(saga);
  return saga;
}

export function checkSaga(saga) {
  const findings = [];
  const names = saga.canon.rulers.map((r) => r.name);
  const dead = new Map();
  const last = saga.canon.parts;
  for (const part of saga.parts) {
    const p = part.index;
    for (const s of part.project.scenes) {
      for (const c of s.cast) {
        if (!names.includes(c.name)) findings.push(`الجزء ${p}: شخصية مش من القانون (${c.name})`);
        const diedIn = dead.get(c.name);
        if (diedIn && diedIn < p) findings.push(`الجزء ${p}: ${c.name} ظاهر بعد موته في الجزء ${diedIn} (مشهد ${s.n})`);
      }
    }
    const rules = part.project.world.rules || [];
    if (JSON.stringify(rules) !== JSON.stringify(saga.canon.laws)) findings.push(`الجزء ${p}: قوانين العالم اتغيرت عن القانون`);
    if (part.project.styleLock.id !== saga.canon.styleLock.id) findings.push(`الجزء ${p}: لوك الأسلوب مختلف عن القانون`);
    if (p < last && part.status !== 'open') findings.push(`الجزء ${p}: المفروض ينتهي مفتوح`);
    if (p === last && part.status !== 'closed') findings.push(`الجزء ${last}: المفروض ينتهي مقفول`);
    const deaths = (saga.timeline.find((t) => t.part === p) || {}).deaths || [];
    for (const d of deaths) dead.set(d.name, p);
  }
  for (const th of saga.openThreads) {
    const next = saga.parts.find((x) => x.index === th.part + 1);
    if (!next) { findings.push(`الجزء ${th.part}: خيط مفتوح من غير جزء بعده`); continue; }
    if (!String(next.project.meta.concept).includes(th.hook)) findings.push(`الجزء ${th.part + 1}: مش مبني على الخيط المفتوح من الجزء ${th.part}`);
  }
  return { status: findings.length ? 'fail' : 'pass', findings, dead: [...dead.entries()].map(([name, part]) => ({ name, part })) };
}

export function sagaStats(saga) {
  const scenes = saga.parts.reduce((a, p) => a + p.project.scenes.length, 0);
  const shots = saga.parts.reduce((a, p) => a + p.project.scenes.reduce((x, s) => x + s.shots.length, 0), 0);
  return { parts: saga.parts.length, scenes, shots, frames: shots * 2, dead: saga.continuity.dead.length, openThreads: saga.openThreads.length };
}

export function canonToMarkdown(saga) {
  const L = [];
  const c = saga.canon;
  L.push(`# فهرس القانون — ${c.title}`);
  L.push('');
  L.push(`**الفكرة:** ${c.concept}`);
  L.push(`**الأجزاء:** ${c.parts} · **النوع:** ${c.genre} · **الأسلوب:** ${c.styleLock.id}`);
  L.push('');
  L.push('## الممالك');
  for (const k of c.kingdoms) L.push(`- **${k.name}** — عايزين ${k.want}، طريقتهم ${k.method}، التمن ${k.cost}`);
  L.push('');
  L.push('## الحكام والشخصيات');
  for (const r of c.rulers) L.push(`- **${r.name}** (${r.role}) — ${r.job}، عايز ${r.want}`);
  L.push('');
  L.push('## القوانين');
  for (const law of c.laws) L.push(`- ${law}`);
  L.push('');
  L.push('## الأماكن');
  L.push(c.places.join('، '));
  L.push('');
  L.push('## الخط الزمني');
  for (const t of saga.timeline) {
    L.push(`### الجزء ${t.part}: ${t.label} (${t.open ? 'نهاية مفتوحة' : 'نهاية مقفولة'})`);
    L.push(`- السؤال: ${t.question}`);
    if (t.deaths.length) for (const d of t.deaths) L.push(`- **موت:** ${d.name} في مشهد ${d.scene}`);
    const th = saga.openThreads.find((x) => x.part === t.part);
    if (th) L.push(`- خيط مفتوح: ${th.hook}`);
    L.push('');
  }
  L.push('## اللي كل شخصية عرفته');
  for (const [name, facts] of Object.entries(saga.knowledge)) {
    L.push(`### ${name}`);
    const byPart = {};
    for (const f of facts) (byPart[f.part] = byPart[f.part] || []).push(`مشهد ${f.scene}: ${f.knows}`);
    for (const p of Object.keys(byPart).sort()) L.push(`- الجزء ${p}: ${byPart[p].slice(-3).join(' | ')}`);
    L.push('');
  }
  L.push('## فحص التعارض بين الأجزاء');
  L.push(saga.continuity.status === 'pass' ? '- سليم: مفيش تعارض.' : saga.continuity.findings.map((f) => `- ${f}`).join('\n'));
  return L.join('\n');
}
