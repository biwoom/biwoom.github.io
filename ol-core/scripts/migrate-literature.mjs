// One-time, version-locked migration. Rehearse from a clean archive before touching a checkout.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { PROJECT_ROOT, projectPaths, contentFile, relativeContentPath } from './lib/paths.mjs';
import { walk, hash, normalize, readRegistry, categoryUrl, linkMove, resolveAlias } from './lib/content.mjs';
import { prepare } from './prepare-content.mjs';

const digest = '6cc6936f59c50f67c5b3b3232b2237a0f22c6f71d7ace5420ed0c9ec5bb099af';
const toText = key => key.replace(/^story\/(\d{3})\./, (_, n) => 'text/' + String(Number(n)+10).padStart(3,'0')+'.');
const canonical = key => key.normalize('NFC').toLowerCase();

function migrate(root, baseline, interrupt = false) {
  const {registry,content}=projectPaths(root);
  const before=fs.readFileSync(registry);
  const r=readRegistry(root);
  const rows=baseline.files.filter(f=>f.source.startsWith('story/'));
  assert.equal(rows.length,622);
  const categories=rows.filter(f=>f.kind==='category');
  const old=rows.filter(f=>fs.existsSync(contentFile(f.source,root)));
  const verify=()=>{
    const reg=readRegistry(root);
    const ids=new Set();
    for(const item of baseline.files){
      const key=item.proposedSource;
      const entry=reg.files[key];
      assert.equal(entry.id,item.id);
      assert.equal(resolveAlias(item.source,reg),key);
      assert.ok(!ids.has(entry.id)); ids.add(entry.id);
      assert.equal(entry.url,item.proposedUrl);
      assert.equal(entry.seriesKey,item.proposedSeriesKey);
      assert.equal(entry.date,item.date);
      assert.equal(entry.updated??null,item.updated);
      const body=fs.readFileSync(contentFile(key,root),'utf8');
      assert.equal(hash(body),item.hash); assert.equal(entry.hash,item.hash);
      const m=normalize(key,body,reg,root);
      assert.equal(m.title,item.displayTitle); assert.equal(m.published,item.published);
      assert.deepEqual(m.storyTags,item.typedTags);
      assert.deepEqual(m.tags,item.tags); assert.equal(m.license,item.license);
      assert.equal(m.rightsHolder,item.rightsHolder);
      if(item.source!==key) {
        assert.ok(!reg.files[item.source]);
        assert.equal(reg.redirects[item.url],item.proposedUrl);
      }
    }
  };
  if (!old.length) { verify(); return; }
  assert.equal(hash(before),digest,'Registry has changed. Rebuild the inventory.');
  assert.equal(baseline.facts.registrySHA256,digest);
  assert.equal(old.length,rows.length);
  assert.equal(categories.length,7);
  const sources=new Set(rows.map(x=>x.source));
  const actual=walk(path.join(content,'story'),{assets:true}).map(f=>relativeContentPath(f,root));
  assert.deepEqual(new Set(actual),sources);
  const destinations=new Set(Object.keys(r.files).concat(Object.keys(r.aliases),Object.keys(r.folders)).map(canonical));
  const urls=new Set([...Object.values(r.files).map(v=>v.url),...Object.keys(r.redirects)].map(canonical));
  const redirects=new Map();
  for(const f of rows){
    const src=f.source, dst=toText(src);
    const entry=r.files[src], folder=toText(entry.seriesKey);
    const url=f.kind==='category'?categoryUrl(folder):entry.url.replace(/^\/story\//,'/text/');
    assert.equal(f.proposedSource,dst); assert.equal(f.proposedUrl,url);
    assert.equal(entry.id,f.id); assert.equal(entry.hash,hash(fs.readFileSync(contentFile(src,root))));
    assert.ok(!destinations.has(canonical(dst))&&!urls.has(canonical(url)));
    destinations.add(canonical(dst)); urls.add(canonical(url));
    redirects.set(entry.url,url);
    if(f.kind!=='document'){
      assert.ok(!r.folders[folder]);
      r.folders[folder]={...r.folders[entry.seriesKey],url};
      delete r.folders[entry.seriesKey];
    }
    r.files[dst]={...entry,seriesKey:folder,url};
    delete r.files[src]; linkMove(r,src,dst);
  }
  for(const [from,to] of Object.entries(r.redirects)) if(redirects.has(to))r.redirects[from]=redirects.get(to);
  for(const [from,to] of redirects)r.redirects[from]=to;
  const moves=categories.map(f=>[contentFile(f.seriesKey,root),contentFile(f.proposedSeriesKey,root)]);
  for(const [src,dst] of moves)assert.ok(fs.lstatSync(src).isDirectory()&&!fs.existsSync(dst));
  const moved=[];
  try{
    for(const [src,dst] of moves){
      fs.renameSync(src,dst);moved.push([src,dst]);
      if(interrupt&&moved.length===3)throw new Error('trial interruption');
    }
    fs.writeFileSync(registry,JSON.stringify(r,null,2)+'\n');
    prepare(root);verify();
  }catch(error){
    for(const [src,dst] of moved.reverse())fs.renameSync(dst,src);
    fs.writeFileSync(registry,before);throw error;
  }
}

const [inventory,option]=process.argv.slice(2);
const baseline=JSON.parse(fs.readFileSync(inventory,'utf8'));
const git=(...args)=>execFileSync('git',args,{cwd:PROJECT_ROOT,maxBuffer:128*1024*1024});
if(option==='--isolated-checkout'){
  assert.ok(fs.statSync(path.join(PROJECT_ROOT,'.git')).isFile(),'Use a linked checkout');
  assert.equal(git('branch','--show-current').toString().trim(),'codex/academic-v11');
  migrate(PROJECT_ROOT,baseline);
  console.log('Migrated and checked 706 files in the linked checkout.');
}else{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'biwoom-trial-'));
  try{
    const commit=git('rev-parse','HEAD').toString().trim();
    assert.equal(commit,baseline.facts.siteHead);
    execFileSync('tar',['-xf','-','-C',tmp],{input:git('archive',commit,'content','content-registry.json')});
    const registry=projectPaths(tmp).registry;
    assert.throws(()=>migrate(tmp,baseline,true),/trial interruption/);
    assert.equal(hash(fs.readFileSync(registry)),digest);
    for(const row of baseline.files)assert.equal(hash(fs.readFileSync(contentFile(row.source,tmp))),row.hash);
    console.log('Interrupted after 3 categories. All 706 originals and the registry recovered.');
    migrate(tmp,baseline);
    const first=fs.readFileSync(registry);
    migrate(tmp,baseline);
    prepare(tmp);
    assert.deepEqual(fs.readFileSync(registry),first);
    console.log('Rehearsal passed twice. 622 moves, 706 IDs, metadata, hashes and tag sets unchanged.');
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
