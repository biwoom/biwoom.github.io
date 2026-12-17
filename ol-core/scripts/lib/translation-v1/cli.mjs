import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {isMainModule,contentFile,projectPaths} from '../paths.mjs';
import {readRegistry,normalize,isPublicSource} from '../content.mjs';
import {loadAbbreviations,abbreviationsForUnit} from './abbreviations.mjs';
import {verifyReference} from './models.mjs';
import {checkCoordinates,extract,editionKeys,latestEdition,loadPublished,keepRelease,withRelease} from './front-release.mjs';
import {checkWork,loadWork,extractWork,keepWork} from './collection.mjs';
import {registry,projectFile,projectDocuments,loadProjects,changes,readerEditionKeys} from './projects.mjs';

import {parseArgs} from 'node:util';
import {visit,isV4} from './v4/store.mjs';
import {continuity,parse as parseRegistry} from './v4/contract.mjs';
import {readLibrary} from './v4/reader.mjs';
import {indexStoryTags} from '../story-tags.mjs';

const hash=buffer=>createHash('sha256').update(buffer).digest('hex');
const git=(dir,...args)=>execFileSync('git',['--git-dir',dir,...args],{maxBuffer:16*1024*1024});
const describe=(lib,table)=>lib.units.map(unit=>({
  unit,latest:latestEdition(lib,unit),editions:editionKeys(lib,unit),
  ...(table && (!lib.legacy || Object.hasOwn(lib.legacy.library.catalog.units,unit)) && {
    abbreviations:abbreviationsForUnit(table,lib.legacy?.library??lib,unit).flatMap(g=>g.entries).length}),
}));

export function projectStatus({id,pin,library,abbreviationPin,abbreviations,previousEditions}) {
  return {id,project:pin.project,release:pin.release,commit:pin.commit,units:describe(library,abbreviations),previousEditions,
    abbreviations:abbreviations && {commit:abbreviationPin.commit,groups:abbreviations.groups.length,
      entries:abbreviations.groups.flatMap(g=>g.entries).length}};
}

