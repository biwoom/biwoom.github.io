import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {cache} from './lib/translation-v1/front-release.mjs';
import {registry,projectDocuments,readerDocument,changes} from './lib/translation-v1/projects.mjs';
import {openWork,extractWork} from './lib/translation-v1/collection.mjs';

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
  const {pin,id,part,order,workId:frontId}=registry().find(p=>p.id==='jungto-front');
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
  const before=read(fixture()).library;
  const next=read(fixture(['C01/D4/p001','C01/R1/p001'])).library;
  assert.deepEqual(changes(before,next),[{unit:'001',key:'C01/R1/p001'}]);
  assert.equal(readerDocument(next,'001').key,'C01/R1/p001');
  assert.throws(()=>changes(before,read(fixture(undefined,'다른 문장')).library),/변경/);
  assert.throws(()=>changes(before,read(fixture(['C01/R1/p001'])).library),/누락/);
});
test('only the exact registered SL13 pilot passes, including its notes',()=>{
  const {pin,workId}=registry().find(p=>p.id==='samnon-sl13');
  const load=name=>fs.readFileSync(path.join(cache(pin),name));
  const {library,lock}=openWork(load,pin.project,pin.commit,pin.work,workId);
  assert.deepEqual(lock,pin);
  const pilot=readerDocument(library,'001','C01/D2/p001',null);
  assert.equal(pilot.paragraphs.length,8);
  assert.deepEqual(pilot.paragraphs.flatMap(p=>p.notes.map(n=>n.kind)).sort(),['교감주','역주','역주','역주','원서주']);
  assert.match(pilot.warning,/시범판.*인간 전편 감수 전/);
  assert.throws(()=>read(fixture(['C01/D2/p001'])),/미승인 D2/);
});
