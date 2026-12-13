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
  const code = ts.transpileModule(readFileSync('ol-core/src/lib/client/shelf.ts','utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
  const api = {};
  vm.runInNewContext(code,{exports:api,localStorage,location:{origin:'https://example.org'},URL,Event,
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
  assert.match(exported,/> 처음\n> 둘/);
  assert.doesNotMatch(exported,/<script>|underline=/);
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
