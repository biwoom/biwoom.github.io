// Generated in an isolated folder. No project registration, network requests or changes to a cache.
import frontFixture from './fixtures/legacy-front.json' with {type:'json'};
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {cache,checkRelease} from './lib/translation-v1/front-release.mjs';
import {abbreviationsForUnit,changes,comparisonKeys,editionModels,editionSelection,
  loadProjects,projectDocuments,readerDocument,standardFiles} from './lib/translation-v1/projects.mjs';
import {contract} from './lib/translation-v1/v1.5/reader.mjs';
import {checkComparison} from './lib/check-reader-comparison.mjs';

const published=loadProjects('ensure',frontFixture)[0];
const sha=value=>createHash('sha256').update(value).digest('hex');
const encode=value=>JSON.stringify(value)+'\n';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const reviewed='2026-12-13', closed='2026-12-14', approved='2026-12-15', day='2026-12-16';
const d2='C01/D2/p001', d4='C01/D4/p001', r1='C01/R1/p001', r2='C02/R2/p001';
const steps=['D3-A','D3-B','D3-C','D4-A','D4-B','D4-C','D5-A','D5-B','D5-C'];
const release='local-v15-fixture';
const hashTable=files=>sha('{'+Object.keys(files).sort().map(k=>JSON.stringify(k)+': '+JSON.stringify(files[k])).join(', ')+'}');

