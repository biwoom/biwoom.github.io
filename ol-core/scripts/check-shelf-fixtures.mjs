import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function setup() {
  const data = new Map([['biwoom-home-bookmarks','["card"]']]);
  const localStorage = {
    get length() { return data.size; },
    key: i => [...data.keys()][i],
    getItem: k => data.get(k) ?? null,
    setItem: (k,v) => data.set(k,v),
    removeItem: k => data.delete(k),
  };
  const compile = name => ts.transpileModule(readFileSync('ol-core/src/lib/client/'+name+'.ts','utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
  const copy = {}, api = {};
  vm.runInNewContext(compile('reader-copy'),{exports:copy,require(id){
    assert.equal(id,'../site-config');
    return {BRAND:{name:'BIWOOM'}};
  }});
  vm.runInNewContext(compile('shelf'),{exports:api,__RESTORED_REVIEWS__:['story-7e6738e18ac954'],__RESTORED_DRAFTS__:['story-dcd8b46b83cb40'],localStorage,location:{origin:'https://example.org'},URL,Event,
    require(id){assert.equal(id,'./reader-copy');return copy;},
    alert(){},window:new EventTarget()});
  return { ...api, data, localStorage };
}
const doc = {kind:'document',itemId:'sample',title:'가을',work:'문헌',time:100,
  href:'/text/read/001/editions/C01/D2/p001/',edition:'C01/D2/p001'};
const line = {...doc,kind:'line',id:'a-b',color:'mint',quote:'처음\n둘 <script>',block:'id:D2-02',
  passage:'FRONT-02-038', start:0,source:false};
test('documents are pinned to each edition, distinct from works and old story bookmarks',()=>{
  const {items,save,data} = setup();
  save(doc);
  save({...doc,edition:'C01/D1/p001',href:doc.href.replace('D2','D1'),time:200});
  save({kind:'work',title:'문헌',itemId:doc.itemId,href:'/text/library/abc/',time:300});
  assert.equal(items().length,3);
  save(doc,true);
  assert.equal(items()[0].kind,'work');
  assert.equal(items()[1].edition,'C01/D1/p001');
  assert.equal(data.get('biwoom-home-bookmarks'),'["card"]');
});
test('five colors, edit in place, keep local navigation out of Markdown',()=>{
  const {save,items,palette,destination,markdown} = setup();
  assert.equal(new Set(palette).size,5);
  for (const color of palette) {
    assert.equal(save({...line,color}),true);
    assert.equal(items().length,1);
    assert.equal(items()[0].color,color);
  }
  assert.match(destination(line),/underline=a-b/);
  assert.match(destination({...line,source:true}),/language=both/);
  const exported = markdown(items());
  assert.match(exported,/C01\/D2\/p001/);
  assert.match(exported,/FRONT-02-038/);
  assert.match(exported,/```yaml\n처음\n둘 <script>\n\n가을 · C01\/D2\/p001/);
  assert.doesNotMatch(exported,/underline=|\?view=/);
  save(line,true);
  assert.equal(items().length,0);
});
test('invalid records, unsafe links and storage failure never report successful saves',()=>{
  const {items,data,localStorage,save,key} = setup();
  data.set(key(line),'{');
  assert.equal(items().length,0);
  data.set(key(line),JSON.stringify({...line,href:'//example.org'}));
  assert.equal(items().length,0);
  assert.equal(save({...line,href:'javascript:alert(1)'}),false);
  assert.equal(save({...line,color:'bogus'}),false);
  localStorage.setItem = ()=>{throw new Error('quota')};
  assert.equal(save(line),false);
});

test('research extracts group editions, identify original text and use public links',()=>{
  const {excerptFilename,markdown} = setup();
  const now = new Date(2026,11,14,13);
  const source = {...line,source:true};
  const old = {...line,edition:'C01/D1/p001',href:line.href.replace('/D2/','/D1/')};
  const report = markdown([line,old,source], 'https://biwoom.github.io',now);
  assert.match(report,/^# 불교문헌 독서 발췌록/);
  assert.equal(report.match(/^## 『문헌』/gm).length,1);
  assert.equal(report.match(/^### 「가을」/gm).length,2);
  assert.equal(report.match(/^#### 발췌/gm).length,3);
  assert.match(report,/발췌 02 · 원문/);
  assert.match(report,/발췌 03 · 번역문/);
  assert.match(report,/https:\/\/biwoom.github.io\/text\/read\/001\/editions\/C01\/D1/);
  assert.doesNotMatch(report,/밑줄|underline=|example.org/);
  assert.equal(excerptFilename([{...line,work:'정토십요'.normalize('NFD')}],now),'비움_정토십요_독서발췌록_2026-12-14.md');
  assert.equal(excerptFilename([line,{...line,work:'다른 문헌'}],now),'비움_불교문헌_독서발췌록_2026-12-14.md');
});

test('a saved range gets one reader citation with registered provenance, even for earlier saves',()=>{
  const {markdown} = setup();
  const selected = {
    ...line, work:'정토십요', title:'정토십요원문발간서', passage:'FRONT-01-002',
    href:'/text/read/93dc581ee7f757/editions/C01/D2/p001/',
    quote:'대승과 소승으로도, 단박에 깨닫게 하는 가르침과 차츰 깨닫게 하는 가르침으로도 나뉜다.',
  };
  const source = {edition:selected.edition,research:'최신연구본 · AI 재검토본 · 인간 전편 감수 전',label:'민국기 합본',issued:'2026-12-13',transcription:'B-001/p001',
    addresses:{'FRONT-01-002':'3.02–3.03'}};
  const report = markdown([selected,{...selected,id:'copy',time:200}], 'https://biwoom.github.io',
    new Date(2026,11,14), {[selected.href]:source});
  const link = 'https://biwoom.github.io' + selected.href + '#FRONT-01-002';
  const reference = '정토십요원문발간서 · C01/D2/p001 · 최신연구본 · AI 재검토본 · 인간 전편 감수 전 · FRONT-01-002 · 민국기 합본 3.02–3.03 · B-001/p001 · 2026-12-13 — BIWOOM · TEXT';
  assert.ok(report.includes(['```yaml',selected.quote,'',reference,link,'```'].join('\n')));
  for (const text of [selected.quote,link,reference,' · FRONT-01-002 · ','발췌일  ','분류 색상  '])
    assert.equal(report.split(text).length,2,text);
  assert.match(report,/발췌 1건/);
  assert.doesNotMatch(report,/본문 위치|\[비움 문서 열기\]|undefined/);
});
test('embedded code fences, missing metadata and repeated text in different positions stay distinct',()=>{
  const {markdown} = setup();
  const legacy = {...line,edition:undefined,passage:undefined,href:'/text/read/001/',quote:'인용\n```\n자료'};
  const report = markdown([legacy,{...legacy,start:20}], 'https://biwoom.github.io');
  assert.match(report,/발췌 2건/);
  assert.equal(report.split('````yaml\n인용\n```\n자료').length,3);
  assert.ok(report.includes('가을 — BIWOOM · TEXT\nhttps://biwoom.github.io/text/read/001/\n````'));
  assert.doesNotMatch(report,/undefined|저본|C01\/D2/);
});

test('a docked desktop TOC and deep link do not suppress onboarding; modal notes wait',()=>{
  const code = ts.transpileModule(readFileSync('ol-core/src/lib/client/reader-tour.ts','utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
  const store = new Map([['biwoom:tour:v1:edition','done']]);
  const localStorage = {getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  function reader({modal=false,blocked=false}={}) {
    class Node extends EventTarget {
      open=false; nodes=new Map();
      querySelector(k) {
        if (k==='dialog[open]' || k==='dialog[open]:not([data-docked])' && modal) return notes;
        if (k==='dialog[open]:not([data-docked])' || k==='svg') return null;
        if (!this.nodes.has(k)) this.nodes.set(k,new Node());
        return this.nodes.get(k);
      }
      querySelectorAll(k) {return [this.querySelector(k)]}
      createElement(){return new Node()}
      append(){} replaceChildren(){}
      setAttribute(){} classList={add(){}};
      showModal(){this.open=true}
      close(){this.open=false;this.dispatchEvent(new Event('close'))}
      click(){this.dispatchEvent(new Event('click'))}
    }
    const document=new Node(), notes=new Node();
    const api={};
    const storage=blocked ? {getItem(){throw new Error()},setItem(){throw new Error()}} : localStorage;
    vm.runInNewContext(code,{exports:api,document,location:{search:'?view=study',hash:'#p1'},localStorage:storage});
    api.initTour();
    return {dialog:document.querySelector('[data-reader-tour]'),launch:document.querySelector('[data-start-tour]'),
      closeNotes(){modal=false;notes.close()}};
  }
  const first = reader({modal:true});
  assert.equal(first.dialog.open,false);
  first.closeNotes();
  assert.equal(first.dialog.open,true);
  first.dialog.close();
  const repeat=reader();
  assert.equal(repeat.dialog.open,false);
  repeat.launch.click();
  assert.equal(repeat.dialog.open,true);
  assert.equal(reader({blocked:true}).dialog.open,true);
});

test('옛 일반 주소의 책갈피와 밑줄은 보존 문안을 계속 연다',()=>{
  const {items,save}=setup();
  const saved={...doc,itemId:'text-24acdc629b52f2',href:'/text/read/24acdc629b52f2/',edition:'C01/D1/p001'};
  const book={...doc,itemId:'story-7e6738e18ac954',href:'/text/read/7e6738e18ac954/'};
  save(saved); save(book); save({...line,itemId:book.itemId,href:book.href});
  for(const list of [items(),items()]){
    assert.equal(list.length,3);
    for(const row of list) {
      const edition=row.itemId===book.itemId?'C01/D2/p001':'C01/D1/p001';
      assert.equal(row.edition,edition);
      assert.equal(row.href,(row.itemId===book.itemId?book.href:saved.href)+'editions/'+edition+'/');
    }
  }
});

test('복원한 초역본과 종전 책갈피·밑줄을 구분한다',()=>{
  const {items,save}=setup();
  const itemId='story-7e6738e18ac954', base='/text/read/7e6738e18ac954/editions/';
  for(const [entry,edition] of [[doc,'C01/D1/p001'],[line,'C01/D1/p001'],[doc,'C01/D1/p002']])
    save({...entry,itemId,href:base+edition+'/',edition});
  for(const list of [items(),items()]) {
    assert.equal(list.length,3);
    assert.equal(list.filter(row=>row.href===base+'C01/D2/p001/').length,2);
    assert.equal(list.filter(row=>row.href===base+'C01/D1/p002/').length,1);
  }
});

test('마하붓다왐사의 기존 문안에 저장한 책갈피와 밑줄은 복귀한 초역본을 연다',()=>{
  const {items,save}=setup();
  const itemId='story-dcd8b46b83cb40', base='/text/read/dcd8b46b83cb40/editions/';
  for(const entry of [doc,line]) save({...entry,itemId,href:base+'C01/D2/p001/'});
  for(const list of [items(),items()]){
    assert.equal(list.length,2);
    assert.ok(list.every(x=>x.href===base+'C01/D1/p001/' && x.edition==='C01/D1/p001'));
  }
});
