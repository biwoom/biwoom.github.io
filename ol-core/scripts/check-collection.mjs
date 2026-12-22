import frontFixture from './fixtures/legacy-front.json' with {type:'json'};
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {cache} from './lib/translation-v1/front-release.mjs';
import {readerEditionKeys,comparisonKeys,registry,loadProjects,projectDocuments,readerDocument,changes,standardFiles,editionModels} from './lib/translation-v1/projects.mjs';
import {openWork,extractWork} from './lib/translation-v1/collection.mjs';
import retired from './fixtures/sl13-archive.json' with {type:'json'};

const project='biwoom/samnom-studies',contract='3.1.0';
const workId={SL13:'text-2232d4ff6b88a8',SL02:'text-cf06bceeef0f8e'};
const hash=s=>createHash('sha256').update(s).digest('hex');
const commit='a'.repeat(40);
function fixture(keys=['C01/D4/p001'],ko='첫 문장') {
  const files=new Map(),root={contract,repository:project,works:{}};
  const save=(name,data)=>{
    const bytes=Buffer.from(JSON.stringify(data));
    files.set(name,bytes);
    return hash(bytes);
  };
  for(const [work,id] of Object.entries(workId)) {
    const base='works/'+work+'/', title=work+' 문헌', date='2026-12-16';
    const release=work+'-001-'+keys.at(-1).replaceAll('/','-');
    root.works[work]={title,workId:id,release};
    const editions={};
    for(const key of keys) {
      const row={id:work+'-001-S001',role:'body',heading:'제목',ko,notes:[],locator:'T45n1852:0001a01-0001a02'};
      const rel='data/001/'+key+'/edition.json';
      editions[rel]=save(base+rel,{contract,work,unit:'001',title,key,closed:date,date,source:'T45n1852',rows:[row]});
      const models=['D1','D2'].map(role=>({role,model:'연구 모델',version:'1',day:date,
        origin:'receipt',scope:role==='D2'?'D2-read':role}));
      save(base+rel.replace('edition.json','checks.json'),{schema:'biwoom.review/1',repository:project,
        work,unit:'001',key,source_sha256:editions[rel],models});
    }
    const catalog=save(base+'catalog.json',{contract,work,title,workId:id,author:'지은이',editions});
    save(base+'releases/'+release+'.json',{contract,repository:project,work,release,status:'approved',date,catalog});
  }
  save('catalog.json',root);
  return files;
}
const read=(files,work='SL13',id=workId[work])=>openWork(name=>files.get(name),project,commit,work,id);
test('one Git commit, two separate works and stable site addresses',t=>{
  const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'samnom-')));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:dir}).toString().trim();
  git('init','-q');
  for(const [name,data] of fixture()) {
    const file=path.join(dir,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,data);
  }
  git('add','catalog.json','works');
  git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','Two works');
  const sha=git('rev-parse','HEAD');
  const rows=Object.entries(workId).map(([work,id])=>{
    const folder=path.join(dir,'snapshot',work);
    const {lock,library}=extractWork(path.join(dir,'.git'),project,sha,folder,work,id);
    assert.deepEqual(fs.readdirSync(path.join(folder,'works')),[work]);
    assert.equal(readerDocument(library,'001').paragraphs[0].id,work+'-001-S001');
    return {id:'samnon-'+work.toLowerCase(),workId:id,order:2,part:'신역',lock,library};
  });
  const projects=registry(rows).map((p,i)=>({...p,library:rows[i].library}));
  assert.deepEqual(projectDocuments(projects).map(d=>d.url).sort(),['/text/read/4156ea33fabeff/','/text/read/71f95d9ec38d65/']);
  assert.throws(()=>registry([...rows,{...rows[0],id:'again',order:3}]),/중복 발행/);
  assert.throws(()=>read(fixture(),'SL02',workId.SL13),/문헌 ID/);
  const files=fixture();
  files.set('works/SL02/catalog.json',Buffer.from('bad'));
  assert.doesNotThrow(()=>read(files));
  assert.throws(()=>read(files,'SL02'));

  // Use only the local Git fixture with a disposable copy of the registration list.
  const site=path.join(dir,'site'), scripts='ol-core/scripts/lib';
  fs.cpSync(scripts,path.join(site,scripts),{recursive:true});
  for(const name of ['site-config.mjs','content-registry.json','package.json']) fs.copyFileSync(name,path.join(site,name));
  for(const name of ['node_modules','content']) fs.symlinkSync(path.resolve(name),path.join(site,name),'dir');
  const tv=path.join(site,scripts,'translation-v1'), saved=path.join(tv,'projects.json');
  const {pin,id,part,order,workId:frontId}=registry(frontFixture)[0];
  fs.writeFileSync(saved,JSON.stringify([{id,part,order,workId:frontId,lock:pin}]));
  fs.cpSync(cache(pin),path.join(site,path.relative(process.cwd(),cache(pin))),{recursive:true});
  const run=(...args)=>JSON.parse(execFileSync(process.execPath,[path.join(tv,'cli.mjs'),...args],{
    cwd:site,stdio:['ignore','pipe','pipe'],env:{...process.env,GIT_ALLOW_PROTOCOL:'file',GIT_CONFIG_COUNT:'1',
      GIT_CONFIG_KEY_0:'url.'+dir+'.insteadOf',GIT_CONFIG_VALUE_0:'https://github.com/'+project+'.git'},
  }));
  for(const row of rows) {
    const work=row.lock.work;
    assert.deepEqual(run('inspect-work',project,work,row.workId,sha).lock,row.lock);
    assert.deepEqual(run('register-work',row.id,project,work,sha,row.workId,'2','신역').lock,row.lock);
  }
  const pins=fs.readFileSync(saved,'utf8');
  fs.renameSync(path.join(site,'.astro','translation-v1',project),path.join(dir,'old-cache'));
  assert.deepEqual(run('ensure').map(p=>p.id),['jungto-front','samnon-sl13','samnon-sl02']);
  assert.throws(()=>run('upgrade-work','samnon-sl13',project,'SL02',sha),/문헌 코드 변경/);
  assert.equal(fs.readFileSync(saved,'utf8'),pins);
  for(const [name,data] of fixture(['C01/D4/p001','C01/R1/p001'])) {
    const file=path.join(dir,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,data);
  }
  git('add','catalog.json','works');
  git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','Update both works');
  const updated=git('rev-parse','HEAD');
  assert.deepEqual(run('upgrade-work','samnon-sl02',project,'SL02',updated).added,[{unit:'001',key:'C01/R1/p001'}]);
  assert.deepEqual(run('check').slice(1).map(p=>[p.commit,p.units[0].latest]),[[sha,'C01/D4/p001'],[updated,'C01/R1/p001']]);
});
test('reject unapproved stages, changed bytes and altered historical editions',()=>{
  for(const stage of ['D1','D2','D3','D5','R2']) assert.throws(()=>read(fixture(['C01/'+stage+'/p001'])));
  const files=fixture();
  files.set('works/SL13/data/001/C01/D4/p001/edition.json',Buffer.from('{}'));
  assert.throws(()=>read(files),/해시/);
  const review='works/SL13/data/001/C01/D4/p001/checks.json';
  for(const corrupt of [d=>d.models.pop(),d=>d.models[0].thread='private',d=>d.models[1].scope='D2',
      d=>d.models[0].model='미상',d=>d.models[0].day='2026-12-17',d=>d.source_sha256='0'.repeat(64)]) {
    const files=fixture(), d=JSON.parse(files.get(review));
    corrupt(d); files.set(review,Buffer.from(JSON.stringify(d)));
    assert.throws(()=>read(files));
  }
  const before=read(fixture()).library;
  const altered=fixture(), d=JSON.parse(altered.get(review));
  d.models[0].model='다른 모델';
  altered.set(review,Buffer.from(JSON.stringify(d)));
  assert.throws(()=>changes(before,read(altered).library),/고정판 변경/);
  const next=read(fixture(['C01/D4/p001','C01/R1/p001'])).library;
  assert.deepEqual(changes(before,next),[{unit:'001',key:'C01/R1/p001'}]);
  assert.equal(readerDocument(next,'001').key,'C01/R1/p001');
  const p={id:'samnon-sl13',workId:workId.SL13,library:next,pin:{work:'SL13',project}};
  const standard=standardFiles(p);
  assert.deepEqual(standard,standardFiles(p));
  assert.equal(standard.size,7);
  for(const stage of ['D4','R1']) {
    const name='001/C01/'+stage+'/p001/';
    assert.deepEqual([...standard.keys()].filter(s=>s.startsWith(name)).map(s=>s.slice(name.length)).sort(),
      ['checks.json','edition.json','manifest.json']);
    assert.deepEqual(JSON.parse(standard.get(name+'checks.json')).models.map(m=>m.role),['D1','D2']);
  }
  assert.throws(()=>changes(before,read(fixture(undefined,'다른 문장')).library),/변경/);
  assert.throws(()=>changes(before,read(fixture(['C01/R1/p001'])).library),/누락/);
});
// A fresh checkout must neither fetch nor publish the withdrawn project.
const [historical]=registry(retired);
const localPilot=fs.existsSync(cache(historical.legacy.pin));
const localV4=localPilot && fs.existsSync(path.join('.astro/translation-v1/v4',project,'SL13',historical.pin.commit)) &&
  fs.existsSync(path.join('.astro/translation-v1/previous-editions',project,'SL13',historical.previousEditions.commit));
