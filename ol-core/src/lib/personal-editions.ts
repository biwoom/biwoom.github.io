import {jungtoEdition} from '../../scripts/lib/jungto-edition.mjs';
import {personalStage,readerVersion,selectVersions} from '../../scripts/lib/reader-editions.mjs';
import {readerDocument} from '../../scripts/lib/reader-document.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const root=path.resolve('ol-core/public/translation/editions');
const load=(name:string,sha?:string)=>{
  const file=path.resolve(root,name);
  if (!file.startsWith(root+path.sep)) throw Error('공개 파일 경로 오류');
  const bytes=fs.readFileSync(file);
  if (sha && createHash('sha256').update(bytes).digest('hex')!==sha) throw Error('지문 불일치 '+name);
  return JSON.parse(bytes.toString());
};
const roles=load('pali-roles.json');
interface Version { bodyHash?:string; jungto?:{section:number;order:number;work:number;basis:"A"|"B";main:boolean;supplement?:boolean}; id:string;key:string;url:string;path:string;label:string;work:string;manifest:string;archiveHash?:string;sourceKey?:string;formerKey?:string }
interface ModelPair {draft:string;reviewed:string}
interface WorkModels extends ModelPair {
  title:string; basis:string; editionsHash:string; parts?:Record<string, ModelPair>;
}
const models=load('models.json') as {schema:string; works:Record<string,WorkModels>};
if (models.schema!=='biwoom.edition-models/1') throw Error('모델 정보 형식 확인');
export const modelsFor=(id?:string)=>id ? models.works[id] : undefined;
const catalog=load('catalog.json') as Version[];
// Both fixed CHIM editions use one verified transcription. Their manifests remain unchanged.
const sharedFolder='sources/CHIM';
const shared=load(sharedFolder+'/manifest.json','368ecea34260b1a8faa58afb811385db6ba88a650a1d0b4b7151d72b785d57c8');
if(shared.schema!=='biwoom.shared-source/1' || shared.work!=='text-b0f2088e65c9ec') throw Error('공통 원문 명세 확인');
const sharedText=load(sharedFolder+'/source.json',shared.files['source.json']);
const sharedLinks=load(sharedFolder+'/alignment.json',shared.files['alignment.json']);
for (const [id,model] of Object.entries(models.works)) {
  const manifests=catalog.filter(v=>v.work===id).map(v=>v.manifest).sort();
  if (!manifests.length || createHash('sha256').update(manifests.join('\n')).digest('hex')!==model.editionsHash)
    throw Error('번역 모델의 해당 판 확인 '+id);
}
type ReaderVersion = Version & {storedKey:string};
const index=new Map<string,ReaderVersion[]>();
for (const row of catalog) {
  const item=readerVersion(row);
  const list=index.get(item.url)??[];
  if (list.some(v=>v.key===item.key || v.id!==item.id || v.work!==item.work)) throw Error('판 중복 또는 편 불일치 '+item.url);
  list.push(item);
  index.set(item.url,list);
}
const choices=new Map([...index].map(([href,rows])=>[href,selectVersions(rows)]));
export const allVersionsFor=(href:string)=>index.get(href)??[];
export const versionsFor=(href:string):ReaderVersion[]=>choices.get(href)?.current??[];
export const defaultVersion=(href:string):ReaderVersion|undefined=>choices.get(href)?.latest;
export const personalHref=(row:ReaderVersion)=>row.url+'editions/'+row.key+'/';

