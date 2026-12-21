import { editionLabel, researchSummary } from './translation-stages';
import type { CollectionEntry } from 'astro:content';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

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
export function publicEditionFiles() {
  const { api, projects } = verified();
  return projects.flatMap(project => Array.from(api.standardFiles(project), ([file, body]) => ({
    params: { file: file.startsWith('v2/') ? 'v2/'+project.id+'/'+file.slice(3,-5) : project.id+'/'+file.slice(0,-5) }, props: { body }
  })));
}
export const editionUrl = (url: string, key: string) => url + 'editions/' + key + '/';
export const historyId = (href: string,key?: string) => {
  const token=href.split('/').filter(Boolean).at(-1);
  return key ? 'ed-'+token+'-'+key.replaceAll('/','-') : 'unit-'+token;
};
export const historyUrl = (series:string,href?:string,key?:string) =>
  series+'editions/'+(href?'#'+historyId(href,key):'');
function publicationLinks(pin: {project:string; commit:string; release:string; work?:string; contract?:string}) {
  const repository = 'https://github.com/' + pin.project;
  const sourceRoot = repository + '/blob/' + pin.commit;
  const base = pin.contract==='4.0.0' ? sourceRoot+'/publication/works/'+pin.work : pin.work ? sourceRoot+'/works/'+pin.work : sourceRoot;
  const catalogUrl = pin.work ? base+'/catalog.json' : base+'/data/catalog.json';
  return {repository, sourceRoot, catalogUrl, multiWork:pin.contract==='3.1.0', receiptUrl:base+'/releases/'+pin.release+'.json'};
}
export function workSources(workId: string) {
  return verified().projects.filter(project => project.workId === workId)
    .sort((a,b) => a.order-b.order)
    .map(({part,pin}) => ({part:part==='신역'?'신역본':part, ...publicationLinks(pin)}));
}
export async function publishedEntries(entries: CollectionEntry<'text'>[]) {
  const { api,projects } = verified();
  const claimed = new Set(entries.flatMap(e=>[e.id,e.data.url]));
  return api.projectDocuments(projects,claimed).map(row=>{
    const intro = entries.find(e=>e.id===row.workId && e.data.published && e.data.kind==='series');
    if(row.publication && !intro?.data.libraryKind) throw new Error('문헌 분류 누락 '+row.workId);
    if (!intro) throw new Error('공개 문헌 소개가 없습니다. '+row.projectId+' / '+row.workId);
    const {id,projectId,unit,latestEdition,editions,url,source,part,partKey,title,description}=row;
    return {
      id:String(id), projectId:String(projectId),unit:String(unit),latestEdition,editions,collection:'published' as const,
      readerEditions:row.readerEditions,archive:row.archive,
      searchBlocks:row.publication?.searchBlocks as Record<string,number[]>|undefined,
      publicationDigest:row.publication?.digest as string|undefined,
      rule:String(row.rule), pilot:!!row.pilot,
      editionMeta:row.editionMeta as Record<string,{rule:string;pilot:boolean;collectionPilot?:boolean}>,
      data: {
        ...intro.data, kind:'document' as const,url,source,part:String(part),partKey,
        order:Number(row.publication?.order ?? unit),title:String(title),description,
        date:new Date(row.date),updated:undefined,tags:(row.publication?.tags??[]) as string[],
        storyTags:(row.publication?.storyTags??[]) as CollectionEntry<'text'>['data']['storyTags'],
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
  originals?: {id:string;sourceId:string;lang:string;text:string;dir?:string}[];
  dir?:string;format?:string;
  parts: ({text: string;lang?:string;dir?:string}|{heading:Heading}|{noteId: string; at: number; order: number})[];
  notes: Reference[];
}
export interface HistoryItem {
  id:string; segment:string; stage:string; summary:string; basis:string;
  before?:string; after?:string; note?:string; heading_index?:number; decision?:string; reason?:string;
  alternative?:string; reference?:string; proposer?:string; reopen?:string;
  accepted?:string; excluded?:string; unresolved?:string; applied?:string;
}
interface Witness { id:string;title:string;edition:string;lang:string;provider?:string;url?:string;rights:{search:boolean;notice:string} }
export interface Page {
  v4?:{base:Witness;sources:Witness[];hasOriginal:boolean;targetLang:string;search:boolean;groups:HelpGroup[];commit:string;release:string};
  key: string; rule:string; date:string; label: string; warning: string; citation: string;
  history?:HistoryItem[];
  steps?:{stage:string;date:string;sha256:string}[];
  pilot?:boolean; closed?:string; packageApprovedOn?:string; previous?:string|null; basis?:string|null;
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
// Keep stored bibliographic citations intact even after a printing leaves the reader.
export function citationInfo(entry:{projectId:string;unit:string},key:string) {
  const {api,projects}=verified();
  const project=projects.find(p=>p.id===entry.projectId)!;
  const {library}=project, {unit}=entry;
  const selection=api.editionSelection(library,unit,key);
  const item=selection.editions.find(e=>e.current)!;
  const doc:Page=api.readerDocument(library,unit,key,null);
  const pin=doc.v4?project.pin:(library.legacy??project).pin;
  const source=String(library.get(unit,key).manifest.assets.source);
  return {
    edition:key,research:researchSummary(key,selection.latestKey,item.label,item.rule,item.pilot,
      !doc.v4 && pin.contract==='3.1.0' && item.stage==='D2'),
    label:doc.metadata.sigla.B || doc.metadata.source.title,
    transcription:pin.work?doc.metadata.source.title:source.split('/').slice(-3,-1).join('/'),
    issued:doc.date,addresses:Object.fromEntries(doc.paragraphs.map(p=>[p.id,p.address])),
  };
}
export async function openReading(entry:{projectId:string;unit:string}, key?:string) {
  const {api,projects}=verified();
  const project=projects.find(p=>p.id===entry.projectId);
  if (!project) throw new Error('등록되지 않은 역경프로젝트 '+entry.projectId);
  return projectReading(api,project,entry.unit,key);
}
export function projectReading(api:API, project:ReturnType<API['loadProjects']>[number], unit:string, key?:string) {
  const {library}=project;
  const selection=api.editionSelection(library,unit,key);
  const selected=selection.selectedKey;
  const keys=selection.editions.map(item=>item.key);
  const visible=api.readerEditionKeys(keys);
  const archive=api.readerArchive(library,project.pin,unit,keys);
  if(!visible.includes(selected)) throw new Error('이전판은 목록에서 확인하세요. '+selected);
  const primary:Page=api.readerDocument(library,unit,selected,null);
  const current=primary.v4?project:library.legacy??project;
  const pin=primary.v4 ? {...project.pin,commit:primary.v4.commit,release:primary.v4.release} : current.pin;
  const groups:HelpGroup[]=primary.v4?.groups??api.abbreviationsForUnit(current.abbreviations,current.library,unit,selected);
  const peers:Page[]=api.comparisonKeys(library,unit,selected).filter(k=>visible.includes(k)).map(k=>api.readerDocument(library,unit,k,null));
  const {manifest}=library.get(unit,selected);
  const source=String(manifest.assets.source);
  const transcription=pin.work ? primary.metadata.source.title : source.split('/').slice(-3,-1).join('/');
  const editions=selection.editions.filter(item=>visible.includes(item.key)).map(item=>({
    ...item,display:item.key,
    collectionPilot:!library.get(unit,item.key).v4 && (library.legacy??project).pin.contract==='3.1.0' && item.stage==='D2',
    models:api.editionModels(project,unit,item.key),
    status:editionLabel(item.stage,item.latest),
    summary:researchSummary(item.key,selection.latestKey,item.label,item.rule,item.pilot,!library.get(unit,item.key).v4 && (library.legacy??project).pin.contract==='3.1.0' && item.stage==='D2'),
  }));
  return {
    primary,peers,editions,archive,latestKey:selection.latestKey,
    newTranslation:project.part==='신역' || project.part==='신역본',
    standardRoot:primary.v4 ? '/translation/standard/v2/'+project.id+'/'+primary.citation+'/' : '/translation/standard/'+project.id+'/'+unit+'/'+selected+'/',
    peerFiles:current.library.contractVersion==='1.5.0' ? new Map(peers.map(page=>[page.key,comparisonFile(page).hash])) : undefined,
    groups, helpId:'abbr:'+project.id+':'+pin.release+':'+unit,
    fixed:key!=null,stage:String(manifest.stage),...publicationLinks(pin),
    date:String(manifest.date),commit:String(pin.commit),source,transcription,
    glossary:String(manifest.assets.glossary),metadata:String(manifest.assets.metadata),
    files:Object.keys(manifest.files),
  };
}
export type Reading = Awaited<ReturnType<typeof openReading>>;

export function sameProcedure(reading: Reading) {
  const cycle=reading.primary.key.split('/')[0];
  return reading.editions.filter(e=>e.cycle===cycle &&
    (e.rule==='0.10'||e.rule==='research-0.11.0')===(reading.primary.rule==='0.10'||!!reading.primary.v4));
}
export const pilotNotice = '시범본 · 예외 공개 · 인간 전편 감수 전';

// Derive the peer files from the same verified build snapshot as the fixed pages.
// Never send editorial material or an entire second view in the initial HTML.
export function comparisonFile(page:Page) {
  const noteIds = new Set(page.paragraphs.flatMap(p=>p.notes.map(n=>n.id)));
  const payload = {
    key:page.key, date:page.date, label:page.label, anchor:editionAnchor(page.key),
    language:page.metadata.language ?? 'zh-Hant',
    paragraphs:page.paragraphs.map(({id,title,role,parts})=>({id,title,role,parts})),
    notes:[...new Map(page.paragraphs.flatMap(p=>p.notes).map(note=>[note.id,note])).values()],
    originalNotes:page.source.filter(row=>noteIds.has(row.id)).map(({id,anchor,original})=>({id,anchor,original})),
  };
  const body=JSON.stringify(payload);
  return {hash:createHash('sha256').update(body).digest('hex'),body};
}
export type ComparisonData = {
  key:string;date:string;label:string;anchor:string;language:string;
  paragraphs:Pick<Paragraph,'id'|'title'|'role'|'parts'>[];
  notes:Reference[];
  originalNotes:Pick<Page['source'][number],'id'|'anchor'|'original'>[];
};
export function comparisonFiles() {
  const {api,projects}=verified();
  const files=new Map<string,string>();
  for(const project of projects) {
    const library=project.library.legacy?.library??project.library;
    if (library.contractVersion!=='1.5.0') continue;
    for(const unit of library.units) {
      const visible=api.readerEditionKeys(api.editionKeys(project.library,unit));
      for(const key of api.editionKeys(library,unit)) {
        if (!visible.includes(key) || !api.comparisonKeys(library,unit,key).some(k=>visible.includes(k))) continue;
        const {hash,body}=comparisonFile(api.readerDocument(library,unit,key,null));
        files.set(hash,body);
      }
    }
  }
  return files;
}
