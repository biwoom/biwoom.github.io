// Offline. Only the already verified public snapshot is copied into a disposable Git object database.
import frontFixture from './fixtures/legacy-front.json' with {type:'json'};
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { editionModels, verifyReference } from './lib/translation-v1/models.mjs';
import { contract as research } from './lib/translation-v1/v1.3/reader.mjs';
import { contract as collaborative } from './lib/translation-v1/v1.5/reader.mjs';
import { contract as rules } from './lib/translation-v1/v1.2/reader.mjs';
import { inspectCommit,requireWork } from './lib/translation-v1/cli.mjs';
import { cache, checkRelease, replaceVerified, verifyFirstPublication, readerDocument } from './lib/translation-v1/front-release.mjs';
import { abbreviationsCache, abbreviationsForUnit, checkAbbreviationsLock, loadAbbreviations, validateTable } from './lib/translation-v1/abbreviations.mjs';
import { canCompare, readingEdition, editionSelection } from './lib/translation-v1/editions.mjs';
import { changes, registry, loadProjects, identity, projectDocuments, latestEdition } from './lib/translation-v1/projects.mjs';

const current=loadProjects('ensure',frontFixture)[0];
const {pin,library,workId}=current;
const fake='fixture/second';
const draft='C01/D1/p001',review='C01/D2/p001';
const make=(id,order,lock)=>({id,order,part:'제'+order+'부',workId,lock});

// Run the actual CLI against a scratch copy. Git may only read the local fixture.
function registrationTest(root,dir,commit,release,env) {
  const site=path.join(root,'site');
  const scripts='ol-core/scripts/lib';
  const files=path.join(site,scripts,'translation-v1');
  fs.cpSync(scripts,path.join(site,scripts),{recursive:true});
  for(const name of ['site-config.mjs','content-registry.json','package.json']) fs.copyFileSync(name,path.join(site,name));
  for(const name of ['node_modules','content']) fs.symlinkSync(path.resolve(name),path.join(site,name),'dir');
  const saved=path.join(files,'projects.json');
  fs.writeFileSync(saved,JSON.stringify([make(current.id,1,pin)]));
  fs.cpSync(cache(pin),path.join(site,path.relative(process.cwd(),cache(pin))),{recursive:true});
  const run=(...args)=>JSON.parse(execFileSync(process.execPath,[path.join(files,'cli.mjs'),...args],{
    cwd:site,stdio:['ignore','pipe','pipe'],env:{...env,GIT_ALLOW_PROTOCOL:'file',GIT_CONFIG_COUNT:'1',
      GIT_CONFIG_KEY_0:'url.'+dir+'.insteadOf',GIT_CONFIG_VALUE_0:'https://github.com/'+fake+'.git'},
  }));
  const before=fs.readFileSync(saved,'utf8');
  assert.equal(run('inspect',fake,release,commit).lock.commit,commit);
  assert.equal(fs.readFileSync(saved,'utf8'),before);
  const create=['register','second',fake,release,commit,workId,'2','제2부'];
  assert.equal(run(...create).lock.commit,commit);
  const savedTwo=fs.readFileSync(saved,'utf8');
  assert.throws(()=>run(...create),/등록과 갱신/);
  assert.equal(fs.readFileSync(saved,'utf8'),savedTwo);
  assert.deepEqual(run('check').map(p=>p.id),['jungto-front','second']);
  assert.equal(run('upgrade','second',fake,release,commit).added.length,0);
  const copy=path.join(site,'.astro','translation-v1',fake,release,commit);
  assert.ok(fs.existsSync(copy));
  fs.renameSync(copy,path.join(root,'first-copy'));
  assert.deepEqual(run('ensure').map(p=>p.id),['jungto-front','second']);
  assert.ok(fs.existsSync(copy));
  assert.equal(run('check')[1].units.length,library.units.length);
}

