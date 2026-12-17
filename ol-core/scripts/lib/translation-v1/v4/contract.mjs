// Identical dependency-free verifier shipped with the publisher and the static site.
// The schema is local and pinned. Only the draft-07 vocabulary used below is allowed.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
export const sha = b => createHash('sha256').update(b).digest('hex');
const raw = fs.readFileSync(new URL('publication.schema.json',import.meta.url));
assert.equal(sha(raw),'951a6a236e9498149dde3a26b8c0606b24f7cadffc0bcacd96f7434c1216bc52','4.0 schema');
const defs = JSON.parse(raw.toString()).definitions;
const own = (o,k)=>Object.hasOwn(o,k);
const ok = (condition,where)=>assert.ok(condition,'publication/4 '+where);
const plain = s=>typeof s==='string' && s.trim() && s.isWellFormed() &&
  !/[\u0000-\u0009\u000b-\u001f\u007f<>]|(?:^|\s)(?:file:|\/Users\/|\/home\/)|(?:^|\/)(?:\.obsidian|_drafts|restricted-references)\//iu.test(s);
export function parse(bytes,where) {
  ok(bytes.length<=16*1024*1024,where+' size');
  const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
  const value=JSON.parse(text);
  const stack=[];
  for(const [token,key] of text.matchAll(/("(?:\\.|[^"\\])*")\s*:?|[{}]/gs)) {
    if(token==='{') stack.push(new Set());
    if(token==='}') stack.pop();
    if(key && token.endsWith(':')) {
      const name=JSON.parse(key);
      ok(!stack.at(-1).has(name) && !['__proto__','constructor','prototype'].includes(name),where+' duplicate key '+name);
      stack.at(-1).add(name);
    }
  }
  return value;
}
function validate(s,v,w) {
  if(s.$ref) {
    const type=s.$ref.split('/').at(-1);
    validate(defs[type],v,w);
    if(type==='language') ok(Intl.getCanonicalLocales(v).length===1,w);
    if(type==='date') ok(new Date(v).toISOString().slice(0,10)===v,w);
  } else if(s.anyOf) {
    validate(v===null?s.anyOf[1]:s.anyOf[0],v,w);
  } else if(s.enum) ok(s.enum.includes(v),w);
  else if(s.type==='array') {
    ok(Array.isArray(v) && v.length>=s.minItems && v.length<=s.maxItems,w);
    v.forEach((item,i)=>validate(s.items,item,w+'/'+i));
  } else if(s.type==='object') {
    ok(v && typeof v==='object' && !Array.isArray(v),w);
    for (const k of s.required??[]) ok(own(v,k),w+'/'+k);
    ok(Object.keys(v).length>=(s.minProperties??0),w);
    for(const [k,x] of Object.entries(v)) {
      if(s.propertyNames) validate(s.propertyNames,k,w);
      const child=own(s.properties??{},k)?s.properties[k]:s.additionalProperties;
      ok(child,w+'/'+k);
      validate(child,x,w+'/'+k);
    }
  } else if(s.type==='integer') ok(Number.isSafeInteger(v) && v>=s.minimum,w);
  else {
    ok(s.type==='string' && plain(v) && Array.from(v).length<=s.maxLength,w);
    if(s.pattern) ok(new RegExp(s.pattern,'u').test(v),w);
  }
}
export function validateFile(type,value,path=type) {
  validate(defs[type],value,path);
  return value;
}
function unique(rows,key) {
  const keys=rows.map(key);
  ok(new Set(keys.map(x=>String(x).toLowerCase())).size===rows.length,'duplicate '+keys.slice(0,4).join(','));
  return new Map(rows.map((r,i)=>[keys[i],r]));
}
export const packageHash = files=>sha([...files.keys()].sort().map(path=>{
  const data=files.get(path);
  return path+'\t'+data.length+'\t'+sha(data)+'\n';
}).join(''));
const graphemes = new Intl.Segmenter('und',{granularity:'grapheme'});
const languages = (runs)=>runs.map(r=>r.text).join('');
function checkEdition(m,docs,info,sourceMap) {
  const {edition:e,checks:c,source,alignment}=docs;
  const where=m.unit+'/'+m.key;
  const [cycle,stage,p]=m.key.split('/');
  ok(+cycle.slice(1)>0 && +p.slice(1)>0 && stage===m.stage &&
    (/^D[0-5]$/.test(stage)||stage==='R'+Number(cycle.slice(1))),where+' stage');
  ok(m.closed<=m.published && (stage==='D4'?m.warning==='한국어 윤문 전':!m.warning),where+' warning');
  const basis={D0:'D0',D1:'D1',D2:'D2',D3:'D3-C',D4:'D4-C',D5:'D5-C'}[stage]??'D5-C';
  const human=basis==='D4-C'||basis==='D5-C';
  ok(e && c && c.humanFinal===human && c.basis===basis,where+' review');
  const tag=human?'검수본':'연구본';
  assert.deepEqual(e.tags.filter(t=>['연구본','검수본'].includes(t.trim())),stage==='D0'?[]:[tag],where+' tag');
  for(const row of [e,c]) ok(row.work===m.work && row.unit===m.unit && row.key===m.key,where+' identity');
  const inherited=c.models[0]?.origin==='transfer';
  if(inherited) ok(m.work==='W001' && cycle==='C01' && /^0[6-9]$|^1[0-4]$/.test(m.unit),where+' transfer');
  ok(c.models.length===(stage==='D0'?0:stage==='D1'?1:2),where+' models');
  for(const [i,a] of c.models.entries()) {
    ok(a.role===['D1','D2'][i] && a.scope===['D1','D2-read'][i] && a.day<=m.closed &&
      (!i || a.day>=c.models[i-1].day) && a.origin===(inherited?'transfer':'receipt') &&
      !/미상|unknown|비공개|sk-/i.test(a.model+a.version),where+' model');
  }
  const base=info.sources.find(s=>s.role==='base');
  ok(e.targetLang===(stage==='D0'?base.lang:info.targetLang) && c.source_sha256===m.files['edition.json'].sha256,where+' text');
  if(stage==='D0') {
    ok(base.exposure==='full' && (!m.rights.search||base.rights.search) &&
      !source && !alignment && !docs.apparatus && !e.notes.length &&
      e.blocks.every(b=>b.locator.sourceId===base.id && b.runs.every(r=>r.lang===base.lang)),where+' transcription');
  }
  const required=['blocks','notes',...['source','alignment','apparatus'].filter(k=>own(docs,k))];
  assert.deepEqual([...m.required].sort(),required.sort(),where+' required');
  ok(!e.tags?.some(t=>t.includes('/')),where+' tag');
  unique(e.storyTags??[],t=>t.type+'/'+t.label);
  for(const tag of e.storyTags??[]) {
    unique(tag.aliases,x=>x);
    for(const value of [tag.label,...tag.aliases]) ok(!/[\/\\%?#\p{Cc}]/u.test(value) &&
      !/^\.{1,2}$/.test(value) && value===value.trim().normalize('NFC'),where+' tag '+value);
  }
  const blocks=unique(e.blocks,b=>b.id);
  const notes=unique(e.notes,n=>n.id);
  const ends=new Set();
  const boundaries=new Map();
  for(const b of e.blocks) {
    ok(!notes.has(b.id)&&!/^((passage|han|ol|fn|ref)-|C[0-9]+-|D[0-5]-)/.test(b.id),where+' collision');
    const pos=b.locator,ref=sourceMap.get(pos.sourceId);
    ok(ref && ref.role!=='reference' && ref.exposure!=='bibliography-only',where+' locator');
    if(pos.type==='print-pdf') ok(pos.printedPages?.length===2&&pos.pdfPages?.length===2,where+' pages');
    if(pos.type==='print-pdf') for(const [a,z,...rest] of [pos.printedPages,pos.pdfPages]) {
      ok(a<=z && !rest.length && pos.pdfBook && pos.volume,where+' PDF');
    }
    if(pos.type==='xml') ok(pos.xmlAnchor && /^[\w.-]+\.xml$/.test(pos.xmlFile) && !pos.xmlFile.includes('..'),where+' XML');
    if(b.parent) ok(ends.has(b.parent),where+' parent');
    ends.add(b.id);
    const text=languages(b.runs);
    const points=new Set([0]); let n=0;
    for(const g of graphemes.segment(text)) { n+=Array.from(g.segment).length; points.add(n); }
    let stop=0;
    for(const r of b.runs) { stop+=Array.from(r.text).length; ok(points.has(stop),where+' run'); }
    boundaries.set(b.id,{text,points});
  }
  const positions=new Set();
  for(const note of e.notes) for(const pt of note.points) {
    const target=boundaries.get(pt.target),id=pt.target+'/'+pt.end+'/'+pt.order;
    ok(target && target.points.has(pt.start) && target.points.has(pt.end) && pt.start<pt.end &&
       pt.text_sha256===sha(target.text) && Array.from(target.text).slice(pt.start,pt.end).join('')===pt.anchor &&
       !positions.has(id),where+' note '+note.id);
    positions.add(id);
  }
  if(docs.apparatus) unique(docs.apparatus.groups,g=>g.id);
  ok(!!source===!!alignment,where+' alignment');
  if(!source) {
    ok(stage==='D0'||!info.sources.some(s=>s.role==='base'&&s.exposure==='full'),where+' full source missing');
    return;
  }
  const rows=unique(source.rows,s=>s.id);
  for(const s of source.rows) {
    const ref=sourceMap.get(s.sourceId);
    ok(!notes.has(s.id)&&!blocks.has(s.id)&&ref && ['full','partial'].includes(ref.exposure),where+' source permission');
  }
  const a=unique(alignment.groups.flatMap(g=>g.sources),id=>id);
  const b=unique(alignment.groups.flatMap(g=>g.targets),id=>id);
  ok(a.size===rows.size && [...a.keys()].every(k=>rows.has(k)) && [...b.keys()].every(k=>blocks.has(k)),where+' mapping');
  for(const g of alignment.groups) for(const id of g.targets) {
    ok(g.sources.some(k=>rows.get(k).sourceId===blocks.get(id).locator.sourceId),where+' source reference');
  }
  for(const g of alignment.groups) {
    const refs=new Set(g.targets.map(id=>blocks.get(id).locator.sourceId));
    ok(g.sources.every(id=>refs.has(rows.get(id).sourceId)),where+' unrelated original');
  }
  if(sourceMap.get(info.sources.find(x=>x.role==='base').id).exposure==='full') ok(b.size===blocks.size,where+' incomplete');
}

export function verify(read,repository,work,workId,simulation=false) {
  const files=new Map(), receipts=new Map(), records=new Map();
  let length=0;
  function take(path,expected,type) {
    ok(/^[a-zA-Z0-9_./-]+$/.test(path)&&!path.includes('..'),path);
    const bytes=read('publication/'+path);
    length+=bytes.length;
    ok(length<=512*1024*1024 && (!expected||sha(bytes)===expected),path+' digest');
    return {data:validateFile(type,parse(bytes,path),path),bytes,hash:sha(bytes)};
  }
  const root=take('catalog.json',null,'root');
  ok(root.data.repository===repository && own(root.data.works,work),work);
  unique(Object.values(root.data.works),w=>w.workId);
  if(simulation!==true) ok(/^biwoom\/[a-z0-9][a-z0-9-]*$/.test(repository),'approval repository');
  const row=root.data.works[work],base='works/'+work+'/';
  ok(row.workId===workId,work+' introduction');
  const releases=new Set(),approval=new Map();
  let cursor=row,last='9999-12-31';
  while(cursor) {
    ok(releases.size<100000,'receipt chain');
    ok(!releases.has(cursor.release.toLowerCase()),'receipt filename collision');
    releases.add(cursor.release.toLowerCase());
    const {data:r,hash}=take(base+'releases/'+cursor.release+'.json',cursor.receipt_sha256,'receipt');
    ok(r.status===((simulation===true || (simulation==='preview' && receipts.size===0))?'simulation':'approved') && r.repository===repository &&
      r.work===work && r.workId===workId && r.release===cursor.release &&
      r.approvedOn<=r.publishedOn && r.publishedOn<=last,'approval '+cursor.release);
    receipts.set(hash,r);
    for(const item of r.added) {
      const key=item.unit+'/'+item.key;
      ok(!approval.has(key),'duplicate approval '+key);
      approval.set(key,{r,item,distance:receipts.size});
    }
    cursor=r.previousReceipt;
    last=r.publishedOn;
  }
  const receipt=receipts.get(row.receipt_sha256);
  function file(name,digest,type) {
    const {data,bytes}=take(base+name,digest,type);
    ok(!files.has(name),'duplicate file '+name);
    files.set(name,bytes);
    return data;
  }
  const catalog=file('catalog.json',receipt.catalog_sha256,'catalog');
  ok(catalog.work===work && catalog.workId===workId,work);
  const sources=unique(catalog.sources,s=>s.id);
  ok(catalog.sources.filter(s=>s.role==='base').length===1,'base');
  for(const src of sources.values()) {
    if(src.url) {
      const uri=new URL(src.url);
      ok(uri.protocol==='https:' && !uri.username && !uri.password && src.exposure!=='bibliography-only','source link');
    }
  }
  const parts=unique(catalog.parts,p=>p.id);
  unique(catalog.parts,p=>(p.parent??'')+'/'+p.order);
  for(const part of parts.values()) {
    const chain=new Set([part.id]);
    let parent=part.parent;
    while(parent) {
      ok(!chain.has(parent)&&parts.has(parent),'part hierarchy');
      chain.add(parent);
      parent=parts.get(parent).parent;
    }
  }
  unique(catalog.units,u=>u.unit);
  for(const u of catalog.units) ok(!['__proto__','constructor','prototype'].includes(u.unit),u.unit);
  unique(catalog.units,u=>u.part+'/'+u.order);
  for(const u of catalog.units) {
    ok(parts.has(u.part),'missing part '+u.part);
    let previous=null,distance=Infinity;
    const ranks=new Set();
    for(const item of u.editions) {
      const [cycle,stage,number]=item.key.split('/');
      const rank=[Number(cycle.slice(1)),stage,Number(number.slice(1))].join('/');
      ok(!ranks.has(rank),u.unit+' duplicate edition rank '+rank);
      ranks.add(rank);
      const name=u.unit+'/'+item.key;
      const grant=approval.get(name);
      ok(grant && grant.item.manifest_sha256===item.sha256,'unapproved '+name);
      ok(grant.distance<=distance,name+' receipt order');
      distance=grant.distance;
      ok(item.manifest==='editions/'+name+'/manifest.json',name);
      const m=file(item.manifest,item.sha256,'manifest');
      ok(m.unit===u.unit && m.work===work && m.key===item.key && m.previous===previous &&
        m.closed<=grant.r.approvedOn && m.published===grant.r.publishedOn && item.bytes===files.get(item.manifest).length,name);
      const docs={};
      for(const [f,ref] of Object.entries(m.files)) {
        const path='editions/'+name+'/'+f;
        docs[f.slice(0,-5)]=file(path,ref.sha256,f.slice(0,-5));
        ok(files.get(path).length===ref.bytes,path);
      }
      checkEdition(m,docs,catalog,sources);
      records.set(name,{m,docs,stamp:item.sha256,receipt:grant.r});
      approval.delete(name);
      previous=m.key;
    }
  }
  ok(!approval.size,'missing approved edition');
  return {catalog,records,files,receipts,lock:{contract:'4.0.0',project:repository,work,release:row.release,
    collection_sha256:root.hash,receipt_sha256:row.receipt_sha256,catalog_sha256:receipt.catalog_sha256,
    package_sha256:packageHash(files)}};
}

export function continuity(old,next) {
  ok(next.receipts.has(old.lock.receipt_sha256),'missing prior receipt');
  for(const [key,v] of old.records) ok(next.records.get(key)?.stamp===v.stamp,'fixed edition '+key);
  assert.deepEqual(next.catalog.legacy,old.catalog.legacy,'legacy');
  assert.equal(old.catalog.targetLang,next.catalog.targetLang,'language');
  for(const src of old.catalog.sources) assert.deepEqual(next.catalog.sources.find(x=>x.id===src.id),src,'source');
  for(const u of old.catalog.units) {
    const current=next.catalog.units.find(x=>x.unit===u.unit);
    assert.deepEqual(current?.editions.slice(0,u.editions.length),u.editions,'fixed edition order');
  }
}
