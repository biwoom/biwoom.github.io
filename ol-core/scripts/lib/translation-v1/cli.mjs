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
import {registry,projectFile,projectDocuments,loadProjects,changes} from './projects.mjs';

const hash=buffer=>createHash('sha256').update(buffer).digest('hex');
const git=(dir,...args)=>execFileSync('git',['--git-dir',dir,...args],{maxBuffer:16*1024*1024});
const describe=(lib,table)=>lib.units.map(unit=>({
  unit,latest:latestEdition(lib,unit),editions:editionKeys(lib,unit),
  ...(table && {abbreviations:abbreviationsForUnit(table,lib,unit).flatMap(g=>g.entries).length}),
}));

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
export function requireWork(workId,content=readRegistry()) {
  const name=Object.keys(content.files).find(key=>content.files[key].id===workId);
  assert.ok(name?.startsWith('text/') && name.endsWith('/index.md') && isPublicSource(name,content),
    'content/text의 공개 문헌 index.md ID가 필요합니다. '+workId);
  const meta=normalize(name,fs.readFileSync(contentFile(name),'utf8'),content);
  assert.ok(meta.published && meta.kind==='series','문헌정보 ID를 지정하세요. '+workId);
  return meta.seriesUrl;
}
function checkWorks(projects) {
  const content=readRegistry();
  for (const {workId} of projects) requireWork(workId,content);
  projectDocuments(projects,new Set(Object.values(content.files).flatMap(f=>[f.id,f.url])));
}
function run([cmd,...args]) {
  if (['check','sync','ensure'].includes(cmd)) {
    const projects=loadProjects(cmd);
    checkWorks(projects);
    return projects.map(({id,pin,library,abbreviationPin,abbreviations})=>({
      id,project:pin.project,release:pin.release,commit:pin.commit,units:describe(library,abbreviations),
      abbreviations:abbreviations && {commit:abbreviationPin.commit,groups:abbreviations.groups.length,
        entries:abbreviations.groups.flatMap(g=>g.entries).length},
    }));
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
      id:p.id,current:p.pin.commit,...(p.pin.work
        ? withRelease(p.pin.project,'HEAD',(dir,sha)=>inspectWork(dir,p.pin.project,sha,null,p.pin.work,p.workId,p.library))
        : inspect(p.pin.project,undefined,'HEAD',p.library)),
    }));
  }
  const collection=cmd==='register-work' || cmd==='upgrade-work';
  if(collection || cmd==='register' || cmd==='upgrade') {
    const [id,repo,release,commit,workId,order,part]=args;
    assert.match(commit,/^[0-9a-f]{40}$/,'승인한 전체 커밋 필요');
    const saved=fs.readFileSync(projectFile,'utf8'), rows=JSON.parse(saved);
    const prior=registry(rows).find(p=>p.id===id);
    assert.equal(Boolean(prior),cmd.startsWith('upgrade'),'등록과 갱신을 구분하세요.');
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
    const temp=new URL('./projects.'+process.pid+'.tmp',projectFile);
    fs.writeFileSync(temp,JSON.stringify(rows,null,2)+'\n',{flag:'wx'});
    try {
      assert.equal(fs.readFileSync(projectFile,'utf8'),saved,'등록 목록 변경 감지');
      fs.renameSync(temp,projectFile);
    } finally { if(fs.existsSync(temp)) fs.unlinkSync(temp); }
    return report;
  }
  throw new Error('inspect-work OWNER/REPO WORK WORK_ID [COMMIT] | register-work ID OWNER/REPO WORK COMMIT WORK_ID ORDER PART | upgrade-work ID OWNER/REPO WORK COMMIT | check | ensure | sync | inspect OWNER/REPO [RELEASE [COMMIT]] | updates [ID] | register ID OWNER/REPO RELEASE COMMIT WORK_ID ORDER PART [ABBR.lock.json] | upgrade ID OWNER/REPO RELEASE COMMIT [ABBR.lock.json]');
}
if (isMainModule(import.meta.url)) console.log(JSON.stringify(run(process.argv.slice(2)),null,2));
