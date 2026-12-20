import { editionTitle } from './stage-terms.mjs';
// 3.1 collections publish only the authorized translation, notes and source locations.
// A work has its own receipt and cache. Never select other works by directory scan.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {projectPaths} from '../paths.mjs';
import {cache,checkCoordinates,checkPin,replaceVerified,withRelease} from './front-release.mjs';
import {latestEdition} from './editions.mjs';
import {validateDisclosure} from './models.mjs';
import {splitText} from './v1.5/reader.mjs';

const contract='3.1.0', limit=16*1024*1024;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const kinds={source:'원서주',translation:'역주',variant:'교감주'};
const fields=(row,names)=>assert.deepEqual(Object.keys(row).sort(),names.split(' ').sort(),'공개 항목 확인');
function plain(value) {
  assert.ok(typeof value==='string' && value.trim() && !/[\u0000-\u0008\u000b-\u001f<>]/u.test(value),'공개 평문 확인');
}
function date(day) {
  assert.match(day,/^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Date(day).toISOString().slice(0,10),day);
}
export function checkWork(work) {
  assert.match(work,/^[A-Z][A-Z0-9]{1,15}$/,'문헌 코드 확인');
}

function record(c,e,project,stamp,citation) {
  fields(e,'contract work unit title key closed date source rows');
  const {work,unit,title,key,closed,source,date:day}=e;
  const [cycle,stage,number]=key.split('/');
  assert.equal(e.contract,contract);
  assert.equal(work,c.work);
  assert.ok(Number(unit)>0 && Number(cycle.slice(1))>0 && Number(number.slice(1))>0);
  plain(title); date(day); date(closed);
  assert.ok(closed<=day,'판 마감일 확인');
  assert.match(source,/^[A-Z]\d{2,3}n\d{4,5}[a-z]?$/);
  const pilot=stage==='D2';
  if (pilot) {
    const approved=new Map([
      ['C01/D2/p001','d39a72a724fb2b1fa1123b8dbd08c7ee3c874b2fd7b3f1e7d205978dd3e05cb8'],
      ['C01/D2/p002','2395a39c37a771501dee987fa9d87e8bed5d93c8eff255ce2c55d6e84bd36a3c']
    ]);
    assert.deepEqual([project,work,c.workId,unit,stamp],
      ['biwoom/samnom-studies','SL13','text-2232d4ff6b88a8','001',approved.get(key)],'미승인 D2 시범판');
  } else assert.ok(stage==='D4' || stage==='R'+Number(cycle.slice(1)),'미승인 공개 단계');
  const notes=[], seen=new Set();
  const locator=value=>{
    assert.match(value,/^[A-Z]\d{2,3}n\d{4,5}[a-z]?:\d+[a-z]\d+-\d+[a-z]\d+$/);
    assert.equal(value.split(':')[0],source);
  };
  function unique(id) {
    assert.match(id,/^[A-Za-z0-9-]+$/);
    assert.ok(id.startsWith(work+'-'+unit+'-') && !seen.has(id),'구절·각주 ID 확인 '+id);
    seen.add(id);
  }
  assert.ok(Array.isArray(e.rows) && e.rows.length,'역문 누락');
  const body=e.rows.map((row,index)=>{
    fields(row,'id locator role heading ko notes');
    const {id,ko,role,heading,locator:address}=row;
    unique(id); plain(ko); locator(address);
    assert.ok(['title','body'].includes(role));
    if (heading!=='') plain(heading);
    const orders=new Map();
    const markers=row.notes.map(n=>{
      fields(n,'id kind text anchor occurrence'+(n.kind==='source'?' locator':''));
      if(n.kind==='source') locator(n.locator);
      unique(n.id); plain(n.text); plain(n.anchor);
      assert.ok(Object.hasOwn(kinds,n.kind) && Number.isSafeInteger(n.occurrence) && n.occurrence>0);
      const spans=ko.split(n.anchor);
      assert.ok(spans.length>n.occurrence,'각주 부착 위치');
      const start=Array.from(spans.slice(0,n.occurrence).join(n.anchor)).length;
      const end=start+Array.from(n.anchor).length;
      const order=orders.get(end)??0;
      orders.set(end,order+1);
      const point={segment:id,anchor:n.anchor,start,end,order,text_sha256:hash(ko)};
      notes.push({id:n.id,kind:kinds[n.kind],body:n.text,segment:id,points:[point],source:n.locator??address});
      return {id:n.id,point};
    });
    const text=heading || (pilot && ['파사와 현정','삼론이 배척하는 네 종','여러 스승의 설을 배척하는 까닭',
      '네 종이 포괄하는 범위','네 집착의 높낮이','깨뜨림과 거둠의 네 문'][index-2]) || '제'+(index+1)+'절';
    return {source:{id,original:'',address,role,title:address},role:'main',
      translations:[{id,ko,parts:splitText(ko,markers),headings:[{level:2,offset:0,text}]}]};
  });
  const sources=body.map(s=>s.source), early=stage==='D4';
  const file=citation+'/edition.json';
  return {key,manifest:{work,unit,stage,cycle,number,rule:'0.10',language:'lzh',date:day,closed,stamp,citation,
    label:editionTitle(stage),
    // Reproduce the original public manifest byte for byte. Apply displayWarning only in reader views.
    warning:pilot?(number==='p001'
      ?'시범판 · 타 계열 AI 교차감수와 인간 전편 감수 전입니다. 사의(四依)가 가리키는 대상은 검토 중입니다.'
      :'수정 시범판 · 타 계열 AI 교차감수와 인간 전편 감수 전입니다.'):early?'한국어 윤문 전':'',
    rights:'한국어 역문·주석 CC0 1.0',source:hash(JSON.stringify(sources)),
    review:{basis:pilot?'D2 시범판':early?'D4-C':'D5-C',previous:null},
    assets:{source:file,metadata:file,glossary:''},files:{}},
    metadata:{language:'zh-Hant',work,title,author:c.author,sigla:{},
      source:{title:'CBETA '+source,catalog:'https://cbetaonline.dila.edu.tw/'+source.replace(/\d+n/,'')},
      restriction:'저본은 CBETA에서 확인하실 수 있습니다.'},
    source:sources,body,segments:body,notes,checks:{history:[]},reviews:[],decisions:[],changes:[],
    variants:[],glossary:[],senses:[],uses:[],tokens:[],runs:[]};
}