function readVersion(item:ReaderVersion){
  const href=item.url;
  const manifest=load(item.path+'/manifest.json',item.manifest);
  if (manifest.id!==item.id || manifest.key!==item.storedKey || manifest.url!==href || manifest.schema!=='biwoom.edition/2') throw Error('판 명세 불일치');
  const file=(name:string)=>{
    if (!manifest.files[name]) throw Error('미등록 파일 '+name);
    return load(item.path+'/'+name,manifest.files[name]);
  };
  const checks=file('checks.json'), doc=file('edition.json');
  const stored=personalStage(item.storedKey);
  if (checks.label!==stored.label || checks.detail!==stored.detail || doc.id!==item.id || doc.work!==item.work || doc.key!==item.storedKey)
    throw Error('판 정보 불일치 '+item.path);
  if (checks.stage!==manifest.stage || manifest.stage!==stored.key || manifest.newTranslation ||
    checks.human!==['human','final'].includes(stored.key)) throw Error('발행 단계 확인 '+item.path);
  if(item.key!==item.storedKey) {
    const stage=personalStage(item.key);
    Object.assign(checks,{stage:stage.key,label:stage.label,detail:stage.detail});
  }
  const work=modelsFor(item.work);
  const pair=work?.parts ? work.parts[item.sourceKey?.split('/')[3] ?? ''] : work;
  if (!work || work.title!==doc.title || !pair?.draft || !pair.reviewed) throw Error('번역 모델 누락 '+item.path);
  const model=checks.human ? checks.detail : checks.stage==='draft' ? pair.draft : pair.reviewed;
  if (!checks.human && work.parts && checks.summary.split(' · ')[1]!==model) throw Error('발행 모델 불일치 '+item.path);
  const joined=jungtoEdition(item,manifest,doc,load);
  if (joined) doc.body=joined.body;
  const embedded=!!manifest.files['source.json'];
  const sourceFolder=item.work===shared.work && shared.editions[item.id]?.[item.storedKey] ? sharedFolder : undefined;
  if (embedded!==!!manifest.files['alignment.json']) throw Error('대응 자료 확인');
  if(sourceFolder && (embedded || shared.editions[item.id]?.[item.storedKey]!==item.manifest ||
    shared.edition!==manifest.location.edition)) throw Error('공통 원문 대상 판 확인 '+item.path);
  const original=embedded || !!sourceFolder || !!joined;
  const source=joined?.source ?? (sourceFolder ? {rows:sharedText.units[item.id],notice:sharedText.notice} : embedded?file('source.json'):undefined);
  // The archived review describes the original release. Use the current scope in both reader panels.
  if(sourceFolder) checks.summary=[checks.detail,model,'종전 번역에서 인계한 문안입니다. '+source.notice.rights].join(' · ');
  const rows=source?.rows??[];
  const pairs=joined?.groups ?? (sourceFolder ? sharedLinks.units[item.id] : embedded?file('alignment.json').groups:[]);
  if(sourceFolder && (pairs.length!==doc.anchors.length || pairs.some((g:{target:string},n:number)=>
    g.target!==doc.anchors[n] || rows[n]?.lang!=='bo' || !rows[n].text.trim()))) throw Error('티베트어 대역 확인 '+item.path);
  if (rows.length!==pairs.length || pairs.some((g:{source:string;target:string},n:number)=>
    rows[n].id!==g.source||!doc.anchors.includes(g.target))) throw Error('대응 범위 오류');
  const {markdown,kinds}=readerDocument(doc.body);
  type Source = {lang:string;text:string;address?:string};
  const sources=new Map<string,Source>();
  for (const [n,{target}] of pairs.entries()) {
    if (sources.has(target)) throw Error('원문 대응 중복 '+target);
    const {text,lang,locations}=rows[n];
    const address=lang==='lzh' ? text.match(/^\[([^\n]+)\]\n/) : null;
    const range=sourceFolder && locations.length>1 ? locations[0].replace(/인쇄 (\d+)쪽 · PDF (\d+)쪽/,
      (_:string,first:string,pdf:string)=>{
        const end=locations.at(-1).match(/인쇄 (\d+)쪽 · PDF (\d+)쪽/);
        return '인쇄 '+first+'–'+end[1]+'쪽 · PDF '+pdf+'–'+end[2]+'쪽';
      }) : undefined;
    sources.set(target,{text:text.slice(address?.[0].length??0),address:range??address?.[1],lang});
  }
  // A bibliographic locator can be present on only one of two otherwise identical Chinese texts.
  const parallel=[...sources].map(([target,{text,lang}])=>[target,lang,text.trim()]);
  const alignment=doc.anchors.length ? createHash('sha256').update(JSON.stringify([doc.anchors,parallel])).digest('hex') : undefined;
  const exceptions=Object.fromEntries(pairs.filter((g:{target:string})=>roles[g.target])
    .map((g:{target:string})=>[g.target,roles[g.target]]));
  return {item,alignment,checks,doc,original,markdown,kinds,sources,sourceFolder:joined?.folder??sourceFolder,
    sharedFiles:joined?.files as string[]|undefined,
    notices:joined?.notices as {edition:string;rights:string;url:string;license?:string}[]|undefined,
    supplements:joined?.supplements as Map<string,{main:string;notes:{key:string;text:string}[]}>|undefined,
    location:manifest.location,exceptions,model,pair,basis:work.basis,notice:source?.notice,
    files:Object.keys(manifest.files).concat('manifest.json')};
}
// Offer comparison only for editions with identical passage and source mappings.
const alignments=new Map<string,string|undefined>();
function alignmentFor(row:ReaderVersion) {
  if (!alignments.has(row.path)) alignments.set(row.path,readVersion(row).alignment);
  return alignments.get(row.path);
}
export function personalEdition(href:string,key?:string) {
  const list=versionsFor(href);
  const latest=defaultVersion(href);
  const item=key ? allVersionsFor(href).find(row=>row.key===key) : latest;
  if(!item || !latest) throw Error('판 미등록 '+href);
  const book=readVersion(item);
  alignments.set(item.path,book.alignment);
  const peers=list.filter(row=>row!==item && book.alignment && alignmentFor(row)===book.alignment);
  return {...book,list,latest,peers,peer:peers.includes(latest)?latest:peers.at(-1)};
}
export type Personal = ReturnType<typeof personalEdition>;
