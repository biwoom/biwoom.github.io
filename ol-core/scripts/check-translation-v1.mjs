/** Local contract checks only. Never imported by the Astro content loader. */
import path from 'node:path';
import assert from 'node:assert/strict';
import {readerDocument,comparisonKeys} from './lib/translation-v1/projects.mjs';
import { PROJECT_ROOT } from './lib/paths.mjs';
import { verifyPair, rejectExamples } from './lib/translation-v1/verify.mjs';
import { openBundle } from './lib/translation-v1/reader.mjs';

const [root, unit, version, segmentId] = process.argv.slice(2);
if (!root) throw new Error('번역 프로젝트 publication 폴더를 지정하세요.');
const input = path.resolve(PROJECT_ROOT, root);
const preview = path.join(input,'staging/v05');
const simulation = path.join(input,'development/v05');
const canonical = path.join(input,'contract/v1');
// Keep rehearsal material local to this explicit development command.
function checkDistantPairs() {
  const library=openBundle(simulation,{mode:'simulation'});
  const draft='C01/D1/p001', proof='C01/D5/p001', approved='C01/R1/p001';
  let pairs=0,rows=0;
  for (const unit of library.units) {
    const versions=library.catalog.units[unit].versions;
    const fallback={...library,readingPolicy:'latest',catalog:{units:{[unit]:{default:'C01/D2/p001',versions}}}};
    assert.equal(readerDocument(fallback,unit).key,approved);
    const beforeRelease={...fallback,catalog:{units:{[unit]:{
      default:draft,versions:Object.fromEntries(Object.entries(versions).filter(([k])=>k!==approved).reverse())
    }}}};
    assert.equal(readerDocument(beforeRelease,unit).key,proof);
    for(const [a,b] of [[draft,proof],[proof,draft]]) {
      const doc=readerDocument(library,unit,a,b);
      assert.equal(doc.comparison.other,b);
      assert.ok(comparisonKeys(library,unit,a).includes(b));
      assert.equal(doc.comparison.from,a===draft ? draft : 'C01/D4/p001');
      assert.equal(doc.comparison.to,a===draft ? 'C01/D2/p001' : proof);
      assert.equal(doc.comparison.sideBySide.length,doc.source.length);
      for(const row of doc.comparison.sideBySide) {
        assert.equal(row.left[0].source.id,row.right[0].source.id);
        rows++;
      }
      if (unit==='02') {
        const p=doc.paragraphs.find(x=>x.id==='FRONT-02-038');
        assert.equal(p.notes.length,6);
        assert.deepEqual(p.parts.filter(x=>x.noteId).map(x=>x.noteId),p.notes.map(n=>n.id));
        assert.ok(p.notes.some(n=>n.id==='FRONT-02-P30'));
      }
      pairs++;
    }
  }
  return {pairs,rows};
}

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
    distantComparison:checkDistantPairs(),
  }, null, 2));
}
