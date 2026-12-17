import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'parse5';
import { hasHan, searchPaths } from '../src/lib/search.mjs';
import { digest, resultCache } from './lib/incremental.mjs';
import { fileURLToPath } from 'node:url';
import { isMainModule, projectPaths } from './lib/paths.mjs';

const blocks = new Set(['p', 'pre', 'li', 'td', 'th', 'dt', 'dd', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const omitted = new Set(['script', 'style', 'template', 'noscript']);
const attribute = (node, name) => node.attrs?.find(item => item.name === name)?.value;
const children = node => node.childNodes ?? [];
const ignored = node => omitted.has(node.tagName) || attribute(node, 'hidden') !== undefined
  || attribute(node, 'data-pagefind-ignore') !== undefined;

function findBody(node) {
  if (attribute(node, 'data-search-originals-body') !== undefined) return node;
  for (const child of children(node)) {
    const match = findBody(child);
    if (match) return match;
  }
}

function inlineText(node) {
  if (ignored(node)) return '';
  if (node.nodeName === '#text') return node.value;
  if (node.tagName === 'br') return '\n';
  if (blocks.has(node.tagName)) return ' ';
  return children(node).map(inlineText).join('');
}

export function extractOriginalPassages(html) {
  const body = findBody(parse(html));
  if (!body) return [];
  const passages = [];
  let heading = '';
  function visit(node) {
    if (ignored(node)) return;
    const id = attribute(node, 'id');
    if (id && /^h[1-6]$/.test(node.tagName)) heading = id;
    if (blocks.has(node.tagName)) {
      const text = children(node).map(inlineText).join('').trim();
      if (hasHan(text)) passages.push([id ?? heading, text]);
    }
    for (const child of children(node)) visit(child);
  }
  visit(body);
  return passages;
}

export function buildOriginals(dist = projectPaths().dist) {
  const catalog = JSON.parse(fs.readFileSync(path.join(dist, searchPaths.catalog), 'utf8'));
  const documents = [];
  const languages = new Map();
  const cache = resultCache("originals", path.dirname(dist));
  const rules = digest([fs.readFileSync(fileURLToPath(import.meta.url),"utf8"), hasHan.toString(), fs.readFileSync(projectPaths().root+"/package-lock.json","utf8")]);
  for (const entry of catalog) {
    if (entry.section !== 'TEXT' || entry.kind !== 'document') continue;
    const html = fs.readFileSync(path.join(dist, decodeURIComponent(entry.url), 'index.html'), 'utf8');
    if (entry.originalLanguages) {
      const shards = new Map();
      function collect(node) {
        if (ignored(node)) return;
        const lang = attribute(node,'data-source-lang');
        if (lang) {
          const passages = shards.get(lang) ?? [];
          passages.push([attribute(node,'id'),children(node).map(inlineText).join('')]);
          shards.set(lang,passages);
        }
        for (const child of children(node)) collect(child);
      }
      collect(findBody(parse(html)));
      for (const [lang,passages] of shards) {
        if (!Object.hasOwn(entry.originalLanguages,lang)) throw new Error('공개 원문 언어 불일치 '+lang);
        const rows = languages.get(lang) ?? [];
        const {id,url,title,section,workId,work,context} = entry;
        rows.push({id,url,title,section,workId,work,context,passages});
        languages.set(lang,rows);
      }
      for(const lang of Object.keys(entry.originalLanguages)) if(!shards.has(lang)) throw new Error('원문 색인 누락 '+lang);
      continue;
    }
    if (!hasHan(html)) continue;
    const key = digest([rules, html]);
    const passages = cache.read(entry.id,key) ?? cache.write(entry.id,key,extractOriginalPassages(html));
    if (!passages.length) continue;
    const { id, url, title, section, workId, work, context } = entry;
    documents.push({ id, url, title, section, workId, work, context, passages });
  }
  fs.writeFileSync(path.join(dist, searchPaths.originals), JSON.stringify(documents));
  for (const [lang,rows] of languages) {
    fs.writeFileSync(path.join(dist,'search','originals-'+lang+'.json'),JSON.stringify(rows));
  }
  cache.report();
  return documents;
}

if (isMainModule(import.meta.url)) {
  const documents = buildOriginals();
  console.log(`Indexed original passages from ${documents.length} public TEXT documents.`);
}
