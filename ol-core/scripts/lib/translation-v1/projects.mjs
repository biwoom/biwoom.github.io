// Only this allow-list can provide data to the public site. No directory discovery.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {editionLabel,readerEditionKeys} from './edition-label.mjs';
export {readerEditionKeys};
/**
 * @param {string[]} keys
 * @returns {Array<{key:string,href:string,title:string,warning:string,published:string,notes:number,reading?:string,download:boolean,v4:boolean,latest:string,rights:string,sourceHash:string}>}
 */
export function readerArchive(library,pin,unit,keys) {
  const visible=new Set(readerEditionKeys(keys));
  const stage=k=>k.split('/')[1].replace(/^R\d+$/,'R');
  const prior=keys.filter(k=>!visible.has(k)).reverse();
  const rows=library.history?.get(unit)??[];
  if(library.history) assert.deepEqual(rows.map(r=>r.key).sort(),[...prior].sort(),'이전판 누락 '+unit);
  const index=library.history ? rows : prior.map(key=>({key}));
  return index.map(({key,reading,source_sha256})=>{
    const record=library.get(unit,key);
    const source=record.v4 ? pin : library.legacy?.pin??pin;
    const commit=record.v4?.commit??source.commit;
    const path=record.v4 || source.work ? record.manifest.assets.source : 'data/'+record.manifest.citation+'/translation.jsonl';
    const root='https://github.com/'+source.project+'/blob/';
    const latest=[...visible].find(k=>stage(k)===stage(key));
    assert.ok(latest,'현행 단계 누락 '+unit+'/'+key);
    return {key,href:root+commit+'/'+path,reading:reading?root+reading.commit+'/'+reading.path:undefined,
      title:record.metadata.title,published:record.manifest.date,notes:record.notes.length,
      warning:displayWarning(record.manifest.warning),rights:record.manifest.rights,latest,v4:!!record.v4,
      download:record.v4?library.v4.records.get(unit+'/'+key).m.rights.download:true,
      sourceHash:source_sha256??record.manifest.stamp??''};
  });
}
import {displayLabel,isPilot} from './editions.mjs';
import {checkWork,loadWork,syncWorks} from './collection.mjs';
import {verifyReference} from './models.mjs';
export {editionModels} from './models.mjs';
export {standardFiles} from './standard.mjs';
import {frontIdentity, jungtoWorkId} from '../library-works.mjs';
import {checkAbbreviationsLock,loadAbbreviations} from './abbreviations.mjs';
import {displayWarning,checkPin,loadPublished,cache,sync,readingEdition,editionKeys} from './front-release.mjs';

import {coordinates,isV4,loadData,loadHistory} from './v4/store.mjs';
import {parse as parseRegistry} from './v4/contract.mjs';
import {readLibrary} from './v4/reader.mjs';

