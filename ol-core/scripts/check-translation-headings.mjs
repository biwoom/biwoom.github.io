// Offline development only. No registration, release lock, production route or search entry.
import frontFixture from './fixtures/legacy-front.json' with {type:'json'};
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import {parse} from 'parse5';
import {PROJECT_ROOT} from './lib/paths.mjs';
import {createHash} from 'node:crypto';
import {loadProjects,projectDocuments,readerDocument,editionKeys,editionSelection,comparisonKeys} from './lib/translation-v1/projects.mjs';
import {openBundle as legacy} from './lib/translation-v1/reader.mjs';
import * as headings from './lib/translation-v1/v1.1/reader.mjs';
import * as rules from './lib/translation-v1/v1.2/reader.mjs';
import * as research from './lib/translation-v1/v1.3/reader.mjs';
import {editionModels} from './lib/translation-v1/models.mjs';
import * as reviewPolicy from './lib/translation-v1/v1.4/reader.mjs';
import {cache,checkRelease} from './lib/translation-v1/front-release.mjs';

if (!process.argv[2]) throw new Error('번역 프로젝트의 publication 폴더를 지정하세요.');
const root=path.resolve(process.argv[2]);
const next=Boolean(process.argv[3]);
const current=next && process.argv[4]==='v1.3';
const compatibility=next && process.argv[4]==='v1.4';
if (process.argv[4]) assert.ok(compatibility || current || process.argv[4]==='v1.2','지원하지 않는 모의 시험 규격');
const version=compatibility?'v1.4':current?'v1.3':next?'v1.2':'v1.1';
const {openBundle,contract,outline}=compatibility?reviewPolicy:current?research:next?rules:headings;
const sample=next?path.resolve(process.argv[3]):path.join(root,'development/headings-v1.1');
const digest=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
for(const file of ['bundle.schema.json','reader.mjs']) {
  assert.equal(digest(path.join(root,'contract',version,file)),
    digest(new URL('./lib/translation-v1/'+version+'/'+file,import.meta.url)),file+' 시안 불일치');
}
assert.equal(contract.version,compatibility?'1.4.0-rc.1':current?'1.3.0-rc.1':next?'1.2.0-rc.1':'1.1.0');
const key=stage=>'C01/'+stage+'/p001';
const id='FRONT-02-002';
function restoredPublication() {
  const {pin,library:published}=loadProjects('ensure',frontFixture)[0];
  const prior=openBundle(path.join(cache(pin),'data'),{mode:'candidate',catalogHash:pin.catalog_sha256});
  let restored=0;
  for(const unit of published.units) for(const stage of ['D1','D2']) {
    const v=published.get(unit,key(stage));
    const doc=readerDocument(published,unit,v.key,null);
    assert.deepEqual(outline(prior.get(unit,v.key)),outline(v));
    assert.deepEqual(doc.toc.map(h=>h.text),v.body.filter(r=>r.role==='main').map(r=>r.source.title));
    for(const [i,row] of v.body.entries()) {
      assert.deepEqual(doc.paragraphs[i].parts,row.translations.flatMap(t=>t.parts));
      assert.equal(doc.paragraphs[i].title,row.source.title);
    }
    restored++;
  }
  console.log('잠금 검증을 통과한 공개 D1·D2 복원',restored,'판');
  return pin;
}
// The v1.4 test needs no production cache, Git object or remote registration.
const pin=compatibility?{project:'fixture/offline'}:restoredPublication();

