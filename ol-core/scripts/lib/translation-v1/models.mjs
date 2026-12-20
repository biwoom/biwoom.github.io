// Server-side, edition-scoped disclosure. A historical citation never becomes a run.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const planPath='docs/학술역경_기획안_v0.6.md';
const planTitle='기획안 v0.6 §2.3';
const roles={D1:'초역',D2:'재검토',A:'A 독립 검토',B:'B 근거 검토',D4:'C 협의 주모델'};
const reviewRoles={
  D1:'D1 초역',D2:'D2 재검토',
  'D3-A':'D3-A 원전 독립독해','D3-B':'D3-B 전사·역문 교차감수와 판독·전거·반론 재검토','D3-C':'D3-C 쟁점별 토론과 종합 · 주모델',
  'D4-B':'D4-B 정합성 재검증 주모델','D4-C':'D4-C 협의 주모델',
  'D5-B':'D5-B 의미 재검증 주모델','D5-C':'D5-C 협의 주모델',
};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const validLabel=s=>typeof s==='string' && s.trim()===s && s.length>0 && s.length<=160 &&
  !/[\x00-\x1f<>@]|https?:|file:|\/Users\/|\/private\/|\/home\/|sk-[\w-]{10,}|TEST01|모의|미발행/i.test(s);
const known=s=>validLabel(s) && !/^(미확인|없음|미상|unknown|n\/a|-)$/i.test(s);

// Fields not included in this allow-list (threads, prompts, account data) never reach the reader.
export function validateDisclosure(doc,repository,view) {
  const {work,unit,stamp,closed}=view.manifest;
  const {models}=doc;
  assert.deepEqual(doc,{schema:'biwoom.review/1',repository,work,unit,key:view.key,source_sha256:stamp,models},
    '감수이력과 판 불일치');
  assert.ok(Array.isArray(models) && models.length===2,'초역 및 재검토 모델 필요');
  let previous='';
  for (const [index,role] of ['D1','D2'].entries()) {
    const {model,version,day}=models[index];
    assert.deepEqual(models[index],{role,model,version,day,origin:'receipt',scope:index?'D2-read':'D1'},'실행 단계·공개 항목 확인');
    assert.ok([model,version].every(v=>known(v) && /^[\p{L}\p{N}_ .()+-]{1,100}$/u.test(v)
      && !/unknown|없음|미상|미확인|sk-|비공개/i.test(v)), '공개 모델 확인');
    assert.match(day,/^\d{4}-\d\d-\d\d$/);
    assert.ok(new Date(day).toISOString().slice(0,10)===day && day>=previous && day<=closed,'모델 작업일 확인');
    previous=day;
  }
}

export const reviewUrl=(id,unit,key)=>'/translation/standard/'+id+'/'+unit+'/'+key+'/checks.json';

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
  if (view.manifest.rule==='0.10') {
    assert.equal(view.runs.length,0,'새 절차의 원 실행 기록은 비공개입니다.');
    const models=view.checks.models??[];
    for (const role of ['D1','D2']) {
      const rows=models.filter(row=>row.role===role);
      assert.ok(rows.length===1 && known(rows[0].model) && known(rows[0].version),role+' 공개 모델 한 건 필요');
    }
    for (const row of models) {
      assert.ok(Object.hasOwn(reviewRoles,row.role) && validLabel(row.model) && validLabel(row.version),
        '공개 모델의 단계·표시값 확인');
    }
  }
  for (const r of view.runs) {
    assert.ok(stage==='D4' ? ['A','B','D4'].includes(r.stage) :
      ['D1','D2','D3','D5'].includes(stage) && r.stage===stage,'실행 정보의 단계 불일치');
    assert.ok([r.model,r.family,r.version,r.time,r.prompt_version].every(validLabel),'실행 정보의 표시값 확인');
  }
}

/** @returns {{origin:string; role:string; model:string; detail:string; source:string; href:string; phase?:string}[]} */
export function editionModels(project,unit,key) {
  const {pin,library,modelReference}=project;
  const view=library.get(unit,key);
  const m=view.manifest;
  if(view.v4) return view.checks.models.map(row=>({
    origin:'checks',phase:row.role,role:roles[row.role],model:row.model,
    detail:'버전 '+row.version+' · 작업일 '+row.day,source:row.origin==='transfer'?'이관 전 실행 기록':'공개 감수 기록',
    href:'/translation/standard/v2/'+project.id+'/'+m.citation+'/checks.json'
  }));
  if(library.legacy) return editionModels(library.legacy,unit,key);
  if (pin.work && library.contractVersion==='3.1.0') {
    validateDisclosure(view.disclosure,pin.project,view);
    return view.disclosure.models.map(row=>({
      origin:row.origin, phase:row.role, role:roles[row.role], model:row.model,
      detail:'작업일 '+row.day+(row.role==='D2'?' · 독립 선독':''),
      source:'공개 감수 기록', href:reviewUrl(project.id,unit,key),
    }));
  }
  if (m.mode!=='candidate' || library.mode!=='candidate') return [];
  validateRuns(view);
  const base='https://github.com/'+pin.project+'/blob/';
  if (m.rule==='0.10') {
    return (view.checks.models??[]).filter(r=>known(r.model)).map(r=>({
      origin:'checks',phase:r.role.split('-')[0],role:roles[r.role]??reviewRoles[r.role],model:r.model,detail:known(r.version)?'버전 '+r.version:'',
      source:'공개 감수 기록',href:base+pin.commit+'/data/'+m.citation+'/checks.json'
    }));
  }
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