function read(name) {
  const file=new URL(name,import.meta.url);
  assert.ok(fs.lstatSync(file).isFile(),'등록 파일 형식 '+name);
  return parseRegistry(fs.readFileSync(file),name);
}
const lockName=/^[a-z0-9-]+\.lock\.json$/;
function inProject(id,fn) {
  try { return fn(); }
  catch (error) { throw new Error('역경프로젝트 '+id+': '+error.message,{cause:error}); }
}
export const projectFile=new URL('./projects.json',import.meta.url);
export function registry(entries=read('projects.json')) {
  assert.ok(Array.isArray(entries) && entries.length,'프로젝트 등록 목록');
  const names=new Set(), places=new Set(), repos=new Map();
  return entries.map(item=>{
    const {id,workId,part,order}=item;
    assert.ok(!Object.hasOwn(item,'readingPolicy'),'열람판 정책 설정은 폐지되었습니다. '+id);
    assert.match(id,/^[a-z][a-z0-9-]{1,63}$/);
    assert.match(workId,/^(text|story)-[a-f0-9]{14}$/);
    assert.ok(typeof part==='string' && part.trim() && !/[\r\n/]/.test(part));
    assert.ok(Number.isSafeInteger(order) && order>=1 && order<=9999);
    assert.ok(!names.has(id) && !places.has(workId+':'+order),'중복 프로젝트 또는 자료 구분 순서 '+id);
    names.add(id); places.add(workId+':'+order);
    if (typeof item.lock==='string') assert.match(item.lock,lockName);
    const pin=typeof item.lock==='string' ? read(item.lock) : item.lock;
    checkPin(pin);
    const key=pin.project.toLowerCase();
    const works=repos.get(key)??new Set();
    let legacy;
    if(isV4(pin)) {
      coordinates(pin.project,pin.work,pin.commit);
      assert.match(pin.collection_sha256,/^[a-f0-9]{64}$/);
      assert.ok(item.origins && !item.modelReference && !item.abbreviationsLock);
      // The original FRONT data/ and publication/works/ are independent namespaces.
      assert.ok(!works.has('*')&&!works.has(pin.work)&&!works.has(workId),'중복 발행 묶음 '+key);
      works.add(pin.work); works.add(workId);
      if(item.legacy) {
        assert.ok(!item.legacy.legacy && !isV4(item.legacy.lock));
        [legacy]=registry([item.legacy]);
        assert.ok(legacy.id===id && legacy.workId===workId && legacy.pin.project===pin.project &&
          (!legacy.pin.work || legacy.pin.work===pin.work),'이전 계열 불일치');
      }
    } else if(Object.hasOwn(pin,'work')) {
      checkWork(pin.work);
      assert.equal(pin.contract,'3.1.0');
      assert.ok(pin.release.startsWith(pin.work+'-') && key!=='biwoom/jungto-studies');
      assert.match(pin.collection_sha256,/^[a-f0-9]{64}$/);
      assert.ok(!works.has('*') && !works.has(pin.work) && !works.has(workId),'중복 발행 묶음 '+key);
      works.add(pin.work); works.add(workId);
    } else if(id==='jungto-front') {
      assert.ok(!pin.contract && !works.has('*') && !works.has('FRONT') && !works.has(workId),'중복 발행 묶음 '+key);
      works.add('FRONT'); works.add(workId);
    } else {
      assert.ok(!works.size && !pin.contract,'중복 발행 묶음 '+key);
      works.add('*');
    }
    repos.set(key,works);
    if(id==='jungto-front') assert.ok(workId===jungtoWorkId && pin.project==='biwoom/jungto-studies','권두 문헌 ID 보존');
    if(item.lock==='front.lock.json') assert.equal(id,'jungto-front');
    const abbreviationPin=inProject(id,()=>{
      if (!Object.hasOwn(item,'abbreviationsLock')) return;
      assert.match(item.abbreviationsLock,lockName,'약어 잠금 파일명');
      const lock=read(item.abbreviationsLock);
      checkAbbreviationsLock(lock,pin);
      return lock;
    });
    const modelReference=inProject(id,()=>{
      if (!Object.hasOwn(item,'modelReference')) return;
      const {file,sha256}=item.modelReference;
      assert.equal(id,'jungto-front','미지원 모델 출처');
      assert.match(file,lockName);
      const url=new URL(file,import.meta.url);
      assert.ok(fs.lstatSync(url).isFile(),'모델 근거 파일');
      const raw=fs.readFileSync(url);
      assert.equal(createHash('sha256').update(raw).digest('hex'),sha256,'모델 근거 해시');
      return JSON.parse(raw.toString('utf8'));
    });
    return {id,workId,part,order,pin,abbreviationPin,modelReference,...(isV4(pin)?{legacy,origins:item.origins,previousEditions:item.previousEditions}:{})};
  });
}
// 01–05 keep their historical identities. The first work reserves 06–14.
const jungtoUnits={'06':'W001-SUL','07':'W001-SEO','08':'W001-01','09':'W001-02',
  '10':'W001-03','11':'W001-04','12':'W001-05','13':'W001-06','14':'W001-48'};
