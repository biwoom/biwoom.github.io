// Offline development only. No registration, release lock, production route or search entry.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import {parse} from 'parse5';
import {PROJECT_ROOT} from './lib/paths.mjs';
import {readerDocument,editionKeys,editionSelection,comparisonKeys,projectDocuments} from './lib/translation-v1/projects.mjs';
import {openBundle} from './lib/translation-v1/v2/reader.mjs';
if(!process.argv[2]) throw new Error('비공개 preview의 data 경로가 필요합니다.');
const library=openBundle(process.argv[2],{mode:'preview'});
const rows=projectDocuments([{id:'preview-'+library.catalog.work.toLowerCase(),workId:'preview',part:'시험',order:1,
  pin:{project:'preview/test'},library}]);
const samples=[];
let expected=0;
for(const {unit,latestEdition,source} of rows){
  assert.ok(source.startsWith('preview/test/'+library.catalog.work+'/'));
  assert.equal(editionSelection(library,unit).selectedKey,latestEdition);
  const keys=editionKeys(library,unit);
  for(const key of keys){
    const selection=editionSelection(library,unit,key);
    const doc=readerDocument(library,unit,key,null);
    const peers=comparisonKeys(library,unit,key).map(other=>readerDocument(library,unit,other,null));
    assert.equal(selection.selectedKey,key);
    assert.equal(doc.metadata.language,library.catalog.language);
    assert.ok(peers.length);
    for (const page of [doc,...peers]) for (const p of page.paragraphs) expected+=p.notes.length;
    samples.push({primary:doc,peers,editions:selection.editions.map(e=>({...e,display:e.key})),
      pageId:unit+'-'+key.replaceAll('/','-'),transcription:library.get(unit,key).manifest.source,
      date:doc.date,stage:key.split('/')[1]});
  }
}
console.log(JSON.stringify({units:rows.length,pages:samples.length,language:library.catalog.language,expected}));
if(!process.argv.includes('--render')) process.exit(0);
const tmp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'biwoom-heading-test-')));
try {
  // The dev server owns its cache. Keep Vite writes inside this temporary build.
  const modules=path.join(PROJECT_ROOT,'node_modules');
  const local=path.join(tmp,'node_modules');
  fs.mkdirSync(local);
  for(const name of fs.readdirSync(modules)){
    if(!name.startsWith('.')) fs.symlinkSync(path.join(modules,name),path.join(local,name),'dir');
  }
  fs.writeFileSync(path.join(tmp,'astro.config.mjs'),
    'export default '+JSON.stringify({vite:{cacheDir:path.join(tmp,'.vite')}})+';');
  const src=path.join(PROJECT_ROOT,'ol-core/src');
  const pages=path.join(tmp,'src/pages');
  fs.mkdirSync(pages,{recursive:true});
  fs.writeFileSync(path.join(tmp,'package.json'),'{"type":"module"}');
  fs.writeFileSync(path.join(tmp,'sample.json'),JSON.stringify(samples));
  fs.writeFileSync(path.join(pages,'[stage].astro'),`---
import Body from '${src}/components/common/TranslationBody.astro';
import Toc from '${src}/components/common/TextReaderToc.astro';
import Modes from '${src}/components/common/ReaderModes.astro';
import {translationHeadings} from '${src}/lib/translation';
import examples from '../../sample.json';
export function getStaticPaths() {
  return examples.map(reading=>({params:{stage:reading.pageId},props:{reading}}));
}
const {reading}=Astro.props;
const href='/simulation/';
---
<main data-text-workspace data-mode="study" data-lang="both" data-pair="source" data-work="test" class="ol-text-reader">
  <header data-current-edition={reading.primary.key}></header>
  <button data-reading-toggle></button><button data-reader-toc-trigger></button>
  <Modes {reading} {href}/>
  <div class="ol-story-chapter"><Body {reading} {href}/></div>
  <Toc {reading} headings={translationHeadings(reading.primary)}/>
</main>`);
  execFileSync(process.execPath,[path.join(PROJECT_ROOT,'node_modules/astro/bin/astro.mjs'),'build'],{
    cwd:tmp,env:{...process.env,ASTRO_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','inherit'],
  });
  const walk=n=>[n,...(n.childNodes??[]).flatMap(walk)];
  const attr=(n,k)=>n?.attrs?.find(a=>a.name===k)?.value;
  const plain=n=>n.nodeName==='#text'?n.value:(n.childNodes??[]).map(plain).join('');
  let returns=0;
  for(const reading of samples) {
    const doc=reading.primary, stage=reading.pageId;
    const html=fs.readFileSync(path.join(tmp,'dist',stage,'index.html'),'utf8');
    assert.ok(!html.includes('[object Object]'));
    const nodes=walk(parse(html));
    const ids=new Map();
    for(const n of nodes) {
      const name=attr(n,'id');
      if (!name) continue;
      assert.ok(!ids.has(name),'중복 ID '+name);
      ids.set(name,n);
    }
    const toc=walk(ids.get('ol-reader-toc')).filter(n=>n.tagName==='a');
    for(const a of toc) {
      const target=ids.get(attr(a,'href').slice(1));
      assert.ok(target && plain(target).includes(plain(a)),stage+' '+attr(a,'href'));
    }
    assert.deepEqual(toc.slice(0,doc.toc.length).map(a=>[plain(a),attr(a,'href'),attr(a,'data-level')]),
      doc.toc.map(h=>[h.text,'#'+h.id,String(h.level)]));
    for(const p of doc.paragraphs) {
      const row=walk(ids.get(p.id));
      assert.equal(plain(ids.get('han-'+p.id)),p.original);
      assert.equal(attr(ids.get('han-'+p.id),'lang'),doc.metadata.language);
      const targets=row.filter(n=>attr(n,'data-version'));
      assert.equal(targets.length,reading.peers.length+1);
      for(const target of targets) {
        const k=attr(target,'data-version');
        const projected=[doc,...reading.peers].find(page=>page.key===k).paragraphs.find(r=>r.id===p.id);
        const displayed=walk(target).filter(el=>attr(el,'data-translation-run')!==undefined)
          .flatMap(el=>el.childNodes).filter(el=>el.tagName!=='sup').map(plain).join('');
        assert.equal(displayed,projected.parts.map(part=>part.text??'').join(''));
        assert.equal(attr(target,'data-cite'),'/simulation/editions/'+k+'/');
        assert.equal(walk(target).filter(h=>attr(h,'data-heading-segment')).length,projected.headings.length);
      }
    }
    for(const a of nodes.filter(n=>attr(n,'data-note'))) {
      const note=ids.get(attr(a,'href').slice(1));
      assert.ok(note);
      const back=ids.get(attr(note,'data-footnote-return').slice(1));
      assert.equal(attr(back,'href'),attr(a,'href'));
      returns++;
    }
  }
  assert.equal(returns,expected);
  console.log(JSON.stringify({rendered:samples.length,returns,registered:false}));
} finally {
  fs.rmSync(tmp,{recursive:true,force:true});
}
