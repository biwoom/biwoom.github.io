// Server-side, edition-scoped disclosure. A historical citation never becomes a run.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const planPath='docs/학술역경_기획안_v0.6.md';
const planTitle='기획안 v0.6 §2.3';
const roles={D1:'초역',D2:'학술감수',A:'A 독립 검토',B:'B 근거 검토',D4:'C 협의 주모델'};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const validLabel=s=>typeof s==='string' && s.trim()===s && s.length>0 && s.length<=160 &&
  !/[\x00-\x1f<>@]|https?:|file:|\/Users\/|\/private\/|\/home\/|sk-[\w-]{10,}|TEST01|모의|미발행/i.test(s);
const known=s=>validLabel(s) && !/^(미확인|없음|미상|unknown|n\/a|-)$/i.test(s);

// Maintenance only. The build reads the locked extract and never executes or renders Markdown.
export function planExtract(commit,bytes,versions,pin,catalog) {
  const sha256=digest(bytes);
  assert.equal(versions.plan,'0.6');
  assert.equal(versions.files[planPath],sha256,'기획안 해시');
  assert.equal(versions.catalog_sha256,pin.catalog_sha256);
  const section=bytes.toString('utf8').split('#### 권두 5편 C01의 사후 확인')[1]?.split('\n\n');
  assert.ok(section?.[1].startsWith('2026년 12월 14일 연구책임자가 직접 알려 준 표기다.'));
  const [heading,,...rows]=section[2].split('\n');
  assert.equal(heading,'| 해당 편 | 작업일 | D1 AI 초역 | D2 AI 학술감수 |');
  const entries=[];
  for (const row of rows) {
    const cells=row.split('|').map(s=>s.trim());
    assert.equal(cells.length,6);
    const [,names,day,d1,d2]=cells;
    for (const name of names.split(' · ')) {
      const unit=name.match(/^(\d{2}) /)?.[1];
      assert.ok(unit && catalog.units[unit]);
      for (const [stage,model] of [['D1',d1],['D2',d2]]) {
        const key='C01/'+stage+'/p001';
        const path=catalog.units[unit].versions[key]+'/manifest.json';
        entries.push({unit,key,day,model,manifest:catalog.files[path].sha256});
      }
    }
  }
  return {project:pin.project,release:pin.release,catalog:pin.catalog_sha256,
    commit,path:planPath,sha256,confirmed:'2026-12-14',entries};
}

export function verifyReference(pin,library,ref) {
  if (!ref) return;
  assert.equal(pin.project,'biwoom/jungto-studies');
  assert.equal(ref.project,pin.project);
  assert.equal(ref.path,planPath);
  assert.equal(ref.release,'FRONT-C01-p001');
  if (pin.release===ref.release) assert.equal(ref.catalog,pin.catalog_sha256);
  assert.match(ref.commit,/^[0-9a-f]{40}$/);
  assert.match(ref.sha256,/^[0-9a-f]{64}$/);
  assert.equal(ref.confirmed,'2026-12-14');
  const wanted=new Set(['01','02','03','04','05'].flatMap(n=>['D1','D2'].map(s=>n+'/C01/'+s+'/p001')));
  for (const row of ref.entries) {
    assert.ok(wanted.delete(row.unit+'/'+row.key),'중복 또는 대상 밖의 사후 확인');
    assert.ok(known(row.model) && /^\d{4}-\d\d-\d\d$/.test(row.day) && row.day<=ref.confirmed,'사후 확인값');
    const dir=library.catalog.units[row.unit].versions[row.key];
    assert.equal(library.catalog.files[dir+'/manifest.json'].sha256,row.manifest,'모델 출처와 대상 판 불일치');
  }
  assert.equal(wanted.size,0,'사후 확인 판 누락');
}

export function validateRuns(view) {
  const {stage}=view.manifest;
  for (const r of view.runs) {
    assert.ok(stage==='D4' ? ['A','B','D4'].includes(r.stage) :
      ['D1','D2','D3','D5'].includes(stage) && r.stage===stage,'실행 정보의 단계 불일치');
    assert.ok([r.model,r.family,r.version,r.time,r.prompt_version].every(validLabel),'실행 정보의 표시값 확인');
  }
}

/** @returns {{origin:string; role:string; model:string; detail:string; source:string; href:string}[]} */
export function editionModels(project,unit,key) {
  const {pin,library,modelReference}=project;
  const view=library.get(unit,key);
  const m=view.manifest;
  if (m.mode!=='candidate' || library.mode!=='candidate') return [];
  validateRuns(view);
  const base='https://github.com/'+pin.project+'/blob/';
  if (view.runs.length) {
    return view.runs.filter(r=>known(r.model)).map(r=>({
      origin:'runs',role:roles[r.stage]??'AI 보조',model:r.model,
      detail:[known(r.family)?r.family:'',known(r.version)?'버전 '+r.version:'',known(r.time)?r.time:''].filter(Boolean).join(' · '),
      source:'공개 실행 기록',href:base+pin.commit+'/data/'+m.citation+'/runs.jsonl'
    }));
  }
  const row=modelReference?.entries.find(e=>e.unit===unit && e.key===key);
  if (!row) return [];
  return [{origin:'plan',role:roles[m.stage],model:row.model,
    detail:'작업일 '+row.day+' · 연구책임자 사후 확인 '+modelReference.confirmed,
    source:planTitle,href:base+modelReference.commit+'/'+modelReference.path+'#model-history'}];
}
