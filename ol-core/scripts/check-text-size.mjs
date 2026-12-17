import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { parse } from "parse5";
import { isLiterature } from "./lib/library-works.mjs";
import { walk, readRegistry } from "./lib/content.mjs";
import { projectPaths } from "./lib/paths.mjs";
import { searchPaths } from "../src/lib/search.mjs";

const { dist } = projectPaths();
const measurements = { works: [], groups: [], rails: [], contents: [] };
const documents = JSON.parse(fs.readFileSync(path.join(dist,searchPaths.catalog),'utf8'))
  .filter(entry => entry.section==='TEXT' && entry.kind==='document');
const expected = new Map(documents.map(entry=>['text-material-'+entry.id,entry.url]));
const seen = new Set();
const books=new Map();
const kinds=new Map(Object.values(readRegistry().files).map(r=>[r.id,r.libraryKind]));
const workOf=new Map(documents.map(entry=>[entry.url,entry.workId]));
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

// Index work contents before verifying individual readers against the same ordered lists.
const pages=walk(path.join(dist, "text"), { assets: true }).filter(file=>path.basename(file)==="index.html");
const readers=path.join(dist,'text','read')+path.sep;
for (const file of pages.sort((a,b)=>Number(a.startsWith(readers))-Number(b.startsWith(readers)))) {
  const html = fs.readFileSync(file, "utf8");
  if (!html.includes('id="text-materials"') && !html.includes('id="text-document-list"')) continue;
  const nodes = tree(parse(html, { sourceCodeLocationInfo: true }));
  const materialSection = nodes.find(node => has(node, "id", "text-materials"));
  if (materialSection) {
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
    for(const entry of entries) {
      const id = attr(entry,'id');
      assert.ok(expected.has(id) && !seen.has(id),id);
      assert.equal(attr(tree(entry).find(links),'href'),expected.get(id),id);
      seen.add(id);
    }
    const parts=groups.map(group=>tree(group).filter(rows).map(row=>expected.get(attr(row,'id'))));
    const order=parts.flat();
    const book={parts,order,literature:isLiterature(workOf.get(order[0]),kinds.get(workOf.get(order[0]))),
      directory:'/'+path.relative(dist,path.dirname(file)).split(path.sep).join('/')+'/'};
    if (book.literature && parts.length>1) {
      const records=JSON.parse(fs.readFileSync(path.join(path.dirname(file),'materials.json'),'utf8'));
      assert.deepEqual(records.map(entry=>entry.url),order,file);
      const titles=new Map(documents.map(row=>[row.url,row.title]));
      assert.ok(records.every(row=>row.title===titles.get(row.url)));
      book.keys=[...new Set(records.map(entry=>entry.partKey))];
      assert.deepEqual(book.keys.map(k=>records.filter(row=>row.partKey===k).map(row=>row.url)),parts,file);
    }
    for (const url of order) books.set(url,book);
    measurements.works.push(measure(html,materialSection,rows));
  }
  const rail = nodes.find(node => has(node, "data-text-reader-links"));
  const toc = nodes.find(node => has(node, "id", "ol-reader-toc"));
  if (!materialSection) assert.ok(rail,file);
  if (rail) {
    const route='/'+path.relative(dist,path.dirname(file)).split(path.sep).join('/')+'/';
    const canonical=href=>href.split('editions/')[0];
    const url=canonical(route);
    const book=books.get(url);
    assert.ok(book,'missing work contents '+route);
    const current=book.parts.find(part=>part.includes(url));
    const list=tree(rail).filter(links);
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
      const groups=nodes.filter(n=>hasClass(n,'reader-list-part'));
      if (book.parts.length>1) {
        assert.equal(attr(nodes.find(n=>has(n,'data-part-catalog')),'data-part-catalog'),book.directory+'materials.json');
        assert.equal(groups.length,book.parts.length);
        groups.forEach((group,index)=>{
          const items=tree(group);
          const lazy=items.find(n=>has(n,'data-load-part'));
          if(book.parts[index]===current) assert.equal(lazy,undefined);
          else {
            assert.equal(attr(lazy,'data-load-part'),book.keys[index]);
            assert.deepEqual(items.filter(links).map(n=>attr(n,'href')),[book.directory+'#text-group-'+index]);
          }
        });
        assert.deepEqual(groups.map(group=>has(group,'open')),book.parts.map(part=>part===current),route);
      }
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

assert.equal(seen.size,expected.size,"Every public document appears once in the inline work lists");
for (const [name, samples] of Object.entries(measurements)) {
  const max = key => Math.max(0, ...samples.map(sample => sample[key]));
  const total = samples.reduce((sum, sample) => sum + sample.entries, 0);
  console.log(`TEXT ${name}: ${samples.length} pages, ${total} entries total, max ${max("entries")} entries / gzip ${max("gzip")} B.`);
}
const original = fs.readFileSync(path.join(dist, searchPaths.originals));
console.log(`TEXT Han search: ${JSON.parse(original).length} documents / gzip ${gzipSync(original).length} B.`);
