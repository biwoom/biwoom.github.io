// Verify the actual built pages and downloadable files against the locked archive.
import {jungtoEdition} from './lib/jungto-edition.mjs';
import {personalStage, readerVersion, selectVersions} from './lib/reader-editions.mjs';
import fs from 'node:fs';
import {readerDocument} from './lib/reader-document.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {archivePaths,projectPaths,editionPaths} from './lib/paths.mjs';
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
for(const retired of ['text/read/71f95d9ec38d65','text/library/d82f6271da4518/editions',
  'translation/standard/samnon-sl13','translation/standard/v2/samnon-sl13']){
  assert.ok(!fs.existsSync(path.join(dist,retired)),retired);
}
const shared=load('sources/CHIM/manifest.json','368ecea34260b1a8faa58afb811385db6ba88a650a1d0b4b7151d72b785d57c8');
const sharedText=load('sources/CHIM/source.json',shared.files['source.json']);
const sharedLinks=load('sources/CHIM/alignment.json',shared.files['alignment.json']);
assert.equal(Object.keys(shared.editions).length,32);
assert.equal(Object.values(sharedText.units).flat().length,1435);
assert.deepEqual(Object.keys(sharedText.units),Object.keys(sharedLinks.units));
assert.equal(fs.readFileSync(path.join(dist,'fonts/noto-serif-tibetan/regular.woff2')).toString('ascii',0,4),'wOF2');
assert.ok(fs.existsSync(path.join(dist,'fonts/noto-serif-tibetan/OFL.txt')));
const records=load('catalog.json');
const recovered=new Set(records.filter(r=>r.formerKey==='C01/D1/p001').map(r=>r.id));
const returned=new Set(records.filter(r=>r.formerKey==='C01/D2/p001').map(r=>r.id));
assert.equal(recovered.size,374);
assert.equal(returned.size,6);
assert.ok(records.every(row=>!row.sectionHeadings));
let paired=0;
const byUnit=new Map();
for (const record of records) {
  const versions=byUnit.get(record.id)??[];
  versions.push(readerVersion(record));
  byUnit.set(record.id,versions);
}
const selected=new Map([...byUnit].map(([id,rows])=>[id,selectVersions(rows)]));
// Keep the regression counts tied to the first import, even after corrected printings arrive.
const baseline=row=>row.jungto ? /^C01\/D[12]\/p002$/.test(row.key) : /^C01\/D[12]\/p001$/.test(row.key);
const models=load('models.json');
assert.equal(models.schema,'biwoom.edition-models/1');
assert.deepEqual(new Set(Object.keys(models.works)),new Set(records.map(r=>r.work)));
const registry=JSON.parse(fs.readFileSync(projectPaths().registry,'utf8'));
for (const [work,info] of Object.entries(models.works)) {
  const subset=records.filter(r=>r.work===work);
  assert.equal(digest(subset.map(r=>r.manifest).sort().join('\n')),info.editionsHash);
  const {url}=Object.values(registry.files).find(r=>r.id===work);
  const page=fs.readFileSync(path.join(dist,url,'index.html'),'utf8');
  if(info.title==='삼론현의'){
    assert.equal(subset.filter(baseline).length,38);
    assert.ok(page.includes('19개 문서') && page.includes('162개 구절'));
    assert.doesNotMatch(page,/신역본|이전판 목록|71f95d9ec38d65|samnon-sl13/);
  }
  if(work===shared.work) assert.match(page,/view=compare(?:&amp;|&)compare=source/);
  const hasReview=subset.some(row=>readerVersion(row).key.includes('/D2/'));
  assert.equal(page.includes('data-reviewed-model'),hasReview,info.title);
  for (const field of hasReview?['draft','reviewed']:['draft']) {
    assert.ok(page.includes('data-'+field+'-model>'+info[field]+'</dd>'),info.title+' '+field);
  }
  assert.ok(page.includes('/translation/editions/models.json') && page.includes(info.basis));
}
const current=editionPaths().files;
const search=JSON.parse(fs.readFileSync(path.join(dist,'search/catalog.json'),'utf8'));
assert.ok(!JSON.stringify(search).includes('71f95d9ec38d65'));
const added=new Map();
const totals={};
const frozen=new Map(Object.values(archivePaths().files).map(row=>[row.id,row]));
const books=new Map(),paths=new Set(),unmatched=new Set(Object.keys(roles));
const expected=['대승현론','삼론현의','담마빠다이야기','마하붓다왐사'];
const stats=Object.fromEntries(expected.map(name=>[name,[0,0,0,0,0,0]]));
const seen=new Set();
let dual=0;
const shapes=new Map();
const migrated={};
function checkReader(html,route,doc,rows) {
  assert.doesNotMatch(html,/data-original-toggle|data-reader-original|data-languages|원문 숨기기|language-original/,route);
  const body=html.split('data-search-originals-body')[1].split(/<dialog|<div data-text-print-notes/)[0];
  const plain=body.replace(/<[^>]+>/g,'');
  assert.doesNotMatch(plain,/(?:person|place|topic|alias)Tags\s*:/,route+' · 태그 메타데이터 노출');
  assert.doesNotMatch(plain,/편집 소제목|한국어 번역|범어 원문|\[\^|(?:번역자|역자)\s*주|〔역주〕|〔번역 유보〕/,route);
  const segments=[...body.matchAll(/<section class="aligned-passage" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
  assert.deepEqual(segments.map(m=>m[1]),doc.anchors,route);
  const shape=segments.map(([,id,part])=>{
    assert.ok(part.indexOf('class="reading-address"')<part.indexOf('class="reading-columns"') && part.includes('class="reading-target"'),route);
    return [id,...Array.from(part.matchAll(/<h([2-6]) class="edition-heading"/g),m=>m[1])];
  });
  assert.equal((html.match(/<h1\b/g)??[]).length,1,route);
  const front=body.split('<section class="aligned-passage"',1)[0];
  const fields=Array.from(front.matchAll(/(원문서명|저자|출처|대본|범위|저본|찬자)(?:[:：]|<\/strong>)/g),m=>m[1]);
  const structure={intro:front.includes('class="edition-intro reading-columns"'),fields,shape};
  if (shapes.has(doc.id)) assert.deepEqual(structure,shapes.get(doc.id),route);
  shapes.set(doc.id,structure);
  const visible=[...body.matchAll(/<p id="source-([^"]+)" lang="([^"]+)" dir="auto">([\s\S]*?)<\/p>/g)];
  assert.equal(visible.length,rows.length,route);
  for (const [i,[,id,lang,value]] of visible.entries()) {
    const row=rows[i];
    assert.equal(id,row.target,route);
    assert.equal(lang,row.lang,route);
    const text=lang==='lzh'?row.text.replace(/^\[[^\n]+\]\n/,''):row.text;
    const sourceOnly=value.replace(/<a\b[^>]*data-source-note[^>]*>([\s\S]*?)<\/a>/g,'$1');
    assert.equal(sourceOnly.replaceAll('&#39;',"'").replaceAll('&quot;','"').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&'),text,route+' '+id);
  }
  const {notes,kinds}=readerDocument(doc.body);
  assert.equal((html.match(/data-note-kind=/g)??[]).length,kinds.size,route);
  const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
  for (const [,id] of html.matchAll(/<a href="#([^"]+)"[^>]*data-footnote-ref=/g)) assert.ok(ids.has(id),route+' '+id);
  for (const [,id] of html.matchAll(/data-footnote-return="#([^"]+)"/g)) assert.ok(ids.has(id),route+' '+id);
  for (let i=1;i<=notes.length;i++) {
    const id='bw-note-'+i;
    assert.ok(ids.has('user-content-fn-'+id) && ids.has('user-content-fnref-'+id),route+' '+id);
  }
  return notes.length;
}
for(const item of records){
  const {id,key,url,archiveHash}=item;
  assert.ok(!paths.has(item.path) && item.path===id+'/'+key && personalStage(key));
  paths.add(item.path);
  const original=item.sourceKey?current[item.sourceKey]:frozen.get(id);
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
  const joined=jungtoEdition(item,manifest,doc,load);
  if(joined) doc.body=joined.body;
  const def=personalStage(key);
  const reader=readerVersion(item);
  const displayed=personalStage(reader.key);
  const {current:options,latest}=selected.get(id);
  assert.deepEqual([manifest.id,manifest.key,doc.id,doc.key,doc.work,manifest.stage,info.label,info.detail,info.human],
    [id,key,id,key,item.work,def.key,def.label,def.detail,['human','final'].includes(def.key)]);
  const extraSource=doc.title==='아비달마장엄' && !!shared.editions[id]?.[key];
  const source=doc.title!=='마하붓다왐사';
  assert.deepEqual(Object.keys(manifest.files).sort(),source&&!extraSource&&!joined?['alignment.json','checks.json','edition.json','source.json']:['checks.json','edition.json']);
  const rows=joined?.source.rows??(extraSource?sharedText.units[id]:source?file('source.json').rows:[]);
  const groups=joined?.groups??(extraSource?sharedLinks.units[id]:source?file('alignment.json').groups:[]);
  const route=url+'editions/'+reader.key+'/';
  const html=fs.readFileSync(path.join(dist,route,'index.html'),'utf8');
  if(doc.title==='삼론현의') assert.doesNotMatch(html,/신역본|이전판 목록|71f95d9ec38d65|samnon-sl13/);
  if(extraSource){
    assert.equal(shared.editions[id][key],item.manifest);
    assert.deepEqual(groups.map(g=>g.target),doc.anchors);
    assert.doesNotMatch(html,/작업실에서만|전문은 싣지/);
    assert.ok(html.includes(sharedText.notice.rights));
    assert.ok(html.includes('/translation/editions/sources/CHIM/source.json'));
    for(const [i,row] of rows.entries()){
      assert.equal(row.lang,'bo');
      assert.match(row.text,/[\u0f00-\u0fff]/);
      assert.equal(row.id,groups[i].source);
      assert.equal('unit-'+row.id.toLowerCase(),groups[i].target);
      assert.ok(row.locations.every(page=>page.startsWith(row.id+' · SJRB-')));
    }
  }
  const name=models.works[item.work];
  const pair=name.parts?name.parts[item.sourceKey.split('/')[3]]:name;
  const model=info.human?def.detail:pair[displayed.key];
  assert.equal(name.title,doc.title);
  if (name.parts && !info.human) assert.equal(info.summary.split(' · ')[1],model,route);
  assert.ok(html.includes('data-edition-model>'+model+'</small>') && html.includes('data-translation-models'),route);
  assert.ok(html.includes('<dd>'+pair.draft+'</dd>'),route);
  assert.equal(html.includes('검토본 모델</dt><dd>'+pair.reviewed+'</dd>'),options.some(v=>v.key.includes('/D2/')),route);
  for(const token of ['data-personal-edition="'+reader.key+'"','data-aid-trigger="history"','data-aid-trigger="help"',displayed.detail,displayed.label,info.human?'인간 감수 완료':'인간 전편 감수 전','/translation/editions/'+item.path+'/manifest.json']) assert.ok(html.includes(token),route+' '+token);
  // A note in Yaśomitra refers to the earlier translation of IV-08-013.
  const labels=doc.title==='명료한 뜻풀이' ? html.replace('해당 기존 번역의 실제 본문과 기록을 확인하였다.','') : html;
  assert.doesNotMatch(labels,/단계 미연계|2차학술본|기존 번역|주모델|부모델/,route);
  assert.equal(html.includes('data-compare="source"'),source,route);
  const aligned=rows.map((r,i)=>({...r,target:groups[i].target}));
  const extra=checkReader(html,route,doc,aligned);
  if(joined) {
    const expectedLinks=[...joined.supplements.values()].flatMap(r=>r.notes.map(n=>'user-content-fn-'+encodeURIComponent(n.key)));
    const actualLinks=[...html.matchAll(/<a href="#([^"]+)" data-source-note\b/g)].map(m=>m[1]);
    assert.deepEqual(actualLinks,expectedLinks,route+' 원문 각주 연결');
    const targets=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
    assert.ok(actualLinks.every(id=>targets.has(id)),route+' 실제 각주 대상');
    assert.ok(joined.notices.every(n=>html.includes(n.url)),route+' 양판 출처');
    assert.ok(!fs.existsSync(path.join(root,id,key.replace(/p002$/,'p001'))),route+' 기존 공개판 데이터 제거');
    const retired=fs.readFileSync(path.join(dist,url,'editions',key.replace(/p002$/,'p001'),'index.html'),'utf8');
    assert.ok(retired.includes('data-jungto-retired') && retired.includes('href="'+route+'"'),route+' 이전판 교체 안내');
    assert.ok(!retired.includes('data-personal-edition') && !retired.includes('reading-source'),route+' 이전판 본문 없음');
  }
  if(item.formerKey){
    const redirect=fs.readFileSync(path.join(dist,url,'editions',item.formerKey,'index.html'),'utf8');
    assert.ok(redirect.includes('id="destination" href="'+route+'"'),route);
    if(recovered.has(id)){
      assert.equal(doc.title,'담마빠다이야기');
      assert.equal(reader.key,'C01/D2/p001');
      assert.ok(options.some(row=>row.key==='C01/D1/p002'));
    } else {
      assert.equal(doc.title,'마하붓다왐사');
      assert.ok(returned.has(id));
      assert.equal(reader.key,'C01/D1/p001');
      assert.ok(!fs.existsSync(path.join(dist,url,'editions/C01/D1/p002')));
      assert.ok(!fs.existsSync(path.join(root,id,'C01/D1/p002')));
    }
  }
  if(doc.title==='마하붓다왐사') assert.deepEqual(options.map(row=>row.key),['C01/D1/p001'],route);
  if(recovered.has(id) && key==='C01/D1/p002'){
    paired++;
    assert.equal(reader.label,'초역본');
    const review=fs.readFileSync(path.join(dist,url,'editions/C01/D2/p001/index.html'),'utf8');
    const tags=page=>[...page.matchAll(/class="ol-text-tag" href="([^"]+)"/g)].map(m=>m[1]);
    assert.ok(tags(html).length>0,route);
    assert.deepEqual(tags(html),tags(review),route);
    assert.ok(html.includes('data-compare="versions"'),route);
    assert.doesNotMatch(doc.body,/번역자\s*주|역자주|<!--(?! source:\d+ -->)|\.\.\/|미공개/);
  }
  if(baseline(item)) migrated[doc.title]=(migrated[doc.title]??0)+extra;
  const two=options.some(v=>v.key!==reader.key) && !!doc.anchors.length;
  if(reader.key===latest.key) {
    const main=fs.readFileSync(path.join(dist,url,'index.html'),'utf8');
    assert.ok(main.includes('data-personal-edition="'+latest.key+'"') && main.includes('data-pagefind-body'),url);
    assert.equal(main.split('data-search-originals-body')[1].split('data-text-print-notes')[0],html.split('data-search-originals-body')[1].split('data-text-print-notes')[0],url);
    assert.deepEqual(search.filter(r=>r.id===id||r.url.startsWith(url)).map(r=>r.url),[url]);
    assert.ok(search.find(r=>r.id===id).context.includes(latest.label));
  }
  assert.ok(!html.includes('data-pagefind-body'),route);
  assert.deepEqual([...html.matchAll(/data-against="([^"]+)"/g)].map(m=>m[1]),two?options.filter(v=>v.key!==reader.key).map(v=>v.key):[],route);
  assert.equal(html.includes('data-view="compare"'),two || source,route);
  assert.equal(html.includes('data-compare="versions"'),two,route);
  assert.equal(groups.length,rows.length);
  const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
  assert.deepEqual([...doc.body.matchAll(/^<a id="([\w-]+)"><\/a>/gm)].map(m=>m[1]),doc.anchors);
  assert.ok(doc.anchors.every(k=>ids.has(k)),route);
  const sources=extraSource || item.jungto ? rows.map((r,i)=>[groups[i].target,r.text]) : [];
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
  assert.equal((html.match(/class="reading-source"/g)??[]).length,rows.length,route);
  if (item.sourceKey) {
    assert.equal(digest(normalized),item.bodyHash);
    assert.doesNotMatch(normalized,/3rd-public|윤문본|biwoom-translation|project_sources|\.\.\/|(?:1st-draft|2nd-reader|2nd-academic)\//);
    const match=JSON.stringify([doc.anchors,sources]);
    if (added.has(id)) assert.equal(added.get(id),match,route);
    added.set(id,match);
    const counts=totals[item.jungto?'정토십요':doc.title]??=[0,0,0];
    if (baseline(item)) counts[0]++;
    if (!extraSource && baseline(item)) {
      const notice=joined?.source.notice??file('source.json').notice;
      if (item.jungto) {
        assert.deepEqual(groups.map(g=>g.target),doc.anchors,route);
        assert.deepEqual(Object.keys(manifest.location.positions),doc.anchors);
        assert.ok(html.includes(notice.url));
        assert.doesNotMatch(normalized,/```original|<!-- source:/);
        if (item.jungto.basis==='A') {
          assert.ok(notice.header.includes('<teiHeader') && notice.header.endsWith('</teiHeader>'));
          assert.ok(html.includes(notice.license));
        } else assert.match(notice.rights,/NLC416/);
      } else if (doc.title==='중관론소') assert.match(notice.teiHeader,/^<teiHeader>[\s\S]+<\/teiHeader>$/);
      else assert.ok(notice.license.endsWith('/by-nc-sa/4.0/') && html.includes(notice.license));
    } else if (extraSource) assert.equal((normalized.match(/\[CJ-\d+-\d+ · SJRB-/g)??[]).length,doc.anchors.length);
    assert.ok(!html.includes('data-pagefind-body'));
    const calls=[...doc.body.matchAll(/\[\^[^\]\s]+\](?!:)/g)];
    assert.equal((html.match(/data-footnote-ref=/g)??[]).length,calls.length+extra,route);
    if (key===(item.jungto?'C01/D2/p002':'C01/D2/p001')) {counts[1]++; counts[2]+=doc.anchors.length;}
    if (reader.key===latest.key) {
      assert.equal(original.path,item.path);
      const main=fs.readFileSync(path.join(dist,url,'index.html'),'utf8');
      checkReader(main,url,doc,aligned);
      if(extraSource) assert.ok(main.includes('data-compare="source"') && main.includes('data-compare="versions"'),url);
      assert.ok(main.includes('data-edition-model>'+model+'</small>'),url);
      for (const option of options) assert.ok(main.includes('href="'+url+'editions/'+option.key+'/"'),option.key);
    }
  } else if(archiveHash){
    assert.ok(!seen.has(id));
    seen.add(id);
    assert.equal(archiveHash,original.hash);
    assert.equal(digest(normalized),archiveHash);
    const counts=stats[doc.title];
    [1,+source,rows.length,doc.anchors.length,(html.match(/data-footnote-ref=/g)??[]).length-extra,
      (html.match(/class="ol-text-tag"/g)??[]).length].forEach((v,i)=>counts[i]+=v);
    books.set(id,[doc.anchors,sources]);
  } else {
    assert.ok(books.has(id));
    assert.deepEqual([doc.anchors,sources],books.get(id),route);
    if (baseline(item)) dual++;
  }
}
assert.equal(added.size,306+391);
assert.equal(shapes.size,991+391);
assert.equal(migrated['대승현론'],194);
assert.equal(migrated['삼론현의'],37);
assert.equal(migrated['아비달마장엄'],996);
assert.equal(migrated['명료한 뜻풀이'],439);
assert.equal(migrated['중관론소'],2);
console.log('판별 구절 순서와 제목 계층 대조',shapes.size,'편 · 본문에서 각주로 이동',migrated);
assert.deepEqual(totals,{'명료한 뜻풀이':[110,55,1153],'아비달마장엄':[64,32,1435],'중관론소':[438,219,1357],'정토십요':[782,391,5511]});
console.log('추가 문헌 · 판, 편, 구절',totals);
assert.equal(seen.size,frozen.size);
assert.equal(dual,72);
assert.equal(paired,374);
console.log('담마빠다이야기 초역본·검토본 태그 일치',paired,'쌍 · 마하붓다왐사 선행본 철회',returned.size,'편');
assert.deepEqual(Object.values(stats),[[53,53,731,731,46,0],[19,19,162,162,27,0],[374,374,5730,6823,1672,3066],[239,0,0,0,4942,2001]]);
assert.equal(unmatched.size,0);
assert.equal(Object.values(roles).filter(v=>v==='metadata').length,318);
assert.equal(Object.values(roles).filter(v=>v==='source').length,1);
const disk=fs.readdirSync(root,{recursive:true,withFileTypes:true}).filter(e=>!e.isDirectory()).map(e=>path.relative(root,path.join(e.parentPath,e.name)));
assert.deepEqual(new Set(disk),files,'unexpected public file');
for (const file of ['pages/translation-guide/index.html','translation/guide.md']) assert.ok(!fs.existsSync(path.join(dist,file)));
assert.doesNotMatch(fs.readFileSync(path.join(dist,'search/catalog.json'),'utf8'),/pages\/translation-guide\/|비움 불교문헌 역경 안내/);
console.log('검증한 주소',seen.size,'추가 검토본',dual,'공개 파일',files.size,stats);
