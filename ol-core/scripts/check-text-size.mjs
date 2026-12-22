import assert from "node:assert/strict";
import fs from "node:fs";
import { Script } from "node:vm";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { parse } from "parse5";
import {workHeadings} from './lib/work-guide.mjs';
import {readerVersion,selectVersions,matchingEdition} from './lib/reader-editions.mjs';
import {stageOf} from './lib/translation-v1/edition-label.mjs';
import {editionTitle} from './lib/translation-v1/stage-terms.mjs';
import {loadProjects,projectDocuments} from './lib/translation-v1/projects.mjs';
import { isLiterature, jungtoWorkId } from "./lib/library-works.mjs";
import { walk, readRegistry } from "./lib/content.mjs";
import { projectPaths } from "./lib/paths.mjs";
import { searchPaths } from "../src/lib/search.mjs";

const { dist } = projectPaths();
const measurements = { works: [], groups: [], rails: [], contents: [] };
const documents = JSON.parse(fs.readFileSync(path.join(dist,searchPaths.catalog),'utf8'))
  .filter(entry => entry.section==='TEXT' && entry.kind==='document');
const expected = new Map(documents.map(entry=>['text-material-'+entry.id,entry.url]));
const personal = JSON.parse(fs.readFileSync(path.join(dist,'translation/editions/catalog.json'),'utf8')).map(readerVersion);
const stageLists = new Map();
for (const [url,versions] of Map.groupBy(personal,v=>v.url)) {
  const {current,latest}=selectVersions(versions);
  stageLists.set(url,{keys:current.map(v=>v.key),primary:latest.key});
}
for(const doc of projectDocuments(loadProjects())) stageLists.set(doc.url,{keys:doc.readerEditions,primary:doc.latestEdition});
const compilation=Object.values(readRegistry().files).find(row=>row.id===jungtoWorkId).url;
const displayed=new Map();
const seen = new Set();
const books=new Map();
const kinds=new Map(Object.values(readRegistry().files).map(r=>[r.id,r.libraryKind]));
const documentByUrl=new Map(documents.map(entry=>[entry.url,entry]));
const hasClass=(node,name)=>attr(node,'class')?.split(' ').includes(name);
const attr = (node,key) => node.attrs?.find(a=>a.name===key)?.value;
const tree = node => [node, ...(node.childNodes ?? []).flatMap(tree)];
const has = (node, name, value) => node.attrs?.some(attr =>
  attr.name === name && (value === undefined || attr.value === value));
const rows = node => has(node, "data-text-material-item");
const links = node => node.tagName === "a";

function measure(html, node, matches) {
  const { startOffset, endOffset } = node.sourceCodeLocation;
  const bytes = Buffer.from(html.slice(startOffset, endOffset));
  return { entries: tree(node).filter(matches).length, gzip: gzipSync(bytes).length };
}

// Run the shipped initializer at each title and edition destination with a pre-fix preference.
const initializers=new Map();
const opened=new Set();
function checkOpening(nodes,route) {
  const node=nodes.find(n=>has(n,'data-reader-view-init'));
  const code=node.childNodes[0].value;
  if (!initializers.has(code)) initializers.set(code,new Script(code));
  const root={dataset:{},toggleAttribute(){}};
  const script={parentElement:root,hasAttribute:key=>has(node,key),
    dataset:{peerAnchors:attr(node,'data-peer-anchors')}};
  initializers.get(code).runInNewContext({
    document:{currentScript:script},location:new URL(route,'https://example.test'),URLSearchParams,
    localStorage:{getItem:()=> 'view=compare&compare=versions'},matchMedia:()=>({matches:true}),
  });
  assert.equal(root.dataset.mode,'study',route);
  opened.add(route);
}