test('an independent Git release can be inspected, validated and indexed without touching site inputs',t=>{
  const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'biwoom-fixture-')));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const dir=path.join(root,'objects.git');
  const env={...process.env,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:os.devNull};
  for(const k of ['GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_COMMON_DIR']) delete env[k];
  for(const role of ['AUTHOR','COMMITTER']) {
    env['GIT_'+role+'_NAME']='Local Test';
    env['GIT_'+role+'_EMAIL']='test@example.invalid';
  }
  const git=(args,input)=>execFileSync('git',args,{cwd:root,env,input}).toString().trim();
  git(['init','--bare','-q',dir]);
  const run=(args,input)=>git(['--git-dir',dir,...args],input);
  const receipt=JSON.parse(fs.readFileSync(path.join(cache(pin),'releases',pin.release+'.json')));
  const release='fixture-only';
  const record={...receipt,release,project:fake};
  const add=(file,bytes)=>{
    const oid=run(['hash-object','-w','--stdin'],bytes);
    run(['update-index','--add','--cacheinfo','100644',oid,file]);
  };
  for(const name of Object.keys(record.files).filter(k=>k.startsWith('data/'))) {
    add(name,fs.readFileSync(path.join(cache(pin),name)));
  }
  const snapshot=fields=>{
    add('releases/'+release+'.json',JSON.stringify({...record,...fields}));
    return run(['commit-tree',run(['write-tree']),'-m','Local offline reader test']);
  };
  const inspect=(commit,folder,previous)=>inspectCommit(dir,fake,commit,path.join(root,folder),release,previous);
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
  const packageHash=files=>digest('{'+Object.keys(files).sort().map(k=>JSON.stringify(k)+': '+JSON.stringify(files[k])).join(', ')+'}');
  // Only the scratch repository receives these synthetic receipts. All three readers
  // must recognize the locked historical publications, but only for the genuine project.
  for (const [version,spec] of [['v1.2',rules],['v1.3',research],['v1.5',collaborative]]) {
    const schema='schema/'+version+'/bundle.schema.json';
    const files={...record.files,[schema]:spec.schemaHash};
    delete files['schema/v1/bundle.schema.json'];
    if (version==='v1.5') {
      for (const name of Object.keys(files)) if (!name.startsWith('data/') && name!==schema) delete files[name];
    }
    const mixed={files,project:pin.project,contract:spec.version,package_sha256:packageHash(files)};
    const inspectMixed=(fields,where)=>inspectCommit(dir,pin.project,snapshot(fields),path.join(root,where+version),release);
    if (version==='v1.5') {
      assert.throws(()=>inspectMixed(mixed,'no-approval-date'),/공개 승인일/);
      mixed.approved_on=record.date;
    }
    assert.throws(()=>inspectMixed(mixed,'no-schema'),/스키마/);
    add(schema,fs.readFileSync(new URL('./lib/translation-v1/'+version+'/bundle.schema.json',import.meta.url)));
    const accepted=inspectMixed(mixed,'compatible');
    assert.equal(checkRelease(path.join(root,'compatible'+version),accepted.lock).contractVersion,spec.version);
    const unknown=version==='v1.5'?'1.5.0-rc.1':spec.version.split('-')[0];
    assert.throws(()=>inspectMixed({...mixed,contract:unknown},'unknown'),/지원하지 않는/);
    assert.throws(()=>inspect(snapshot({...mixed,project:fake}),'wrong-repo'+version),/저장소 확인/);
  }
  // A copy under another project cannot inherit the first ten manifests' exception.
  assert.throws(()=>inspect(snapshot({}),'pair-only'),/D3 완료/);
  // Synthetic D3 with unchanged text tests the receipt and date gate only.
  const catalog=structuredClone(library.catalog);
  const addData=(name,bytes)=>{
    add('data/'+name,bytes);
    record.files['data/'+name]=digest(bytes);
    catalog.files[name]={sha256:digest(bytes),bytes:bytes.length};
  };
  const human='C01/D3/p001';
  for(const unit of library.units) {
    const source=library.get(unit,review).manifest;
    const citation=source.citation.replace('/D2/','/D3/');
    const manifest={...source,stage:'D3',label:'인간 1차 전편 감수',parent:source.stamp,
      stamp:digest('fixture:'+unit),citation,files:{}};
    for(const filename of Object.keys(source.files)) {
      const bytes=filename==='changes.jsonl' ? Buffer.alloc(0)
        : fs.readFileSync(path.join(cache(pin),'data',source.citation,filename));
      addData(citation+'/'+filename,bytes);
      manifest.files[filename]=digest(bytes);
    }
    addData(citation+'/manifest.json',Buffer.from(JSON.stringify(manifest)));
    catalog.units[unit].versions[human]=citation;
    catalog.units[unit].default=human;
  }
  const data=Buffer.from(JSON.stringify(catalog));
  add('data/catalog.json',data);
  record.files['data/catalog.json']=record.catalog_sha256=digest(data);
  record.versions=[draft,review,human];
  record.default=human;
  record.package_sha256=packageHash(record.files);
  const commit=snapshot({});
  run(['update-ref','refs/heads/main',commit]);
  run(['symbolic-ref','HEAD','refs/heads/main']);
  registrationTest(root,dir,commit,release,env);
  const report=inspect(commit,'verified');
  assert.equal(report.lock.commit,commit);
  assert.equal(report.added.length,library.units.length*3);
  const second=checkRelease(path.join(root,'verified'),report.lock);
  assert.deepEqual(inspect(commit,'upgrade',library).added,library.units.map(unit=>({unit,key:human})));
  const [a,b]=registry([make('second',2,report.lock),make('jungto-front',1,pin)]);
  const docs=projectDocuments([{...a,library:second},{...b,library}]);
  assert.ok(docs.filter(d=>d.projectId==='second').every(d=>Object.values(d.editionMeta).every(m=>!m.pilot)));
  assert.ok(docs.filter(d=>d.projectId==='jungto-front').every(d=>d.pilot && d.rule==='0.5'));
  const ordered=[...library.units].sort((a,b)=>Number(a)-Number(b));
  assert.deepEqual(docs.map(x=>x.unit),[...ordered,...ordered]);
  assert.equal(docs[0].projectId,'jungto-front');
  assert.equal(new Set(docs.map(x=>x.url)).size,docs.length);
  assert.deepEqual(identity('jungto-front','02'),{id:'text-d1797f100a278f',url:'/text/read/d1797f100a278f/'});
  assert.equal(docs.find(x=>x.projectId==='second' && x.unit==='02').id,identity('second','02').id);
  const perUnit=Object.fromEntries(library.units.map(u=>[u,human]));
  inspect(snapshot({default:perUnit}),'unit-defaults');
  for (const [name,value] of Object.entries({missing:null,wrong:draft,partial:{'01':review},mismatch:{...perUnit,'01':draft}})) {
    assert.throws(()=>inspect(snapshot({default:value}),name),/호환 키/);
  }
  assert.throws(()=>inspect(snapshot({status:'candidate'}),'unsigned'),/승인 확인서/);
  assert.throws(()=>inspect(snapshot({rehearsal:true}),'mock'),/승인 확인서/);
  assert.throws(()=>inspect(snapshot({package_sha256:'0'.repeat(64)}),'bad-package'),/묶음 해시/);
  const name=Object.keys(record.files).find(f=>f.endsWith('/translation.jsonl'));
  add(name,'corrupt');
  assert.throws(()=>inspect(snapshot({}),'corrupt'),/파일 크기·해시/);
});

