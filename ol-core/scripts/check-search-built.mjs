import {readerVersion,selectVersions} from './lib/reader-editions.mjs';
import {editionLabel} from './lib/translation-v1/edition-label.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { SITE_URL } from '../../site-config.mjs';
import { projectPaths, archivePaths } from './lib/paths.mjs';
import { publicRoutes, readRegistry } from './lib/content.mjs';
import { readHomeArticles } from './lib/home-articles.mjs';
import { readNewsEditions, newsIssuePath } from './lib/news.mjs';
import { storyTagPath } from './lib/story-tags.mjs';
import { bestPagefindPassage, findCatalogRecords, findOriginalPassages, searchPaths, searchSections } from '../src/lib/search.mjs';

const { dist } = projectPaths();
const read = route => fs.readFileSync(path.join(dist, route), 'utf8');
const pageCache = new Map();
const page = route => {
  if (!pageCache.has(route)) pageCache.set(route, read(path.join(decodeURIComponent(route), 'index.html')));
  return pageCache.get(route);
};
const catalog = JSON.parse(read(searchPaths.catalog));
const originals = JSON.parse(read(searchPaths.originals));
import { loadProjects, projectDocuments } from './lib/translation-v1/projects.mjs';
const routes = publicRoutes(readRegistry());
routes.set('/translation/', 'translation-guide');
routes.set('/text/literature/', 'literature-directory');
routes.set('/text/series/', 'text-series');
const seriesIndex = page('/text/series/');
const directory = catalog.filter(row=>row.section==='TEXT' && row.kind==='directory');
assert.deepEqual(directory.map(row=>row.url),['/text/series/']);
const seriesUrls = [...seriesIndex.matchAll(/data-series="[^"]+" href="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(catalog.filter(row=>row.kind==='series' && row.section==='TEXT').map(row=>row.url).sort(),seriesUrls.sort());
assert.equal(new Set(seriesUrls).size,seriesUrls.length);
for (const [,id,href] of seriesIndex.matchAll(/data-series="([^"]+)" href="(\/text\/series\/[a-z0-9-]+\/)"/g)) {
  assert.ok(catalog.some(row => row.kind === 'series' && row.id === 'text-series-'+id && row.url === href));
  routes.set(href,'text-series-'+id);
}
assert.ok(catalog.some(row => row.id === 'literature-directory' && row.title === '불전문학' && row.url === '/text/literature/'));
assert.ok(catalog.some(row => row.id === 'translation-guide' && row.url === '/translation/' && row.title === '역경안내' && row.section === 'PAGES'));
assert.ok(!catalog.some(row=>/translation-philosophy|philosophy\.md|비움의 불교역경과 AI 번역의 설계/.test(JSON.stringify(row))));
const snapshot = archivePaths();
const versions=JSON.parse(read('translation/editions/catalog.json')).map(readerVersion);
const archived = new Map(catalog.filter(row => row.section==='TEXT' && row.kind==='document').map(row=>[row.id,row]));
for (const [key, item] of Object.entries(snapshot.files)) {
  const row = archived.get(item.id);
  if (!routes.has(item.url)) {
    assert.ok(!row && !fs.existsSync(path.join(dist,item.url,'index.html')),key);
    continue;
  }
  assert.equal(row?.url,item.url,key);
  const latest=selectVersions(versions.filter(v=>v.url===item.url)).latest;
  const stage=latest.label;
  assert.ok(page(row.url).includes('data-current-edition="'+latest.key+'"'),key);
  assert.ok(row.context.includes(stage),key);
  assert.doesNotMatch(row.context,/기존 번역|단계 미연계/);
  assert.ok(page(row.url).includes(stage),key);
}
const publications=projectDocuments(loadProjects());
for (const {url,id,latestEdition,editions,description,pilot} of publications) {
  routes.set(url,id);
  assert.deepEqual(catalog.filter(row=>row.id===id || row.url.startsWith(url)).map(row=>row.url),[url]);
  const row = catalog.find(row=>row.id===id);
  assert.ok(row.context.includes(latestEdition) && row.context.includes(editionLabel(latestEdition.split('/')[1],true)));
  assert.equal(row.context.includes('시범본 · 예외 공개 · 인간 전편 감수 전'),pilot);
  assert.equal(row.searchText, [description,row.work].join(' '));
  assert.ok(page(url).includes('data-current-edition="'+latestEdition+'"'));
  for (const key of editions) assert.ok(!page(url+'editions/'+key+'/').includes('data-pagefind-body'));
}
const articles = new Set(readHomeArticles().filter(({ article }) => article.published).map(({ article }) => `/stories/${article.id}/`));
const editions = readNewsEditions();
const [latest, ...pastEditions] = editions;
const news = new Map(editions.map(({issue, items}) => [newsIssuePath(issue.id), items]));
const titles = new Map();
assert.equal(new Set(catalog.map(row => row.id)).size, catalog.length, 'Unique search IDs');
for (const entry of catalog) {
  assert.match(entry.url, /^\/(?!hub\/)/);
  assert.ok(searchSections.includes(entry.section));
  const { pathname, hash } = new URL(entry.url, SITE_URL);
  const html = page(pathname);
  assert.ok(html.includes(`rel="canonical" href="${SITE_URL}${pathname}"`), entry.url);
  if (entry.section === 'ARTICLE') assert.ok(articles.has(pathname), entry.url);
  else if (entry.section === 'NEWS') {
    const items = news.get(pathname);
    assert.ok(items, entry.url);
    if (entry.kind === 'document') {
      assert.ok(items.some(item => `#${item.id}` === hash), entry.url);
      assert.ok(html.includes(`id="${hash.slice(1)}"`), entry.url);
    } else assert.equal(hash, '', entry.url);
  } else if (entry.kind !== 'tag') assert.ok(routes.has(pathname), entry.url);
  if (entry.section === 'TEXT' && entry.kind === 'document') titles.set(entry.url, entry.id);
}
const newsHome = page('/news/');
const articleIds = html => [...html.matchAll(/data-news-article="([^"]+)"/g)].map(([, id]) => id);
const marked = new Set(latest?.featuredIds);
const featured = latest?.items.filter(item => marked.has(item.id)).map(item => item.id) ?? [];
const other = latest?.items.filter(item => !marked.has(item.id)).map(item => item.id) ?? [];
const currentPath = latest && newsIssuePath(latest.issue.id);
for (const [route, items] of news) {
  const html = page(route);
  const current = route === currentPath;
  assert.deepEqual(articleIds(html), current ? [...featured, ...other] : items.map(item => item.id), route);
  assert.equal(html.includes('class="news-archive-back"'), !current, route);
  assert.equal(html.includes('data-news-story-group="other"'), current, route);
  const newsRecords = catalog.filter(entry => entry.section === 'NEWS' && (entry.url === route || entry.url.startsWith(`${route}#`)));
  assert.equal(newsRecords.length, items.length + 1, route);
}
assert.deepEqual(articleIds(newsHome), [...featured, ...other]);
if (latest) {
  const featuredStart = newsHome.indexOf('data-news-story-group="featured"');
  const otherStart = newsHome.indexOf('data-news-story-group="other"');
  assert.ok(otherStart >= 0);
  if (featured.length) {
    assert.ok(featuredStart >= 0 && featuredStart < otherStart);
    assert.deepEqual(articleIds(newsHome.slice(featuredStart, otherStart)), featured);
  } else {
    assert.equal(featuredStart, -1);
  }
  assert.deepEqual(articleIds(newsHome.slice(otherStart)), other);
  assert.deepEqual([...newsHome.matchAll(/data-news-toc="([^"]+)"/g)].map(([, id]) => id), [...featured, ...other]);
  assert.match(newsHome, /<details class="news-side-section" data-news-toc-disclosure(?:="")?>\s*<summary>[^<]*<svg[^>]*aria-hidden="true"/);
}
assert.ok(newsHome.includes('data-pagefind-ignore'));
const archive = page('/news/archive/');
const archiveRoutes = [...archive.matchAll(/<a class="news-archive-issue" href="([^"]+)"/g)].map(([, route]) => route);
assert.deepEqual(archiveRoutes, pastEditions.map(({ issue }) => newsIssuePath(issue.id)));
assert.equal(archive.includes('아직 지난 호가 없습니다.'), pastEditions.length === 0);
for (const { url, id, passages } of originals) {
  assert.equal(titles.get(url), id, url);
  const html = page(url);
  assert.ok(html.includes('data-search-originals-body'), url);
  for (const [anchor] of passages) if (anchor) assert.ok(html.includes(`id="${anchor}"`), `${url}#${anchor}`);
}
// Every searchable language must link back to the exact canonical work and passage.
const indexes = new Map();
for (const entry of publications) {
  const languages = entry.publication?.searchBlocks;
  if (!languages) continue;
  assert.deepEqual(archived.get(entry.id)?.originalLanguages, {...languages}, entry.url);
  for (const lang of Object.keys(languages)) {
    const filename = 'originals-' + lang + '.json';
    if (!indexes.has(filename)) indexes.set(filename, new Map());
    indexes.get(filename).set(entry.id,entry.url);
  }
}
assert.deepEqual(fs.readdirSync(path.join(dist,'search')).filter(name=>/^originals-.*\.json$/.test(name)).sort(),
  [...indexes.keys()].sort(), '공개 원문 검색 파일 범위');
for (const [filename, expected] of indexes) {
  const rows = JSON.parse(read('/search/' + filename));
  assert.deepEqual(rows.map(row=>row.id).sort(), [...expected.keys()].sort(), filename);
  for (const {id,url,passages} of rows) {
    assert.equal(url, expected.get(id));
    assert.ok(passages.length, url);
    for (const [anchor,text] of passages) assert.ok(text && anchor && page(url).includes('id="' + anchor + '"'),url+'#'+anchor);
  }
}
const catalogueMatches = query => findCatalogRecords(catalog, query, 'ALL');
const textMatches = query => findCatalogRecords(catalog, query, 'TEXT');
assert.equal(textMatches('불교문헌 시리즈')[0]?.url, '/text/series/');
assert.equal(textMatches('길장 저술')[0]?.url, '/text/series/jizang/');
const members = [...page('/text/series/jizang/').matchAll(/data-member="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual(textMatches('길장 저술').filter(item=>item.kind==='work').map(item=>item.id).sort(), members.sort());
assert.equal(textMatches('정토십요 시리즈')[0]?.url, '/text/library/f921223a9d8139/');
assert.equal(textMatches('불설아미타경요해')[0]?.url, '/text/library/ca68212782c7c5/');
assert.ok(!catalog.some(row=>row.url.includes('#text-group-jungto-front-matter')));
assert.equal(textMatches('정토법어')[0]?.title,'유계무진법사정토법어');
assert.equal(textMatches('철오어록')[0]?.title,'철오선사어록');
assert.ok(textMatches('총목').some(row=>row.url===versions.find(v=>v.jungto?.order===5).url));
assert.ok(!textMatches('인광 총목').some(row=>row.url.startsWith('/text/read/')));
assert.equal(catalog.filter(row=>row.section==='TEXT' && row.kind==='document').length, archived.size);
assert.equal(new Set([...archived.values()].map(row=>row.url)).size, archived.size);
for (const [query, route] of [
  ['마하붓다왐사', '/text/library/0e519513f4c7c9/'],
  ['담마빠다이야기', '/text/library/2e523ea50c1cac/'],
  ['붓다왐사', '/text/library/0e519513f4c7c9/'],
]) assert.equal(catalogueMatches(query)[0]?.url, route, query);
for (const query of ['사리불', '사리뿟따', 'Sāriputta', 'Sa\u0304riputta']) {
  assert.equal(catalogueMatches(query)[0]?.url, storyTagPath({ type: 'person', label: '사리불' }), query);
}
assert.deepEqual(new Set(catalogueMatches('도솔천').filter(entry => entry.title === '도솔천' && entry.kind === 'tag').map(entry => entry.url)),
  new Set(['place', 'topic'].map(type => storyTagPath({ type, label: '도솔천' }))));
const hanHits = findOriginalPassages(originals, '無常');
assert.deepEqual(new Set(hanHits.map(hit => hit.url.split('#')[0])),
  new Set(originals.filter(doc => doc.passages.some(([, text]) => text.includes('無常'))).map(doc => doc.url)));
const original = findOriginalPassages(originals, '無常者遷流').find(hit => hit.url.startsWith('/text/read/ae12532c6ff434/#'));
assert.equal(original?.match?.[1], '無常者遷流');

// Run the generated WASM search in Node against the published files.
const bundle = pathToFileURL(path.join(dist, 'pagefind') + path.sep);
const originalFetch = globalThis.fetch;
const fetchedBytes = new Map();
globalThis.fetch = async input => {
  const file = new URL(input, bundle);
  const data = await fs.promises.readFile(file);
  fetchedBytes.set(file.pathname, data.length);
  return new Response(data);
};
const { createInstance } = await import(new URL('pagefind.js', bundle));
const engine = createInstance({ basePath: bundle.href, baseUrl: '/' });
try {
  assert.equal(JSON.parse(read('/pagefind/pagefind-entry.json')).version, '1.5.2');
  const scripts = ['pagefind.js', 'pagefind-worker.js'].reduce((sum, file) => sum + fs.statSync(new URL(file, bundle)).size, 0);
  const bytes = () => Math.round((scripts + [...fetchedBytes.values()].reduce((sum, size) => sum + size, 0)) / 1000);
  const cold = await engine.search('부처님');
  await Promise.all(cold.results.slice(0, 8).map(result => result.data()));
  const firstBatch = bytes();
  await Promise.all(cold.results.slice(8, 24).map(result => result.data()));
  console.log(`Pagefind local assets for 부처님 (first 8 / 24 excerpts): ${firstBatch} / ${bytes()} kB.`);
  const filters = await engine.filters();
  for (const section of searchSections) {
    if (section === 'NEWS' && !news.size) assert.equal(filters.section.NEWS ?? 0, 0);
    else assert.ok(filters.section[section] > 0, section);
  }
  if (latest) {
    const result = await engine.search(latest.items[0].titleKo, { filters: { section: 'NEWS' } });
    assert.ok(result.results.length, 'Search returns the latest issue');
    const hits = await Promise.all(result.results.map(hit => hit.data()));
    assert.ok(hits.some(hit => hit.url === newsIssuePath(latest.issue.id)));
    assert.ok(hits.every(hit => hit.url !== '/news/'));
  }
  const samplePost = catalog.find(entry => entry.section === 'BLOG' && entry.kind === 'document');
  assert.ok(samplePost);
  const blog = await engine.search(samplePost.title, { filters: { section: 'BLOG' } });
  const matchingPosts = await Promise.all(blog.results.map(result => result.data()));
  assert.ok(matchingPosts.every(result => result.meta.section === 'BLOG'));
  assert.ok(matchingPosts.some(result => result.url === samplePost.url));
  const published = versions.find(v=>v.jungto?.order===2).url;
  if (selectVersions(versions.filter(v=>v.url===published)).latest.key==='C01/D2/p001') {
    assert.ok(findCatalogRecords(catalog,'성시 중각서','TEXT').some(row=>row.url===published));
    const phrase = '업식의 마음으로';
    const matched = await engine.search(phrase, {filters:{section:'TEXT'}});
    const found = (await Promise.all(matched.results.map(result=>result.data()))).filter(hit=>hit.url.startsWith(published));
    assert.deepEqual(found.map(hit=>hit.url), [published], 'D2 is indexed once');
    const anchor=bestPagefindPassage(found[0].sub_results,phrase)?.anchor?.id;
    const passage=page(published).split('id="FRONT-02-038"')[1].split('</section>')[0];
    assert.ok(anchor && (anchor==='FRONT-02-038' || passage.includes('id="'+anchor+'"')),anchor);
    // A fuzzy match on the opening words is not evidence of a second indexed edition.
    const draft = await engine.search('"전칭하여"', {filters:{section:'TEXT'}});
    assert.ok(!(await Promise.all(draft.results.map(result=>result.data()))).some(hit=>hit.url.startsWith(published)), 'D1 excluded');
    assert.ok(originals.find(entry=>entry.url===published)?.passages.some(([id,body])=>id==='source-FRONT-02-038' && body.includes('專稱')));
  }
  const target = '/text/read/723cff2e0fab35/';
  for (const query of ['무상한 것을 영원하다고', '"무상한 것을 영원하다고"']) {
    const match = await engine.search(query, { filters: { section: 'TEXT' } });
    const hits = await Promise.all(match.results.slice(0, 8).map(result => result.data()));
    const first = bestPagefindPassage(hits.find(result => result.url === target)?.sub_results, query);
    assert.ok(first?.anchor?.id, query);
    assert.ok(page(target).includes(`id="${first.anchor.id}"`), first.url);
    assert.ok(first.plain_excerpt.includes('무상한 것을 영원하다고'), first.plain_excerpt);
  }
} finally {
  await engine.destroy();
  globalThis.fetch = originalFetch;
}
const sizes = [searchPaths.catalog, searchPaths.originals].map(route => Math.round(gzipSync(read(route)).length / 1000));
console.log(`Search verified for ${catalog.length} catalogue entries and ${originals.length} original-text documents (gzip ${sizes.join(' / ')} kB).`);