// Inspection never puts unregistered data in the site cache.
export function inspectCommit(dir,project,commit,folder,release,previous) {
  checkCoordinates(project,release??'auto');
  assert.match(commit,/^[0-9a-f]{40}$/);
  const from=file=>git(dir,'show',commit+':'+file);
  const catalogHash=hash(from('data/catalog.json'));
  const files=git(dir,'ls-tree','-r','--name-only',commit,'--','releases').toString().trim().split('\n')
    .filter(f=>/^releases\/[a-zA-Z0-9][\w.-]*\.json$/.test(f) && (!release || f==='releases/'+release+'.json'));
  const candidates=files.map(file=>{const raw=from(file);return {file,raw,r:JSON.parse(raw)};})
    .filter(({r})=>r.project===project && r.status==='approved' && !Object.hasOwn(r,'rehearsal') && r.catalog_sha256===catalogHash);
  assert.equal(candidates.length,1,'현재 목록과 일치하는 승인 확인서 하나를 지정하세요.');
  const {file,raw,r}=candidates[0];
  assert.equal(file,'releases/'+r.release+'.json');
  const lock={project,commit,release:r.release,receipt_sha256:hash(raw),catalog_sha256:catalogHash,package_sha256:r.package_sha256};
  const lib=extract(dir,lock,folder);
  return {lock, added:changes(previous,lib), units:describe(lib)};
}
function inspect(repo,release,commit='HEAD',previous) {
  checkCoordinates(repo,release??'auto');
  return withRelease(repo,commit,(dir,sha,folder)=>inspectCommit(dir,repo,sha,folder,release,previous));
}
function inspectWork(dir,project,commit,folder,work,workId,previous) {
  const {lock,library}=extractWork(dir,project,commit,folder,work,workId);
  return {lock,added:changes(previous,library),units:describe(library)};
}
const openProject=p=>p.pin.work ? loadWork(p.pin,p.workId) : loadPublished(p.pin);
export function requireWork(workId,content=readRegistry(),explicit=false) {
  const name=Object.keys(content.files).find(key=>content.files[key].id===workId);
  assert.ok(name?.startsWith('text/') && name.endsWith('/index.md') && isPublicSource(name,content),
    'content/text의 공개 문헌 index.md ID가 필요합니다. '+workId);
  const meta=normalize(name,fs.readFileSync(contentFile(name),'utf8'),content);
  assert.ok(meta.published && meta.kind==='series','문헌정보 ID를 지정하세요. '+workId);
  if(explicit) assert.ok(['text','literature'].includes(meta.libraryKind) &&
    meta.libraryKind===content.files[name].libraryKind,'문헌 소개에 libraryKind를 선언하고 주소 대장을 준비하세요.');
  return meta.seriesUrl;
}
function checkWorks(projects) {
  const content=readRegistry();
  for (const {workId,pin} of projects) requireWork(workId,content,isV4(pin));
  const docs=projectDocuments(projects,new Set(Object.values(content.files).flatMap(f=>[f.id,f.url])));
  indexStoryTags(docs.map(d=>({source:d.source,storyTags:d.publication?.storyTags})));
}
function publish([cmd,...args]) {
  const fields={inspect:['repo','work','work-id','commit'],register:['repo','work','work-id','commit','id','order','part'],
    updates:['id','work'],upgrade:['id','commit','work'],history:['id','commit','checkout']};
  assert.ok(Object.hasOwn(fields,cmd),'publication inspect | register | updates | upgrade | history');
  const {values:o}=parseArgs({args,options:Object.fromEntries(fields[cmd].map(k=>[k,{type:'string'}]))});
  const saved=fs.readFileSync(projectFile,'utf8'), rows=parseRegistry(Buffer.from(saved),'projects.json');
  const prev=rows.find(row=>row.id===o.id);
  if(cmd==='history') {
    const project=registry(rows).find(p=>p.id===o.id);
    assert.ok(project && isV4(project.pin),'기존 4.0.0 등록 필요');
    assert.match(o.commit,/^[0-9a-f]{40}$/);
    const {pin,workId,legacy}=project;
    const old=legacy && loadProjects('check',[prev.legacy])[0];
    return visit(pin.project,pin.work,workId,o.commit,(state,lock,_keep,readHistory)=>{
      assert.deepEqual(lock,{...pin,commit:o.commit},'목록 등록 중 기존 발행 변경');
      const history=readHistory(old);
      prev.previousEditions=history.lock;
      checkWorks(loadProjects('check',rows,{id:prev.id,state,history}));
      history.keep();
      replaceRegistration(rows,saved);
      return {id:prev.id,previousEditions:history.lock,items:history.history.items.length};
    },o.checkout);
  }
  const write=cmd==='register'||cmd==='upgrade';
  const update=cmd==='updates'||cmd==='upgrade';
  if(cmd!=='inspect') assert.ok(o.id && !!prev===update,'등록·갱신 대상 확인');
  if(write) assert.match(o.commit,/^[0-9a-f]{40}$/,'승인한 전체 커밋 필요');
  const prior=prev && loadProjects().find(p=>p.id===o.id);
  const repo=prior?.pin.project??o.repo, workId=prior?.workId??o['work-id'];
  const work=prior?.pin.work??o.work;
  if(o.work && prior) assert.ok(!prior.pin.work,'문헌 변경 금지');
  if(update && !work) throw new Error('문헌 코드가 없는 기존 등록을 처음 승계할 때 --work를 지정하세요.');
  requireWork(workId,readRegistry(),true);
  return visit(repo,work,workId,o.commit??'HEAD',(state,lock,keep,readHistory)=>{
    const old=prior?.library.v4;
    if(old) continuity(old,state);
    const added=[...state.records.keys()].filter(key=>!old?.records.has(key));
    const origins=Object.fromEntries([...state.records.keys()].map(key=>[key,prev?.origins?.[key]??lock.commit]));
    let legacy=old?prior.library.legacy:prior;
    if(cmd==='inspect' && state.catalog.legacy) {
      const candidates=loadProjects().map(p=>p.library.v4?p.library.legacy:p).filter(p=>
        p?.pin.project===repo && p.workId===workId && (!p.pin.work||p.pin.work===work) &&
        hash(JSON.stringify(p.pin))===state.catalog.legacy.lock_sha256);
      assert.equal(candidates.length,1,'승계할 기존 등록 확인');
      [legacy]=candidates;
    }
    const history=readHistory(legacy);
    const next=readLibrary({pin:lock,origins},state,legacy);
    const before=prior?.library??legacy?.library;
    const readers=unit=>readerEditionKeys(editionKeys(next,unit));
    const affected=next.units.flatMap(unit=>{
      const seen=before?.catalog.units[unit];
      const current=seen ? latestEdition(before,unit) : null;
      const selected=latestEdition(next,unit);
      const view=next.get(unit,selected);
      const previous=current && before.get(unit,current);
      const stages=readers(unit);
      const priorStages=seen?readerEditionKeys(editionKeys(before,unit)):[];
      if(current===selected && previous?.v4?.digest===view.v4?.digest && stages.join()===priorStages.join()) return [];
      return [{unit,current,selected,rights:view.manifest.rights,warning:view.manifest.warning,
        readers:['canonical',...stages],retired:priorStages.filter(k=>!stages.includes(k)),navigationChanged:!previous ||
          previous.metadata.title!==view.metadata.title || previous.v4?.order!==view.v4?.order ||
          JSON.stringify(previous.v4?.path)!==JSON.stringify(view.v4?.path)}];
    });
    const report={lock,added,affected,previousEditions:history.lock,
      currentEditions:Object.fromEntries(next.units.map(unit=>[unit,readers(unit)])),
      archived:history.history.items.map(({unit,key})=>unit+'/'+key),units:state.catalog.units.map(u=>u.unit)};
    if(!write) return report;
    if(prev) {
      assert.ok(!old || old.lock.receipt_sha256!==lock.receipt_sha256,'해당 문헌의 새 발행이 없습니다.');
      rows[rows.indexOf(prev)]={id:prev.id,workId,part:prev.part,order:prev.order,lock,origins,
        legacy:old ? prev.legacy : prev};
    } else rows.push({id:o.id,workId,part:o.part,order:Number(o.order),lock,origins});
    rows.find(row=>row.id===o.id).previousEditions=history.lock;
    checkWorks(loadProjects('check',rows,{id:o.id,state,history}));
    assert.equal(fs.readFileSync(projectFile,'utf8'),saved,'등록 목록 변경 감지');
    history.keep();
    keep();
    replaceRegistration(rows,saved);
    return report;
  });
}
function replaceRegistration(rows,saved) {
  const temp=new URL('./projects.'+process.pid+'.tmp',projectFile);
  fs.writeFileSync(temp,JSON.stringify(rows,null,2)+'\n',{flag:'wx'});
  try {
    assert.equal(fs.readFileSync(projectFile,'utf8'),saved,'등록 목록 변경 감지');
    fs.renameSync(temp,projectFile);
  } finally { if(fs.existsSync(temp)) fs.unlinkSync(temp); }
}
function run([cmd,...args]) {
  if(cmd==='publication') return publish(args);
  if (['check','sync','ensure'].includes(cmd)) {
    const projects=loadProjects(cmd);
    checkWorks(projects);
    return projects.map(projectStatus);
  }
  if(cmd==='inspect') return inspect(...args.slice(0,3));
  if(cmd==='inspect-work') {
    const [repo,work,workId,commit='HEAD']=args;
    checkWork(work); requireWork(workId);
    return withRelease(repo,commit,(dir,sha)=>inspectWork(dir,repo,sha,null,work,workId));
  }
  if(cmd==='updates') {
    const projects=loadProjects();
    for (const id of args) assert.ok(projects.some(p=>p.id===id),'미등록 프로젝트 '+id);
    return projects.filter(p=>!args.length || args.includes(p.id)).map(p=>({
      id:p.id,current:p.pin.commit,...(isV4(p.pin) ? publish(['updates','--id',p.id]) : p.pin.work
        ? withRelease(p.pin.project,'HEAD',(dir,sha)=>inspectWork(dir,p.pin.project,sha,null,p.pin.work,p.workId,p.library))
        : inspect(p.pin.project,undefined,'HEAD',p.library)),
    }));
  }
  const collection=cmd==='register-work' || cmd==='upgrade-work';
  if(collection || cmd==='register' || cmd==='upgrade') {
    const [id,repo,release,commit,workId,order,part]=args;
    assert.match(commit,/^[0-9a-f]{40}$/,'승인한 전체 커밋 필요');
    const saved=fs.readFileSync(projectFile,'utf8'), rows=parseRegistry(Buffer.from(saved),'projects.json');
    const prior=registry(rows).find(p=>p.id===id);
    assert.equal(Boolean(prior),cmd.startsWith('upgrade'),'등록과 갱신을 구분하세요.');
    assert.ok(!isV4(prior?.pin),'publication upgrade 명령을 사용하세요.');
    if(collection) checkWork(release);
    if(prior) {
      assert.equal(prior.pin.project,repo);
      assert.equal(prior.pin.work,collection ? release : undefined,'문헌 코드 변경 금지');
    }
    const count=prior ? 4 : 7;
    assert.ok(collection ? args.length===count : [count,count+1].includes(args.length),'프로젝트 입력 항목을 확인하세요.');
    const abbreviationsLock=args[count];
    requireWork(prior?.workId ?? workId);
    const previous=prior && openProject(prior);
    checkCoordinates(repo,release);
    const report=withRelease(repo,commit,(dir,sha,folder)=>{
      const result=collection
        ? inspectWork(dir,repo,sha,folder,release,prior?.workId??workId,previous)
        : inspectCommit(dir,repo,sha,folder,release,previous);
      if (prior) {
        assert.ok(prior.pin.commit===commit || prior.pin.receipt_sha256!==result.lock.receipt_sha256,
          '발행 확인서가 같은 커밋은 번역판 갱신 대상이 아닙니다.');
        rows.find(p=>p.id===id).lock=result.lock;
      }
      else rows.push({id,workId,part,order:Number(order),lock:result.lock});
      if (abbreviationsLock) rows.find(p=>p.id===id).abbreviationsLock=abbreviationsLock;
      const projects=registry(rows);
      const verified=collection ? keepWork(folder,result.lock,prior?.workId??workId) : keepRelease(folder,result.lock);
      checkWorks(projects.map(p=>{
        if(isV4(p.pin)) return loadProjects('check',[rows.find(row=>row.id===p.id)])[0];
        const library=p.id===id ? verified : openProject(p);
        try {
          verifyReference(p.pin,library,p.modelReference);
          loadAbbreviations(p.abbreviationPin,p.pin,library,'ensure');
        }
        catch(error) { throw new Error('역경프로젝트 '+p.id+': '+error.message,{cause:error}); }
        return {...p,library};
      }));
      return result;
    },projectPaths().astro);
    replaceRegistration(rows,saved);
    return report;
  }
  throw new Error('inspect-work OWNER/REPO WORK WORK_ID [COMMIT] | register-work ID OWNER/REPO WORK COMMIT WORK_ID ORDER PART | upgrade-work ID OWNER/REPO WORK COMMIT | check | ensure | sync | inspect OWNER/REPO [RELEASE [COMMIT]] | updates [ID] | register ID OWNER/REPO RELEASE COMMIT WORK_ID ORDER PART [ABBR.lock.json] | upgrade ID OWNER/REPO RELEASE COMMIT [ABBR.lock.json]');
}
if (isMainModule(import.meta.url)) console.log(JSON.stringify(run(process.argv.slice(2)),null,2));
