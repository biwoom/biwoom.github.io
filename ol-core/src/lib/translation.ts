import type { CollectionEntry } from 'astro:content';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// The verifier and schema are server-only. Pass small references through Astro route props.
type API = typeof import('../../scripts/lib/translation-v1/projects.mjs');
declare const __PUBLISHED_READER__: string;
let cached: {api: API; projects: ReturnType<API['loadProjects']>} | undefined;
function verified() {
  if (cached) return cached;
  const file = fileURLToPath(new URL('./projects.mjs', __PUBLISHED_READER__));
  const api: API = createRequire(import.meta.url)(file);
  return cached = {api, projects: api.loadProjects()};
}
export const editionUrl = (url: string, key: string) => url + 'editions/' + key + '/';
export const seongsi = { projectId:'jungto-front', unit:'02', segment:'FRONT-02-038' };
export function exampleUrl(edition: string, pair: 'source' | 'versions') {
  const target = edition.includes('/D1/') ? 'D2' : 'D1';
  const against = pair==='versions' ? '&against='+encodeURIComponent('C01/'+target+'/p001') : '';
  return edition + '?view=compare' + against + '&compare=' + pair + '#' + seongsi.segment;
}
export function editionName(key:string, keys:string[]) {
  const stage = key.split('/')[1];
  return keys.some(k => k !== key && k.split('/')[1] === stage) ? key : stage;
}

export async function publishedEntries(entries: CollectionEntry<'text'>[]) {
  const { api,projects } = verified();
  const claimed = new Set(entries.flatMap(e=>[e.id,e.data.url]));
  return api.projectDocuments(projects,claimed).map(row=>{
    const intro = entries.find(e=>e.id===row.workId && e.data.published && e.data.kind==='series');
    if (!intro) throw new Error('공개 문헌 소개가 없습니다. '+row.projectId+' / '+row.workId);
    const {id,projectId,unit,defaultEdition,latestEdition,editions,url,source,part,partKey,title,description}=row;
    return {
      id:String(id), projectId:String(projectId),unit:String(unit),defaultEdition,latestEdition,editions,collection:'published' as const,
      data: {
        ...intro.data, kind:'document' as const,url,source,part:String(part),partKey,
        order:Number(unit),title:String(title),description,
        date:new Date(row.date),updated:undefined,tags:[],storyTags:[],
        originalTitle:undefined,originalTitleLang:undefined,bibliography:undefined,
        copyrightNotice:String(row.rights),
      },
    };
  });
}

// Presentation fields only. All parsing, alignment and validation belong to the existing reader.
export interface Reference {
  id: string; kind: string; body: string; segment: string; status: string; source: string; responsibility?: string;
  points: {segment: string; end: number; order: number}[];
}
interface Title { level:2|3; offset:number; text:string }
// Keep the original D1/D2 paragraph IDs for stored highlights.
export const editionAnchor = (key:string) => /^C01\/D[1-5]\/p001$/.test(key) ? key.split('/')[1] : key.replaceAll('/','-');
export interface Heading extends Title { id:string; segment:string }
type PriorValue = string | null | {kind:string; body:string; points:{segment:string; end:number}[]};
export type Revision = {id:string; reason?:string} & (
  {field:'headings'; before:Title[]; after:Title[]} | {field?:undefined; before:PriorValue; after:PriorValue}
);
export interface Paragraph {
  id: string; role: 'main'|'inline'; original: string; address: string; title: string;
  headings: Heading[];
  parts: ({text: string}|{heading:Heading}|{noteId: string; at: number; order: number})[];
  notes: Reference[];
}
export interface Page {
  key: string; rule:string; date:string; label: string; warning: string; citation: string;
  metadata: {language?:string; work?:string; title: string; author: string; source: {catalog: string; title:string}; sigla: Record<string,string>; restriction: string};
  paragraphs: Paragraph[];
  source: {id: string; parent?: string; original: string; address: string; anchor?: string; offset?: number}[];
  toc: (Heading & {address:string})[];
  headingReviews: {id:string; target:string; heading_index:number; heading:Heading;
    review:{issue:string; alternative:string; basis:string}; decision:string; reason:string}[];
  variants: {segment: string; witness: string; cells: string[]}[];
  tokens: {surface: string; segment: string; status: string}[];
  uses: {segment: string; mode: string}[];
  usesVersion: string;
  glossary: {basis?: string; lemma: string; korean: string; segment: string; status: string}[];
  senses: {surface: string; segment: string; korean: string; status: string; alternatives?: string[]; reason: string}[];
  comparison: {from?:string;to:string;citation:string; changes: Revision[]};
}
interface HelpGroup {
  id: string;
  label: string;
  entries: {id:string; code:string; label:string; description:string; example:string; source:string}[];
}
export function translationHeadings(page:Page) {
  return page.toc.map(h=>({slug:h.id,text:h.text,depth:h.level}));
}
export async function openReading(entry:{projectId:string;unit:string}, key?:string) {
  const {api,projects}=verified();
  const project=projects.find(p=>p.id===entry.projectId);
  if (!project) throw new Error('등록되지 않은 역경프로젝트 '+entry.projectId);
  const {library,pin}=project;
  const {unit}=entry;
  const selection=api.editionSelection(library,unit,key);
  const selected=selection.selectedKey;
  const keys=selection.editions.map(item=>item.key);
  const groups:HelpGroup[]=api.abbreviationsForUnit(project.abbreviations,library,unit);
  const primary:Page=api.readerDocument(library,unit,selected,null);
  const peers:Page[]=api.comparisonKeys(library,unit,selected).map(k=>api.readerDocument(library,unit,k,null));
  const {manifest}=library.get(unit,selected);
  const source=String(manifest.assets.source);
  const transcription=source.split('/').slice(-3,-1).join('/');
  const editions=selection.editions.map(item=>({
    ...item,display:editionName(item.key,keys),models:api.editionModels(project,unit,item.key),
    status:item.default && item.latest ? '기본판·최신판' : item.default ? '기본판' : item.latest ? '최신판' : '',
  }));
  const repository='https://github.com/'+pin.project;
  const sourceRoot=repository+'/blob/'+pin.commit;
  return {
    primary,peers,editions,defaultKey:selection.defaultKey,latestKey:selection.latestKey,
    groups, helpId:'abbr:'+project.id+':'+pin.release+':'+unit,
    fixed:key!=null,stage:String(manifest.stage),repository,sourceRoot,
    receiptUrl:sourceRoot+'/releases/'+pin.release+'.json',
    date:String(manifest.date),commit:String(pin.commit),source,transcription,
    glossary:String(manifest.assets.glossary),metadata:String(manifest.assets.metadata),
    files:Object.keys(manifest.files),
  };
}
export type Reading = Awaited<ReturnType<typeof openReading>>;