test('registration requires a real public work, unique project, repository, order, document ID and URL',()=>{
  assert.match(requireWork(workId),/^\/text\/library\//);
  assert.throws(()=>requireWork('text-00000000000000'),/index.md/);
  const row=make('jungto-front',1,pin), other=make('second',2,{...pin,project:fake});
  assert.ok(!Object.hasOwn(current,'readingPolicy'));
  assert.throws(()=>registry([{...row,readingPolicy:'catalog'}]),/열람판 정책/);
  for (const change of [{id:row.id},{order:1},{lock:pin},{order:0},{id:'../second'},{lock:{...pin,project:'owner/../other'}}]) {
    assert.throws(()=>registry([row,{...other,...change}]));
  }
  for(const value of Object.values(identity('jungto-front','02'))) {
    assert.throws(()=>projectDocuments([current],new Set([value])),/중복/);
  }
  assert.throws(()=>checkRelease(cache(pin),{...pin,receipt_sha256:'0'.repeat(64)}),/확인서 해시/);
});

test('upgrades preserve all fixed editions and comparison refuses different sources or roles',()=>{
  const at=library.get('02',draft);
  const other=library.get('02',review);
  assert.ok(canCompare(at,other));
  assert.ok(!canCompare(at,library.get('03',review)));
  assert.ok(!canCompare(at,{...other,manifest:{...other.manifest,source:'B-002'}}));
  assert.ok(!canCompare(at,{...other,body:other.body.slice(1)}));
  assert.ok(!canCompare(at,{...other,body:other.body.map((r,i)=>i?r:{...r,role:'other'})}));
  assert.throws(()=>changes(library,{...library,units:['02']}),/편 누락/);
  const catalog=structuredClone(library.catalog);
  catalog.files[at.manifest.citation+'/translation.jsonl'].sha256='0'.repeat(64);
  assert.throws(()=>changes(library,{...library,catalog}),/고정판 변경/);
  delete catalog.units['02'].versions[draft];
  assert.throws(()=>changes(library,{...library,catalog}),/판 누락/);
});

test('first publication requires D1–D3 for each unit and cycle on one date',()=>{
  const record=structuredClone(library.catalog.units['02']);
  const lib={catalog:{...library.catalog,units:{'02':record}},get:(_unit,key)=>({
    manifest:{date:key.includes('/D3/')?'2026-12-15':'2026-12-13'},
  })};
  const verify=()=>verifyFirstPublication(lib,pin.project,'02');
  verify();
  record.versions['C01/D2/p002']='correction';
  assert.throws(verify,/D3 완료/);
  record.versions['C01/D3/p001']='later human review';
  verify();
  record.versions['C02/D1/p001']='second cycle';
  record.versions['C02/D2/p001']='second cycle';
  assert.throws(verify,/D3 완료/);
  record.versions['C02/D3/p001']='second cycle';
  assert.throws(verify,/D3 완료/);
  lib.get=()=>({manifest:{date:'2026-12-15'}});
  verify();
});

test('latest edition uses cycle, stage, correction in that order independently of the catalog default',()=>{
  const ordered=[draft,'C01/D1/p010',review,'C01/D5/p001','C01/R1/p001','C02/D1/p001','C02/D2/p001','C02/D2/p002'];
  const versions={};
  const lib={catalog:{units:{'02':{default:draft,versions}}}};
  for(const k of ordered) {
    versions[k]=k;
    assert.equal(latestEdition(lib,'02'),k);
  }
  versions['C01/D5/p003']='correction';
  assert.equal(latestEdition(lib,'02'),ordered.at(-1));
  versions['C02/D6/p001']='invalid';
  assert.throws(()=>latestEdition(lib,'02'),/판 번호/);
});

test('published FRONT supplement: ordered groups, unit scope and released stages',()=>{
  const table=current.abbreviations;
  assert.equal(current.abbreviationPin.commit,'030f2c369a867a7920cc496aca3799494b821c61');
  assert.equal(table.revision,3);
  const stages=table.groups.find(g=>g.id==='stage').entries;
  for (const [code,label] of [['D1','AI 초역'],['D2','동일 계열 AI 학술감수본'],['D3','인간 1차 전편 감수'],['D4','AI 협업감수'],['D5','인간 2차 전편 감수']]) {
    const stage=stages.find(e=>e.code===code);
    assert.equal(stage.label,label);
    assert.match(stage.description,/인간 감수자/);
  }
  const all=table.groups.flatMap(g=>g.entries);
  assert.equal(table.groups.length,7);
  assert.equal(all.length,35);
  assert.deepEqual(library.units.map(u=>all.filter(e=>e.units.includes(u)).length),[25,32,29,30,31]);
  for (const [i,u] of library.units.entries()) {
    const groups=abbreviationsForUnit(table,library,u);
    assert.equal(groups.find(g=>g.id==='stage').entries.find(e=>e.code==='D2').label,'AI-검토본');
    assert.equal(readerDocument(library,u,review,null).label,'검토본');
    const codes=groups.flatMap(g=>g.entries.map(e=>e.code));
    assert.equal(codes.length,[21,28,25,26,27][i]);
    assert.deepEqual(groups.find(g=>g.id==='stage').entries.map(e=>e.code),['D0','D1','D2']);
    for (const c of ['B','A','C']) assert.equal(codes.filter(code=>code===c).length,1);
    assert.equal(codes.includes('∅'),u==='02');
    assert.equal(codes.includes('〈 〉'),u==='05');
    assert.equal(codes.includes('P'),['02','04'].includes(u));
  }
});

test('supplements are optional but fail closed on invalid pins, schema, scope, evidence or witnesses',()=>{
  const row=make('jungto-front',1,pin);
  assert.equal(registry([row])[0].abbreviationPin,undefined);
  assert.deepEqual(abbreviationsForUnit(undefined,library,'01'),[]);
  for (const name of [null,'../front.lock.json','https://example.invalid/x.lock.json','front.lock.json']) {
    assert.throws(()=>registry([{...row,abbreviationsLock:name}]),/jungto-front/);
  }
  const {abbreviationPin:lock,abbreviations:table}=current;
  if (!lock) return;
  const schema=JSON.parse(fs.readFileSync(path.join(abbreviationsCache(lock),path.basename(lock.schema_path))));
  for (const field of Object.keys(lock.target)) {
    const target={...lock.target,[field]:field==='project'?fake:field==='release'?'other':'0'.repeat(lock.target[field].length)};
    assert.throws(()=>checkAbbreviationsLock({...lock,target},pin));
    assert.throws(()=>validateTable({...table,target},schema,pin,library));
  }
  for (const field of ['sha256','schema_sha256']) {
    assert.throws(()=>loadAbbreviations({...lock,[field]:'0'.repeat(64)},pin,library),/SHA-256/);
  }
  for (const field of ['path','schema_path']) assert.throws(()=>checkAbbreviationsLock({...lock,[field]:'../bad.json'},pin));
  for (const invalid of [{}, {...schema,$ref:'https://example.invalid/schema.json'}, {...schema,type:'array'}]) {
    assert.throws(()=>validateTable(table,invalid,pin,library));
  }
  for (const mutate of [
    t=>t.groups.push(t.groups[0]),
    t=>t.groups[1].entries[0].id=t.groups[0].entries[0].id,
    t=>t.groups[0].entries[1].code=t.groups[0].entries[0].code,
    t=>t.groups[0].entries[0].units=['99'],
    t=>t.groups[0].entries[0].source='data/missing.json',
    t=>t.groups[0].entries[0].source='docs/../bad.md',
    t=>t.groups.find(g=>g.id==='witness').entries[0].label='wrong',
    t=>t.groups.find(g=>g.id==='stage').entries=t.groups.find(g=>g.id==='stage').entries.filter(e=>e.code!=='D0'),
    t=>delete t.groups[0].entries[0].example,
  ]) {
    const bad=structuredClone(table);
    mutate(bad);
    assert.throws(()=>validateTable(bad,schema,pin,library));
  }
});

test('a failed cache installation preserves the previous verified copy',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'biwoom-rollback-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const old=path.join(dir,'cache'), candidate=path.join(dir,'candidate');
  for (const name of [old,candidate]) {fs.mkdirSync(name); fs.writeFileSync(path.join(name,'id'),name);}
  assert.throws(()=>replaceVerified(candidate,old,()=>{throw new Error('reject');}),/reject/);
  assert.equal(fs.readFileSync(path.join(old,'id'),'utf8'),old);
});

