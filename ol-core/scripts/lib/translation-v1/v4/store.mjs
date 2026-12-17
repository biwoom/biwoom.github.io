import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {projectPaths} from '../../paths.mjs';
import {withRelease,checkCoordinates,replaceVerified} from '../front-release.mjs';
import {verify,sha} from './contract.mjs';
import {historyPath,verifyHistory} from '../previous-editions.mjs';

const {astro,root}=projectPaths();
export const isV4=pin=>pin?.contract==='4.0.0';
export function coordinates(project,work,commit) {
  checkCoordinates(project,work);
  assert.match(work,/^[A-Z][A-Z0-9]{1,15}$/);
  assert.match(commit,/^(HEAD|[a-f0-9]{40})$/);
}
function fixtureRoot() {
  const dir=process.env.BIWOOM_V4_FIXTURES;
  if(!dir) return;
  const tmp=fs.realpathSync(os.tmpdir());
  assert.ok(!process.env.CI && !fs.existsSync(path.join(root,'.git')) &&
    fs.realpathSync(root).startsWith(tmp+path.sep+'biwoom-v4-') &&
    fs.realpathSync(dir)===path.join(fs.realpathSync(root),'.astro','fixture-git'),
    '모의 발행은 임시 사본에서만 허용합니다.');
  return dir;
}
const location=pin=>path.join(astro,'translation-v1',fixtureRoot() && pin.project.startsWith('example/')?'simulation':'v4',pin.project,pin.work,pin.commit);
const git=(dir,args,input)=>execFileSync('git',['--git-dir',dir,...args],{input,maxBuffer:540*1024*1024,timeout:120000});
function collect(dir,sha,work) {
  const files=new Map(), ids=[];
  const tree=git(dir,['ls-tree','-rlz',sha,'--','publication/catalog.json','publication/works/'+work]);
  let sum=0;
  for(const record of tree.toString().split('\0').filter(Boolean)) {
    const match=/^100644 blob ([a-f0-9]{40}) +(\d+)\t([\w./-]+)$/.exec(record);
    assert.ok(match && !match[3].includes('..') && !files.has(match[3]),'지원하지 않는 공개 파일 '+record);
    assert.ok(+match[2]<=16*1024*1024 && (sum+=+match[2])<=512*1024*1024,'공개 파일 크기');
    ids.push(match[1]); files.set(match[3],null);
  }
  assert.ok(ids.length,'publication/catalog.json');
  const bytes=git(dir,['cat-file','--batch'],ids.join('\n')+'\n');
  let offset=0,i=0;
  for(const name of files.keys()) {
    const end=bytes.indexOf(10,offset);
    const [oid,type,len]=bytes.toString('ascii',offset,end).split(' ');
    assert.ok(oid===ids[i++] && type==='blob' && end>offset);
    offset=end+1+Number(len);
    files.set(name,bytes.subarray(end+1,offset++));
  }
  assert.equal(offset,bytes.length);
  return files;
}
function inspect(files,project,work,workId) {
  const unused=new Set(files.keys());
  const state=verify(name=>{
    assert.ok(unused.delete(name),'공개 파일 누락 '+name);
    return files.get(name);
  },project,work,workId,!!fixtureRoot() && project.startsWith('example/'));
  assert.equal(unused.size,0,'미등록 공개 파일 '+unused.values().next().value);
  return state;
}
function cached(pin,workId) {
  const folder=location(pin),files=new Map();
  assert.ok(fs.lstatSync(folder).isDirectory());
  for(const row of fs.readdirSync(folder,{recursive:true,withFileTypes:true})) {
    if(row.isDirectory()) continue;
    assert.ok(row.isFile(),'일반 파일만 허용');
    const file=path.join(row.parentPath,row.name);
    files.set(path.relative(folder,file).split(path.sep).join('/'),fs.readFileSync(file));
  }
  const data=inspect(files,pin.project,pin.work,workId);
  assert.deepEqual({...data.lock,commit:pin.commit},pin,'공개 잠금 불일치');
  return data;
}
// For an offline operator audit, read the same tree and enforce the same file allow-list.
export function inspectGit(dir,pin,workId) {
  coordinates(pin.project,pin.work,pin.commit);
  const files=collect(dir,pin.commit,pin.work);
  const state=inspect(files,pin.project,pin.work,workId);
  assert.deepEqual({...state.lock,commit:pin.commit},pin,'공개 Git 잠금 불일치');
  return {files,state};
}
// Only verified, commit-pinned reading documents have a GitHub reading link.
// Bind each document to the exact edition blob in that same commit.
function readingFiles(history,legacy,withCommit) {
  const files=new Map();
  for(const {unit,key,reading,source_sha256} of history.items) {
    if(!reading) continue;
    const source=legacy.library.get(unit,key).manifest.assets.source;
    withCommit(reading.commit,read=>{
      for(const [name,digest,ext] of [[reading.path,reading.sha256,'.md'],[source,source_sha256,'.json']]) {
        const file=digest+ext;
        const bytes=read(file,name);
        assert.equal(sha(bytes),digest,'이전판 읽기 자료 불일치 '+key);
        files.set(file,bytes);
      }
    });
  }
  return files;
}
// Kept outside the 4.0.0 package digest, so a history-only commit can be
// registered without changing the original edition lock or citation origins.
export function historyFromGit(dir,commit,state,legacy,remote=false) {
  assert.match(commit,/^[0-9a-f]{40}$/);
  const name=historyPath(state.lock.work);
  const ref=git(dir,['ls-tree','-z',commit,'--',name]).toString();
  const oid=/^100644 blob ([a-f0-9]{40})\t/.exec(ref)?.[1];
  assert.ok(oid && ref==='100644 blob '+oid+'\t'+name+'\0','이전판 목록 누락 '+name);
  assert.ok(Number(git(dir,['cat-file','-s',oid]))<=16*1024*1024,'이전판 목록 크기');
  const bytes=git(dir,['cat-file','blob',oid]);
  const history=verifyHistory(bytes,state,legacy);
  const proofs=readingFiles(history,legacy,(revision,verify)=>{
    const check=repo=>verify((_,name)=>{
      const ref=revision+':'+name;
      assert.ok(Number(git(repo,['cat-file','-s',ref]))<=16*1024*1024,'이전판 자료 크기');
      return git(repo,['cat-file','blob',ref]);
    });
    if(remote && revision!==commit) withRelease(state.lock.project,revision,check,astro);
    else check(dir);
  });
  const lock={commit,sha256:sha(bytes)};
  function keep() {
    const tmp=fs.mkdtempSync(path.join(astro,'.history-'));
    try {
      const folder=path.join(tmp,'bundle');
      fs.mkdirSync(folder);
      fs.writeFileSync(path.join(folder,'index.json'),bytes,{flag:'wx'});
      for(const [name,data] of proofs) fs.writeFileSync(path.join(folder,name),data,{flag:'wx'});
      return replaceVerified(folder,historyLocation(state,lock),()=>cachedHistory(state,lock,legacy));
    } finally { fs.rmSync(tmp,{recursive:true,force:true}); }
  }
  return {history,bytes,lock,keep};
}
function historyLocation(state,lock) {
  return path.join(astro,'translation-v1','previous-editions',state.lock.project,state.lock.work,lock.commit);
}
function cachedHistory(state,lock,legacy) {
  const folder=historyLocation(state,lock);
  assert.ok(fs.lstatSync(folder).isDirectory());
  const read=name=>{
    const file=path.join(folder,name),stat=fs.lstatSync(file);
    assert.ok(stat.isFile() && stat.size<=16*1024*1024);
    return fs.readFileSync(file);
  };
  const bytes=read('index.json');
  assert.equal(sha(bytes),lock.sha256,'이전판 목록 잠금 불일치');
  const history=verifyHistory(bytes,state,legacy);
  const proofs=readingFiles(history,legacy,(_,verify)=>verify(read));
  assert.deepEqual(fs.readdirSync(folder).sort(),['index.json',...proofs.keys()].sort());
  return history;
}
export function loadHistory(state,lock,legacy,action) {
  assert.ok(lock,'이전판 목록 미등록 '+state.lock.work);
  assert.deepEqual(Object.keys(lock).sort(),['commit','sha256']);
  assert.match(lock.commit,/^[0-9a-f]{40}$/);
  assert.match(lock.sha256,/^[0-9a-f]{64}$/);
  if(action==='sync'||(action==='ensure'&&!fs.existsSync(historyLocation(state,lock)))) {
    const open=dir=>{
      const result=historyFromGit(dir,lock.commit,state,legacy,repo.startsWith('biwoom/'));
      assert.deepEqual(result.lock,lock,'이전판 목록 잠금 불일치');
      return result.keep();
    };
    const repo=state.lock.project;
    if(repo.startsWith('example/')) return open(path.join(fixtureRoot(),repo,'.git'));
    return withRelease(repo,lock.commit,open,astro);
  }
  return cachedHistory(state,lock,legacy);
}
export function visit(project,work,workId,commit,callback,checkout=undefined) {
  coordinates(project,work,commit);
  const local=fixtureRoot();
  assert.match(project,local ? /^example\/[a-z0-9][a-z0-9-]*$/ : /^biwoom\/[a-z0-9][a-z0-9-]*$/,'운영·시험 저장소 구분');
  const open=(dir,sha,folder)=>{
    const files=collect(dir,sha,work);
    const data=inspect(files,project,work,workId);
    const pin={...data.lock,commit:sha};
    return callback(data,pin,()=>{
      for(const [name,bytes] of files) {
        const file=path.join(folder,name);
        fs.mkdirSync(path.dirname(file),{recursive:true});
        fs.writeFileSync(file,bytes,{flag:'wx'});
      }
      return replaceVerified(folder,location(pin),()=>cached(pin,workId));
    },legacy=>historyFromGit(dir,sha,data,legacy,!checkout && !local));
  };
  if(checkout) {
    assert.ok(!local && !process.env.CI && commit!=='HEAD','공개 Git 작업 사본 확인');
    const dir=path.join(fs.realpathSync(checkout),'.git');
    assert.equal(git(dir,['remote','get-url','origin']).toString().trim(),'https://github.com/'+project+'.git');
    assert.equal(git(dir,['rev-parse',commit+'^{commit}']).toString().trim(),commit);
    return open(dir,commit,null); // metadata-only registration never installs edition files
  }
  if(!local) return withRelease(project,commit,open,astro);
  const dir=path.join(local,project,'.git');
  const sha=git(dir,['rev-parse',commit+'^{commit}']).toString().trim();
  const temp=fs.mkdtempSync(path.join(astro,'simulation-'));
  try { return open(dir,sha,path.join(temp,'bundle')); }
  finally { fs.rmSync(temp,{force:true,recursive:true}); }
}
export function loadData(pin,workId,action) {
  coordinates(pin.project,pin.work,pin.commit);
  if(action==='sync'||(action==='ensure'&&!fs.existsSync(location(pin)))) {
    return visit(pin.project,pin.work,workId,pin.commit,(_,lock,keep)=>{
      assert.deepEqual(lock,pin);
      return keep();
    });
  }
  return cached(pin,workId);
}
