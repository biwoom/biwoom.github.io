// Compare two completed, offline dist directories. No browser or network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {archivePaths} from './lib/paths.mjs';
const [before,after,mode='preserve']=process.argv.slice(2);
assert.ok(before&&after&&['preserve','same','correct','baseline'].includes(mode),'BEFORE_DIST AFTER_DIST [preserve|same|correct|baseline]');
const bytes=(root,name)=>fs.readFileSync(path.join(root,name));
const hash=data=>createHash('sha256').update(data).digest('hex');
const list=(root,name)=>fs.readdirSync(path.join(root,name),{recursive:true,withFileTypes:true})
  .filter(e=>e.isFile()).map(e=>path.relative(root,path.join(e.parentPath,e.name))).sort();
const catalog=root=>new Map(JSON.parse(bytes(root,'search/catalog.json')).map(r=>[r.id,r]));
const left=catalog(before),right=catalog(after);
const files=list(before,'translation/standard');
const stats={archived:0,notes:0,tagLinks:0,standard:0,readers:0,changed:[]};
const body=html=>html.split('<div class="ol-story-chapter active">')[1]?.split('<div data-text-print-notes')[0];
for(const {id,url} of Object.values(archivePaths().files)) {
  const a=left.get(id),b=right.get(id);
  assert.equal(a?.url,url,id);
  assert.deepEqual(a,b,id);
  const read=root=>bytes(root,url+'index.html').toString();
  const prior=read(before),current=read(after);
  assert.ok(body(prior)?.length>20,id);
  assert.equal(hash(body(prior)),hash(body(current)),id+' 본문');
  const tags=s=>s.match(/href="\/text\/tags\/[^"]+"/g)??[];
  const links=s=>s.match(/<[^>]+data-footnote-(?:ref|return)[^>]*>/g)??[];
  assert.deepEqual(links(prior),links(current),id+' 각주');
  assert.deepEqual(tags(prior),tags(current),id+' 태그');
  stats.archived++;
  stats.notes+=links(prior).filter(row=>row.includes('data-footnote-ref')).length;
  stats.tagLinks+=tags(prior).length;
}
for(const file of files) {
  const prior=bytes(before,file),current=bytes(after,file);
  if(mode==='baseline' && file.endsWith('catalog.json')) {
    const now=JSON.parse(current);
    for(const edition of JSON.parse(prior).editions) assert.ok(now.editions.some(x=>JSON.stringify(x)===JSON.stringify(edition)),file);
  } else if(mode==='correct' && file.endsWith('v2/dhpa-ko/catalog.json')) {
    assert.notEqual(hash(prior),hash(current));
  } else assert.equal(hash(prior),hash(current),file);
  stats.standard++;
}
const readFiles=root=>list(root,'text/read').filter(f=>f.endsWith('/index.html'));
const pages=readFiles(before),latest=readFiles(after);
if(mode==='same') {
  assert.deepEqual(latest,pages);
  for(const folder of ['text/library','hub/text/library','hub/text/read']) {
    const history=root=>list(root,folder).filter(f=>f.includes('/editions/') && f.endsWith('/index.html'));
    const prior=history(before);
    assert.deepEqual(history(after),prior);
    for(const file of prior) assert.equal(hash(bytes(before,file)),hash(bytes(after,file)),file);
  }
  assert.deepEqual(files,list(after,'translation/standard'));
  for(const file of list(before,'search').filter(f=>f.endsWith('.json'))) assert.equal(hash(bytes(before,file)),hash(bytes(after,file)),file);
}
for(const file of pages) {
  const prior=bytes(before,file),current=bytes(after,file);
  if(mode==='preserve'||mode==='baseline') {
    if(file.includes('/editions/')) {
      const edition=file.split('/editions/')[1].split('/index.html')[0].replaceAll('/','-');
      if(current.toString().includes('data-fixed-target')) {
        const anchor='ed-'+file.split('/')[2]+'-'+edition;
        const target=current.toString().match(/id="destination" href="([^"]+)"/)?.[1];
        assert.ok(target?.endsWith('/editions/#'+anchor),file);
        assert.ok(bytes(after,target.split('#')[0]+'index.html').toString().includes('id="'+anchor+'"'),file);
        assert.doesNotMatch(current.toString(),/data-reader-section|data-footnote-ref/);
        stats.readers++;
        continue;
      }
      const refs=b=>(b.toString().match(/<(?:a|li)\b[^>]*\b(?:data-footnote-ref|data-footnote-return)\b[^>]*>/g)??[])
        .filter(tag=>tag.includes('id="ref-'+edition+'-')||tag.includes('id="fn-'+edition+'-'))
        .map(tag=>tag.match(/(?:id|href|data-footnote-return)="[^"]+"/g));
      assert.deepEqual(refs(prior),refs(current),file);
    }
  } else if(hash(prior)!==hash(current)) stats.changed.push(file);
  stats.readers++;
}
if(mode==='same') assert.deepEqual(stats.changed,[]);
if(mode==='correct') {
  const added=latest.filter(f=>!pages.includes(f));
  assert.equal(added.length,1);
  assert.ok(added[0].endsWith('/editions/C01/R1/p002/index.html'));
  const dir=added[0].split('/editions/')[0]+'/';
  const retired=dir+'editions/C01/R1/p001/index.html';
  assert.ok(stats.changed.includes(retired));
  const redirect=bytes(after,retired).toString();
  assert.match(redirect,/data-fixed-target/);
  const history=redirect.match(/id="destination" href="([^"]+)#/)[1];
  for(const file of stats.changed.filter(f=>!f.startsWith(dir))) {
    assert.ok(bytes(after,file).toString().includes('href="'+history+'"'),file+' unrelated work changed');
    assert.equal(body(bytes(before,file).toString()),body(bytes(after,file).toString()),file+' unrelated content changed');
  }
  stats.added=added;
}
console.log(JSON.stringify(stats));
