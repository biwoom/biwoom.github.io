// Server/CLI only. One pinned release per project. Never import a workstation's staging directory in a site build.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {projectPaths, isMainModule} from '../paths.mjs';
import {openBundle, compareVersions, contract} from './reader.mjs';
import * as multilingual from './v2/reader.mjs';
// The signed receipt chooses exactly one contract. No retry on failure.
import * as rules from './v1.2/reader.mjs';
import * as research from './v1.3/reader.mjs';
import * as collaborative from './v1.5/reader.mjs';
import {validateRuns} from './models.mjs';
const {outline}=rules;
import {displayLabel, catalogEdition, editionKeys, latestEdition, comparisonKeys, editionInfo, readingEdition, isPilot} from './editions.mjs';
export {editionKeys, latestEdition, comparisonKeys, editionInfo, readingEdition};

const project='biwoom/jungto-studies';

// 최초 발행 명세는 그대로 검증하고, 해당 안내 문구만 현행 용어로 표시한다.
export function displayWarning(warning) {
  return warning?.replace('D1·D2는 전문가 전편 감수 이전의 자료입니다.',
    'D1·D2는 인간 감수자가 한 편 전체를 검토하기 전의 자료입니다.')
    .replace('시범판 · 타 계열 AI 교차감수와 인간 전편 감수 전입니다.',
      '시범판 · AI 교차감수와 인간 전편 감수 전입니다.');
}
const release='FRONT-C01-p001';
const original = pin=>pin.project===project && pin.release===release;
const receiptName = pin=>'releases/'+pin.release+'.json';
const defaultPin=new URL('./front.lock.json',import.meta.url);
const units=['01','02','03','04','05'];
const versions=['C01/D1/p001','C01/D2/p001'];
// Keep the dispatch and the exact schema path in the pinned Git object together.
const contracts=new Map([
  [contract.version,{adapter:{contract,openBundle},schema:'schema/v1/bundle.schema.json'}],
  [rules.contract.version,{adapter:rules,schema:'schema/v1.2/bundle.schema.json'}],
  [research.contract.version,{adapter:research,schema:'schema/v1.3/bundle.schema.json'}],
  [collaborative.contract.version,{adapter:collaborative,schema:'schema/v1.5/bundle.schema.json'}],
  [multilingual.contract.version,{adapter:multilingual,schema:'schema/v2/bundle.schema.json'}],
]);
const digest=b=>createHash('sha256').update(b).digest('hex');
const checksum=s=>typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
const readJson=file=>JSON.parse(fs.readFileSync(file,'utf8'));

export function checkCoordinates(project, release) {
  assert.match(project,/^[a-zA-Z0-9][a-zA-Z0-9-]*\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/);
  assert.match(release,/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/);
  assert.ok(!project.includes('..') && !release.includes('..'));
}
export function checkPin(pin) {
  checkCoordinates(pin.project,pin.release);
  assert.match(pin.commit,/^[a-f0-9]{40}$/);
  for (const key of ['receipt_sha256','catalog_sha256','package_sha256']) assert.ok(checksum(pin[key]),key);
}