assert.throws(()=>legacy(sample,{mode:'simulation'}));
if (next) assert.throws(()=>headings.openBundle(sample,{mode:'simulation'}));
assert.throws(()=>openBundle(sample,{mode:'candidate'}));
const library=openBundle(sample,{mode:'simulation'});
const keys=editionKeys(library,'02');
assert.deepEqual(keys,['D1','D2','D3','D4','D5','R1'].map(key));
const docs=new Map(keys.map(k=>[k,readerDocument(library,'02',k,null)]));
if (next) {
  const rule=compatibility?docs.get(key('D3')).rule:current?'0.7':'0.6';
  if (compatibility) assert.ok(['0.8','0.9'].includes(rule));
  assert.deepEqual(keys.map(k=>docs.get(k).rule),['0.5','0.5',rule,rule,rule,rule]);
  for (const k of keys) assert.deepEqual(editionModels({pin,library},'02',k),[]);
  console.log(contract.version,'구판·신판 운영 규칙 구별 및 모의 모델 차단');
}
if (compatibility) {
  assert.ok(process.argv[5],'C02까지 포함한 격리 모의 자료 경로가 필요합니다.');
  const second=path.resolve(process.argv[5]);
  for (const folder of [sample,second]) {
    assert.throws(()=>research.openBundle(folder,{mode:'simulation'}),/manifest[./]rule.*allowed values/);
  }
  const revised=openBundle(second,{mode:'simulation'});
  const [description]=projectDocuments([{id:'offline',workId:'fixture',part:'시험',order:1,pin,library:revised}]);
  assert.equal(description.latestEdition,'C02/D3/p001');
  assert.equal(description.editions.length,9);
  assert.ok(description.description.includes('최신 발행판 C02/D3/p001'));
  assert.equal(readerDocument(revised,'02').key,description.latestEdition);
  assert.equal(editionSelection(revised,'02').editions.filter(e=>e.latest).length,1);
  for (const k of description.editions) {
    const fixed=readerDocument(revised,'02',k,null);
    assert.deepEqual(editionModels({pin,library:revised},'02',k),[]);
    assert.equal(fixed.key,k);
    if (k.includes('/D2/')) assert.equal(fixed.label,'검토본');
    if (k.startsWith('C01/')) assert.deepEqual(fixed,docs.get(k));
    else assert.equal(fixed.rule,docs.get(key('D3')).rule);
  }
  console.log('C02까지 모의 9판 · 최신 발행판·목록 설명·고정 주소 입력·이전 주기 동일성 확인');
}
const target=s=>docs.get(key(s)).paragraphs.find(p=>p.id===id);
for (const stage of ['D1','D2']) {
  assert.equal(target(stage).title,'법계와 눈앞의 한 생각');
  assert.equal(target(stage).headings.length,1);
}
assert.deepEqual(target('D3').headings.map(h=>[h.id,h.text,h.level,h.offset]),[
  [id,'법계와 현전일념',2,0],[id+'-h2','법계연기의 뜻',3,0],[id+'-h3','한 생각의 마음',3,23],
]);
assert.deepEqual(docs.get(key('D3')).comparison.changes.filter(c=>c.id===id).map(c=>c.field??'text'),['text','headings']);
const review=docs.get(key('D4')).headingReviews.find(d=>d.target===id && d.heading_index===1);
assert.equal(review.heading.text,'법계연기의 의미');
assert.equal(review.decision,'전면수용');
assert.equal(target('D5').headings[2].text,'지금 한 생각의 마음');
assert.deepEqual(docs.get(key('D5')).toc,docs.get(key('R1')).toc);
assert.deepEqual(target('D5'),target('R1'));
assert.equal(readerDocument(library,'02').key,key('R1'));
let refs=0,pairs=0;
for(const [k,doc] of docs) {
  const v=library.get('02',k);
  const byId=new Map(doc.paragraphs.map(p=>[p.id,p]));
  assert.deepEqual(doc.source,docs.get(key('D2')).source);
  assert.equal(new Set(doc.toc.map(h=>h.id)).size,doc.toc.length);
  for(const h of doc.toc) assert.equal(h.address,byId.get(h.segment).address);
  for(const r of v.body) {
    const p=byId.get(r.source.id);
    let ko='';
    for(const piece of p.parts) {
      if (piece.heading) assert.equal(piece.heading.offset,Array.from(ko).length);
      if (piece.text) ko+=piece.text;
    }
    assert.equal(ko,r.translations[0].ko);
    assert.deepEqual(p.parts.filter(x=>x.noteId),r.translations[0].parts.filter(x=>x.noteId));
    assert.deepEqual(p.parts.filter(x=>x.noteId).map(x=>x.noteId),p.notes.map(n=>n.id));
    refs+=p.notes.length;
  }
  const peers=comparisonKeys(library,'02',k);
  assert.equal(peers.length,5);
  for (const other of peers) {
    const compared=readerDocument(library,'02',k,other);
    assert.deepEqual(compared.toc,doc.toc);
    assert.equal(compared.comparison.sideBySide.length,v.source.length);
    for (const r of compared.comparison.sideBySide) assert.equal(r.left[0].source.id,r.right[0].source.id);
    pairs++;
  }
}
console.log('개발 전용 모의 6판 · 02 소제목, 변경·협의, 각주',refs,'개, 대조',pairs,'쌍');