function fixture(t) {
  const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'jungto-v15-')));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const data=path.join(dir,'data');
  fs.cpSync(path.join(cache(published.pin),'data'),data,{recursive:true});
  fs.mkdirSync(path.join(dir,'releases'));
  const catalog=read(path.join(data,'catalog.json'));
  const file=name=>path.join(data,name);
  const write=(name,bytes)=>{
    fs.mkdirSync(path.dirname(file(name)),{recursive:true});
    fs.writeFileSync(file(name),bytes);
    catalog.files[name]={sha256:sha(bytes),bytes:Buffer.byteLength(bytes)};
    return sha(bytes);
  };
  const get=name=>read(file(name));

  // The only historical extension in this fixture is attached to the exact published D2.
  // The other units have single synthetic passages, without any unpublished manuscript.
  function add(unit,key,prior) {
    const [cycle,stage,number]=key.split('/');
    const early=stage==='D4', pilot=unit==='01';
    const work=pilot?'FRONT-01':({'06':'W001-SUL','07':'W001-SEO','08':'W001-01','09':'W001-02'})[unit];
    const root=(pilot?'FRONT':work)+'/'+unit;
    const record=catalog.units[unit]??={versions:{}};
    const base=published.library.get('01',d2);
    const parent=prior ? get(record.versions[prior]+'/manifest.json') : null;
    const citation=root+'/'+(early?'cycles/'+key:'releases/'+stage+'/'+number);
    const id=work+'-001', note=id+'-n';
    const ko=early?'마음을 한곳에 모으다.':'마음을 한곳에 모은다.';
    const assets=pilot ? base.manifest.assets : {
      source:root+'/source/B-001/p001/segments.jsonl',metadata:root+'/metadata/M001/metadata.json',
      glossary:'glossary/G002/glossary.json'
    };
    if (!pilot) {
      write(assets.source,encode({id,layer:'본문',title:'마음',address:'1.01',original:'攝心'}));
      write(assets.metadata,encode({...base.metadata,unit,title:'임시 자료 '+unit}));
      write(assets.glossary,'[]\n');
    }
    const history=pilot ? [] : [{
      id:'issue-1',segment:id,stage:'D4',note,heading_index:0,summary:'문맥과 수식 범위 확인',
      basis:'1.01',proposer:'주모델',decision:'부분수용',reason:'동사의 범위를 보존한다.',
      accepted:'대상',excluded:'정도',unresolved:'없음',alternative:'마음을 거두다',reference:'동일 구절의 다른 독법'
    }];
    if (!pilot && !early) history.push({id:'issue-2',segment:id,stage:'D5',summary:'어미를 다듬음',
      basis:'1.01',decision:'제3안 채택',reason:'읽기 쉬운 서술형',applied:ko});
    const models=[{role:'D1',model:'번역 가',version:'1'},{role:'D2',model:'재검토 가',version:'1'},
      {role:'D3-A',model:'검토 모델 가',version:'1'},{role:'D4-C',model:'주모델 나',version:'2'}];
    const headings=[{level:2,text:'마음',offset:0}];
    const point={segment:id,anchor:'마음',start:0,end:2,order:0,text_sha256:sha(ko)};
    const body={id:note,segment:id,kind:'역주',body:'다른 독법을 함께 보인다.',source:'1.01',
      author:null,status:'확인',points:[point]};
    const rows={
      'translation.jsonl':encode({id,ko,sha256:sha(ko),headings}),
      'notes.jsonl':encode(body),
      'alignments.jsonl':encode({source:[id],target:[id],relation:'일대일',reason:'동일 구절 ID'}),
    };
    let delta='';
    if (!pilot && prior===d4) {
      const old=get(parent.citation+'/translation.jsonl').ko;
      const before={body:body.body,kind:body.kind,points:[{...point,text_sha256:sha(old)}]};
      delta=encode({id,before:old,after:ko})+encode({id:note,before,after:{...before,points:[point]}});
    }
    const files={};
    for (const name of Object.keys(base.manifest.files)) {
      let bytes=pilot ? fs.readFileSync(file(base.manifest.citation+'/'+name)) : rows[name]??'';
      if (name==='checks.json') bytes=encode({...base.checks,rows:pilot?base.source.length:1,
        notes:pilot?base.notes.length:1,history,models});
      if (name==='changes.jsonl') bytes=delta;
      if (name==='README.md') bytes='검증 전용 자료\n';
      files[name]=write(citation+'/'+name,bytes);
    }
    const review={
      work,procedure:'D3-D4-D5',previous:prior??null,basis:early?'D4-C':'D5-C',
      steps:steps.slice(0,early?6:9).map(stage=>({stage,date:reviewed,sha256:sha(unit+cycle+stage)})),
      complete:true,human_confirmed:true,critical:0,unread:0,
      content:{translation:files['translation.jsonl'],notes:files['notes.jsonl'],source:catalog.files[assets.source].sha256}
    };
    const manifest={...base.manifest,unit,stage,cycle,number,rule:'0.10',mode:'candidate',date:day,closed:early?reviewed:closed,
      label:early?'인간 1차 전편 감수':'역경완료-'+stage.slice(1)+'차본',
      stamp:sha(unit+cycle+stage),parent:parent?.stamp??null,warning:early?'한국어 윤문 전':'두 차례 전편 감수와 협의 완료',
      citation,review,assets,files};
    write(citation+'/manifest.json',encode(manifest));
    record.versions[key]=citation;
    record.default=key;
  }
  add('01',r1,d2);
  add('06',d4);
  add('07',r1);
  add('08',d4);
  add('08',r1,d4);
  add('09',r1);
  add('09',r2,r1);
  function check(change=()=>{}) {
    const raw=encode(catalog);
    fs.writeFileSync(file('catalog.json'),raw);
    const files=Object.fromEntries(Object.entries(catalog.files).map(([k,v])=>['data/'+k,v.sha256]));
    files['data/catalog.json']=sha(raw);
    files['schema/v1.5/bundle.schema.json']=contract.schemaHash;
    const receipt={project:published.pin.project,release,date:day,approved_on:approved,contract:contract.version,status:'approved',
      catalog:'data/catalog.json',catalog_sha256:sha(raw),units:Object.keys(catalog.units),
      versions:[...new Set(Object.values(catalog.units).flatMap(u=>Object.keys(u.versions)))],
      default:Object.fromEntries(Object.entries(catalog.units).map(([k,v])=>[k,v.default])),terms:catalog.rights,files};
    change(receipt);
    receipt.package_sha256=hashTable(receipt.files);
    const bytes=encode(receipt);
    fs.writeFileSync(path.join(dir,'releases',release+'.json'),bytes);
    const pin={...published.pin,release,project:receipt.project,receipt_sha256:sha(bytes),catalog_sha256:sha(raw),
      package_sha256:receipt.package_sha256};
    return {pin,library:checkRelease(dir,pin)};
  }
  function reject(unit,key,mutate,pattern,name='manifest.json') {
    const citation=catalog.units[unit].versions[key];
    const path=citation+'/'+name, man=citation+'/manifest.json';
    const original=fs.readFileSync(file(path)), base=fs.readFileSync(file(man));
    const value=JSON.parse(original);
    mutate(value);
    const hash=write(path,encode(value));
    if (name!=='manifest.json') {
      const m=JSON.parse(base);
      m.files[name]=hash;
      write(man,encode(m));
    }
    try { assert.throws(()=>check(),pattern); }
    finally { write(path,original); write(man,base); }
  }
  return {check,reject};
}

