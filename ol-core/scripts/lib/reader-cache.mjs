import { projectPaths } from './paths.mjs';
import { digest, resultCache, sourceDigest } from './incremental.mjs';
import { registry } from './translation-v1/projects.mjs';

// Only fields rendered in tabs, the current list and adjacent links matter here.
// Remote part rows are resolved from the separately regenerated work catalogue.
function link(item, edition) {
  return item && [item.data.url, item.data.title, item.data.part, !!(item.readerEditions??item.editions)?.includes(edition)];
}
export function navigationInputs(series, reader) {
  const { part, index, entry, edition } = reader;
  const order = series.literature ? series.entries : part.entries;
  const at = series.literature ? order.findIndex(row => row.id === entry.id) : index;
  return [
    series.meta?.id, series.label, series.url, series.categoryKey, series.category, series.literature, series.previousCount, entry.archive?.length,
    series.parts.map(p => [p.key,p.label,p.entries.length,link(p.entries[0],edition)]),
    part.key, index, part.entries.map(item => link(item,edition)),
    link(order[at-1],edition),link(order[at+1],edition)
  ];
}

export function readerKey(shared, series, reader, registration) {
  const { entry, edition } = reader;
  return digest([shared, navigationInputs(series, reader), entry.id, entry.data, edition,
    entry.projectId, entry.unit, entry.editions, entry.latestEdition, registration,
    entry.rendered, entry.body]);
}

function createCache(footer) {
  const { root } = projectPaths();
  const rules = sourceDigest(root, [
    'ol-core/src','ol-core/scripts/lib','ol-core/scripts/remark-content.mjs',
    'ol-core/scripts/rehype-reader-footnotes.mjs','astro.config.mjs','site-config.mjs',
    'package-lock.json','ol-core/public/fonts','ol-core/public/translation/editions/models.json','dist/_astro'
  ], file => !file.startsWith('ol-core/scripts/lib/') || !file.endsWith('.json') || file.endsWith('.schema.json'));
  const shared = digest([rules,footer,new Date().getFullYear()]);
  const projects = new Map(registry().map(project => [project.id,digest(project)]));
  const pages = resultCache('readers',root);
  process.once('exit',pages.report);
  return { pages, shared, projects };
}

let state;
export async function renderReader(route, props, footer, next) {
  state ??= createCache(await footer());
  const { pages, shared, projects } = state;
  const { reader, series } = props;
  const { entry } = reader;
  const project = entry.publicationDigest ?? projects.get(entry.projectId);
  if (!entry.data.archived && !project) return next();
  const key = readerKey(shared, series, reader, project);
  const html = pages.read(route,key);
  if (html) return new Response(html,{ headers: { 'content-type': 'text/html; charset=utf-8' } });
  const response = await next();
  if (response.status === 200 && response.headers.get('content-type')?.includes('text/html')) {
    pages.write(route,key,await response.clone().text());
  }
  return response;
}
