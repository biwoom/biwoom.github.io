// Deterministic public interchange, built exclusively from verified public inputs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {editionKeys} from './front-release.mjs';
import {validateDisclosure,validateRuns} from './models.mjs';

const encode=value=>JSON.stringify(value,null,2)+'\n';
const fingerprint=bytes=>({bytes:Buffer.byteLength(bytes),sha256:createHash('sha256').update(bytes).digest('hex')});
const keysOf=value=>Object.keys(value).sort();
const nil=value=>value??null;

function modelsFor(project,unit,key,view) {
  const {pin,library,modelReference}=project;
  if (pin.work) {
    validateDisclosure(view.disclosure,pin.project,view);
    return view.disclosure.models;
  }
  validateRuns(view);
  if (view.manifest.rule==='0.10') return view.checks.models.map(({role,model,version})=>({
    role,model,version,day:null,origin:'checks',scope:role
  }));
  // The original FRONT D2 has a single, separately published D1 predecessor.
  const entry=modelReference?.entries.find(row=>row.unit===unit && row.key===key);
  if (entry) {
    const roles=view.manifest.stage==='D2'?['D1','D2']:['D1'];
    return roles.map(role=>{
      const prior=modelReference.entries.find(row=>row.unit===unit && row.key==='C01/'+role+'/p001');
      const target=library.get(unit,prior.key).manifest.citation+'/manifest.json';
      assert.equal(prior.manifest,library.catalog.files[target].sha256,'권두 모델 근거 판 확인');
      return {role,model:prior.model,version:null,day:prior.day,origin:'plan',scope:role};
    });
  }
  return view.runs.map(({stage:role,model,version})=>({role,model,version,day:null,origin:'runs',scope:role}));
}

export function standardEdition(project,unit,key) {
  const {pin,library}=project;
  const view=library.get(unit,key);
  const {manifest:m,metadata:meta}=view;
  const work=pin.work??m.review?.work??'FRONT';
  const source_sha256=pin.work?m.stamp:library.catalog.files[m.citation+'/manifest.json'].sha256;
  assert.match(source_sha256,/^[a-f0-9]{64}$/);
  const identity={repository:pin.project,work,unit,key,source_sha256};
  const models=modelsFor(project,unit,key,view);
  if (m.rule==='0.10' || project.id==='jungto-front') {
    for(const role of m.stage==='D1'?['D1']:['D1','D2']) {
      assert.equal(models.filter(row=>row.role===role && row.model?.trim()).length,1,role+' 모델 누락·중복 '+unit+'/'+key);
    }
  }
  const checks={schema:'biwoom.review/1',...identity,models};
  // segments includes inline passages omitted by the body-only view.
  const rows=view.segments.map(({source:s,translations,role})=>({
    id:s.id,locator:s.address,role:s.layer??s.role,layout:role,parent:nil(s.parent),
    translations:translations.map(t=>({id:t.id,ko:t.ko,headings:(t.headings??[]).map(h=>({
      level:h.level,offset:h.offset,text:h.text
    }))}))
  }));
  const notes=view.notes.map(n=>({id:n.id,kind:n.kind,segment:n.segment,body:n.body,source:nil(n.source),
    points:n.points.map(({segment,anchor,start,end,order,text_sha256})=>({segment,anchor,start,end,order,text_sha256}))}));
  const ids=new Set(rows.map(row=>row.id));
  assert.equal(ids.size,rows.length,'구절 ID 중복');
  const texts=new Map(rows.flatMap(row=>row.translations.map(t=>[t.id,t.ko])));
  for(const row of rows) {
    assert.ok(row.locator && row.role && (!row.parent || ids.has(row.parent)),'저본 좌표·구조 확인');
  }
  for(const note of notes) for(const p of note.points) {
    const ko=texts.get(p.segment);
    assert.ok(ko && fingerprint(ko).sha256===p.text_sha256,'주석 대상 역문 확인 '+note.id);
    assert.equal(Array.from(ko).slice(p.start,p.end).join(''),p.anchor,'주석 위치 확인 '+note.id);
  }
  const edition={schema:'biwoom.edition/1',...identity,title:meta.title,author:meta.author,
    source:{title:meta.source.title,catalog:meta.source.catalog},rights:m.rights,rows,notes};
  const files={'edition.json':encode(edition),'checks.json':encode(checks)};
  const manifest={schema:'biwoom.manifest/1',...identity,rule:m.rule,stage:m.stage,
    published:m.date,closed:/^\d{4}-\d\d-\d\d$/.test(m.closed)?m.closed:null,
    warning:m.warning,rights:m.rights,citation:m.citation,
    counts:{rows:rows.length,notes:notes.length,models:models.length},
    files:Object.fromEntries(keysOf(files).map(name=>[name,fingerprint(files[name])]))};
  return {...files,'manifest.json':encode(manifest)};
}

export function standardFiles(project) {
  const {id,pin,library,workId}=project;
  if(library.v4) {
    const out=library.legacy ? standardFiles(library.legacy) : new Map();
    for(const [name,bytes] of library.v4.files) out.set('v2/'+name,bytes.toString('utf8'));
    return out;
  }
  const files=new Map(), editions=[];
  for(const unit of [...library.units].sort()) for(const key of editionKeys(library,unit)) {
    assert.match(unit,/^\d+$/);
    assert.match(key,/^C\d+\/(?:D[1-5]|R[1-9]\d*)\/p\d+$/);
    const output=standardEdition(project,unit,key);
    const folder=unit+'/'+key+'/';
    for(const [name,bytes] of Object.entries(output)) files.set(folder+name,bytes);
    editions.push({unit,key,manifest:folder+'manifest.json',...fingerprint(output['manifest.json'])});
  }
  files.set('catalog.json',encode({schema:'biwoom.catalog/1',id,workId,repository:pin.project,editions}));
  return files;
}