export function openWork(read,project,commit,work,workId) {
  checkWork(work);
  assert.match(workId,/^text-[a-f0-9]{14}$/);
  function get(name) {
    const bytes=read(name);
    assert.ok(bytes.length<=limit,'공개 파일 크기 확인 '+name);
    return [JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),hash(bytes)];
  }
  const [root,collection_sha256]=get('catalog.json');
  fields(root,'contract repository works');
  assert.equal(root.repository,project); assert.equal(root.contract,contract);
  assert.ok(Object.hasOwn(root.works,work),'미발행 문헌 '+work);
  const item=root.works[work];
  fields(item,'title workId release');
  const {release}=item;
  checkCoordinates(project,release);
  assert.ok(release.startsWith(work+'-'));
  assert.equal(item.workId,workId,'문헌 ID 불일치');
  const base='works/'+work+'/';
  const [c,catalog_sha256]=get(base+'catalog.json');
  fields(c,'contract work title workId author editions');
  assert.deepEqual([c.contract,c.work,c.workId,c.title],[contract,work,workId,item.title]);
  plain(c.title); plain(c.author);
  const [r,receipt_sha256]=get(base+'releases/'+release+'.json');
  date(r.date);
  assert.deepEqual(r,{contract,repository:project,release,work,status:'approved',date:r.date,catalog:catalog_sha256},'문헌 발행 확인서');
  const lock={contract,project,work,commit,release,collection_sha256,receipt_sha256,catalog_sha256,
    package_sha256:hash(JSON.stringify(c.editions))};
  checkPin(lock);
  const units={},files={},records=new Map(), reviews={};
  let current=false;
  for(const [rel,expected] of Object.entries(c.editions)) {
    assert.match(rel,/^data\/\d{3,6}\/C\d{2,6}\/(D2|D4|R[1-9]\d*)\/p\d{3}\/edition\.json$/);
    const name=base+rel;
    const [e,stamp]=get(name);
    assert.equal(stamp,expected,'판 해시 불일치 '+name);
    assert.equal(typeof e.unit,'string');
    assert.equal(rel,'data/'+e.unit+'/'+e.key+'/edition.json');
    const citation=path.posix.dirname(name);
    const row=record(c,e,project,stamp,citation);
    let disclosure;
    if (row.key==='C01/D2/p001') {
      // The original 3.1 pilot commit predates public model disclosure.
      const raw=fs.readFileSync(new URL('./sl13-review.lock.json',import.meta.url));
      assert.equal(hash(raw),'0b71115675bcdf6438965f294d21f617c07250deb3f9be1819268a53fb54599c','시범판 감수이력 해시');
      disclosure=JSON.parse(raw.toString('utf8'));
    } else {
      const ref=citation+'/checks.json';
      const [value,sha256]=get(ref);
      if (row.manifest.stage==='D2') {
        assert.ok(Object.hasOwn(c.editions,'data/001/C01/D2/p001/edition.json'),'삼론현의 최초 시범판 누락');
        assert.equal(sha256,'cae515914ffe032f9f7721411a60faf396a219365974b041ab80b1a204b69804','수정 시범판 모델 근거');
      }
      files[ref]={sha256};
      reviews[ref]=sha256;
      row.manifest.assets.checks=ref;
      disclosure=value;
    }
    validateDisclosure(disclosure,project,row);
    row.disclosure=disclosure;
    row.checks.models=disclosure.models.map(({role,model,version})=>({role,model,version}));
    assert.ok(e.date<=r.date,'발행일 확인');
    if(release===work+'-'+e.unit+'-'+e.key.replaceAll('/','-')) {
      assert.equal(e.date,r.date); current=true;
    }
    files[name]={sha256:stamp};
    const versions=(units[e.unit]??={versions:{}}).versions;
    row.manifest.review.previous=Object.keys(versions).at(-1)??null;
    versions[e.key]=citation;
    records.set(citation,row);
  }
  assert.ok(current,'발행한 판 누락');
  if (Object.keys(reviews).length) lock.package_sha256=hash(JSON.stringify([c.editions,reviews]));
  const library={contractVersion:contract,publisher:project,units:Object.keys(units),approvedOn:r.date,
    catalog:{work,language:'lzh',units,files},get(unit,key=units[unit].default) {
      const v=records.get(units[unit].versions[key]); assert.ok(v,'등록되지 않은 판'); return v;
    }};
  for(const unit of library.units) units[unit].default=latestEdition(library,unit);
  return {lock,library};
}