test('SL13 stays out of the public registry and unapproved pilot editions are rejected',()=>{
  assert.ok(!registry().some(p=>p.id===historical.id || p.pin.work==='SL13'));
  for (const key of ['C01/D2/p001','C01/D2/p002','C01/D2/p003']) {
    assert.throws(()=>read(fixture([key])),/미승인 D2/);
  }
});
test('preserve the first SL13 pilot in the local archive',{skip:!localPilot},()=>{
  const current=historical;
  const {pin,workId}=current.legacy??current;
  const load=name=>fs.readFileSync(path.join(cache(pin),name));
  const {library,lock}=openWork(load,pin.project,pin.commit,pin.work,workId);
  assert.deepEqual(lock,pin);
  const pilot=readerDocument(library,'001','C01/D2/p001',null);
  const models=editionModels({id:'samnon-sl13',pin,library},'001','C01/D2/p001');
  assert.deepEqual(models.map(({role,model})=>[role,model]),[['초역','GPT-6.3 Astra Ultra'],['재검토','GPT-6.3 Astra Ultra']]);
  assert.match(models[1].detail,/독립 선독/);
  assert.equal(pilot.paragraphs.length,8);
  assert.deepEqual(pilot.paragraphs.flatMap(p=>p.notes.map(n=>n.kind)).sort(),['교감주','역주','역주','역주','원서주']);
  assert.match(pilot.warning,/시범판.*인간 전편 감수 전/);
  const revised=readerDocument(library,'001','C01/D2/p002',null);
  if(pin.release==='SL13-001-C01-D2-p002') {
    assert.equal(readerDocument(library,'001',undefined,null).key,revised.key);
  }
  assert.match(revised.warning,/수정 시범판.*인간 전편 감수 전/);
  assert.doesNotMatch(revised.warning,/사의.*검토 중/);
  assert.equal(revised.paragraphs.length,8);
  const notes=revised.paragraphs.flatMap(p=>p.notes);
  assert.equal(notes.length,14);
  assert.equal(notes.filter(n=>n.kind==='역주').length,12);
  assert.deepEqual(notes.slice(-2).map(n=>n.id),['SL13-001-S008-N01','SL13-001-S008-N01-E01']);
  for(const file of ['checks.json','edition.json']) {
    const corrupt=name=>name.endsWith('/p002/'+file)?Buffer.concat([load(name),Buffer.from(' ')]):load(name);
    assert.throws(()=>openWork(corrupt,pin.project,pin.commit,pin.work,workId),/시범판 모델 근거|판 해시/);
  }
});

