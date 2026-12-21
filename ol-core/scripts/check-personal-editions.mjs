// Verify the actual built pages and downloadable files against the locked archive.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {archivePaths,projectPaths} from './lib/paths.mjs';
import definitions from './lib/translation-v1/edition-stages.json' with {type:'json'};

const {dist}=projectPaths();
const root=path.join(dist,'translation/editions');
const digest=data=>createHash('sha256').update(data).digest('hex');
const files=new Set();
function load(name,expected){
  const target=path.join(root,name);
  assert.ok(target.startsWith(root+path.sep) && fs.lstatSync(target).isFile(),name);
  files.add(name);
  const bytes=fs.readFileSync(target);
  if (expected) assert.equal(digest(bytes),expected,name);
  assert.doesNotMatch(bytes.toString(),/\/Users\/|file:\/\/|PRIVATE KEY|작업실\/|기록\/책갈피|<script|javascript:/i,name);
  return name.endsWith('.json')?JSON.parse(bytes):bytes.toString();
}
const roles=load('pali-roles.json');
assert.deepEqual(load('stages.json'),definitions);
const guide=load('stages.md');
for(const row of definitions) for(const field of ['detail','label','text']) assert.ok(guide.includes(row[field]));
const renewed=fs.readFileSync(path.join(dist,'text/read/71f95d9ec38d65/index.html'),'utf8');
assert.ok(renewed.includes('신역본 · 초역본') && renewed.includes('신역본 · 검토본'));
assert.ok(renewed.includes('data-current-edition="C01/D2/p003"'));
assert.doesNotMatch(renewed,/기존 번역|2차학술본|단계 미연계|AI 재검토본/);
const records=load('catalog.json');
const frozen=new Map(Object.values(archivePaths().files).map(row=>[row.id,row]));
const books=new Map(),paths=new Set(),unmatched=new Set(Object.keys(roles));
const expected=['대승현론','삼론현의','담마빠다이야기','마하붓다왐사'];
const stats=Object.fromEntries(expected.map(name=>[name,[0,0,0,0,0,0]]));
const seen=new Set();
let dual=0;
for(const item of records){
  const {id,key,url,archiveHash}=item;
  assert.ok(!paths.has(item.path) && item.path===id+'/'+key && /^C\d{2,}\/D[12]\/p\d{3,}$/.test(key));
  paths.add(item.path);
  const original=frozen.get(id);
  assert.equal(original?.url,url);
  const manifest=load(item.path+'/manifest.json',item.manifest);
  const file=name=>{
    assert.match(manifest.files[name],/^[a-f0-9]{64}$/);
    return load(item.path+'/'+name,manifest.files[name]);
  };
  assert.equal(manifest.schema,'biwoom.edition/2');
  assert.equal(manifest.url,url);
  assert.equal(manifest.newTranslation,false);
  const doc=file('edition.json'), info=file('checks.json');
  const def=definitions.find(row=>row.code===key.split('/')[1]);
  assert.deepEqual([manifest.id,manifest.key,doc.id,doc.key,doc.work,manifest.stage,info.label,info.detail,info.human],
    [id,key,id,key,item.work,def.key,def.label,def.detail,false]);
  const source=doc.title!=='마하붓다왐사';
  assert.deepEqual(Object.keys(manifest.files).sort(),source?['alignment.json','checks.json','edition.json','source.json']:['checks.json','edition.json']);
  const rows=source?file('source.json').rows:[];
  const groups=source?file('alignment.json').groups:[];
  const route=archiveHash?url:url+'editions/'+key+'/';
  const html=fs.readFileSync(path.join(dist,route,'index.html'),'utf8');
  for(const token of ['data-personal-edition="'+key+'"','data-aid-trigger="history"','data-aid-trigger="help"',def.detail,def.label,'인간 전편 감수 전','/translation/editions/'+item.path+'/manifest.json']) assert.ok(html.includes(token),route+' '+token);
  assert.doesNotMatch(html,/단계 미연계|2차학술본|기존 번역|주모델|부모델/);
  for (const attr of ['data-original-toggle','data-compare="source"','data-view="compare"'])
    assert.equal(html.includes(attr),source,route+' '+attr);
  const two=expected.slice(0,2).includes(doc.title);
  assert.equal(html.includes('data-compare="versions"'),two,route);
  assert.equal(groups.length,rows.length);
  const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
  assert.deepEqual([...doc.body.matchAll(/^<a id="([\w-]+)"><\/a>/gm)].map(m=>m[1]),doc.anchors);
  assert.ok(doc.anchors.every(k=>ids.has(k)),route);
  const sources=[];
  const normalized=doc.body.replace(/<!-- source:(\d+) -->/g,(_,n)=>{
    const row=rows[n-1], g=groups[n-1];
    assert.equal(g.source,row.id);
    assert.equal(row.id,'s'+(sources.length+1));
    assert.ok(doc.anchors.includes(g.target) && row.text.trim());
    unmatched.delete(g.target);
    sources.push([g.target,row.text.replace(/^\[[^\n]*\]\n/,'').trim()]);
    return '```original\n'+row.text+'\n```';
  });
  assert.equal(sources.length,rows.length);
  assert.equal((html.match(/<div data-reader-original=/g)??[]).length,rows.length,route);
  if(archiveHash){
    assert.ok(!seen.has(id));
    seen.add(id);
    assert.equal(archiveHash,original.hash);
    assert.equal(digest(normalized),archiveHash);
    const counts=stats[doc.title];
    [1,+source,rows.length,doc.anchors.length,(html.match(/data-footnote-ref=/g)??[]).length,
      (html.match(/class="ol-text-tag"/g)??[]).length].forEach((v,i)=>counts[i]+=v);
    if(two) books.set(id,[doc.anchors,sources]);
  } else {
    assert.ok(two && books.has(id));
    assert.deepEqual([doc.anchors,sources],books.get(id),route);
    dual++;
  }
}
assert.equal(seen.size,frozen.size);
assert.equal(dual,72);
assert.deepEqual(Object.values(stats),[[53,53,731,731,46,0],[19,19,162,162,27,0],[374,374,5730,6823,1672,3066],[239,0,0,0,4942,2001]]);
assert.equal(unmatched.size,0);
assert.equal(Object.values(roles).filter(v=>v==='metadata').length,318);
assert.equal(Object.values(roles).filter(v=>v==='source').length,1);
const disk=fs.readdirSync(root,{recursive:true,withFileTypes:true}).filter(e=>!e.isDirectory()).map(e=>path.relative(root,path.join(e.parentPath,e.name)));
assert.deepEqual(new Set(disk),files,'unexpected public file');
for (const file of ['pages/translation-guide/index.html','translation/guide.md']) assert.ok(!fs.existsSync(path.join(dist,file)));
assert.doesNotMatch(fs.readFileSync(path.join(dist,'search/catalog.json'),'utf8'),/pages\/translation-guide\/|비움 불교문헌 역경 안내/);
console.log('검증한 주소',seen.size,'추가 검토본',dual,'공개 파일',files.size,stats);
