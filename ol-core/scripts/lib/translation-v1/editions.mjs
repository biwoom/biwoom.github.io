import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { compareVersions } from './reader.mjs';

// A correction of an older stage cannot move a reader back from a later stage.
function rank(key) {
  const m = /^C(\d{2,})\/(D[1-5]|R[1-9]\d*)\/p(\d{3,})$/.exec(key);
  assert.ok(m, '잘못된 판 번호 '+key);
  const parts = [Number(m[1]), m[2][0]==='R' ? 6 : Number(m[2][1]), Number(m[3])];
  assert.ok(parts.every(n=>Number.isSafeInteger(n) && n>0),key);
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

// Validate the publisher's recorded key independently of the site's reading policy.
/** @returns {string} */
export function catalogEdition(library,unit) {
  const record=library.catalog.units[unit];
  assert.ok(typeof record?.default==='string' && Object.hasOwn(record.versions,record.default),'기본판 누락 '+unit);
  return record.default;
}

// Dated special collections retain the keys in their historical manifest.
export function defaultEdition(library,unit) {
  const recorded=catalogEdition(library,unit);
  return library.readingPolicy==='latest' && !library.catalog.as_of ? latestEdition(library,unit) : recorded;
}

export function editionSelection(library,unit,explicit) {
  const keys=editionKeys(library,unit);
  const defaultKey=defaultEdition(library,unit);
  const latestKey=latestEdition(library,unit);
  const selectedKey=explicit ?? defaultKey;
  assert.ok(keys.includes(selectedKey),'문헌 또는 판 없음 '+unit+' '+selectedKey);
  const editions=keys.map(key=>({...editionInfo(library,unit,key),
    default:key===defaultKey,latest:key===latestKey,current:key===selectedKey}));
  return {defaultKey,latestKey,selectedKey,editions};
}

// Never infer correspondence from display order, pagination or translated text.
export function canCompare(left,right) {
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
    date:String(m.date), label:String(m.label), noteCount:record.notes.length};
}
