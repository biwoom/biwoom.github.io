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
interface Version { id:string;key:string;url:string;path:string;label:string;work:string;manifest:string;archiveHash?:string;sourceKey?:string }
interface ModelPair {draft:string;reviewed:string}
interface WorkModels extends ModelPair {
  title:string; basis:string; editionsHash:string; parts?:Record<string, ModelPair>;
}
const models=load('models.json') as {schema:string; works:Record<string,WorkModels>};
if (models.schema!=='biwoom.edition-models/1') throw Error('모델 정보 형식 확인');
export const modelsFor=(id?:string)=>id ? models.works[id] : undefined;
const catalog=load('catalog.json') as Version[];
for (const [id,model] of Object.entries(models.works)) {
  const manifests=catalog.filter(v=>v.work===id).map(v=>v.manifest).sort();
  if (!manifests.length || createHash('sha256').update(manifests.join('\n')).digest('hex')!==model.editionsHash)
    throw Error('번역 모델의 해당 판 확인 '+id);
}
const index=new Map<string,Version[]>();
for (const item of catalog) {
  const list=index.get(item.url)??[];
  if (list.some(v=>v.key===item.key)) throw Error('판 중복 '+item.url);
  list.push(item);
  index.set(item.url,list);
}
export const versionsFor=(href:string)=>index.get(href)??[];
export const personalHref=(row:Version)=>row.archiveHash?row.url:row.url+'editions/'+row.key+'/';
export function personalEdition(href:string,key?:string){
  const list=versionsFor(href);
  const item=list.find(r=>key?r.key===key:r.sourceKey?r.key==='C01/D2/p001':!!r.archiveHash);
  if(!item) throw Error('판 미등록 '+href);
  const manifest=load(item.path+'/manifest.json',item.manifest);
  if (manifest.id!==item.id || manifest.key!==item.key || manifest.url!==href || manifest.schema!=='biwoom.edition/2') throw Error('판 명세 불일치');
  const file=(name:string)=>{
    if (!manifest.files[name]) throw Error('미등록 파일 '+name);
    return load(item.path+'/'+name,manifest.files[name]);
  };
  const checks=file('checks.json'), doc=file('edition.json');
  if (checks.label!==item.label || doc.id!==item.id || doc.work!==item.work || doc.key!==item.key) throw Error('판 정보 불일치');
  if (checks.stage!==manifest.stage || manifest.newTranslation)
    throw Error('인계한 판의 계열과 단계 확인 '+item.path);
  const work=modelsFor(item.work);
  const pair=work?.parts ? work.parts[item.sourceKey?.split('/')[3] ?? ''] : work;
  if (!work || work.title!==doc.title || !pair?.draft || !pair.reviewed) throw Error('번역 모델 누락 '+item.path);
  const model=manifest.stage==='draft' ? pair.draft : pair.reviewed;
  if (work.parts && checks.summary.split(' · ')[1]!==model) throw Error('발행 모델 불일치 '+item.path);
  const original=!!manifest.files['source.json'];
  if (original!==!!manifest.files['alignment.json']) throw Error('대응 자료 확인');
  const source=original?file('source.json'):undefined;
  const rows=source?.rows??[];
  const pairs=original?file('alignment.json').groups:[];
  if (rows.length!==pairs.length || pairs.some((g:{source:string;target:string},n:number)=>
    rows[n].id!==g.source||!doc.anchors.includes(g.target))) throw Error('대응 범위 오류');
  const {markdown,kinds}=readerDocument(doc.body);
  type Source = {lang:string;text:string;address?:string};
  const sources=new Map<string,Source>();
  for (const [n,{target}] of pairs.entries()) {
    if (sources.has(target)) throw Error('원문 대응 중복 '+target);
    const {text,lang}=rows[n];
    const address=lang==='lzh' ? text.match(/^\[([^\n]+)\]\n/) : null;
    sources.set(target,{text:text.slice(address?.[0].length??0),address:address?.[1],lang});
  }
  const exceptions=Object.fromEntries(pairs.filter((g:{target:string})=>roles[g.target])
    .map((g:{target:string})=>[g.target,roles[g.target]]));
  return {item,list,checks,doc,original,markdown,kinds,sources,location:manifest.location,exceptions,model,pair,basis:work.basis,notice:source?.notice,peer:list.find(row=>row!==item),
    files:Object.keys(manifest.files).concat('manifest.json')};
}
export type Personal = ReturnType<typeof personalEdition>;
