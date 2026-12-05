#!/usr/bin/env node
// سطر الأوامر: node cli.mjs "فكرة الفيلم" --genre دراما --pages 110 --out out/demo
import fs from 'node:fs';
import path from 'node:path';
import { run, stats } from './pipeline.js';
import { toFountain, toMarkdown, toHTML, toSceneCards, toPromptsJSON, toVideoPackage, toProductionPackage, toFilmPackage, qcToMarkdown } from './export.js';
import { slugify } from './core.js';
import { buildSaga, canonToMarkdown, sagaStats } from './saga.js';

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) { args[key] = next; i++; }
      else args[key] = true;
    } else args._.push(a);
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const concept = args._.join(' ').trim();
if (!concept) {
  console.error('الاستخدام: node cli.mjs "فكرة الفيلم" [--genre دراما] [--pages 110] [--title الاسم] [--seed 42] [--sheets-file sheets.txt] [--parts 3] [--out out/اسم]');
  process.exit(2);
}

const sheetsText = args['sheets-file']
  ? fs.readFileSync(path.resolve(String(args['sheets-file'])), 'utf8')
  : (typeof args.sheets === 'string' ? args.sheets : undefined);

const opts = {
  sheets: sheetsText,
  genre: args.genre,
  pages: args.pages ? Number(args.pages) : undefined,
  runtimeMin: args.runtime ? Number(args.runtime) : undefined,
  title: args.title,
  seed: args.seed ? Number(args.seed) : undefined,
  hero: args.hero
};

const partsArg = Number(args.parts) || 1;
if (partsArg > 1) {
  const saga = buildSaga(concept, { ...opts, parts: partsArg });
  const outDirS = args.out ? path.resolve(args.out) : path.resolve('out', slugify(saga.canon.title));
  fs.mkdirSync(outDirS, { recursive: true });
  const baseS = slugify(saga.canon.title);
  fs.writeFileSync(path.join(outDirS, `${baseS}-saga.json`), JSON.stringify(saga, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDirS, `${baseS}-canon.md`), canonToMarkdown(saga), 'utf8');
  fs.writeFileSync(path.join(outDirS, `${baseS}-production-package.json`), toProductionPackage(saga), 'utf8');
  for (const p of saga.parts) {
    fs.writeFileSync(path.join(outDirS, `${baseS}-part${p.index}.md`), toMarkdown(p.project, p.qc), 'utf8');
    fs.writeFileSync(path.join(outDirS, `${baseS}-part${p.index}-video-package.json`), toVideoPackage(p.project), 'utf8');
  }
  const ss = sagaStats(saga);
  console.log(`OK ${saga.canon.title} - saga ${ss.parts} parts`);
  console.log(`   ${ss.scenes} scenes / ${ss.shots} shots / ${ss.frames} frames / ${ss.dead} deaths / ${ss.openThreads} open threads`);
  console.log(`   continuity: ${saga.continuity.status} ${saga.continuity.findings.length}`);
  console.log(`   files: ${outDirS}`);
  process.exit(saga.continuity.status === 'pass' ? 0 : 1);
}

const { project, qc } = run(concept, opts);
const outDir = args.out ? path.resolve(args.out) : path.resolve('out', slugify(project.meta.title));
fs.mkdirSync(outDir, { recursive: true });

const base = slugify(project.meta.title);
const files = {
  [`${base}.fountain`]: toFountain(project),
  [`${base}.md`]: toMarkdown(project, qc),
  [`${base}.html`]: toHTML(project, qc),
  [`${base}-scene-cards.md`]: toSceneCards(project),
  [`${base}-prompts.json`]: toPromptsJSON(project),
  [`${base}-video-package.json`]: toVideoPackage(project),
  [`${base}-production-package.json`]: toFilmPackage(project),
  [`${base}-qc.md`]: qcToMarkdown(qc, project.meta),
  [`${base}.json`]: JSON.stringify(project, null, 2)
};
for (const [name, content] of Object.entries(files)) {
  fs.writeFileSync(path.join(outDir, name), content, 'utf8');
}

const s = stats(project);
console.log(`✅ ${project.meta.title}`);
console.log(`   ${s.scenes} مشهد · ${s.shots} شوت · ${s.frames} إطار (أول/آخر) · ${s.lines} سطر حوار · ~${s.words} كلمة`);
console.log(`   فحص الجودة: ${qc.score}/100 — ${qc.verdict}`);
if (qc.blockers.length) console.log(`   ملاحظات: ${qc.blockers.join(' | ')}`);
console.log(`   الملفات في: ${outDir}`);
process.exit(qc.score >= 75 ? 0 : 1);