test('1.5.0 preserves historical citations and selects D4, D4 then R, R only and R2 per unit',async t=>{
  const {check}=fixture(t);
  const {library,pin}=check();
  const project={...published,library,pin};
  assert.equal(library.contractVersion,'1.5.0');
  assert.equal(changes(published.library,library).length,7);
  const standard=standardFiles(project);
  assert.deepEqual(standard,standardFiles(project));
  for(const [unit,key] of [['06',d4],['07',r1],['09',r2]]) {
    const dir=unit+'/'+key+'/';
    assert.deepEqual([...standard.keys()].filter(s=>s.startsWith(dir)).map(s=>s.slice(dir.length)).sort(),
      ['checks.json','edition.json','manifest.json']);
    assert.deepEqual(JSON.parse(standard.get(dir+'checks.json')).models.map(m=>m.role),['D1','D2','D3-A','D4-C']);
  }
  const docs=projectDocuments([project]);
  assert.equal(docs.length,9);
  const item=unit=>docs.find(d=>d.unit===unit);
  for (const [u,k] of [['01',r1],['02',d2],['06',d4],['07',r1],['08',r1],['09',r2]]) {
    assert.equal(item(u).latestEdition,k);
    assert.equal(editionSelection(library,u).latestKey,k);
  }
  assert.equal(item('02').pilot,true);
  assert.equal(item('06').part,'제1요 · 불설아미타경요해');
  assert.equal(item('02').part,'권두');
  assert.equal(item('01').pilot,false);
  assert.equal(item('01').editionMeta[d2].pilot,true);
  assert.deepEqual(item('01').editionMeta[r1],{rule:'0.10',pilot:false});
  assert.equal(readerDocument(library,'01',d2,null).pilot,true);
  assert.equal(readerDocument(library,'01',r1,null).previous,d2);
  assert.equal(readerDocument(library,'07',r1,null).previous,null);
  assert.equal(readerDocument(library,'09',r2,null).comparison.from,r1);
  assert.deepEqual(comparisonKeys(library,'07',r1),[]);
  assert.deepEqual(comparisonKeys(library,'08',r1),[d4]);
  const page=readerDocument(library,'08',r1,null);
  assert.equal(page.basis,'D5-C');
  assert.equal(page.packageApprovedOn,approved);
  assert.equal(page.date,day);
  assert.equal(readerDocument(library,'01',d2,null).packageApprovedOn,undefined);
  assert.equal(page.steps.length,9);
  assert.equal(page.steps.at(-1).date,reviewed);
  assert.equal(library.get('08',r1).manifest.closed,closed);
  assert.equal(page.history[0].decision,'부분수용');
  assert.equal(page.history[0].unresolved,'없음');
  assert.equal(page.history[1].decision,'제3안 채택');
  assert.equal(page.paragraphs[0].notes[0].id,page.history[0].note);
  assert.equal(page.comparison.changes[0].after,page.history[1].applied);
  assert.equal(readerDocument(library,'06',d4,null).steps.length,6);
  assert.deepEqual(editionModels(project,'08',r1).map(x=>x.origin),['checks','checks','checks','checks']);
  assert.equal(editionModels(project,'01',d2)[0].origin,'plan');
  const stageTerms=abbreviationsForUnit(published.abbreviations,library,'01',d2).find(g=>g.id==='stage');
  assert.deepEqual(stageTerms.entries.map(e=>e.code),['D0','D1','D2']);
  await checkComparison(project);
});

test('1.5.0 rejects invalid evidence even when all file and receipt hashes are recomputed',t=>{
  const {check,reject}=fixture(t);
  assert.throws(()=>check(r=>r.default['08']=d4),/호환 키/);
  assert.throws(()=>check(r=>r.contract='1.0.0'),/BIWOOM/);
  assert.throws(()=>check(r=>r.project='other/repo'),/저장소/);
  assert.throws(()=>check(r=>r.files['private/extra.json']=sha('extra')),/공개 파일 범위/);
  assert.throws(()=>check(r=>delete r.approved_on),/공개 승인일/);
  for (const invalid of [reviewed,'2026-02-30','2026-12-17','2026-12-16T00:00:00Z']) {
    assert.throws(()=>check(r=>r.approved_on=invalid),/공개 승인일/);
  }
  reject('06',d4,m=>m.closed=closed,/마감일/);
  reject('07',r1,m=>m.closed='2026-12-12',/마감일/);
  reject('07',r1,m=>m.closed=day,/공개 승인일/);
  reject('07',r1,m=>m.closed='2026-12-17',/마감일/);
  reject('06',d4,m=>m.review.steps.pop(),/증빙|단계|manifest/);
  reject('08',r1,m=>m.review.content.notes=sha('changed'),/각주/);
  reject('08',r1,m=>m.review.critical=1,/manifest/);
  reject('08',r1,m=>m.review.previous=null,/공개판/);
  reject('07',r1,m=>m.review.previous=d4,/선행판/);
  reject('09',r2,m=>m.review.previous=null,/공개판/);
  reject('01',d2,m=>m.warning='표시 변경',/최초 명세/);
  reject('07',r1,x=>x.models.shift(),/D1 공개 모델/,'checks.json');
  reject('07',r1,x=>x.models.push(x.models[1]),/D2 공개 모델|중복|unique/i,'checks.json');
  reject('07',r1,x=>x.history[0].segment='missing',/이력 대상/,'checks.json');
  reject('07',r1,x=>x.history[0].summary='서명 원본',/비공개/,'checks.json');
  reject('07',r1,x=>x.history[0].decision='제3안 채택',/제3안/,'checks.json');
  reject('07',r1,x=>delete x.history[0].unresolved,/부분수용/,'checks.json');
  reject('07',r1,x=>x.history[0].unresolved='대 상',/부분수용/,'checks.json');
  reject('07',r1,x=>x.history[1].unresolved='없음',/부분수용/,'checks.json');
  reject('07',r1,x=>delete x.history[0].note,/이설의 각주 ID 누락/,'checks.json');
  reject('07',r1,x=>{
    for (const field of ['decision','reason','accepted','excluded','unresolved']) delete x.history[0][field];
  },/이설의 인간 판정 누락/,'checks.json');
  reject('07',r1,x=>x.headings[0].text='변경',/소제목/,'translation.jsonl');
});