test('fixed links and historical collections stay separate from the latest research edition',()=>{
  const versions={[draft]:{},[review]:{}};
  const record={versions,default:review};
  const lib={...library,units:['01','02'],catalog:{...library.catalog,units:{'01':library.catalog.units['01'],'02':record}},
    get(unit,key) {
      if (unit==='01') return library.get(unit,key);
      assert.ok(Object.hasOwn(versions,key));
      const base=library.get(unit,key===draft?draft:review);
      const [cycle,stage,number]=key.split('/');
      return {...base,key,manifest:{...base.manifest,cycle,stage,number,stamp:key,date:key}};
    }};
  function verify(preferred,latest) {
    assert.equal(readingEdition(lib,'02'),latest);
    assert.equal(latestEdition(lib,'02'),latest);
    assert.equal(readerDocument(lib,'02',undefined,null).key,latest);
    assert.equal(editionSelection(lib,'02',preferred).selectedKey,preferred);
    assert.equal(readingEdition({...lib,catalog:{...lib.catalog,as_of:'2026-12-13'}},'02'),preferred);
    const docs=projectDocuments([{...current,library:lib}]);
    assert.deepEqual(docs.map(d=>d.latestEdition),[review,latest]);
    assert.ok(docs.every(d=>!Object.hasOwn(d,'defaultEdition')));
    assert.equal(docs[1].date,latest);
    for (const explicit of [undefined,...Object.keys(versions)]) {
      const {selectedKey,editions}=editionSelection(lib,'02',explicit);
      assert.equal(selectedKey,explicit??latest);
      assert.equal(readerDocument(lib,'02',explicit,null).key,selectedKey);
      for(const [flag,k] of Object.entries({latest,current:selectedKey})) {
        assert.deepEqual(editions.filter(e=>e[flag]).map(e=>e.key),[k]);
      }
    }
  }
  verify(review,review);
  for (const d of [3,4,5]) {const key='C01/D'+d+'/p001'; versions[key]={}; verify(review,key);}
  record.default='C01/R1/p001';
  versions[record.default]={};
  verify(record.default,record.default);
  versions['C02/D1/p001']={};
  versions['C02/D2/p001']={};
  verify('C01/R1/p001','C02/D2/p001');
  for (const key of ['C02/R2/p001','C02/R2/p002']) {
    versions[key]={};
    verify(record.default,key);
    record.default=key;
    verify(key,key);
  }
  if (current.abbreviations) {
    const stages=abbreviationsForUnit(current.abbreviations,lib,'02').find(g=>g.id==='stage').entries;
    assert.equal(stages.filter(e=>e.code==='R').length,1);
  }
  assert.throws(()=>editionSelection(lib,'02','C01/D5/p099'),/판 없음/);
  for (const value of [undefined,'C02/R2/p099']) {
    record.default=value;
    assert.throws(()=>editionSelection(lib,'02'),/호환 키/);
  }
});

