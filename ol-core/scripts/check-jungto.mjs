// Check the compiled reader and its two entry points, including crossings between works.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {projectPaths} from './lib/paths.mjs';
import {jungtoWorkId} from './lib/library-works.mjs';
import {readerVersion,selectVersions} from './lib/reader-editions.mjs';

const {dist}=projectPaths();
const read = name=>fs.readFileSync(path.join(dist,name),'utf8');
const page = href=>read(path.join(href,'index.html'));
const series='/text/library/f921223a9d8139/';
const master=page(series), menu=page('/text/');
const search=JSON.parse(read('search/catalog.json')).filter(row=>row.section==='TEXT');
const records=JSON.parse(read('translation/editions/catalog.json')).filter(r=>r.jungto).map(readerVersion);
const groups=Map.groupBy(records,r=>r.id);
const units=Array.from(groups.values(),items=>selectVersions(items).latest).sort((a,b)=>a.jungto.order-b.jungto.order);
const parts=Map.groupBy(units,r=>r.jungto.section);
assert.deepEqual([...parts.values()].map(rows=>rows.length),[14,9,10,17,24,36,36,41,46,88,28,32,10]);
assert.equal(units.filter(r=>r.jungto.basis==='A').length,270);
assert.equal(units.filter(r=>r.jungto.basis==='B').length,121);
assert.equal(units.filter(r=>r.work===jungtoWorkId).length,19);
assert.equal(units.filter(r=>r.jungto.main).length,24);
const works=Map.groupBy(units,r=>r.work);
assert.equal(works.size,25);
assert.ok(!menu.includes('data-work-link href="'+series+'"'));
assert.equal(search.find(r=>r.id===jungtoWorkId).kind,'series');
assert.ok(page('/text/series/').includes('24종 문헌 · 391개 문서'));
assert.equal((master.match(/<summary><span>\d+<\/span><strong>/g)??[]).length,13);
assert.equal((master.match(/<small>[^<]*성시본 추가 수록<\/small>/g)??[]).length,14);
assert.ok(master.includes('제7요 · 서재정토시') && master.includes('제8요 · 보왕삼매염불직지'));
assert.deepEqual([...master.matchAll(/data-jungto-work="(\d+)"/g)].map(m=>+m[1]),Array.from({length:24},(_,n)=>n+1));
function verifyList(html,ordered) {
  const items=[...html.matchAll(/<li id="text-material-([^"]+)" data-text-material-item[^>]*>([\s\S]*?)<\/li>/g)];
  assert.deepEqual(items.map(m=>m[1]),ordered.map(r=>r.id));
  for(const [i,[,id,content]] of items.entries()) {
    const unit=ordered[i];
    const versions=selectVersions(groups.get(id)).current;
    assert.deepEqual([...content.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),
      [unit.url,...versions.map(v=>unit.url+'editions/'+v.key+'/')],id);
    assert.ok(content.includes('data-material-edition="'+unit.key+'" data-primary="true"'));
  }
}
verifyList(master,units);
for(const [id,items] of works) {
  if(id===jungtoWorkId) continue;
  const results=search.filter(row=>row.id===id);
  assert.equal(results.length,1,id);
  const [{url,title,kind}]=results;
  assert.equal(kind,'work');
  assert.equal(menu.split('data-work-link href="'+url+'"').length,2,title);
  assert.ok(master.includes('data-jungto-work="'+items[0].jungto.work+'" href="'+url+'"'),title);
  const detail=page(url);
  assert.ok(detail.includes(series+'#text-group-'+(items[0].jungto.section-1)),title);
  verifyList(detail,items);
  if(items[0].jungto.work===1) {
    assert.equal(title,'불설아미타경요해');
    assert.equal(items.length,14);
    assert.ok(detail.includes('본문부터 읽기'));
    assert.ok(items.slice(0,5).every(r=>r.sourceKey.includes('정토십요 권두')));
  }
}
let checked=0;
for(const [i,r] of units.entries()) {
  assert.equal(r.jungto.order,i+1);
  const versions=selectVersions(groups.get(r.id)).current;
  assert.ok(['D1','D2'].every(stage=>versions.some(v=>v.key.split('/')[1]===stage)));
  assert.equal(search.filter(row=>row.id===r.id && row.workId===r.work).length,1);
  for (const edition of [undefined,...versions]) {
    const route=edition?r.url+'editions/'+edition.key+'/':r.url;
    const html=page(route);
    assert.ok(html.includes('data-personal-edition="'+(edition??r).key+'"'),route);
    assert.ok(html.includes('data-compare="source"') && html.includes('data-compare="versions"'),route);
    assert.ok(html.includes(series+'#text-material-'+r.id),route);
    assert.ok(html.includes('data-work-guide="일러두기"') && html.includes('data-work-guide="약어 및 기호"'),route);
    assert.ok(!html.includes('jungto-front') && !html.includes('예외 공개'),route);
    for(const [rel,target] of [['prev',units[i-1]],['next',units[i+1]]]) {
      const href=html.match(new RegExp('<a rel="'+rel+'" href="([^"]+)"'))?.[1];
      assert.equal(href,target && target.url+(edition?'editions/'+edition.key+'/':''),route+' '+rel);
    }
    checked++;
  }
}
for(const retired of ['93dc581ee7f757','d1797f100a278f','bc0f6e79a5830d','dbba7f7b3c3176','fbd4201efbfab5']) {
  assert.ok(!search.some(row=>row.url.includes(retired)));
  assert.ok(!fs.existsSync(path.join(dist,'text/read',retired)));
}
for(const retired of ['translation/standard/jungto-front','translation/standard/v2/jungto-front',series+'editions'])
  assert.ok(!fs.existsSync(path.join(dist,retired)),retired);
console.log('정토십요 13구역 · 독립 문헌 24종 · 391편 · 목차와 판별 링크 및 연속 읽기',checked,'경로 확인');