export function extractWork(dir,project,commit,folder,work,workId) {
  assert.match(commit,/^[a-f0-9]{40}$/);
  const git=(...args)=>execFileSync('git',['--git-dir',dir,...args],{maxBuffer:limit});
  return openWork(name=>{
    const line=git('ls-tree','-z',commit,'--',name).toString();
    const oid=/^100644 blob ([0-9a-f]{40})\t/.exec(line)?.[1];
    assert.ok(oid && line==='100644 blob '+oid+'\t'+name+'\0','Git 파일 확인 '+name);
    const bytes=git('cat-file','blob',oid);
    if(folder) {
      const file=path.join(folder,name);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,bytes,{flag:'wx'});
    }
    return bytes;
  },project,commit,work,workId);
}
export function loadWork(pin,workId) {
  const base=cache(pin);
  const {lock,library}=openWork(name=>{
    const file=path.join(base,name),stat=fs.lstatSync(file);
    assert.ok(stat.isFile() && stat.size<=limit && fs.realpathSync(file)===path.join(fs.realpathSync(base),name));
    return fs.readFileSync(file);
  },pin.project,pin.commit,pin.work,workId);
  assert.deepEqual(lock,pin,'등록한 문헌과 발행 자료 불일치');
  return library;
}
export function keepWork(folder,pin,workId) {
  return replaceVerified(folder,cache(pin),()=>loadWork(pin,workId));
}
export function syncWorks(projects,action) {
  const groups=new Map();
  for(const row of projects) {
    const {pin}=row;
    if(!pin.work || !(action==='sync' || (action==='ensure' && !fs.existsSync(cache(pin))))) continue;
    const key=pin.project+'@'+pin.commit;
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(row);
  }
  for(const group of groups.values()) {
    const {project,commit}=group[0].pin;
    withRelease(project,commit,(dir,sha,folder)=>{
      for(const {pin,workId} of group) {
        const dest=path.join(folder,pin.work);
        const {lock}=extractWork(dir,project,sha,dest,pin.work,workId);
        assert.deepEqual(lock,pin,'문헌 고정값 확인 '+pin.work);
        keepWork(dest,pin,workId);
      }
    },projectPaths().astro);
  }
}