test('retrospective disclosures match exactly ten original manifests and the cited public plan',()=>{
  const ref=current.modelReference;
  assert.equal(ref.entries.length,10);
  for (const unit of ['01','02','03','04','05']) for (const key of [draft,review]) {
    const [info]=editionModels(current,unit,key);
    assert.equal(info.origin,'plan');
    assert.equal(info.role,key===draft?'초역':'재검토');
    assert.equal(info.model,unit==='01'?'GPT-6.2 Astra Extra High':'GPT-6.3 Astra Extra High');
    assert.equal(info.detail,'작업일 2026-12-'+(unit==='01'?'11':'12')+' · 연구책임자 사후 확인 2026-12-14');
    assert.equal(info.href,'https://github.com/biwoom/jungto-studies/blob/'+ref.commit+'/docs/학술역경_기획안_v0.6.md#model-history');
  }
  assert.deepEqual(editionModels({...current,modelReference:undefined},'02',draft),[]);
  const first=ref.entries[0];
  for(const entries of [ref.entries.slice(1),[...ref.entries,first],
    [{...first,manifest:'0'.repeat(64)},...ref.entries.slice(1)]]) {
    assert.throws(()=>verifyReference(pin,library,{...ref,entries}));
  }
  const row={...make(current.id,1,pin),modelReference:{file:'front-models.lock.json',sha256:'0'.repeat(64)}};
  assert.throws(()=>registry([row]),/모델 근거 해시/);
});