function validate(input,hash) {
  const library=openBundle(input,{mode:'candidate',catalogHash:hash});
  assert.deepEqual(library.units,units);
  assert.deepEqual(library.catalog.special,[]);
  assert.ok(library.catalog.rights.includes('CC0 1.0') && !/미발행|모의|내부|검토 전/.test(library.catalog.rights));
  const ids=new Set();
  for (const id of units) {
    const u=library.catalog.units[id];
    assert.equal(u.default,versions[1]);
    assert.deepEqual(Object.keys(u.versions).sort(),versions);
    const a=library.get(id,versions[0]), b=library.get(id);
    assert.deepEqual(a.source,b.source);
    assert.deepEqual(a.variants,b.variants);
    assert.deepEqual(a.metadata,b.metadata);
    for (const v of [a,b]) {
      assert.equal(v.manifest.date,'2026-12-13');
      assert.match(v.manifest.warning,/전문가 전편 감수 이전/);
      assert.equal(v.runs.length+v.reviews.length+v.decisions.length,0);
      assert.equal(v.glossary.length,45);
      assert.equal(v.segments.length,v.translation.length);
      for (const t of v.translation) assert.ok(t.ko.trim());
    }
    const changes=new Map(b.changes.map(c=>[c.id,c]));
    assert.equal(changes.size,b.changes.length);
    assert.equal(changes.size,b.segments.length);
    assert.equal(a.changes.length,0);
    for (const row of compareVersions(a,b)) {
      const id=row.left[0].source.id;
      assert.ok(!ids.has(id)); ids.add(id);
      assert.equal(row.right[0].source.id,id);
      assert.equal(changes.get(id).before,row.left[0].translations[0].ko);
      assert.equal(changes.get(id).after,row.right[0].translations[0].ko);
    }
  }
  assert.equal(ids.size,203);
  for (const term of library.get('01').glossary) assert.ok(ids.has(term.segment));
  return library;
}

// Build only the selected document and pair on demand. Components must render strings as text.
/**
 * @param {any} library
 * @param {string} unit
 * @param {string} [key]
 * @param {string|null} [against] Pass null to project a single text.
 */
export function readerDocument(library,unit,key=undefined,against=undefined) {
  key ??= readingEdition(library,unit);
  const v=library.get(unit,key);
  if(v.v4) {
    if(against) assert.ok(comparisonKeys(library,unit,key).includes(against),'대조 불가');
    return v.page;
  }
  const ids=new Set(v.source.map(s=>s.id));
  const peers=against===null ? [] : comparisonKeys(library,unit,key);
  if (against) assert.ok(peers.includes(against),'같은 전사·구절의 다른 판을 선택하세요.');
  const peer=against ?? peers[0];
  const other=peer && library.get(unit,peer);
  const sideBySide=other ? compareVersions(v,other) : [];
  // A change log describes its parent transition, even when viewing a distant pair.
  const keys=editionKeys(library,unit);
  const cycle=keys.filter(k=>k.startsWith(v.manifest.cycle+'/'));
  const logKey=v.manifest.stage==='D1' ? cycle.filter(k=>k.includes('/D2/')).at(-1) : key;
  assert.ok(logKey,'같은 주기의 변경 기록 누락 '+unit);
  const log=library.get(unit,logKey);
  const proof=v.manifest.review;
  // The predecessor may be in another cycle, missing for a first R, or
  // share a stamp with a display correction. Use the exact approved key.
  const parent=proof ? proof.previous??undefined :
    cycle.findLast(k=>library.get(unit,k).manifest.stamp===log.manifest.parent);
  const usesVersion=cycle.findLast(k=>k.split('/')[1]===v.uses[0]?.stage) ?? key;
  const notes=new Map(v.notes.map(n=>[n.id,n]));
  const {paragraphs:sections,toc}=proof ? collaborative.outline(v) : outline(v);
  const body=new Map(v.body.map(r=>[r.source.id,r]));
  const paragraphs=sections.map(section=>{
    const {source,role}=body.get(section.id);
    return {...section,role,original:source.original,parent:source.parent,address:source.address,
      notes:section.parts.filter(p=>p.noteId).map(p=>notes.get(p.noteId))};
  });
  const reviews=new Map(v.reviews.map(review=>[review.id,review]));
  const headingReviews=v.decisions.filter(d=>d.heading_index!==undefined).map(d=>({
    ...d,review:reviews.get(d.id),heading:sections.find(p=>p.id===d.target).headings[d.heading_index],
  }));
  return {
    unit,key,rule:v.manifest.rule,date:v.manifest.date,metadata:v.metadata,warning:displayWarning(v.manifest.warning),label:displayLabel(v.manifest),
    pilot:isPilot(library,unit,key),closed:String(v.manifest.closed),
    ...(proof && library.approvedOn ? {packageApprovedOn:library.approvedOn} : {}),
    previous:logKey===key ? parent??null : null, basis:proof?.basis??null,
    steps:proof?.steps??[],history:proof ? v.checks.history : [],
    citation:v.manifest.citation,source:v.source,paragraphs,
    toc:toc.map(h=>({...h,address:body.get(h.segment).source.address})),headingReviews,
    glossary:v.glossary.filter(t=>ids.has(t.segment)), variants:v.variants,
    tokens:v.tokens,senses:v.senses,uses:v.uses,usesVersion,
    comparison:{other:other?.key,sideBySide,notes:other?.notes??[],changes:log.changes,
      from:parent, to:logKey, citation:log.manifest.citation},
    checks:v.checks
  };
}