// Render real components outside the site, including peer columns, with no public routes.
const tmp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'biwoom-heading-test-')));
try {
  if (compatibility) {
    // Even a receipt claiming approval must not unlock an unadopted draft.
    const release='offline-simulation';
    const receipt=path.join(tmp,'releases',release+'.json');
    fs.mkdirSync(path.dirname(receipt));
    fs.writeFileSync(receipt,JSON.stringify({project:pin.project,release,status:'approved',contract:contract.version}));
    const zero='0'.repeat(64);
    assert.throws(()=>checkRelease(tmp,{project:pin.project,release,receipt_sha256:digest(receipt),
      commit:'0'.repeat(40),catalog_sha256:zero,package_sha256:zero}),/지원하지 않는 공개 규격/);
  }
  fs.symlinkSync(path.join(PROJECT_ROOT,'node_modules'),path.join(tmp,'node_modules'),'dir');
  // Keep component and scoped style paths relative to the same isolated Astro root.
  const src='../../ol-core/src';
  for(const name of ['ol-core/src','ol-core/scripts','site-config.mjs']) {
    fs.cpSync(path.join(PROJECT_ROOT,name), path.join(tmp,name),{recursive:true});
  }
  const data=path.join(tmp,'ol-core/public/translation/editions');
  fs.mkdirSync(data,{recursive:true});
  fs.writeFileSync(path.join(data,'catalog.json'),'[]');
  fs.writeFileSync(path.join(data,'pali-roles.json'),'{}');
  const pages=path.join(tmp,'src/pages');
  fs.mkdirSync(pages,{recursive:true});
  fs.writeFileSync(path.join(tmp,'package.json'),'{"type":"module"}');
  fs.writeFileSync(path.join(tmp,'sample.json'),JSON.stringify(keys.map(k=>({
    primary:docs.get(k),peers:comparisonKeys(library,'02',k).map(other=>docs.get(other)),
    editions:editionSelection(library,'02',k).editions.map(e=>({...e,display:e.stage,
      status:e.latest?'최신 발행판':'발행판',summary:[e.latest?'최신 발행판':'발행판',e.label].join(' · ')})),
    transcription:'B-001/p001',date:docs.get(k).date,stage:k.split('/')[1],
  }))));
  fs.writeFileSync(path.join(pages,'[stage].astro'),`---
import Body from '${src}/components/common/TranslationBody.astro';
import Toc from '${src}/components/common/TextReaderToc.astro';
import Modes from '${src}/components/common/ReaderModes.astro';
import {translationHeadings} from '${src}/lib/translation';
import examples from '../../sample.json';
export function getStaticPaths() {
  return examples.map(reading=>({params:{stage:reading.stage},props:{reading}}));
}
const {reading}=Astro.props;
const href='/simulation/';
---
<main data-text-workspace data-mode="study" data-lang="both" data-pair="source" data-work="test" class="ol-text-reader">
  <header data-current-edition={reading.primary.key}></header>
  <button data-reading-toggle></button><button data-reader-toc-trigger></button>
  <Modes {reading} {href}/>
  <div class="ol-story-chapter"><Body {reading} {href}/></div>
  <Toc {reading} headings={translationHeadings(reading.primary)}/>
</main>`);
  execFileSync(process.execPath,[path.join(PROJECT_ROOT,'node_modules/astro/bin/astro.mjs'),'build'],{
    cwd:tmp,env:{...process.env,ASTRO_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','inherit'],
  });
  const walk=n=>[n,...(n.childNodes??[]).flatMap(walk)];
  const attr=(n,k)=>n?.attrs?.find(a=>a.name===k)?.value;
  const plain=n=>n.nodeName==='#text'?n.value:(n.childNodes??[]).map(plain).join('');
  let returns=0;
  for(const [key,doc] of docs) {
    const stage=key.split('/')[1];
    const html=fs.readFileSync(path.join(tmp,'dist',stage,'index.html'),'utf8');
    assert.ok(!html.includes('[object Object]'));
    if (compatibility) {
      assert.ok(html.includes('검토본') && html.includes('최신 발행판'));
      assert.doesNotMatch(html,/approval_id|question_id|response_id|confirmed_at|translation\/(?:execution|runs|independent)\//);
    }
    const nodes=walk(parse(html));
    const ids=new Map();
    for(const n of nodes) {
      const name=attr(n,'id');
      if (!name) continue;
      assert.ok(!ids.has(name),'중복 ID '+name);
      ids.set(name,n);
    }
    const toc=walk(ids.get('ol-reader-toc')).filter(n=>n.tagName==='a');
    for(const a of toc) {
      const target=ids.get(attr(a,'href').slice(1));
      assert.ok(target && plain(target).includes(plain(a)),stage+' '+attr(a,'href'));
    }
    assert.deepEqual(toc.slice(0,doc.toc.length).map(a=>[plain(a),attr(a,'href'),attr(a,'data-level')]),
      doc.toc.map(h=>[h.text,'#'+h.id,String(h.level)]));
    const row=walk(ids.get(id));
    const targets=row.filter(n=>attr(n,'data-version'));
    assert.equal(targets.length,6);
    for(const n of targets) {
      const k=attr(n,'data-version');
      const projected=docs.get(k).paragraphs.find(p=>p.id===id);
      const headings=walk(n).filter(h=>attr(h,'data-heading-segment'));
      assert.equal(headings.length,projected.headings.length);
      if(k===key) assert.equal(attr(headings[0],'id'),'passage-'+id);
      const displayed=walk(n).filter(el=>attr(el,'data-translation-run')!==undefined)
        .flatMap(el=>el.childNodes).filter(el=>el.tagName!=='sup').map(plain).join('');
      assert.equal(displayed,projected.parts.map(p=>p.text??'').join(''));
      for(const [i,h] of headings.entries()){
        const title=projected.headings[i];
        assert.equal(h.tagName,'h'+title.level);
        assert.ok(plain(h).endsWith(title.text));
        if(i && k===key) assert.equal(attr(h,'id'),title.id);
      }
      assert.equal(attr(n,'data-cite'),'/simulation/editions/'+k+'/');
    }
    if(stage==='D3') assert.deepEqual(row.filter(n=>attr(n,'data-revision')===id).map(n=>attr(n,'data-field')),['translation','headings']);
    if(stage==='D4') assert.ok(row.some(n=>attr(n,'data-heading-review') && plain(n).includes('법계연기의 의미')));
    for(const a of nodes.filter(n=>attr(n,'data-note'))) {
      const note=ids.get(attr(a,'href').slice(1));
      assert.ok(note);
      const back=ids.get(attr(note,'data-footnote-return').slice(1));
      assert.equal(attr(back,'href'),attr(a,'href'));
      returns++;
    }
  }
  assert.equal(returns,refs*keys.length);
  console.log('격리 렌더링 검증 · 모의 6판의 목차·판별 앵커·변경 이력·각주 왕복',returns,'개');
} finally {
  fs.rmSync(tmp,{recursive:true,force:true});
}
