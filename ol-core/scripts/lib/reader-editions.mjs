// Apply the public classification only after identifying an original archive entry.
// The signed/hashed files and their actual lookup paths are never rewritten.
import stages from './translation-v1/edition-stages.json' with {type:'json'};
import {compareEditionKeys, readerEditionKeys, stageOf} from './translation-v1/edition-label.mjs';

const firstDraftWorks = new Set(['story-79331fa2225569','story-0c9c534969dce6']);
export function personalStage(key) {
  const match = /^C(\d{2,})\/(D[125]|R[1-9]\d*)\/p(\d{3,})$/.exec(key);
  if (!match || ![match[1],match[3]].every(n=>Number.isSafeInteger(+n) && +n>0)
    || (match[2].startsWith('R') && +match[2].slice(1)!==+match[1]))
    throw Error('판 번호 확인 '+key);
  const definition=stages.find(stage=>stage.code===stageOf(key));
  if (!definition) throw Error('판 단계 미등록 '+key);
  return definition;
}

/** @template {{work:string,id:string,key:string,path:string,label:string,archiveHash?:string,formerKey?:string}} T
 * @param {T} row */
export function readerVersion(row) {
  const storedKey = row.key;
  if (row.path!==row.id+'/'+storedKey || personalStage(storedKey).label!==row.label)
    throw Error('판 경로와 표시명 확인 '+row.path);
  const inherited = !!row.archiveHash && firstDraftWorks.has(row.work) && storedKey==='C01/D2/p001';
  if (row.formerKey && (!inherited || !['C01/D1/p001',storedKey].includes(row.formerKey)))
    throw Error('종전 판 주소 확인 '+row.id);
  const reclassified = inherited && row.formerKey!=='C01/D1/p001';
  const key = reclassified ? 'C01/D1/p001' : storedKey;
  return {...row,storedKey,key,label:personalStage(key).label};
}

/** @template {{key:string}} T
 * @param {T[]} rows */
export function selectVersions(rows) {
  const byKey = new Map(rows.map(row=>[row.key,row]));
  if (byKey.size!==rows.length) throw Error('판 번호 중복');
  const current = readerEditionKeys([...byKey.keys()]).map(key=>{
    const row=byKey.get(key);
    if (!row) throw Error('발행 목록 누락 '+key);
    return row;
  });
  return {current, latest:current.toSorted((a,b)=>compareEditionKeys(a.key,b.key)).at(-1)};
}

/** @param {string[]} keys @param {string} from */
export function matchingEdition(keys,from) {
  return keys.find(key=>stageOf(key)===stageOf(from));
}
