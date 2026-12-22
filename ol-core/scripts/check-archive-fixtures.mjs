import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { hash } from './lib/content.mjs';
import { projectPaths, contentFile, relativeContentPath } from './lib/paths.mjs';
import { archiveFiles, verifyArchive } from './lib/translation-archive.mjs';
import { readerKey } from './lib/reader-cache.mjs';
import { resultCache } from './lib/incremental.mjs';

function scratch(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'biwoom-archive-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  return root;
}
function fixture(t) {
  const root = scratch(t);
  const paths = projectPaths(root);
  const seriesKey = 'text/001.분류/001.문헌';
  const key = seriesKey+'/01.번역/1.md';
  const body = '# 문헌\n\n본문';
  const work = 'text-11111111111111';
  const item = { id:'story-01010101010101', url:'/text/read/01010101010101/', date:'2026-11-25',
    hash:hash(body), bytes:Buffer.byteLength(body) };
  const registry = {files:{[key]:{...item,seriesKey},[seriesKey+'/index.md']:{id:work}}};
  const data = {schema:'biwoom.translation-archive/1',works:{[work]:1},files:{[key]:item}};
  const bytes = JSON.stringify(data);
  const pin = {project:'biwoom/translation-archive',commit:'a'.repeat(40),works:data.works,catalog_sha256:hash(bytes)};
  const dir = path.join(paths.archives,pin.commit);
  const write = (file,value) => {
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,value);
  };
  write(paths.archiveLock,JSON.stringify(pin));
  write(path.join(dir,'catalog.json'),bytes);
  write(path.join(dir,key),body);
  return {root,paths,dir,key,registry,body,data,pin,write};
}

test('archive uses the logical vault path and rejects duplicate manuscripts and identity drift',t=>{
  const {root,paths,dir,key,registry,body,write}=fixture(t);
  assert.deepEqual(archiveFiles(registry,root),[path.join(dir,key)]);
  assert.equal(contentFile(key.normalize('NFD'),root),path.join(dir,key));
  assert.equal(relativeContentPath(path.join(dir,key),root),key);
  registry.files[key].date='2026-11-26';
  assert.throws(()=>archiveFiles(registry,root),/date/);
  registry.files[key].date='2026-11-25';
  write(path.join(paths.content,key),body);
  assert.throws(()=>archiveFiles(registry,root),/Duplicate archive/);
});

test('archive fails closed on tampering, extra files, symlinks and missing manuscripts',t=>{
  const {root,dir,key,registry,body,write}=fixture(t);
  const file=path.join(dir,key);
  write(file,body.replace('본문','다름'));
  assert.throws(()=>archiveFiles(registry,root));
  fs.unlinkSync(file);
  assert.throws(()=>archiveFiles(registry,root),/inventory/);
  fs.symlinkSync(path.join(dir,'catalog.json'),file);
  assert.throws(()=>archiveFiles(registry,root));
  fs.unlinkSync(file);
  write(file,body);
  write(path.join(dir,'unexpected.md'),'extra');
  assert.throws(()=>archiveFiles(registry,root),/inventory/);
});

test('an altered catalogue or an unsafe path cannot be joined to the archive root',t=>{
  const {root,dir,registry,data,pin,write}=fixture(t);
  data.files['text/a/../b/1.md']={};
  const bytes=JSON.stringify(data);
  write(path.join(dir,'catalog.json'),bytes);
  assert.throws(()=>archiveFiles(registry,root),/hash mismatch/);
  assert.throws(()=>verifyArchive(dir,{...pin,catalog_sha256:hash(bytes)},registry,root),/\.\./);
});

test('cache checks both identity and input, recovers after corruption and honors cold mode',t=>{
  const root=scratch(t);
  const cache=resultCache('test',root,false);
  cache.write('a','k','원고');
  assert.equal(cache.read('a','k'),'원고');
  assert.equal(cache.read('a','k2'),undefined);
  assert.equal(cache.read('b','k'),undefined);
  assert.equal(resultCache('test',root,true).read('a','k'),undefined);
  const dir=path.join(projectPaths(root).incremental,'test');
  const file=path.join(dir,fs.readdirSync(dir)[0]);
  fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('원고','변조'));
  assert.equal(cache.read('a','k'),undefined);
  fs.writeFileSync(file,'{');
  assert.equal(cache.read('a','k'),undefined);
  cache.write('a','k','원고');
  assert.equal(cache.read('a','k'),'원고');
});

test('a correction changes one page, navigation and edition changes invalidate their dependents',()=>{
  const entries=['a','b','c'].map(id=>({id,data:{title:id,url:'/read/'+id+'/',part:'번역'},body:id}));
  const part={entries,key:'1',label:'번역'};
  const series={parts:[part],entries};
  const keys=(rules='r',pin='pin',edition=undefined)=>entries.map((entry,index)=>
    readerKey(rules,series,{part,index,entry,edition},pin));
  const before=keys();
  entries[1].body='교정';
  assert.deepEqual(keys().map((key,i)=>key===before[i]),[true,false,true]);
  const revised=keys();
  entries[1].data.title='새 표제';
  assert.ok(keys().every((key,i)=>key!==revised[i]));
  const retitled=keys();
  for (const changed of [keys('style'),keys('r','other'),keys('r','pin','C01/R1/p001')]) {
    assert.ok(changed.every((key,i)=>key!==retitled[i]));
  }
  series.guide = {shared:[{title:'일러두기',html:'안내'}]};
  const guided = keys();
  series.guide.shared[0].html = '고친 안내';
  assert.ok(keys().every((key,i) => key !== guided[i]), '안내 수정은 모든 편의 리더기에 반영');
  delete series.guide;
  entries.push({id:'d',data:{title:'추가',url:'/read/d/',part:'번역'}});
  assert.ok(retitled.every((key,i)=>keys()[i]!==key));
});