export function summary(library) {
  const stats={catalog:library.catalogHash,documents:0,views:0,segments:0,body:0,originalNotes:0,
    notesD1:0,notesD2:0,glossary:0,variants:0,tokens:0,changed:0};
  for (const unit of library.units) {
    const [draft,view]=versions.map(k=>readerDocument(library,unit,k));
    for (const page of [draft,view]) {
      const attached=page.paragraphs.flatMap(p=>p.notes.map(note=>note.id));
      assert.deepEqual([...new Set(attached)].sort(),library.get(unit,page.key).notes.map(n=>n.id).sort());
      stats.views++;
    }
    stats.documents++;
    stats.segments+=view.source.length;
    stats.body+=view.paragraphs.length;
    stats.originalNotes+=view.source.length-view.paragraphs.length;
    stats.notesD1+=library.get(unit,versions[0]).notes.length;
    stats.notesD2+=library.get(unit).notes.length;
    stats.glossary+=view.glossary.length;
    stats.variants+=view.variants.length;
    stats.tokens+=view.tokens.length;
    stats.changed+=view.comparison.changes.filter(c=>c.before!==c.after).length;
  }
  assert.equal(stats.body,158);
  assert.equal(stats.originalNotes,45);
  return stats;
}

// The ten manifests are the only grandfathered first publications.
// A project/release name by itself never grants an exemption.
export function verifyFirstPublication(library,repo,unit,version=library.contractVersion) {
  const keys=editionKeys(library,unit);
  for (const cycle of new Set(keys.map(key=>key.split('/')[0]))) {
    const first=['D1','D2','D3'].map(stage=>cycle+'/'+stage+'/p001');
    const legacy=cycle==='C01' && first.slice(0,2).every(key=>isPilot(library,unit,key,repo));
    const group=keys.filter(k=>k.startsWith(cycle+'/'));
    if (version===collaborative.contract.version && group.some(key=>library.get(unit,key).manifest.rule==='0.10')) {
      assert.equal(repo,project,'정토십요 수신 규격의 저장소 확인');
      // 1.5 validates D4-C / D5-C, parent links, dates and hashes in openBundle.
      for (const key of group) {
        if (legacy && first.slice(0,2).includes(key)) continue;
        const m=library.get(unit,key).manifest;
        assert.ok(m.rule==='0.10' && m.review?.procedure==='D3-D4-D5' &&
          (m.stage==='D4' || m.stage==='R'+Number(cycle.slice(1))),'새 절차의 일반 열람용 판 범위 '+unit+' '+key);
      }
      continue;
    }
    if (legacy && (keys.includes(first[2]) || keys.filter(k=>k.startsWith(cycle+'/')).length===2)) continue;
    const issue='D3 완료 후 D1·D2·D3 동시 공개 필요 '+unit+' '+cycle;
    assert.ok(first.every(k=>keys.includes(k)),issue);
    const dates=first.map(k=>library.get(unit,k).manifest.date);
    assert.equal(new Set(dates).size,1,issue);
  }
}

