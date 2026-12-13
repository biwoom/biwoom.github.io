// Offline. Only the already verified public snapshot is copied into a disposable Git object database.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inspectCommit,requireWork } from './lib/translation-v1/cli.mjs';
import { cache, checkRelease } from './lib/translation-v1/front-release.mjs';
import { canCompare } from './lib/translation-v1/editions.mjs';
import { changes, registry, loadProjects, identity, projectDocuments, latestEdition, editionKeys } from './lib/translation-v1/projects.mjs';

const current=loadProjects().find(p=>p.id==='jungto-front');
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
  const commit=snapshot({});
  run(['update-ref','refs/heads/main',commit]);
  run(['symbolic-ref','HEAD','refs/heads/main']);
  registrationTest(root,dir,commit,release,env);
  const report=inspect(commit,'verified');
  assert.equal(report.lock.commit,commit);
  assert.equal(report.added.length,library.units.reduce((n,u)=>n+editionKeys(library,u).length,0));
  const second=checkRelease(path.join(root,'verified'),report.lock);
  assert.deepEqual(inspect(commit,'upgrade',library).added,[]);
  const [a,b]=registry([make('second',2,report.lock),make('jungto-front',1,pin)]);
  const docs=projectDocuments([{...a,library:second},{...b,library}]);
  const ordered=[...library.units].sort((a,b)=>Number(a)-Number(b));
  assert.deepEqual(docs.map(x=>x.unit),[...ordered,...ordered]);
  assert.equal(docs[0].projectId,'jungto-front');
  assert.equal(new Set(docs.map(x=>x.url)).size,docs.length);
  assert.deepEqual(identity('jungto-front','02'),{id:'text-d1797f100a278f',url:'/text/read/d1797f100a278f/'});
  assert.equal(docs.find(x=>x.projectId==='second' && x.unit==='02').id,identity('second','02').id);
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

test('latest edition uses cycle, stage, correction in that order even with a stale catalog default',()=>{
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
