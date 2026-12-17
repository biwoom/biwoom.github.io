// These checks apply only to the synthetic workspaces built by publication_v4.rehearse.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {findOriginalPassages} from '../src/lib/search.mjs';

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the rehearsal dist directory');
const read = file => fs.readFileSync(path.join(output, file), 'utf8');
const catalog = JSON.parse(read('search/catalog.json'));
const sitemap = read('sitemap-0.xml');
const trial = catalog.filter(item => item.title.includes('시험 문헌 '));
const extended = trial.some(row => row.title.includes('시험 문헌 TIB '));
assert.equal(trial.length, extended ? 7 : 6);
assert.equal(new Set(trial.map(x => x.url)).size, trial.length);
const literature = read('text/literature/index.html');
assert.ok(literature.includes('모의문헌'));
if (extended) {
  assert.ok(!literature.includes('모의저술'));
  assert.ok(read('text/series/jizang/index.html').includes('모의저술'));
}
for (const row of trial) {
  const html = read(row.url + 'index.html');
  assert.ok(!row.url.includes('editions/'));
  assert.equal(sitemap.split(row.url + '</loc>').length, 2, row.url);
  assert.ok(!sitemap.includes(row.url + 'editions/'));
  const text = row.title.includes('시험 문헌 TIB ');
  assert.ok(html.includes(text ? 'data-mode="study"' : 'data-mode="read"'), row.url);
  if (row.title.includes('시험 문헌 RTL ')) {
    assert.ok(html.includes('lang="ar"') && html.includes('dir="rtl"'));
  } else if (row.title.includes('시험 문헌 MBV ')) {
    assert.ok(html.includes('lang="pi-Latn"') && html.includes('시험용 원서주'));
    assert.ok(html.includes(row.title.includes('appendix') ? 'PDF 8–9쪽' : 'PDF 32–33쪽'));
  } else if (row.title.includes('v05-s01')) {
    assert.ok(html.includes('시험인물') && html.includes('시험용 역주'));
  }
}
const queries = [['ar','كتاب',1], ['pi-Latn','Pāḷi',3]];
if (extended) queries.push(['bo-Tibt','བོད་',1]);
for (const [lang,query,count] of queries) {
  const entries = JSON.parse(read('search/originals-' + lang + '.json'));
  assert.equal(entries.length, count);
  const hits = findOriginalPassages(entries, query.normalize('NFD'));
  assert.equal(new Set(hits.map(row => row.id)).size, count);
  for (const hit of hits) {
    const [url,anchor] = hit.url.split('#');
    assert.ok(read(url + 'index.html').includes('id="' + anchor + '"'), hit.url);
  }
}
let checked = 0;
for (const file of fs.readdirSync(output, {recursive:true})) {
  if (!/\.(html|json|xml|txt)$/.test(file)) continue;
  assert.ok(!/မင်္ဂလာပါ|시험 문헌 HAN |시험 저본 HAN|fixture-git/.test(read(file)),file);
  checked++;
}
console.log('Verified', trial.length, 'canonical entries,', queries.length, 'language indexes and', checked, 'public files.');