export function checkRelease(folder,pin) {
  checkPin(pin);
  const receipt=receiptName(pin);
  const file=path.join(folder,receipt);
  const raw=fs.readFileSync(file);
  assert.equal(digest(raw),pin.receipt_sha256,'발행 확인서 해시');
  const r=JSON.parse(raw);
  assert.ok(!Object.hasOwn(r,'rehearsal'),'시험 확인서');
  assert.equal(r.project,pin.project);
  assert.equal(r.release,pin.release);
  assert.equal(r.status,'approved');
  const selected=contracts.get(r.contract);
  assert.ok(selected,'지원하지 않는 공개 규격');
  const {adapter,schema:schemaPath}=selected;
  const spec=adapter.contract;
  const common=adapter===multilingual;
  const mixed=adapter===rules;
  const joint=adapter===collaborative;
  if(!common && spec!==contract) assert.equal(pin.project,project,'권두 운영 규칙의 저장소 확인');
  if (original(pin)) assert.equal(spec,contract,'최초 권두판의 공개 규격 고정');
  assert.equal(r.catalog,'data/catalog.json');
  assert.equal(r.catalog_sha256,pin.catalog_sha256);
  assert.equal(r.package_sha256,pin.package_sha256);
  // Match the publisher's sorted UTF-8 JSON serialization of the file hash table.
  const fields=Object.keys(r.files).sort().map(file=>{
    assert.ok(checksum(r.files[file]),'발행 파일 해시 '+file);
    return JSON.stringify(file)+': '+JSON.stringify(r.files[file]);
  });
  assert.equal(digest('{'+fields.join(', ')+'}'),pin.package_sha256,'발행 묶음 해시');
  const input=path.join(folder,'data');
  const library=original(pin) ? validate(input,pin.catalog_sha256)
    : adapter.openBundle(input,{mode:'candidate',catalogHash:pin.catalog_sha256});
  if(common || joint){
    const expected='project release date contract catalog catalog_sha256 package_sha256 units versions default terms files status'.split(' ');
    if(joint){
      expected.push('approved_on');
      assert.match(r.approved_on??'',/^(?!0000)\d{4}-\d{2}-\d{2}$/,'공개 승인일');
      assert.ok(!Number.isNaN(Date.parse(r.approved_on)) && new Date(r.approved_on).toISOString().slice(0,10)===r.approved_on &&
        r.approved_on<=r.date,'공개 승인일이 유효하고 발행일 이하여야 합니다.');
    }
    if(common){
      expected.push('work','language');
      assert.equal(r.work,library.catalog.work,'발행 문헌');
      assert.equal(r.language,library.catalog.language,'원전 언어');
    }
    assert.deepEqual(Object.keys(r).sort(),expected.sort(),'발행 확인서 항목');
    assert.deepEqual(Object.keys(r.files).sort(),['data/catalog.json',schemaPath,
      ...Object.keys(library.catalog.files).map(f=>'data/'+f)].sort(),'공개 파일 범위');
  }
  if (original(pin)) {
    assert.equal(r.date,'2026-12-13');
    assert.deepEqual(r.units,units);
    assert.deepEqual(r.versions,versions);
    assert.equal(r.default,versions[1]);
  }
  assert.match(r.date,/^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Date(r.date).toISOString().slice(0,10),r.date);
  assert.ok(r.terms.trim() && !/미발행|모의|내부|검토 전|배포 금지/.test(r.terms),'공개 이용 조건');
  assert.deepEqual([...r.units].sort(),[...library.units].sort(),'발행 편 범위');
  if (typeof r.default!=='string') {
    assert.ok(r.default && typeof r.default==='object' && !Array.isArray(r.default),'확인서 호환 키 누락');
    assert.deepEqual(Object.keys(r.default).sort(),[...library.units].sort(),'확인서 편별 호환 키 범위');
  }
  const supplied=new Set();
  for (const unit of library.units) {
    const declared=typeof r.default==='string' ? r.default : r.default[unit];
    assert.equal(declared,catalogEdition(library,unit),'확인서 호환 키 '+unit);
    assert.equal(declared,latestEdition(library,unit),'최신연구본과 발행 목록 불일치 '+unit);
    verifyFirstPublication(library,pin.project,unit,spec.version);
    for (const key of editionKeys(library,unit)) {
      supplied.add(key);
      const view=library.get(unit,key);
      validateRuns(view);
      if (joint && view.manifest.rule==='0.10') {
        assert.ok(view.manifest.closed<=r.approved_on,'마감일보다 이른 공개 승인일 '+key);
      }
      if (mixed) {
        const initial=units.includes(unit) && ['D1','D2'].includes(view.manifest.stage) && view.manifest.cycle==='C01';
        assert.equal(view.manifest.rule,initial?'0.5':'0.6','판별 운영 규칙 불일치');
      }
      assert.ok(view.manifest.date<=r.date,'발행일 이후의 판 '+key);
      assert.ok(!/모의|미발행|배포 금지/.test(view.manifest.warning),'공개용 경고문 확인');
      assert.ok(view.body.length && view.segments.every(s=>s.alignment.source.length===1 && s.translations.length===1 && s.translations[0].id===s.source.id),
        '같은 ID의 원문과 번역을 일대일로 연결해야 합니다.');
      const ids=new Set(view.body.flatMap(s=>s.translations.flatMap(t=>t.parts.map(p=>p.noteId).filter(Boolean))));
      assert.deepEqual(ids,new Set(view.notes.map(n=>n.id)),'각주 도달 범위');
    }
  }
  assert.deepEqual([...r.versions].sort(),[...supplied].sort(),'발행판 범위');
  assert.equal(r.terms,library.catalog.rights);
  assert.equal(r.files[r.catalog],pin.catalog_sha256);
  assert.equal(r.files[schemaPath],spec.schemaHash,'발행 확인서의 규격 해시');
  for (const [k,v] of Object.entries(library.catalog.files)) assert.equal(r.files['data/'+k],v.sha256,k);
  assert.equal(Object.keys(r.files).filter(k=>k.startsWith('data/')).length,Object.keys(library.catalog.files).length+1);
  return {...library,publisher:pin.project,contractVersion:spec.version,
    ...(joint ? {approvedOn:r.approved_on} : {}),receiptFiles:new Set(Object.keys(r.files))};
}

