// خط الإنتاج: فكرة → أساس → مشاهد → فحص → مشروع جاهز للتصدير.
import { buildFoundation } from './build.js';
import { buildScenes } from './scenes.js';
import { runQC } from './qc.js';
import { ENGINE_VERSION, normalizeSheets } from './core.js';

export function run(concept, opts = {}) {
  if (!concept || !String(concept).trim()) throw new Error('محتاج فكرة الفيلم (concept)');
  const sheets = normalizeSheets(opts.sheets);
  const f = buildFoundation(String(concept), opts);
  const { scenes, ledger } = buildScenes(f, { ...opts, sheets });
  const project = {
    engine: { name: 'screenplay-engine', version: ENGINE_VERSION },
    meta: f.meta,
    theme: f.theme,
    world: f.world,
    cast: f.cast,
    styleLock: f.styleLock,
    structure: {
      model: 'save-the-cat-15',
      beats: f.beats.list,
      scenePages: f.beats.scenePages,
      sceneCount: f.beats.sceneCount
    },
    scenes,
    ledger,
    sheets
  };
  const qc = runQC(project);
  project.qc = { score: qc.score, verdict: qc.verdict, blockers: qc.blockers };
  return { project, qc };
}

export function stats(project) {
  const shots = project.scenes.reduce((a, s) => a + s.shots.length, 0);
  const frames = shots * 2;
  const lines = project.scenes.reduce((a, s) => a + s.dialogue.length, 0);
  const words = project.scenes.reduce(
    (a, s) => a + s.action.reduce((x, p) => x + p.split(/\s+/).length, 0) + s.dialogue.reduce((x, d) => x + d.line.split(/\s+/).length, 0), 0);
  return { scenes: project.scenes.length, shots, frames, lines, words };
}
