// Server-only supplement. A translation receipt, not the glossary, determines which editions exist.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {projectPaths} from '../paths.mjs';
import {checkPin,withRelease,replaceVerified} from './front-release.mjs';
import {editionKeys,isPilot,reviewLabel} from './editions.mjs';

const format='biwoom.abbreviations/v1';
const Ajv=createRequire(import.meta.url)('ajv');
const targetFields=['project','release','commit','receipt_sha256','package_sha256','catalog_sha256'];
function matchTarget(target,pin) {
  checkPin(target);
  assert.deepEqual(Object.keys(target).sort(),[...targetFields].sort(),'약어 대상 필드');
  for (const field of targetFields) assert.equal(target[field],pin[field],'약어 대상 '+field);
}

export function checkAbbreviationsLock(lock,pin) {
  assert.equal(lock.project,pin.project,'약어 저장소');
  assert.equal(lock.release,pin.release,'약어 발행 ID');
  assert.match(lock.commit,/^[a-f0-9]{40}$/);
  assert.equal(lock.path,'abbreviations/'+pin.release+'.json','약어 경로');
  assert.equal(lock.schema_path,'abbreviations/schema.v1.json','약어 스키마 경로');
  assert.notEqual(lock.path,lock.schema_path);
  for (const field of ['sha256','schema_sha256']) assert.match(lock[field],/^[a-f0-9]{64}$/);
  matchTarget(lock.target,pin);
}

function stageCodes(library,unit,selectedKey=undefined) {
  const joint=key=>library.get(unit,key).manifest.rule==='0.10';
  const keys=editionKeys(library,unit).filter(k=>!selectedKey || joint(k)===joint(selectedKey));
  return new Set(['D0',...keys.map(k=>k.split('/')[1].replace(/^R\d+$/,'R'))]);
}

export function validateTable(table,schema,pin,library) {
  assert.equal(schema.$schema,'http://json-schema.org/draft-07/schema#','약어 스키마 버전');
  assert.equal(schema.properties?.schema?.const,format,'약어 스키마 규격명');
  assert.equal(table.schema,format,'약어 규격명');
  // Synchronous Ajv has no remote loader. Only local definition references are permitted.
  function localRefs(value) {
    if (!value || typeof value!=='object') return;
    if ('$ref' in value) assert.match(value.$ref,/^#\/definitions\/[\w-]+$/,'약어 외부 참조');
    assert.ok(!('$async' in value),'동기 스키마만 허용');
    Object.values(value).forEach(localRefs);
  }
  localRefs(schema);
  const ajv=new Ajv({strict:true,ownProperties:true});
  const validate=ajv.compile(schema);
  assert.ok(validate(table),'약어 스키마 위반 '+ajv.errorsText(validate.errors));
  matchTarget(table.target,pin);
  const groups=new Set(), ids=new Set();
  for (const group of table.groups) {
    assert.ok(!groups.has(group.id),'약어 분류 중복 '+group.id);
    groups.add(group.id);
    const codes=new Set();
    for (const e of group.entries) {
      assert.ok(!ids.has(e.id),'약어 항목 중복 '+e.id);
      ids.add(e.id);
      assert.ok(!codes.has(e.code),'분류 내 기호 중복 '+e.code);
      codes.add(e.code);
      for (const field of ['code','label','description','example']) assert.ok(e[field].trim(),'빈 약어 '+field);
      for (const unit of e.units) assert.ok(library.units.includes(unit),'약어 적용 편 '+unit);
      assert.ok(/^(docs|data)\/([\w-]+\/)*[\w-]+\.(md|json|jsonl)$/.test(e.source)
        && library.receiptFiles.has(e.source),'발행 확인서 밖 약어 근거 '+e.source);
    }
  }
  for (const unit of library.units) {
    const entries=id=>table.groups.find(g=>g.id===id)?.entries.filter(e=>e.units.includes(unit)) ?? [];
    const stages=new Set(entries('stage').map(e=>e.code));
    for (const code of stageCodes(library,unit)) assert.ok(stages.has(code),'단계 설명 누락 '+unit+' '+code);
    const sigla=Object.fromEntries(entries('witness').map(e=>[e.code,e.label]));
    for (const key of editionKeys(library,unit)) {
      assert.deepEqual(sigla,library.get(unit,key).metadata.sigla,'판본 기호·명칭 불일치 '+unit+' '+key);
    }
  }
  return table;
}

/** @param {string} [selectedKey] Restrict stage terms to the selected procedure when reading. */
export function abbreviationsForUnit(table,library,unit,selectedKey=undefined) {
  if (!table) return [];
  const stages=stageCodes(library,unit,selectedKey);
  const pilot=selectedKey && isPilot(library,unit,selectedKey);
  return table.groups.map(group=>({...group,entries:group.entries.filter(entry=>
    entry.units.includes(unit) && (group.id!=='stage' || stages.has(entry.code))
  ).map(entry=>group.id==='stage' && entry.code==='D2' ?
    {...entry,label:reviewLabel,example:'D2 '+reviewLabel,
      description:pilot
        ? 'AI가 원문과 초역을 대조해 고친 판이다. 당시 독립 선독 여부는 확인되지 않았다. 이 시범본을 발행할 당시 첫 인간 전편 감수 단계는 D3였다. 현행 절차에서는 D4다.'
        : '주모델이 원전 독립 선독 후 초역을 대조하고 역문과 주석을 재검토한 판이다.'}
    : entry)})).filter(group=>group.entries.length);
}

export const abbreviationsCache=lock=>path.join(projectPaths().astro,'translation-abbreviations',
  lock.project,lock.release,lock.commit);

function readTable(folder,lock,pin,library) {
  assert.ok(fs.lstatSync(folder).isDirectory(),'약어 캐시 경로');
  const read=(name,hash)=>{
    const file=path.join(folder,path.basename(name));
    assert.ok(fs.lstatSync(file).isFile(),'약어 일반 파일 필요 '+name);
    const bytes=fs.readFileSync(file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,'약어 SHA-256 '+name);
    return bytes;
  };
  const bytes=read(lock.path,lock.sha256);
  const schema=read(lock.schema_path,lock.schema_sha256);
  const parse=b=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
  return validateTable(parse(bytes),parse(schema),pin,library);
}

export function loadAbbreviations(lock,pin,library,action='check') {
  if (!lock) return;
  checkAbbreviationsLock(lock,pin);
  const dest=abbreviationsCache(lock);
  const load=()=>readTable(dest,lock,pin,library);
  if (action==='check' || (action==='ensure' && fs.existsSync(dest))) return load();
  assert.ok(action==='ensure' || action==='sync');
  return withRelease(lock.project,lock.commit,(dir,sha,folder)=>{
    fs.mkdirSync(folder);
    const git=(...args)=>execFileSync('git',['--git-dir',dir,...args],{maxBuffer:16*1024*1024});
    for (const name of [lock.path,lock.schema_path]) {
      const entry=git('ls-tree','-z',sha,'--',name).toString();
      const match=/^100644 blob ([0-9a-f]{40})\t([^\0]+)\0$/.exec(entry);
      assert.ok(match && match[2]===name,'약어 Git 일반 파일 필요 '+name);
      fs.writeFileSync(path.join(folder,path.basename(name)),git('cat-file','blob',match[1]),{flag:'wx'});
    }
    readTable(folder,lock,pin,library);
    return replaceVerified(folder,dest,load);
  },path.dirname(dest));
}