// Read Git blobs by object ID, without checkout, links, remote scripts or a writable working tree.
export function extract(gitDir,pin,folder) {
  checkPin(pin);
  const receipt=receiptName(pin);
  const git=(...args)=>execFileSync('git',['--git-dir',gitDir,...args],{maxBuffer:128*1024*1024});
  assert.equal(git('rev-parse',pin.commit+'^{commit}').toString().trim(),pin.commit);
  const entries=git('ls-tree','-r','-z',pin.commit,'--','data',receipt).toString().split('\0').filter(Boolean);
  const objects=entries.map(line=>{
    const match=/^100644 blob ([0-9a-f]{40})\t([a-zA-Z0-9_./-]+)$/.exec(line);
    assert.ok(match && !match[2].includes('..') && (match[2]===receipt||match[2].startsWith('data/')),'Git 파일 형식');
    return {name:match[2],oid:match[1]};
  });
  if (original(pin)) assert.equal(objects.length,154,'발행 파일 수');
  const bytes=execFileSync('git',['--git-dir',gitDir,'cat-file','--batch'],{
    input:objects.map(o=>o.oid+'\n').join(''),maxBuffer:128*1024*1024});
  let start=0;
  for (const {name,oid} of objects) {
    const newline=bytes.indexOf(10,start);
    const [actual,type,size]=bytes.subarray(start,newline).toString().split(' ');
    assert.ok(actual===oid && type==='blob' && /^\d+$/.test(size));
    const end=newline+1+Number(size);
    assert.equal(bytes[end],10);
    const file=path.join(folder,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,bytes.subarray(newline+1,end),{flag:'wx'});
    start=end+1;
  }
  assert.equal(start,bytes.length);
  const library=checkRelease(folder,pin);
  if (library.contractVersion!==contract.version) {
    const {adapter,schema:file}=contracts.get(library.contractVersion);
    const entry=git('ls-tree','-z',pin.commit,'--',file).toString();
    assert.ok(/^100644 blob [0-9a-f]{40}\t/.test(entry) && entry.split('\t')[1]===file+'\0','공통 스키마 파일');
    assert.equal(digest(git('cat-file','blob',pin.commit+':'+file)),adapter.contract.schemaHash,'Git 규격 해시');
  }
  return library;
}

