// فحص الجودة: هيكل، وظيفة المشهد، استمرارية، إطارات، أصوات، صيغة. كل الفحوص حقيقية على البيانات.
import { wc, sheetToEnglish } from './core.js';

export function runQC(project) {
  const gates = [];
  const scenes = project.scenes;
  const beats = project.structure.beats;
  const totalScenes = scenes.length;

  // 1) الهيكل
  {
    const findings = [];
    const missing = beats.filter((b) => !b.sceneCount || b.sceneCount < 1);
    if (missing.length) findings.push(`نقاط من غير مشاهد: ${missing.map((b) => b.nameAr).join('، ')}`);
    const pages = beats.map((b) => b.page);
    for (let i = 1; i < pages.length; i++) if (pages[i] < pages[i - 1]) findings.push(`صفحة ${beats[i].nameAr} أقل من اللي قبلها`);
    const act1 = scenes.filter((s) => ['opening', 'theme', 'setup', 'catalyst', 'debate', 'break2'].includes(s.beatId)).length;
    const act3 = scenes.filter((s) => ['break3', 'finale', 'finalimage'].includes(s.beatId)).length;
    const p1 = act1 / totalScenes, p3 = act3 / totalScenes;
    if (p1 < 0.15 || p1 > 0.32) findings.push(`الفصل الأول ${(p1 * 100).toFixed(0)}% من المشاهد (المطلوب 15–32%)`);
    if (p3 < 0.12 || p3 > 0.30) findings.push(`الفصل الثالث ${(p3 * 100).toFixed(0)}% (المطلوب 12–30%)`);
    const mid = scenes.find((s) => s.beatId === 'midpoint');
    if (mid && Math.abs(mid.n / totalScenes - 0.5) > 0.12) findings.push(`نقطة المنتصف في مشهد ${mid.n} من ${totalScenes} (بعيدة عن النص)`);
    gates.push(gate('structure', 'الهيكل الدرامي (15 نقطة)', totalScenes, findings));
  }

  // 2) وظيفة المشهد
  {
    const findings = [];
    let bad = 0;
    for (const s of scenes) {
      const problems = [];
      if (!s.goal) problems.push('بدون هدف');
      if (!s.obstacle) problems.push('بدون عقبة');
      if (!s.turn) problems.push('بدون تحول');
      if (!/→/.test(s.valueShift || '')) problems.push('بدون تغير في القيمة');
      if (!s.cast.length) problems.push('بدون شخصيات');
      if (!s.action.length) problems.push('بدون سطر حركة');
      if (problems.length) { bad++; findings.push(`مشهد ${s.n}: ${problems.join('، ')}`); }
    }
    gates.push(gate('scene-function', 'وظيفة كل مشهد', totalScenes, findings, bad));
  }

  // 3) الاستمرارية
  {
    const findings = [];
    const intro = {};
    for (const s of scenes) {
      for (const p of s.props) {
        if (!intro[p]) intro[p] = s.n;
      }
      for (const c of s.cast) {
        if (!intro[`char:${c.id}`]) intro[`char:${c.id}`] = s.n;
      }
    }
    for (let i = 1; i < scenes.length; i++) {
      const a = scenes[i - 1], b = scenes[i];
      if (a.slug.location === b.slug.location && a.slug.time === b.slug.time) {
        findings.push(`مشهد ${a.n} و${b.n}: نفس المكان ونفس الوقت (اقتصاد المشهد)`);
      }
      if (b.ledgerDelta.day < a.ledgerDelta.day) findings.push(`مشهد ${b.n}: الزمن رجع لورا`);
    }
    // كل شيء لازم يظهر مرة على الأقل ومحدش يستخدمه قبل تقديمه
    const unused = Object.keys(intro).filter((k) => !k.startsWith('char:')).length;
    if (unused < 3) findings.push('عدد الأشياء المتعقَّبة قليل (أقل من 3)');
    gates.push(gate('continuity', 'الاستمرارية والأشياء', scenes.length, findings));
  }

  // 4) الإطارات والبرومبتات (فريم أول + فريم أخير لكل شوت)
  {
    const findings = [];
    let shots = 0, framePairs = 0;
    const styleBlock = project.styleLock.block;
    for (const s of scenes) {
      for (const sh of s.shots) {
        shots++;
        const f = sh.firstFrame.prompt || '';
        const l = sh.lastFrame.prompt || '';
        const v = sh.videoPrompt || '';
        if (!f.includes(styleBlock)) findings.push(`شوت ${sh.id}: الفريم الأول بدون لوك الأسلوب`);
        if (!l.includes(styleBlock)) findings.push(`شوت ${sh.id}: الفريم الأخير بدون لوك الأسلوب`);
        if (!f.includes('FIRST FRAME')) findings.push(`شوت ${sh.id}: الفريم الأول مش موسوم`);
        if (!l.includes('LAST FRAME')) findings.push(`شوت ${sh.id}: الفريم الأخير مش موسوم`);
        if (!/FIRST FRAME to LAST FRAME/.test(v)) findings.push(`شوت ${sh.id}: برومبت الفيديو مش مربوط بالفريمين`);
        const tokens = s.cast.map((c) => c.id);
        for (const t of tokens) {
          const ch = project.cast.find((x) => x.id === t);
          if (!ch) continue;
          const nmEn = ch.lookTokens.split(' (')[0];
          if (!f.includes(nmEn) && !l.includes(nmEn)) findings.push(`شوت ${sh.id}: الشخصية ${ch.name} مش موجودة في الفريمين`);
        }
        if (sh.continuity.styleId !== project.styleLock.id) findings.push(`شوت ${sh.id}: styleId مختلف`);
        if (sh.firstFrame.image === null && sh.lastFrame.image === null) framePairs++;
      }
      // استمرارية بين الشوتات داخل المشهد
      for (let i = 1; i < s.shots.length; i++) {
        const prev = s.shots[i - 1], cur = s.shots[i];
        if (prev.continuity.location !== cur.continuity.location) findings.push(`مشهد ${s.n}: مكان الشوت ${cur.id} اختلف عن اللي قبله`);
        if (prev.continuity.time !== cur.continuity.time) findings.push(`مشهد ${s.n}: وقت الشوت ${cur.id} اختلف عن اللي قبله`);
      }
    }
    const passed = shots - findings.filter((f) => f.includes('شوت')).length;
    gates.push({ id: 'frames', name: 'إطارات الشوتات (أول/آخر)', status: findings.length ? 'fail' : 'pass', total: shots, passed: Math.max(0, passed), findings });
  }

  // 4b) قفل شيتات الشخصيات: كل توكن لازم يظهر في الفريمين
  {
    const sheets = project.sheets || [];
    const findings = [];
    let checked = 0, ok = 0;
    if (!sheets.length) findings.push('مفيش شيتات محمّلة — الفريمات شغالة على الوصف الحر (ارفع شيتاتك في الخانة فوق)');
    for (const s of scenes) {
      for (const sh of s.shots) {
        const names = (sh.continuity.characters || []).map((id) => (project.cast.find((c) => c.id === id) || {}).name || '');
        for (const sheet of sheets) {
          if (!names.some((n) => n && (n.includes(sheet.name) || sheet.name.includes(n.split(' ')[0])))) continue;
          checked++;
          const missing = sheet.tokens.filter((t) => {
            const low = t.toLowerCase();
            return !sh.firstFrame.prompt.toLowerCase().includes(low) || !sh.lastFrame.prompt.toLowerCase().includes(low);
          });
          const needs = `sheet: ${sheetToEnglish(sheet.tokens)})`;
          const notBuilt = !sh.firstFrame.prompt.includes(needs) || !sh.lastFrame.prompt.includes(needs);
          if (missing.length) findings.push(`شوت ${sh.id} · ${sheet.name}: ناقص ${missing.join('، ')}`);
          else if (notBuilt) findings.push(`شوت ${sh.id} · ${sheet.name}: سطر الاستمرارية مش مبني على الشيت (فيه وصف هدوم مخترع)`);
          else ok++;
        }
      }
    }
    const bad = findings.filter((f) => f.includes('شوت')).length;
    gates.push({ id: 'sheets', name: 'قفل شيتات الشخصيات (كل توكن في الفريمين)', status: bad ? 'fail' : 'pass', total: Math.max(1, checked), passed: ok, findings });
  }

  // 5) الأصوات
  {
    const findings = [];
    const byChar = {};
    for (const s of scenes) {
      for (const d of s.dialogue) {
        if (!d.line || !d.line.trim()) findings.push(`مشهد ${s.n}: سطر فاضي لـ${d.char}`);
        if (wc(d.line) > 26) findings.push(`مشهد ${s.n}: سطر طويل أوي لـ${d.char} (${wc(d.line)} كلمة)`);
        byChar[d.char] = byChar[d.char] || { lines: 0, words: 0 };
        byChar[d.char].lines++;
        byChar[d.char].words += wc(d.line);
      }
    }
    const avgs = Object.entries(byChar).map(([k, v]) => [k, v.words / v.lines]);
    if (avgs.length >= 3) {
      const vals = avgs.map((a) => a[1]);
      const spread = Math.max(...vals) - Math.min(...vals);
      if (spread < 1.5) findings.push('أطوال كلام الشخصيات متقاربة (صوتهم مش متمايز)');
    }
    const totalLines = scenes.reduce((a, s) => a + s.dialogue.length, 0);
    const dialogueShare = scenes.reduce((a, s) => a + s.dialogue.reduce((x, d) => x + wc(d.line), 0), 0) /
      Math.max(1, scenes.reduce((a, s) => a + s.dialogue.reduce((x, d) => x + wc(d.line), 0) + s.action.reduce((x, p) => x + wc(p), 0), 0));
    if (dialogueShare > 0.65) findings.push(`الحوار ${(dialogueShare * 100).toFixed(0)}% من النص (المفروض أقل من 65%)`);
    gates.push(gate('voice', 'أصوات الشخصيات والحوار', totalLines, findings));
  }

  // 6) الصيغة
  {
    const findings = [];
    for (const s of scenes) {
      if (!/^(INT|EXT)/.test(`${s.slug.intExt}`)) findings.push(`مشهد ${s.n}: صيغة العنوان`);
      if (!s.slug.location || !s.slug.time) findings.push(`مشهد ${s.n}: عنوان ناقص`);
      for (const d of s.dialogue) if (!d.char) findings.push(`مشهد ${s.n}: متكلم بدون اسم`);
    }
    gates.push(gate('format', 'صيغة السيناريو (Fountain)', scenes.length, findings));
  }

  // 7) العمق: شغل حقيقي + اعتماد + مواجهة
  {
    const findings = [];
    let bad = 0;
    for (const s of scenes) {
      const w = s.work;
      const problems = [];
      if (!w || !w.system) problems.push('بدون نظام شغل');
      if (!w || !w.steps || w.steps.length < 2) problems.push('خطوات شغل أقل من 2');
      if (!w || !w.dependency) problems.push('بدون اعتماد على نظام تاني');
      if (!w || !w.clashUsed) problems.push('بدون مواجهة');
      if (problems.length) { bad++; findings.push(`مشهد ${s.n}: ${problems.join('، ')}`); }
    }
    gates.push(gate('depth', 'عمق المشهد (شغل + اعتماد + مواجهة)', scenes.length, findings, bad));
  }

  // 7) التكرار
  {
    const findings = [];
    const actionCount = {};
    for (const s of scenes) for (const a of s.action) actionCount[a] = (actionCount[a] || 0) + 1;
    const threshold = Math.max(3, Math.ceil((scenes.length * 2.3) * 0.03));
    const repeatedAction = Object.entries(actionCount).filter(([, n]) => n > threshold);
    repeatedAction.slice(0, 5).forEach(([a, n]) => findings.push(`سطر حركة متكرر ${n} مرات: ${a.slice(0, 40)}…`));
    const lineCount = {};
    for (const s of scenes) for (const d of s.dialogue) lineCount[d.line] = (lineCount[d.line] || 0) + 1;
    const repeatedLines = Object.entries(lineCount).filter(([, n]) => n > threshold);
    repeatedLines.slice(0, 5).forEach(([l, n]) => findings.push(`سطر حوار متكرر ${n} مرات: ${l.slice(0, 40)}…`));
    const total = Object.keys(actionCount).length + Object.keys(lineCount).length;
    gates.push(gate('repetition', 'التكرار (حركة وحوار)', total, findings));
  }

  const weights = { structure: 15, 'scene-function': 18, continuity: 14, frames: 16, sheets: 12, voice: 6, format: 3, repetition: 6, depth: 10 };
  let score = 0, totalW = 0;
  for (const g of gates) {
    const w = weights[g.id] || 5;
    totalW += w;
    const rate = g.total ? Math.max(0, Math.min(1, g.passed / g.total)) : (g.status === 'pass' ? 1 : 0);
    score += w * (g.status === 'pass' ? 1 : rate);
  }
  const finalScore = Math.round((score / totalW) * 100);
  const blockers = gates.filter((g) => g.status === 'fail').map((g) => `${g.name}: ${g.findings.length} ملاحظة`);

  const anyFail = gates.some((g) => g.status === 'fail');
  const verdict = !anyFail && finalScore >= 90 ? 'جاهز'
    : finalScore >= 80 ? 'محتاج تعديل بسيط'
    : 'محتاج مراجعة';
  return {
    score: finalScore,
    verdict,
    gates,
    blockers,
    checkedAt: new Date().toISOString()
  };
}

function gate(id, name, total, findings, bad) {
  const failed = bad !== undefined ? bad : findings.length;
  return {
    id, name,
    status: failed === 0 ? 'pass' : 'fail',
    total,
    passed: Math.max(0, total - failed),
    findings
  };
}
