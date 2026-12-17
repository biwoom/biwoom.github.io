import assert from 'node:assert/strict';
import {sha} from './contract.mjs';
import {latestEdition} from '../editions.mjs';

function splitRuns(block,notes) {
  const points=notes.flatMap(n=>n.points.filter(p=>p.segment===block.id)
    .map(p=>({noteId:n.id,order:p.order,at:p.end}))).sort((a,b)=>a.at-b.at||a.order-b.order);
  const parts=[];
  let offset=0, i=0;
  for(const run of block.runs) {
    const chars=Array.from(run.text);
    let start=0;
    while(i<points.length && points[i].at<=offset+chars.length) {
      const end=points[i].at-offset;
      if(end>start) parts.push({...run,text:chars.slice(start,end).join('')});
      parts.push(points[i++]);
      start=end;
    }
    if(start<chars.length) parts.push({...run,text:chars.slice(start).join('')});
    offset+=chars.length;
  }
  return parts;
}
function view(record,catalog,commit,unitInfo) {
  const {m,docs,stamp,receipt}=record;
  const {edition:e,alignment,source,checks,apparatus}=docs;
  const base=catalog.sources.find(s=>s.role==='base');
  const [cycle,stage,number]=m.key.split('/');
  const citation='editions/'+m.unit+'/'+m.key;
  const folder='publication/works/'+m.work+'/'+citation+'/';
  const manifest={...m,cycle,number,stamp,language:base.lang,citation,date:m.published,
    label:({D0:'원문 전사',D1:'AI 초역',D2:'동일 계열 AI 재검토본',D3:'타 계열 AI 교차감수와 토론',
      D4:'인간 1차 전편 감수',D5:'인간 2차 전편 감수'})[stage]??'역경완료-'+stage.slice(1)+'차본',warning:m.warning??'',
    assets:{source:folder+'edition.json',metadata:folder+'manifest.json',glossary:''},
    review:{basis:checks.basis,previous:m.previous},rights:m.rights.notice};
  const metadata={language:base.lang,work:m.work,title:e.title,author:e.author,sigla:{},
    source:{title:base.title,catalog:base.url??''},restriction:m.rights.notice};
  const notes=e.notes.map(note=>({...note,kind:({source:'원서주',translation:'역주',variant:'이문'})[note.kind],
    source:note.source??'',status:'',segment:note.points[0].target,
    points:note.points.map(p=>({...p,segment:p.target}))}));
  const byId=new Map(notes.map(n=>[n.id,n]));
  const original=new Map(source?.rows.map(r=>[r.id,r]));
  const aligned=new Map();
  for(const g of alignment?.groups??[]) for(const id of g.targets) aligned.set(id,g.sources.map(s=>original.get(s)));
  const paragraphs=e.blocks.map(b=>{
    const parts=splitRuns(b,notes);
    const originals=aligned.get(b.id)??[];
    return {id:b.id,title:b.title,role:b.role==='inline'?'inline':'main',format:b.role,dir:b.dir??'auto',
      address:b.locator.label,locator:b.locator,originals,original:originals.map(r=>r.text).join('\n'),
      headings:[],parts,notes:parts.filter(p=>p.noteId).map(p=>byId.get(p.noteId))};
  });
  const toc=paragraphs.filter(p=>p.role==='main').map(p=>({id:'passage-'+p.id,segment:p.id,
    text:p.title,offset:0,level:2,address:p.address}));
  const languages=Object.create(null);
  for(const row of source?.rows??[]) {
    if(!catalog.sources.find(s=>s.id===row.sourceId).rights.search) continue;
    const blocks=languages[row.lang]??=new Set();
    for(const c of row.text.normalize('NFC')) blocks.add(c.codePointAt(0)>>8);
  }
  const v4={searchBlocks:Object.fromEntries(Object.entries(languages).map(([lang,blocks])=>[lang,[...blocks]])),...unitInfo,commit,release:receipt.release,base,sources:catalog.sources,
    targetLang:e.targetLang,search:m.rights.search,hasOriginal:!!source,
    tags:e.tags??[],storyTags:e.storyTags??[],alignment,groups:apparatus?.groups.map(g=>({...g,
      entries:g.entries.map((x,i)=>({...x,id:g.id+'-'+i}))}))??[]};
  const page={v4,unit:m.unit,key:m.key,metadata,rule:m.rule,date:m.published,warning:manifest.warning,
    label:manifest.label,citation,toc,paragraphs,closed:m.closed,previous:m.previous,basis:checks.basis,
    packageApprovedOn:receipt.approvedOn,source:paragraphs.map(({id,original,address})=>({id,original,address})),
    headingReviews:[],glossary:[],variants:[],tokens:[],senses:[],uses:[],usesVersion:m.key,checks,
    comparison:{from:m.previous,to:m.key,citation,changes:[]}};
  return {key:m.key,manifest,metadata,v4,notes,checks,page,source:page.source};
}
export function readLibrary(project,state,legacy) {
  const {catalog,records}=state;
  const {pin,origins}=project;
  const old=legacy?.library;
  if(old) {
    assert.equal(pin.project,legacy.pin.project,'승계 저장소 변경');
    assert.equal(catalog.workId,legacy.workId,'승계 소개 변경');
    assert.equal(catalog.legacy?.lock_sha256,sha(JSON.stringify(legacy.pin)),'이전 잠금 불일치');
    assert.deepEqual([...catalog.legacy.units].sort(),[...old.units].sort(),'승계 편 누락');
  } else assert.ok(!catalog.legacy,'승계할 이전 등록 없음');
  assert.deepEqual(Object.keys(origins).sort(),[...records.keys()].sort(),'출전 누락');
  const parts=new Map(catalog.parts.map(p=>[p.id,p]));
  const units=structuredClone(old?.catalog.units??{});
  const index=new Map();
  const views=new Map();
  const library={contractVersion:'4.0.0',publisher:pin.project,v4:state,legacy,approvedOn:old?.approvedOn,
    catalog:{work:pin.work,units,files:old?.catalog.files??{}},units:[],
    get(unit,key=latestEdition(library,unit)) {
      const id=unit+'/'+key;
      if(!records.has(id)) return old.get(unit,key);
      if(!views.has(id)) views.set(id,view(records.get(id),catalog,origins[id],index.get(unit)));
      return views.get(id);
    }};
  for(const {unit,part,order,label,editions} of catalog.units) {
    const path=[];
    for(let p=parts.get(part);p;p=parts.get(p.parent)) path.unshift(p);
    const hashes=editions.map(x=>{
      const id=unit+'/'+x.key;
      const {receipt}=records.get(id);
      return [x.sha256,origins[id],receipt.release,receipt.approvedOn];
    });
    const digest=sha(JSON.stringify([pin.project,pin.work,hashes,catalog.sources,path,order,label,legacy?.pin]));
    index.set(unit,{path,order,label,digest});
    if(Object.hasOwn(units,unit)) {
      const prior=old.get(unit,latestEdition(old,unit)).manifest;
      const base=catalog.sources.find(s=>s.role==='base');
      const first=records.get(unit+'/'+editions[0].key).docs;
      // The frozen 3.1 series published only segment IDs and CBETA addresses.
      // Compare those exact coordinates without requiring source redistribution.
      if(legacy.pin.contract==='3.1.0' && base.exposure==='locator-only') {
        assert.equal(prior.language,base.lang,'승계 언어 불일치 '+unit);
        const original=old.get(unit,latestEdition(old,unit)).source;
        for(const item of editions) {
          const blocks=records.get(unit+'/'+item.key).docs.edition.blocks;
          assert.deepEqual(blocks.map(b=>[b.id,b.locator.label]),original.map(r=>[r.id,r.address]),'승계 저본 불일치 '+unit);
        }
      } else assert.ok(prior.language===base.lang && prior.source===first.alignment?.transcription,
        '승계 저본 불일치 '+unit);
    } else units[unit]={versions:{}};
    for(const item of editions) {
      assert.ok(!Object.hasOwn(units[unit].versions,item.key),'고정판 중복');
      assert.match(origins[unit+'/'+item.key],/^[0-9a-f]{40}$/);
      units[unit].versions[item.key]=item.manifest.slice(0,-14);
    }
    units[unit].default=latestEdition(library,unit);
  }
  library.units=Object.keys(units);
  return library;
}
