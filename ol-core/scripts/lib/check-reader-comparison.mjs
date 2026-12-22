// Compile the site's actual components in memory. The receipt fixture never enters the site registry.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {transform} from '@astrojs/compiler';
import {experimental_AstroContainer as AstroContainer} from 'astro/container';
import * as api from './translation-v1/projects.mjs';

const source=path=>fs.readFileSync(new URL('../../src/'+path,import.meta.url),'utf8');
const transpile=(text,module=ts.ModuleKind.ESNext)=>ts.transpileModule(text,{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module},
}).outputText;
const moduleUrl=text=>'data:text/javascript;base64,'+Buffer.from(transpile(text)).toString('base64');

async function components() {
  const stages=moduleUrl(source('lib/translation-stages.ts').replace(
    "import terms from '../../scripts/lib/translation-v1/edition-stages.json' with {type:'json'};", "const terms="+source('../scripts/lib/translation-v1/edition-stages.json')+";").replace(
    '../../scripts/lib/translation-v1/edition-label.mjs',new URL('./translation-v1/edition-label.mjs',import.meta.url).href).replace(
    '../../scripts/lib/translation-v1/stage-terms.mjs',new URL('./translation-v1/stage-terms.mjs',import.meta.url).href));
  const lib=moduleUrl(source('lib/translation.ts').replace("'./translation-stages'",JSON.stringify(stages)));
  const url=moduleUrl('export {sitePath as url} from '+JSON.stringify(new URL('../../../site-config.mjs',import.meta.url).href));
  const imports=new Map([
    ['../../lib/translation-stages',stages],
    ['../../lib/translation',lib],
    ['../../lib/url',url],
    ['../../lib/personal-editions',moduleUrl("export function personalHref(){throw Error('Unexpected archive link')}")],
    ['../../data/nav',moduleUrl(source('data/nav.ts').replace('"../lib/url"',JSON.stringify(url)))],
  ]);
  const container=await AstroContainer.create();
  for (const name of ['ReaderIcon','ReaderNotes','EditionModels','ReaderModes','StageTable',
    'ReaderPilotProcedure','ReaderGuides','ReaderEdition','TranslationBody']) {
    const filename=name+'.astro';
    const {code}=await transform(source('components/common/'+filename),{
      filename,resolvePath:async path=>path,internalURL:import.meta.resolve('astro/runtime/server/index.js'),
    });
    // Ignore the style imports emitted by the compiler, as this test examines the HTML.
    let js=code.replace(/^import "[^"]+\?astro&type=style[^"]*";$/gm,'');
    for (const [spec,url] of imports) js=js.replaceAll("'"+spec+"'",JSON.stringify(url));
    imports.set('./'+filename,moduleUrl(js));
  }
  async function render(name,reading) {
    const component=await import(imports.get('./'+name+'.astro'));
    return container.renderToString(component.default,{props:{reading,href:'/mock/'}});
  }
  return {render,...await import(lib)};
}

class Node {
  dataset={};children=[];
  append(...children) {this.children.push(...children);}
  setAttribute(name,value) {this[name]=value;}
  querySelector(name) {return this.map?.[name]??null;}
  querySelectorAll(name) {return name.endsWith('[data-segment]') ? (this.sections??[]) : [];}
}
const walk=n=>n instanceof Node ? [n,...n.children.flatMap(walk)] : [];

async function checkClient(page,encoded) {
  const root=new Node(), message=new Node(), notes=new Node();
  const sections=page.paragraphs.map(p=>{
    const node=new Node();
    node.id=p.id;
    node.dataset.segment=p.role;
    node.map={'.reading-columns':new Node()};
    return node;
  });
  message.map={span:new Node(),button:new Node(),a:new Node()};
  root.map={'[data-peer-message]':message,'.ol-reader-footnotes-content':notes};
  root.sections=sections;
  const calls=[];
  root.dispatchEvent=e=>calls.push(e.type);
  const location=new URL('https://example.invalid/text/unit/');
  let count=0;
  const context={URL,location,crypto,TextDecoder,Event,AbortController,exports:{},
    document:{createElement:()=>new Node(),querySelector:()=>root,getElementById:()=>null},
    fetch:async()=>{count++;return new Response(encoded.body);}};
  vm.runInNewContext(transpile(source('lib/client/reader-comparison.ts'),ts.ModuleKind.CommonJS),context);
  const {retrievePeer,initReaderComparison}=context.exports;
  const load=initReaderComparison();
  const button={dataset:{against:page.key,pairFile:'/reader-data/'+encoded.hash+'.json',
    code:page.key,peerCite:'/mock/editions/'+page.key+'/'}};
  assert.equal(count,0);
  const bad={dataset:{...button.dataset,pairFile:'/reader-data/'+'0'.repeat(64)+'.json'}};
  await load(bad);
  assert.equal(message.hidden,false);
  assert.equal(message.map.a.href,button.dataset.peerCite);
  assert.equal(message.map.button.hidden,false);
  assert.equal(notes.children.length,0);
  const signal=new AbortController().signal;
  await assert.rejects(retrievePeer({dataset:{...button.dataset,against:'wrong'}},signal),/대조판 번호/);
  await assert.rejects(retrievePeer({dataset:{...button.dataset,pairFile:'https://example.org'+button.dataset.pairFile}},signal),/대조판 주소/);
  const pending=load({...button});
  await load();
  await pending;
  assert.deepEqual(calls,[]);
  await load(button);
  assert.deepEqual(calls,['reader:comparison-ready']);
  assert.equal(message.hidden,true);
  const items=walk(notes).filter(n=>n.dataset.footnoteReturn);
  const targets=sections.map(s=>s.map['.reading-columns'].children[0]);
  for(const target of targets) assert.equal(target.dataset.version,page.key);
  const marks=targets.flatMap(walk).filter(n=>n.href);
  assert.equal(marks.length,page.paragraphs.flatMap(p=>p.parts).filter(part=>'noteId' in part).length);
  for(const item of items) {
    const first=marks.find(n=>n.href==='#'+item.id);
    assert.equal(item.dataset.footnoteReturn,'#'+first.id);
  }
  assert.equal(items.length,JSON.parse(encoded.body).notes.length);
}