const text = node => tree(node).map(n => n.value ?? '').join('').trim();
function checkGuidePanels(nodes, file) {
  const panels = nodes.filter(n => n.tagName === 'details' && hasClass(n.parentNode, 'work-guide-grid'));
  assert.deepEqual(panels.map(n => text(n.childNodes.find(c => c.tagName === 'summary'))), workHeadings, file);
  assert.ok(panels.every(n => has(n, 'open')), file);
  const init = nodes.find(n => has(n, 'data-work-guide-init'));
  const script = new Script(text(init));
  for (const width of [980, 981]) {
    const sections = panels.map(() => ({open: true}));
    let resize;
    const media = {matches: width <= 980, addEventListener(event, callback) {
      assert.equal(event, 'change');
      resize = callback;
    }};
    script.runInNewContext({
      document: {querySelectorAll(selector) {
        assert.equal(selector, '.work-guide-grid > details');
        return sections;
      }},
      matchMedia(query) {
        assert.equal(query, '(max-width: 980px)');
        return media;
      },
    });
    assert.ok(sections.every(s => s.open === (width > 980)), file);
    media.matches = !media.matches;
    resize();
    assert.ok(sections.every(s => s.open === (width <= 980)), file);
  }
}

function guideContents(nodes, html, file) {
  const content = nodes.filter(n => has(n, 'data-work-guide'));
  assert.deepEqual(content.map(n => attr(n, 'data-work-guide')), workHeadings.slice(2), file);
  return content.map(n => {
    assert.ok(text(n), file);
    const { startTag, endTag } = n.sourceCodeLocation;
    return html.slice(startTag.endOffset, endTag.startOffset);
  });
}
let linkedReaders = 0;

