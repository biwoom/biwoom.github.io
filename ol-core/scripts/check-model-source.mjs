// Compare the editorial citation against a specific public Git commit; never read unpublished work.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {planExtract,verifyReference} from './lib/translation-v1/models.mjs';
import {loadPublished} from './lib/translation-v1/front-release.mjs';
const dir=new URL('./lib/translation-v1/',import.meta.url);
const pin=JSON.parse(fs.readFileSync(new URL('front.lock.json',dir)));
const library=loadPublished(pin);
const file=new URL('front-models.lock.json',dir);
const [repo,commit,option]=process.argv.slice(2);
assert.ok(repo,'공개 커밋을 보유한 저장소의 경로가 필요합니다.');
assert.match(commit,/^[\da-f]{40}$/);
assert.ok(!option || option==='--create');
const from=name=>execFileSync('git',['-C',repo,'show',commit+':'+name]);
const sha=b=>createHash('sha256').update(b).digest('hex');
const versions=JSON.parse(from('docs/versions.json'));
const ref=planExtract(commit,from('docs/학술역경_기획안_v0.6.md'),versions,pin,library.catalog);
verifyReference(pin,library,ref);
for(const name of ['bundle.schema.json','reader.mjs']) {
  const key='schema/v1.2/'+name;
  assert.equal(sha(from(key)),versions.files[key]);
  assert.equal(sha(fs.readFileSync(new URL('v1.2/'+name,dir))),versions.files[key],'호환 시안 불일치');
}
if(option==='--create') fs.writeFileSync(file,JSON.stringify(ref,null,2)+'\n',{flag:'wx'});
assert.deepEqual(JSON.parse(fs.readFileSync(file)),ref);
console.log('사후 확인 근거',ref.entries.length,'건 · 호환 규격과 판독기 일치 · 잠금 SHA-256',sha(fs.readFileSync(file)));