export async function checkComparison(project) {
  const {render,projectReading,comparisonFile}=await components();
  const read=(unit,key)=>projectReading(api,project,unit,key);
  const pilot=read('01','C01/D2/p001'), modern=read('01'), both=read('08');
  const oldGuide=await render('ReaderGuides',pilot);
  assert.match(oldGuide,/시범본 · 예외 공개 · 인간 전편 감수 전/);
  const timeline=oldGuide.match(/<ol [^>]*\breview-timeline\b[^>]*>([\s\S]*?)<\/ol>/)?.[1] ?? '';
  assert.equal((timeline.match(/data-released="true"/g)??[]).length,2);
  assert.doesNotMatch(timeline,/D3|D4|D5|R1/);
  assert.ok(oldGuide.indexOf('해당 판의 변경표')>=0 &&
    oldGuide.indexOf('해당 판의 변경표')<oldGuide.indexOf('비움역경시스템 2.0'));
  for (const panel of [oldGuide,await render('ReaderEdition',pilot)]) {
    assert.match(panel,/비움역경시스템 2\.0[\s\S]*인간 전편 감수 전[\s\S]*AI-검토본/);
    assert.match(panel,/href="\/translation\/#stage-guide"/);
    assert.match(panel,/<details(?![^>]*\bopen\b)[^>]*>\s*<summary[^>]*>[^<]*시범본 발행 당시 절차[\s\S]*?AI-검토본/);
  }
  assert.doesNotMatch(oldGuide,/전편 감수는 D3에서 시작한다/);
  assert.doesNotMatch(oldGuide,/D3-A/);
  const guide=await render('ReaderGuides',modern);
  assert.match(guide,/D3-A/);
  assert.match(guide,/D5-C/);
  assert.doesNotMatch(oldGuide,/현재 발행 묶음 공개 승인일/);
  assert.ok(guide.includes('현재 발행 묶음 공개 승인일 · '+modern.primary.packageApprovedOn));
  assert.ok(guide.includes('마감일 · '+modern.primary.closed) && guide.includes('발행일 · '+modern.primary.date));
  assert.ok(guide.includes(modern.primary.steps.at(-1).date));
  assert.match(guide,/검토 모델 가/);
  assert.doesNotMatch(guide,/D3 · 인간/);
  assert.doesNotMatch(guide,/시범본 발행 당시 절차|AI 협업감수/);
  assert.doesNotMatch(await render('ReaderEdition',modern),/시범본 발행 당시 절차|AI 협업감수/);
  const modes=await render('ReaderModes',modern);
  assert.match(modes,/시범본 · 예외 공개 · 인간 전편 감수 전/);
  assert.match(modes,/data-pair-file="[^"]*reader-data\/[0-9a-f]{64}\.json"/);
  for (const unit of ['06','07']) {
    const single=await render('ReaderModes',read(unit));
    assert.doesNotMatch(single,/data-against|두 번역판/);
  }
  const body=await render('TranslationBody',both);
  assert.match(body,/인간 감수자 판정 · 부분수용/);
  assert.match(body,/수용 범위[\s\S]*제외 범위[\s\S]*미결 범위/);
  assert.ok(body.includes(both.primary.history.find(h=>h.decision==='부분수용').unresolved));
  assert.match(body,/인간 감수자 판정 · 제3안 채택/);
  assert.match(body,/동일 구절의 다른 독법/);
  assert.match(body,/공개판 사이의 차이/);
  assert.doesNotMatch(body,/data-other=/);
  const bytes=s=>Buffer.byteLength(s);
  const revision=read('09');
  assert.deepEqual(revision.editions.map(item=>item.key),['C02/R2/p001']);
  assert.deepEqual(revision.archive.map(item=>item.key),['C01/R1/p001']);
  assert.equal(revision.peers.length,0);
  assert.throws(()=>read('09','C01/R1/p001'),/이전판/);
  assert.doesNotMatch(await render('ReaderModes',revision),/github\.com|data-archive-edition/);
  assert.doesNotMatch(await render('TranslationBody',revision),/data-other=/);
  for (const reading of [modern,both]) {
    const lazy=await render('TranslationBody',reading);
    const eager=await render('TranslationBody',{...reading,peerFiles:undefined});
    const files=reading.peers.map(comparisonFile);
    assert.ok(bytes(lazy)<bytes(eager));
    console.log(reading.primary.key,'번역 본문 정적 대조',bytes(eager),'→ 지연',bytes(lazy),
      'bytes, 대조 자료',files.length,'개',files.reduce((sum,f)=>sum+bytes(f.body),0),'bytes');
    for(const [i,page] of reading.peers.entries()) {
      assert.equal(files[i].hash,reading.peerFiles.get(page.key));
      assert.doesNotMatch(files[i].body,/"history":|"steps":|"comparison":/);
      await checkClient(page,files[i]);
    }
  }
}