export const cache=pin=>path.join(projectPaths().astro,'translation-v1',...(original(pin)?[]:[pin.project,pin.release]),pin.commit);
export function loadPublished(pin=readJson(defaultPin)) {
  checkPin(pin);
  return checkRelease(cache(pin),pin);
}

// Both inspection and cache refresh resolve and verify a single immutable Git object.
export function withRelease(project,commit,visit,parent=os.tmpdir()) {
  checkCoordinates(project,'auto');
  assert.match(commit,/^(HEAD|[0-9a-f]{40})$/);
  fs.mkdirSync(parent,{recursive:true});
  const tmp=fs.mkdtempSync(path.join(parent,'.biwoom-fetch-'));
  try {
    const dir=path.join(tmp,'repo.git');
    execFileSync('git',['init','-q','--bare',dir]);
    execFileSync('git',['--git-dir',dir,'fetch','-q','--no-tags','--depth=1','https://github.com/'+project+'.git',commit],
      {env:{...process.env,GIT_TERMINAL_PROMPT:'0'},timeout:120000});
    const sha=execFileSync('git',['--git-dir',dir,'rev-parse','FETCH_HEAD^{commit}']).toString().trim();
    if(commit!=='HEAD') assert.equal(sha,commit);
    return visit(dir,sha,path.join(tmp,'bundle'));
  } finally { fs.rmSync(tmp,{force:true,recursive:true}); }
}

// Both caches are staged on the same filesystem. Roll back even if re-opening fails.
export function replaceVerified(folder,dest,verify) {
  const parent=path.dirname(dest);
  fs.mkdirSync(parent,{recursive:true});
  const previous=fs.existsSync(dest) ? fs.mkdtempSync(path.join(parent,'.previous-')) : null;
  const old=previous && path.join(previous,'snapshot');
  if (old) fs.renameSync(dest,old);
  let moved=false, result;
  try {
    fs.renameSync(folder,dest);
    moved=true;
    result=verify();
  } catch (error) {
    if (moved) fs.renameSync(dest,folder);
    if (old) fs.renameSync(old,dest);
    throw error;
  } finally {
    if (previous && !fs.existsSync(old)) fs.rmdirSync(previous);
  }
  if (previous) fs.rmSync(previous,{recursive:true,force:true});
  return result;
}

export function keepRelease(folder,pin) {
  checkPin(pin);
  checkRelease(folder,pin);
  const dest=cache(pin);
  return replaceVerified(folder,dest,()=>loadPublished(pin));
}

export function sync(pin) {
  checkPin(pin);
  return withRelease(pin.project,pin.commit,(dir,_sha,folder)=>{
    const lib=extract(dir,pin,folder);
    if (original(pin)) summary(lib);
    return keepRelease(folder,pin);
  },path.dirname(cache(pin)));
}

if (isMainModule(import.meta.url)) {
  const [cmd,arg,lock]=process.argv.slice(2);
  if (cmd==='check-candidate' && arg) {
    console.log(JSON.stringify({purpose:'local-check-only',...summary(validate(path.resolve(arg)))},null,2));
  } else if (cmd==='check-git' && arg && lock) {
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'biwoom-git-check-'));
    try { console.log(summary(extract(path.resolve(arg),readJson(lock),tmp))); }
    finally { fs.rmSync(tmp,{force:true,recursive:true}); }
  } else if (cmd==='sync' || cmd==='check') {
    const pin=readJson(defaultPin);
    const library=cmd==='sync'?sync(pin):loadPublished();
    console.log(JSON.stringify({release,commit:pin.commit,...summary(library)},null,2));
  } else throw new Error('check-candidate <data> | check-git <bare repo> <lock> | sync | check');
}
