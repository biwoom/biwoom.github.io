/** Compare the five FRONT reader fixtures with the immutable draft pair. No network. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openBundle, compareVersions, splitText, contract } from './reader.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const sha = path => digest(fs.readFileSync(path));
export const names = ['bundle.schema.json','reader.mjs','verify.mjs'];

export function verifyPair(preview,simulation,{Ajv,canonical}={}) {
  if (canonical) {
    for (const name of names) {
      assert.equal(sha(new URL('./'+name,import.meta.url)),sha(path.join(canonical,name)),'규격 사본 불일치 '+name);
    }
  }
  const base=openBundle(preview,{mode:'preview',Ajv});
  const dev=openBundle(simulation,{mode:'simulation',Ajv});
  const list=['D1','D2','D3','D4','D5','R1'];
  let rows=0, body=0, d4=0, views=0, originals=0, pairs=0;
  assert.deepEqual(dev.units,['01','02','03','04','05']);
  assert.deepEqual(base.units,dev.units);
  const at=(unit,stage)=>dev.get(unit,'C01/'+stage+'/p001');
  for (const unit of dev.units) {
    assert.equal(base.get(unit).manifest.stage,'D2');
    assert.equal(dev.get(unit).manifest.stage,'R1');
    assert.equal(Object.keys(dev.catalog.units[unit].versions).length,6);
    for (const stage of ['D1','D2']) {
      const current=at(unit,stage);
      const original=base.get(unit,current.key);
      assert.deepEqual(current.manifest.files,original.manifest.files);
      for (const what of ['metadata','source','glossary']) assert.deepEqual(current[what],original[what]);
    }
    const d2=at(unit,'D2'), d3=at(unit,'D3'), review=at(unit,'D4'), d5=at(unit,'D5');
    rows+=d2.segments.length;
    body+=d2.body.length;
    assert.notDeepEqual(d2.translation,d3.translation);
    assert.notDeepEqual(d3.translation,review.translation);
    assert.notDeepEqual(review.notes,d5.notes);
    assert.deepEqual(new Set(review.decisions.map(r=>r.decision)),new Set(['전면수용','부분수용','불수용','판단보류']));
    assert.deepEqual(review.runs.map(x=>x.stage),['A','B']);
    d4+=review.decisions.length;
    for (const [i,stage] of list.entries()) {
      const v=at(unit,stage);
      views++;
      assert.equal(v.manifest.parent,i===0?base.get(unit,v.key).manifest.parent:at(unit,list[i-1]).manifest.stamp);
      assert.deepEqual(v.source,d2.source);
      assert.equal(v.body.length,d2.body.length);
      for (const segment of v.segments) {
        for (const r of segment.translations) {
          assert.equal(r.parts.map(x=>x.text??'').join(''),r.ko);
          for (const x of r.parts.filter(x=>x.noteId)) assert.ok(v.notes.some(a=>a.id===x.noteId));
        }
      }
      originals++;
      for (const other of list.slice(i+1)) {
        const w=at(unit,other);
        const forward=compareVersions(v,w), back=compareVersions(w,v);
        assert.equal(forward.length,v.source.length);
        assert.deepEqual(forward.map(x=>x.source),back.map(x=>x.target));
        pairs++;
      }
    }
  }
  assert.deepEqual([rows,body,d4,views,originals,pairs],[203,158,20,30,30,75]);
  assert.equal(at('01','D2').notes.length,3);
  assert.ok(at('01','D3').notes.some(a=>a.lemma==='偏界'));
  const findNote=(stage)=>at('01',stage).notes.find(a=>a.id==='FRONT-N001');
  assert.notEqual(findNote('D4').points[0].end,findNote('D5').points[0].end);
  const s=at('02','R1');
  assert.equal(s.segments.filter(x=>x.role==='inline').length,2);
  assert.equal(s.notes.filter(a=>a.points.some(p=>p.segment==='FRONT-02-038') && a.kind==='원서주').length,6);
  const pair=at('04','R1').body.find(x=>x.source.id==='FRONT-04-003').translations[0].parts;
  assert.deepEqual(pair.filter(p=>p.noteId).map(x=>x.noteId),['FRONT-04-P01','FRONT-04-N001']);
  const sample='𠀀한😀국어';
  assert.equal(splitText(sample,[{id:'note',point:{start:1,end:3,anchor:'한😀',order:0,text_sha256:digest(sample)}}])[0].text,'𠀀한😀');
  return {contract,units:dev.units.length,rows,body,views,originals,pairs,decisions:d4,
          preview:base.catalogHash,simulation:dev.catalogHash};
}

// Rehash invalid examples too. This distinguishes schema/relationship failures from byte checks.
export function rejectExamples(simulation,Ajv) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'biwoom-contract-'));
  const dir=path.join(root,'data');
  const result=[];
  try {
    fs.cpSync(simulation,dir,{recursive:true,filter:p=>path.basename(p)!=='.DS_Store'});
    const catalog=path.join(dir,'catalog.json');
    const original=fs.readFileSync(catalog);
    const fail=(name,re,run)=>{assert.throws(run,re,name);result.push(name);};
    const test=()=>openBundle(dir,{mode:'simulation',Ajv});
    const mutate=(unit,stage,file,edit,re,name)=>{
      const cat=JSON.parse(original);
      const rel=cat.units[unit].versions['C01/'+stage+'/p001'];
      const man=rel+'/manifest.json';
      const saved=new Map();
      function replace(k,bytes) {
        const p=path.join(dir,k);
        saved.set(p,fs.readFileSync(p));
        fs.writeFileSync(p,bytes);
        cat.files[k]={bytes:Buffer.byteLength(bytes),sha256:digest(bytes)};
      }
      const m=JSON.parse(fs.readFileSync(path.join(dir,man)));
      if (file) {
        const k=rel+'/'+file;
        const data=fs.readFileSync(path.join(dir,k),'utf8').trim().split('\n').map(s=>JSON.parse(s));
        edit(data);
        replace(k,data.map(x=>JSON.stringify(x)).join('\n')+'\n');
        m.files[file]=cat.files[k].sha256;
      } else edit(m);
      replace(man,JSON.stringify(m));
      fs.writeFileSync(catalog,JSON.stringify(cat));
      fail(name,re,test);
      for (const [p,bytes] of saved) fs.writeFileSync(p,bytes);
      fs.writeFileSync(catalog,original);
    };
    fail('용도 미지정',/mode/,()=>openBundle(dir,{Ajv}));
    fail('모의판과 후보 혼용',/용도/,()=>openBundle(dir,{mode:'candidate',Ajv}));
    fail('목록 위변조',/목록 해시/,()=>openBundle(dir,{mode:'simulation',Ajv,catalogHash:'0'.repeat(64)}));
    fs.writeFileSync(path.join(dir,'private.json'),'{}');
    fail('목록 외 파일',/목록 외/,test);
    fs.unlinkSync(path.join(dir,'private.json'));
    mutate('01','D3','translation.jsonl',a=>{a[0].memo='private';},/additional properties/,'사적 필드');
    mutate('01','D3','translation.jsonl',a=>{a[1].id=a[0].id;},/ID 중복/,'중복 ID');
    mutate('02','D2','notes.jsonl',a=>{a[0].points[0].end++;},/부착|범위/,'위치 오류');
    mutate('02','D2','notes.jsonl',a=>{a.find(x=>x.id==='FRONT-02-P03').body+='변조';},/원서주/,'원서주 중복');
    mutate('03','D4',null,m=>{m.parent='0'.repeat(64);},/부모판/,'부모 오류');
    mutate('03','D4','decisions.jsonl',a=>{a.pop();},/검토·처분 수/,'처분 누락');
    mutate('01','D4','decisions.jsonl',a=>{a[0].decision='불수용';},/협의 외/,'무단 변경');
    mutate('04','R1','translation.jsonl',a=>{a[0].ko+='변경';a[0].sha256=digest(a[0].ko);},/완료판/,'D5와 R1 차이');
    const cat=JSON.parse(original);
    delete cat.units['01'].versions['C01/D1/p001'];
    fs.writeFileSync(catalog,JSON.stringify(cat));
    fail('D1 없는 D2',/공동 제공/,test);
  } finally {
    fs.rmSync(root,{recursive:true,force:true});
  }
  return result;
}