test('public runs take precedence only on their own edition, simulated and unknown names stay hidden',()=>{
  const raw=library.get('01',draft);
  const run=(stage,model='모델 가')=>({stage,family:'계열 가',version:'미확인',model,time:'작업일 미확인',prompt_version:'1'});
  const read=(stage,runs,mode='candidate',num='p001')=>{
    const key='C01/'+stage+'/'+num;
    const manifest={...raw.manifest,stage,mode,citation:'FRONT/01/cycles/'+key};
    return editionModels({...current,library:{...library,get:()=>({manifest,runs})}},'01',key);
  };
  const [actual]=read('D1',[run('D1')]);
  assert.equal(actual.origin,'runs');
  assert.equal(actual.model,'모델 가');
  assert.equal(actual.href,'https://github.com/'+pin.project+'/blob/'+pin.commit+'/data/FRONT/01/cycles/C01/D1/p001/runs.jsonl');
  assert.deepEqual(read('D1',[],'candidate','p002'),[]);
  assert.deepEqual(read('D1',[run('D1','미확인')]),[]);
  assert.deepEqual(read('D1',[run('D1')],'simulation'),[]);
  for (const stage of ['D3','D4','D5','R1']) assert.deepEqual(read(stage,[]),[]);
  assert.deepEqual(read('D4',[run('A'),run('B'),run('D4')]).map(v=>v.role),
    ['A 독립 검토','B 근거 검토','C 협의 주모델']);
  assert.throws(()=>read('D1',[run('D2')]),/단계 불일치/);
  for (const value of ['TEST01','<span>','/Users/private/','모의 실행'])
    assert.throws(()=>read('D1',[run('D1',value)]),/표시값/);
});


test('official stage names and edition titles are separate from the original pilot manifest',async()=>{
  const {stageNames,editionTitle}=await import('./lib/translation-v1/stage-terms.mjs');
  assert.deepEqual(Object.keys(stageNames).sort(),['D0','D1','D2','D3','D4','D5','R']);
  assert.deepEqual(['D0','D1','D2','D3','D4','D5','R1','R12'].map(editionTitle),
    ['원문','초역본','검토본','검토본 · 교차감수 이력','전편 대조 · 윤문 전','감수본','공개본','공개본']);
  const m=library.get(library.units[0],review).manifest;
  const original=structuredClone(m);
  assert.equal(readerDocument(library,library.units[0],review,null).label,editionTitle('D2'));
  assert.deepEqual(m,original);
});
