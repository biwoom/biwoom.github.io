// Shared, closed format. Rebuild from verified edition records, including the frozen predecessor.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readerEditionKeys} from './edition-label.mjs';

export const historyPath=work=>'publication/previous-editions/'+work+'.json';
const hash=b=>createHash('sha256').update(b).digest('hex');

// The two published Markdown editions share a path, but not a Git revision.
// Key by the immutable source bytes, never by the stage or ordinal alone.
const readings=new Map([
  ['d39a72a724fb2b1fa1123b8dbd08c7ee3c874b2fd7b3f1e7d205978dd3e05cb8',
    {commit:'92c70b7e48263a9911fc95bb12d560db264db090',path:'works/SL13/README.md',
      sha256:'0f2e99df71532bfeb230b415853cbb709aa0b7d11352655d0d8bccbf8ee6a276'}],
  ['2395a39c37a771501dee987fa9d87e8bed5d93c8eff255ce2c55d6e84bd36a3c',
    {commit:'dd5efc57b296c22ecd71b4885a9069a0e8a55526',path:'works/SL13/README.md',
      sha256:'de41a541689a9c0624ea2d2411d3b154265c05696845adffe6428aa55be2744b'}]
]);

function rank(key) {
  const [cycle,stage,number]=key.split('/');
  return [Number(cycle.slice(1)),stage.startsWith('R')?6:Number(stage.slice(1)),Number(number.slice(1))];
}
function recent(a,b) {
  const x=rank(a.key),y=rank(b.key);
  return b.published.localeCompare(a.published,'en') || y[0]-x[0] || y[1]-x[1] || y[2]-x[2];
}

export function previousEditions({catalog,records,lock},legacy) {
  const {project:repository,work,release,receipt_sha256}=lock;
  const units=new Map();
  function add(unit,key,published,source_sha256) {
    if(!units.has(unit)) units.set(unit,new Map());
    const rows=units.get(unit);
    assert.ok(!rows.has(key),'이전판 중복 '+unit+'/'+key);
    assert.match(source_sha256,/^[a-f0-9]{64}$/);
    const reading=repository==='biwoom/samnom-studies' && work==='SL13' && readings.get(source_sha256);
    rows.set(key,{unit,key,published,source_sha256,...(reading?{reading}:{})});
  }
  if(catalog.legacy) {
    const {pin,library}=legacy??{};
    assert.equal(pin?.project,repository,'승계 공개판 누락');
    assert.equal(hash(JSON.stringify(pin)),catalog.legacy.lock_sha256,'승계 잠금 불일치');
    assert.deepEqual([...library.units].sort(),[...catalog.legacy.units].sort(),'승계 편 누락');
    for(const unit of library.units) for(const key of Object.keys(library.catalog.units[unit].versions)) {
      const {manifest:m}=library.get(unit,key);
      add(unit,key,m.date,pin.work?m.stamp:library.catalog.files[m.citation+'/manifest.json'].sha256);
    }
  } else assert.ok(!legacy,'미등록 승계 자료');
  for(const {m,stamp} of records.values()) add(m.unit,m.key,m.published,stamp);
  const items=[];
  for(const unit of [...units.keys()].sort()) {
    const rows=units.get(unit);
    const current=new Set(readerEditionKeys([...rows.keys()]));
    items.push(...[...rows.values()].filter(row=>!current.has(row.key)).sort(recent));
  }
  return {schema:'biwoom.previous-editions/1',repository,work,workId:catalog.workId,release,receipt_sha256,
    ...(catalog.legacy?{legacy_lock_sha256:catalog.legacy.lock_sha256}:{}),items};
}
export function encodeHistory(history) {
  const bytes=Buffer.from(JSON.stringify(history,null,2)+'\n');
  assert.ok(bytes.length<=16*1024*1024,'이전판 목록 크기');
  return bytes;
}
export function verifyHistory(bytes,state,legacy) {
  const expected=previousEditions(state,legacy);
  assert.ok(encodeHistory(expected).equals(bytes),'이전판 목록 불일치 '+state.lock.work);
  return JSON.parse(bytes.toString('utf8'));
}
