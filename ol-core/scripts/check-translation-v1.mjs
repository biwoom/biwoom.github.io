/** Local contract checks only. Never imported by the Astro content loader. */
import path from 'node:path';
import { PROJECT_ROOT } from './lib/paths.mjs';
import { verifyPair, rejectExamples } from './lib/translation-v1/verify.mjs';
import { openBundle } from './lib/translation-v1/reader.mjs';

const [root, unit, version, segmentId] = process.argv.slice(2);
if (!root) throw new Error('번역 프로젝트 publication 폴더를 지정하세요.');
const input = path.resolve(PROJECT_ROOT, root);
const preview = path.join(input,'staging/v05');
const simulation = path.join(input,'development/v05');
const canonical = path.join(input,'contract/v1');
if (unit) {
  const bundle = openBundle(simulation,{mode:'simulation'});
  const doc = bundle.get(unit,version);
  const segment = doc.segments.find(r=>r.source.id===segmentId);
  if (!segment) throw new Error('해당 구절이 없습니다.');
  const refs = new Set(segment.translations.flatMap(t=>t.parts.map(p=>p.noteId).filter(Boolean)));
  console.log(JSON.stringify({
    warning:doc.manifest.warning, unit, key:doc.key, title:doc.metadata.title,
    segment, notes:doc.notes.filter(a=>refs.has(a.id)||a.id===segmentId),
    decisions:doc.decisions.filter(d=>refs.has(d.target)||d.target===segmentId)
  }, null, 2));
} else {
  console.log(JSON.stringify({
    ...verifyPair(preview,simulation,{canonical}),
    rejected:rejectExamples(simulation),
  }, null, 2));
}
