import { editionTitle } from './stage-terms.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { compareVersions } from './reader.mjs';

// A matching label or stage alone cannot identify a historical pilot.
const original = JSON.parse(fs.readFileSync(new URL('./front-models.lock.json',import.meta.url),'utf8'));
export function isPilot(library,unit,key,repo=library.publisher) {
  if (repo!==original.project) return false;
  const entry=original.entries.find(row=>row.unit===unit && row.key===key);
  const folder=library.catalog.units[unit]?.versions[key];
  return !!entry && !!folder && library.catalog.files[folder+'/manifest.json']?.sha256===entry.manifest;
}

// A correction of an older stage cannot move a reader back from a later stage.
function rank(key) {
  const m = /^C(\d{2,})\/(D[0-5]|R[1-9]\d*)\/p(\d{3,})$/.exec(key);
  assert.ok(m, '잘못된 판 번호 '+key);
  const parts = [Number(m[1]), m[2][0]==='R' ? 6 : Number(m[2][1]), Number(m[3])];
  assert.ok(parts.every((n,i)=>Number.isSafeInteger(n) && (i===1 || n>0)),key);
  return parts;
}
export function editionKeys(library, unit) {
  const keys = Object.keys(library.catalog.units[unit].versions);
  assert.ok(keys.length, '공개판 누락 '+unit);
  const ranks = new Map(keys.map(key=>[key,rank(key)]));
  return keys.sort((a,b)=>{
    const x=ranks.get(a), y=ranks.get(b);
    return x[0]-y[0] || x[1]-y[1] || x[2]-y[2];
  });
}
export function latestEdition(library, unit) {
  const keys=editionKeys(library,unit);
  return keys[keys.length-1];
}

// The legacy wire field is checked against the receipt. It is never a reading preference.
/** @returns {string} */
export function catalogEdition(library,unit) {
  const record=library.catalog.units[unit];
  assert.ok(typeof record?.default==='string' && Object.hasOwn(record.versions,record.default),'발행 목록의 호환 키 누락 '+unit);
  return record.default;
}

// Only a designated historical collection may pin its contemporary selection.
export function readingEdition(library,unit) {
  const recorded=catalogEdition(library,unit);
  return library.catalog.as_of ? recorded : latestEdition(library,unit);
}

export const reviewLabel=editionTitle('D2');
export const displayLabel = m => ['D1','D2'].includes(m.stage) || ['0.10','research-0.11.0'].includes(m.rule)
  ? editionTitle(m.stage) : m.label;

export function editionSelection(library,unit,explicit) {
  const keys=editionKeys(library,unit);
  const latestKey=latestEdition(library,unit);
  const selectedKey=explicit ?? readingEdition(library,unit);
  assert.ok(keys.includes(selectedKey),'문헌 또는 판 없음 '+unit+' '+selectedKey);
  const editions=keys.map(key=>({...editionInfo(library,unit,key),
    latest:key===latestKey,current:key===selectedKey}));
  return {latestKey,selectedKey,editions};
}

// Never infer correspondence from display order, pagination or translated text.
function alignedTranslations(left,right) {
  if(!left.v4 || !right.v4 || left.v4.hasOriginal || right.v4.hasOriginal ||
     left.v4.targetLang!==right.v4.targetLang || !isDeepStrictEqual(left.v4.base,right.v4.base) ||
     left.manifest.work!==right.manifest.work || left.manifest.unit!==right.manifest.unit ||
     left.manifest.language!==right.manifest.language) return false;
  const a=left.page.paragraphs,b=right.page.paragraphs;
  return a.length>0 && a.length===b.length && a.every((p,i)=>{
    const q=b[i];
    return p.id===q.id && p.format===q.format && p.role===q.role &&
      p.address && p.address===q.address && p.locator.sourceId===left.v4.base.id &&
      isDeepStrictEqual(p.locator,q.locator);
  });
}
export function canCompare(left,right) {
  if(left.v4?.base.exposure==='locator-only' || right.v4?.base.exposure==='locator-only') {
    return alignedTranslations(left,right);
  }
  if(left.v4 || right.v4) {
    const alignment=left.v4?.alignment;
    return !!alignment && alignment.groups.every(g=>g.sources.length===1 && g.targets.length===1) &&
      alignment.groups.length===left.source.length && isDeepStrictEqual(alignment,right.v4?.alignment) &&
      isDeepStrictEqual(left.source,right.source) && isDeepStrictEqual(left.page.paragraphs.map(p=>[p.format,p.originals]),
        right.page.paragraphs.map(p=>[p.format,p.originals]));
  }
  if (left.manifest.work!==right.manifest.work || left.manifest.language!==right.manifest.language ||
      left.manifest.unit!==right.manifest.unit || left.manifest.source!==right.manifest.source ||
      !isDeepStrictEqual(left.source,right.source) || left.body.length!==right.body.length ||
      left.body.some((r,i)=>r.source.id!==right.body[i].source.id || r.role!==right.body[i].role)) return false;
  compareVersions(left,right);
  return true;
}
export function comparisonKeys(library, unit, key) {
  const selected=library.get(unit,key);
  return editionKeys(library,unit).reverse()
    .filter(k=>k!==key && canCompare(selected,library.get(unit,k)));
}
export function editionInfo(library,unit,key) {
  const record=library.get(unit,key);
  const {manifest:m}=record;
  return {key, stage:String(m.stage), cycle:String(m.cycle), number:String(m.number),
    rule:String(m.rule),pilot:isPilot(library,unit,key),
    date:String(m.date), label:String(displayLabel(m)), noteCount:record.notes.length};
}
