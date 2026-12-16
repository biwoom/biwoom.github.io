import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PROJECT_ROOT, projectPaths, normalizeContentPath, readContentDirectory, isMainModule } from './paths.mjs';
import { hash, readRegistry, parse } from './content.mjs';

export function archivePin(root = PROJECT_ROOT) {
  const { archiveLock } = projectPaths(root);
  if (!fs.existsSync(archiveLock)) return;
  const pin = JSON.parse(fs.readFileSync(archiveLock, 'utf8'));
  assert.equal(pin.project, 'biwoom/translation-archive');
  assert.match(pin.commit, /^[0-9a-f]{40}$/);
  assert.match(pin.catalog_sha256, /^[0-9a-f]{64}$/);
  return pin;
}

function catalog(bytes, pin) {
  assert.equal(hash(bytes), pin.catalog_sha256, 'Archive catalogue hash mismatch');
  const data = JSON.parse(bytes.toString('utf8'));
  assert.equal(data.schema, 'biwoom.translation-archive/1');
  assert.deepEqual(data.works, pin.works);
  for (const key of Object.keys(data.files)) {
    const parts = key.split('/');
    assert.ok(key === normalizeContentPath(key) && parts.length === 5 && parts[0] === 'text' &&
      parts.every(p => p && !/^[._]|[\\\x00-\x1f]/.test(p)) && key.endsWith('.md') && parts[4] !== 'index.md', key);
  }
  return data.files;
}

function inventory(dir, prefix = '') {
  assert.ok(fs.lstatSync(dir).isDirectory(), dir);
  return readContentDirectory(dir).flatMap(entry => {
    const name = prefix + normalizeContentPath(entry.name);
    if (entry.isDirectory()) return inventory(path.join(dir, entry.name), name + '/');
    assert.ok(entry.isFile(), name);
    return [name];
  });
}

export function verifyArchive(directory, pin, registry, root = PROJECT_ROOT, migrating = false) {
  const names = inventory(directory);
  const files = catalog(fs.readFileSync(path.join(directory, 'catalog.json')), pin);
  assert.deepEqual(names.sort(), ['catalog.json', ...Object.keys(files)].sort(), 'Unexpected archive inventory');
  const counts = {}, ids = new Set(), urls = new Set();
  for (const [key, item] of Object.entries(files)) {
    const source = path.join(directory, key);
    const seriesKey = key.split('/').slice(0,3).join('/');
    const work = registry.files[seriesKey + '/index.md']?.id;
    assert.ok(Object.hasOwn(pin.works, work), key);
    counts[work] = (counts[work] ?? 0) + 1;
    const record = registry.files[key];
    assert.equal(record?.seriesKey, seriesKey, key);
    for (const field of ['id','url','hash','date','updated']) assert.equal(record[field], item[field], key + ' ' + field);
    assert.ok(!ids.has(item.id) && !urls.has(item.url), 'Duplicate archive identity ' + key);
    ids.add(item.id);
    urls.add(item.url);
    const body = fs.readFileSync(source);
    assert.equal(body.length, item.bytes, key);
    assert.equal(hash(body), item.hash, key);
    assert.notEqual(parse(body.toString('utf8')).data.published, false, key);
    const original = path.join(projectPaths(root).content, key);
    if (migrating) assert.ok(fs.readFileSync(original).equals(body), key);
    else assert.ok(!fs.existsSync(original), 'Duplicate archive manuscript ' + key);
  }
  assert.deepEqual(counts, pin.works);
  return Object.keys(files).map(key => path.join(directory, key));
}

export function archiveFiles(registry, root = PROJECT_ROOT) {
  const pin = archivePin(root);
  if (!pin) return [];
  return verifyArchive(path.join(projectPaths(root).archives, pin.commit), pin, registry, root);
}

// Materialize only verified, ordinary UTF-8 catalogue paths. Never check out a remote worktree.
function extract(repo, sha, folder, pin) {
  const git = (args, input) => execFileSync('git', ['--git-dir',repo,...args], { input, maxBuffer: 64 * 1024 * 1024 });
  const listing = git(['ls-tree','-rz',sha,'--','catalog.json','text']).toString().split('\0').filter(Boolean);
  const entries = new Map();
  for (const line of listing) {
    const match = line.match(/^100644 blob ([a-f0-9]{40})\t(.+)$/u);
    assert.ok(match && !entries.has(normalizeContentPath(match[2])), 'Invalid archive tree entry');
    entries.set(normalizeContentPath(match[2]), match[1]);
  }
  const bytes = git(['cat-file','blob',entries.get('catalog.json')]);
  const files = catalog(bytes,pin);
  assert.equal(entries.size, Object.keys(files).length + 1);
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, 'catalog.json'), bytes);
  const keys = Object.keys(files);
  const batch = git(['cat-file','--batch'], keys.map(k => entries.get(k)).join('\n') + '\n');
  let start = 0;
  for (const key of keys) {
    const end = batch.indexOf(10, start);
    const size = files[key].bytes;
    assert.equal(batch.toString('ascii',start,end), entries.get(key) + ' blob ' + size);
    const file = path.join(folder,key);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, batch.subarray(end+1,end+1+size), { flag: 'wx' });
    start = end + size + 2;
  }
  assert.equal(start,batch.length);
}

export async function syncArchive(action = 'ensure', root = PROJECT_ROOT) {
  assert.ok(['check','ensure','sync','compare'].includes(action));
  const pin = archivePin(root);
  assert.ok(pin, 'Missing archive lock');
  const registry = readRegistry(root);
  const parent = projectPaths(root).archives;
  const directory = path.join(parent, pin.commit);
  const verify = dir => verifyArchive(dir,pin,registry,root,action === 'compare');
  if (action === 'check' || (action === 'ensure' && fs.existsSync(directory))) return verify(directory);
  const { withRelease, replaceVerified } = await import('./translation-v1/front-release.mjs');
  return withRelease(pin.project,pin.commit,(repo,sha,folder) => {
    extract(repo,sha,folder,pin);
    verify(folder);
    return replaceVerified(folder,directory,() => verify(directory));
  },parent);
}

if (isMainModule(import.meta.url)) {
  const start = performance.now();
  const files = await syncArchive(process.argv[2]);
  console.log('Archive verified:', files.length, 'documents in', Math.round(performance.now()-start), 'ms');
}