// Index work contents before verifying individual readers against the same ordered lists.
const pages=walk(path.join(dist, "text"), { assets: true }).filter(file=>path.basename(file)==="index.html");
const readers=path.join(dist,'text','read')+path.sep;
for (const file of pages.sort((a,b)=>Number(a.startsWith(readers))-Number(b.startsWith(readers)))) {
  const html = fs.readFileSync(file, "utf8");
  if (!html.includes('id="text-materials"') && !html.includes('id="text-document-list"')) continue;
  const nodes = tree(parse(html, { sourceCodeLocationInfo: true }));
  const materialSection = nodes.find(node => has(node, "id", "text-materials"));
  if (materialSection) {
    const directory='/'+path.relative(dist,path.dirname(file)).split(path.sep).join('/')+'/';
    const master=directory===compilation;
    const owns=url=>!master || documentByUrl.get(url)?.workId===jungtoWorkId;
    const groups = tree(materialSection).filter(node=>has(node,'data-text-material-group'));
    const entries = tree(materialSection).filter(rows);
    assert.equal(groups.flatMap(tree).filter(rows).length,entries.length,file);
    assert.ok(!html.includes('data-text-material-directory') && !html.includes('/materials/'),file);
    for (const group of groups) {
      assert.equal(group.tagName,'details',file);
      assert.equal(has(group,'open'),false,file);
      assert.equal(tree(group).filter(n=>n.tagName==='summary').length,1,file);
      const stats = measure(html,group,rows);
      assert.ok(stats.entries>0,file);
      measurements.groups.push(stats);
    }
    const counts=new Map();
    for(const entry of entries) {
      const id = attr(entry,'id');
      const owned=owns(expected.get(id));
      assert.ok(expected.has(id) && (!owned || !seen.has(id)),id);
      assert.equal(attr(tree(entry).find(links),'href'),expected.get(id),id);
      const href=expected.get(id);
      const {keys,primary}=stageLists.get(href)??{keys:[]};
      const choices=tree(entry).filter(n=>has(n,'data-material-edition'));
      assert.deepEqual(choices.map(a=>attr(a,'data-material-edition')),keys,id);
      assert.deepEqual(choices.filter(a=>has(a,'data-primary')).map(a=>attr(a,'data-material-edition')),primary?[primary]:[],id);
      for (const [i,key] of keys.entries()) {
        const a=choices[i],code=stageOf(key);
        assert.equal(attr(a,'href'),href+'editions/'+key+'/',id);
        assert.ok(attr(a,'aria-label').includes(editionTitle(key.split('/')[1])),id);
        counts.set(code,(counts.get(code)??0)+1);
        if(owned) displayed.set(code,(displayed.get(code)??0)+1);
      }
      if(owned) seen.add(id);
    }
    const totals=nodes.filter(n=>has(n,'data-stage-count'));
    assert.deepEqual(new Set(totals.map(n=>attr(n,'data-stage-count'))),new Set(counts.keys()),file);
    for (const total of totals) {
      const code=attr(total,'data-stage-count');
      assert.ok(tree(total).map(n=>n.value??'').join('').includes(counts.get(code)+'편'),file+' '+code);
    }
    // The compilation interleaves other works. Its own readers use only common apparatus parts.
    const ordered=groups.map(group=>tree(group).filter(rows).map(row=>expected.get(attr(row,'id'))));
    const parts=master ? [...Map.groupBy(ordered.flat().filter(owns),href=>
      personal.find(v=>v.url===href).sourceKey.split('/')[3]).values()] : ordered;
    const order=parts.flat();
    const {workId}=documentByUrl.get(order[0]);
    const book={parts,order,literature:isLiterature(workId,kinds.get(workId)),
      directory};
    if (order.some(url => stageLists.has(url)) || nodes.some(n => has(n, 'data-work-guide'))) {
      const headings = ['문헌 개요', ...workHeadings, '자료 목록'];
      assert.deepEqual(nodes.filter(n => n.tagName === 'h2').map(text).filter(h => headings.includes(h)), headings, file);
      for (const id of ['text-intro','work-sources','work-notes','work-symbols','text-materials']) {
        assert.equal(nodes.filter(n => has(n,'id',id)).length, 1, file);
        assert.ok(nodes.some(n => has(n,'href','#'+id)), file);
      }
      checkGuidePanels(nodes, file);
      book.guide = guideContents(nodes, html, file);
    }
    if (book.literature && parts.length>1) {
      const records=JSON.parse(fs.readFileSync(path.join(path.dirname(file),'materials.json'),'utf8'));
      assert.deepEqual(records.map(entry=>entry.url),order,file);
      assert.ok(records.every(row=>row.title===documentByUrl.get(row.url).title));
      const keys=[...new Set(records.map(entry=>entry.partKey))];
      assert.deepEqual(keys.map(k=>records.filter(row=>row.partKey===k).map(row=>row.url)),parts,file);
    }
    for (const url of order) books.set(url,book);
    measurements.works.push(measure(html,materialSection,rows));
  }
  const rail = nodes.find(node => has(node, "data-text-reader-links"));
  const toc = nodes.find(node => has(node, "id", "ol-reader-toc"));
  if (!materialSection) assert.ok(rail,file);
  if (rail) {
    const route='/'+path.relative(dist,path.dirname(file)).split(path.sep).join('/')+'/';
    checkOpening(nodes,route);
    const canonical=href=>href.split('editions/')[0];
    const url=canonical(route);
    const book=books.get(url);
    assert.ok(book,'missing work contents '+route);
    if (book.guide) {
      const panel = nodes.find(n => has(n, 'id', 'ol-reader-help'));
      assert.ok(panel && has(panel, 'data-pagefind-ignore'), route);
      assert.ok(nodes.some(n => has(n,'data-open-work-guide') && has(n,'aria-controls','ol-reader-help')
        && has(n,'href',book.directory+'#work-notes')), route);
      assert.ok(tree(panel).some(n => has(n,'href',book.directory+'#work-sources')), route);
      for (const key of ['data-aid-trigger', 'data-text-panel']) {
        assert.ok(nodes.some(n => has(n, key, 'help') && text(n).includes('일러두기·약어')), route);
      }
      assert.equal(nodes.filter(n => has(n, 'data-work-guide')).length, 2, route);
      assert.deepEqual(guideContents(tree(panel), html, route), book.guide, route);
      linkedReaders++;
    }
    const current=book.parts.find(part=>part.includes(url));
    const list=tree(rail).filter(links);
    const selected=attr(nodes.find(n=>has(n,'data-current-edition')),'data-current-edition');
    const versions=stageLists.get(url);
    if(versions) {
      assert.equal(selected,route.split('/editions/')[1]?.slice(0,-1)??versions.primary,route);
      const picker=nodes.find(n=>has(n,'data-edition-choice'));
      assert.deepEqual(tree(picker).filter(links).map(n=>attr(n,'href')).sort(),
        versions.keys.map(key=>url+'editions/'+key+'/').sort(),route);
      for (const a of [...list,...nodes.filter(n=>has(n,'rel','next')||has(n,'rel','prev'))]) {
        const href=attr(a,'href');
        const sibling=stageLists.get(canonical(href));
        if (!sibling || canonical(href)===url) continue;
        const same=matchingEdition(sibling.keys,selected);
        assert.equal(href.split('/editions/')[1]?.slice(0,-1)??sibling.primary,same??sibling.primary,href);
        if(!same) assert.ok(tree(a).some(n=>n.value?.includes('미발행')),href);
      }
    }
    const sidebar=tree(nodes.find(n=>has(n,'data-text-list-content')));
    assert.equal(sidebar.filter(n=>n.tagName==='nav').length,1,'single part in sidebar '+route);
    assert.ok(!sidebar.some(n=>n.tagName==='details' || has(n,'data-part-catalog')),route);
    assert.deepEqual(sidebar.filter(links).map(a=>canonical(attr(a,'href'))),
      [book.directory,...current,book.directory+'#text-material-'+documentByUrl.get(url).id],'sidebar links '+route);
    assert.deepEqual(list.map(a=>canonical(attr(a,'href'))),current,'complete current part '+route);
    assert.deepEqual(list.filter(a=>has(a,'aria-current','page')).map(a=>attr(a,'href')),[route],route);
    const tabs=nodes.find(n=>hasClass(n,'ol-text-parts'));
    const partTabs=tree(tabs).filter(links).filter(a=>!has(a,'data-previous-editions')).slice(1);
    assert.deepEqual(partTabs.map(a=>canonical(attr(a,'href'))),book.parts.map(part=>part[0]),route);
    assert.deepEqual(partTabs.map(a=>has(a,'aria-current','location')),book.parts.map(part=>part===current),route);
    const linked=nodes.some(n=>has(n,'data-current-edition'));
    assert.equal(nodes.some(n=>hasClass(n,'reader-edition')),linked,route);
    assert.equal(html.includes('EDITION DESIGN / 단계별 표시'),linked,route);
    assert.equal(nodes.some(n=>has(n,'id','stage-guide')),linked,route);
    if (!linked) assert.ok(!html.includes('href="#stage-guide"'),route);
    if (book.literature) {
      const i=book.order.indexOf(url);
      const footer=nodes.find(n=>hasClass(n,'ol-text-document-next'));
      const neighbors=[book.order[i-1],book.order[i+1]].filter(Boolean);
      assert.deepEqual(footer?tree(footer).filter(links).map(a=>canonical(attr(a,'href'))):[],neighbors,route);
      assert.ok(!html.includes('← 문헌 목차'),route);
    }
    measurements.rails.push(measure(html,rail,links));
  }
  if (toc) measurements.contents.push(measure(html, toc, node => links(node) && has(node, "data-level")));
}

for(const href of expected.values()) {
  assert.ok(opened.has(href),href);
  for(const key of stageLists.get(href)?.keys??[]) assert.ok(opened.has(href+'editions/'+key+'/'),href+' '+key);
}
console.log('문헌페이지와 일러두기·약어가 일치하는 리더기',linkedReaders);
console.log('저장된 대조 설정에서 단일 판으로 여는 주소',opened.size);
console.log('편별 판 선택과 고정 주소 대조',seen.size,'편',Object.fromEntries(displayed));
assert.equal(seen.size,expected.size,"Every public document appears once in the inline work lists");
for (const [name, samples] of Object.entries(measurements)) {
  const max = key => Math.max(0, ...samples.map(sample => sample[key]));
  const total = samples.reduce((sum, sample) => sum + sample.entries, 0);
  console.log(`TEXT ${name}: ${samples.length} pages, ${total} entries total, max ${max("entries")} entries / gzip ${max("gzip")} B.`);
}
const original = fs.readFileSync(path.join(dist, searchPaths.originals));
console.log(`TEXT Han search: ${JSON.parse(original).length} documents / gzip ${gzipSync(original).length} B.`);
