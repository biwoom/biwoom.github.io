import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { parse } from "parse5";
import { walk } from "./lib/content.mjs";
import { projectPaths } from "./lib/paths.mjs";
import { searchPaths } from "../src/lib/search.mjs";

const { dist } = projectPaths();
const measurements = { works: [], groups: [], rails: [], contents: [] };
const documents = JSON.parse(fs.readFileSync(path.join(dist,searchPaths.catalog),'utf8'))
  .filter(entry => entry.section==='TEXT' && entry.kind==='document');
const expected = new Map(documents.map(entry=>['text-material-'+entry.id,entry.url]));
const seen = new Set();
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

for (const file of walk(path.join(dist, "text"), { assets: true }).filter(file => path.basename(file) === "index.html")) {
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
    measurements.works.push(measure(html,materialSection,rows));
  }
  const rail = nodes.find(node => has(node, "data-text-reader-links"));
  const toc = nodes.find(node => has(node, "id", "ol-reader-toc"));
  if (rail) {
    const summary = measure(html, rail, links);
    assert.ok(summary.entries <= 30, file);
    assert.equal(tree(rail).filter(node => has(node, "aria-current", "page")).length, 1, file);
    measurements.rails.push(summary);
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