export function identity(id,unit) {
  if(id==='jungto-front' && ['01','02','03','04','05'].includes(unit)) return frontIdentity(unit);
  const token=createHash('sha256').update('translation-v1/'+id+'/'+unit).digest('hex').slice(0,14);
  return {id:'text-'+token,url:'/text/read/'+token+'/'};
}
/** @returns {Array<{id:string,workId:string,part:string,order:number,pin:any,library:any,abbreviations:any,abbreviationPin?:any,modelReference?:any}>} */
export function loadProjects(action='check',entries=undefined,candidate=undefined) {
  const rows=registry(entries);
  syncWorks(rows.map(p=>isV4(p.pin)?p.legacy:p).filter(Boolean),action);
  function load(project) {
    const {pin}=project;
    if(isV4(pin)) {
      const legacy=project.legacy && load(project.legacy);
      const state=project.id===candidate?.id?candidate.state:loadData(pin,project.workId,action);
      const library=readLibrary(project,state,legacy);
      const candidateHistory=project.id===candidate?.id && candidate.history;
      if(candidateHistory) assert.deepEqual(candidateHistory.lock,project.previousEditions);
      const history=candidateHistory ? candidateHistory.history : loadHistory(state,project.previousEditions,legacy,action);
      library.history=new Map();
      for(const item of history.items) {
        if(!library.history.has(item.unit)) library.history.set(item.unit,[]);
        library.history.get(item.unit).push(item);
      }
      return {...project,library,
        abbreviationPin:legacy?.abbreviationPin,abbreviations:legacy?.abbreviations};
    }
    const library=pin.work ? loadWork(pin,project.workId) : action==='sync' || (action==='ensure' && !fs.existsSync(cache(pin)))
      ? sync(pin) : loadPublished(pin);
    verifyReference(pin,library,project.modelReference);
    const abbreviations=loadAbbreviations(project.abbreviationPin,pin,library,action);
    return {...project,library,abbreviations};
  }
  return rows.map(project=>inProject(project.id,()=>load(project)));
}
/** @param {Array<{id:string,workId:string,part:string,order:number,pin:any,library:any}>} projects */
export function projectDocuments(projects,claimed=new Set()) {
  return [...projects].sort((a,b)=>a.workId.localeCompare(b.workId) || a.order-b.order).flatMap(({id:projectId,workId,part,order,pin,library})=>
    Array.from(/** @type {string[]} */ (library.units)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(unit=>{
      const {id,url}=identity(projectId,unit);
      assert.ok(!claimed.has(id) && !claimed.has(url),'공개 문서 ID·주소 중복 '+url);
      claimed.add(id); claimed.add(url);
      const editions=editionKeys(library,unit);
      const latestKey=readingEdition(library,unit);
      const {manifest,metadata,v4}=library.get(unit,latestKey);
      const first=projectId==='jungto-front' && Object.hasOwn(jungtoUnits,unit);
      if (projectId==='jungto-front' && !v4) for (const key of editions) {
        const work=library.get(unit,key).manifest.review?.work;
        if(first || work?.startsWith('W001-')) assert.ok(first && work===jungtoUnits[unit],'정토십요 편 번호와 내부 편명 불일치');
      }
      const partName=part==='신역'?'신역본':part;
      const section=v4?[partName,...v4.path.map(x=>x.label)].join(' · '):first?'제1요 · 불설아미타경요해':partName;
      const group=v4?v4.path.map(p=>String(p.order).padStart(16,'0')+'-'+p.id).join('/') : section;
      const rank=first?2:order;
      /** @type {Record<string,{rule:string,pilot:boolean,collectionPilot?:boolean}>} */
      const editionMeta=Object.fromEntries(editions.map(key=>[key,{
        rule:String(library.get(unit,key).manifest.rule),pilot:isPilot(library,unit,key),
        ...(!library.get(unit,key).v4 && (library.legacy?.pin??pin).contract==='3.1.0' && key.includes('/D2/') ? {collectionPilot:true} : {}),
      }]));
      const {rule,pilot}=editionMeta[latestKey];
      const labels=[...new Set(readerEditionKeys(editions).map(k=>k.split('/')[1]))].join('·');
      return {
        projectId,workId,unit,id,url,editions,editionMeta,rule,pilot,latestEdition:latestKey,part:section,
        readerEditions:readerEditionKeys(editions),archive:readerArchive(library,pin,unit,editions),
        partKey:String(rank).padStart(4,'0')+'.'+group,
        publication:v4,
        title:v4?v4.label+' · '+metadata.title:metadata.title, date:manifest.date, rights:manifest.rights,
        source:pin.project+'/'+(library.catalog.work??manifest.review?.work??'FRONT')+'/'+unit,
        description:[metadata.author,labels+' 공개',editionLabel(manifest.stage,true)+' '+latestKey,displayLabel(manifest),
          pilot ? '시범본 · 예외 공개 · 인간 전편 감수 전' : displayWarning(manifest.warning)].filter(Boolean).join(' · '),
      };
    }).sort((a,b)=>a.publication && b.publication
      ? a.partKey.localeCompare(b.partKey,'en',{numeric:true}) || a.publication.order-b.publication.order : 0));
}

// An upgrade must continue to serve every fixed citation from the previous release.
export function changes(previous,next) {
  if(previous && previous.catalog.work){
    assert.equal(next.catalog.work,previous.catalog.work,'작품 변경');
    assert.equal(next.catalog.language,previous.catalog.language,'원전 언어 변경');
  }
  const added=[];
  for (const unit of previous?.units ?? []) {
    assert.ok(next.units.includes(unit),'기존 편 누락 '+unit);
    for (const key of editionKeys(previous,unit)) {
      const old=previous.get(unit,key).manifest;
      assert.ok(Object.hasOwn(next.catalog.units[unit].versions,key),'기존 판 누락 '+unit+' '+key);
      const current=next.get(unit,key).manifest;
      assert.equal(current.citation,old.citation,'판 인용 주소 변경 '+key);
      for (const file of [old.citation+'/manifest.json',...Object.values(old.assets),...Object.keys(old.files).map(name=>old.citation+'/'+name)]) {
        assert.equal(next.catalog.files[file]?.sha256,previous.catalog.files[file]?.sha256,'고정판 변경 '+file);
      }
      assert.equal(current.stamp,old.stamp,'판 내용 변경 '+key);
    }
  }
  for(const unit of next.units) {
    const before=previous?.catalog.units[unit]?.versions ?? {};
    for(const key of editionKeys(next,unit)) if(!Object.hasOwn(before,key)) added.push({unit,key});
  }
  return added;
}

export {abbreviationsForUnit} from './abbreviations.mjs';
export {editionSelection} from './editions.mjs';
export {editionInfo, comparisonKeys, readerDocument, readingEdition, latestEdition, editionKeys} from './front-release.mjs';