test('the local SL13 archive preserves the two pilots and research editions',{skip:!localV4},()=>{
  const [project]=loadProjects('check',retired);
  const {library}=project;
  const unit='001';
  const first=library.get(unit,'C01/D1/p001'), latest=library.get(unit,'C01/D2/p003');
  for(const [edition,models,notes] of [[first,1,1],[latest,2,14]]) {
    assert.deepEqual(edition.v4.tags,['연구본']);
    assert.equal(edition.checks.humanFinal,false);
    assert.equal(editionModels(project,unit,edition.key).length,models);
    assert.equal(edition.notes.length,notes);
    assert.equal(edition.source.length,8);
    assert.ok(edition.source.every(p=>!p.original));
    assert.deepEqual(edition.source,first.source);
  }
  const revised=library.get(unit,'C01/D2/p002');
  assert.match(revised.manifest.warning,/수정 시범판/);
  assert.match(library.get(unit,'C01/D2/p001').manifest.warning,/시범판/);
  assert.deepEqual(latest.notes.map(n=>n.body),revised.notes.map(n=>n.body));
  if(project.pin.release==='SL13-001-C01-D2-p003') {
    assert.equal(library.get(unit).key,latest.key);
    const doc=projectDocuments([project])[0];
    assert.deepEqual(doc.readerEditions,[first.key,latest.key]);
    assert.deepEqual(doc.archive.map(r=>r.key),['C01/D2/p002','C01/D2/p001']);
    const root='https://github.com/biwoom/samnom-studies/blob/';
    for(const {key,href,latest:current,reading,download} of doc.archive) {
      const commit=key.endsWith('p001')?'92c70b7e48263a9911fc95bb12d560db264db090':'dd5efc57b296c22ecd71b4885a9069a0e8a55526';
      assert.equal(href,root+library.legacy.pin.commit+'/works/SL13/data/001/'+key+'/edition.json');
      assert.equal(reading,root+commit+'/works/SL13/README.md');
      assert.equal(current,latest.key);
      assert.equal(download,true);
    }
    assert.deepEqual(comparisonKeys(library,unit,latest.key),[first.key]);
    assert.deepEqual(comparisonKeys(library,unit,first.key),[latest.key]);
    const changed=structuredClone(first);
    changed.page.paragraphs[0].locator.label+='-changed';
    const lib={...library,get:(u,k)=>k===first.key?changed:library.get(u,k)};
    assert.deepEqual(comparisonKeys(lib,unit,latest.key),[]);
    assert.equal(Object.keys(library.catalog.units[unit].versions).length,4);
  }
});

test('the reader selects one printing per stage, independently of input order',()=>{
  const all=['C02/D2/p001','C01/D2/p003','C02/R2/p001','C01/D1/p001','C01/R1/p004','C02/D2/p002'];
  const expected=['C01/D1/p001','C02/D2/p002','C02/R2/p001'];
  assert.deepEqual(readerEditionKeys(all),expected);
  assert.deepEqual(readerEditionKeys(all.reverse()),expected);
  assert.deepEqual(readerEditionKeys(['C02/D1/p999','C10/D1/p001','C02/D2/p1000','C02/D2/p999']),
    ['C10/D1/p001','C02/D2/p1000']);
});
