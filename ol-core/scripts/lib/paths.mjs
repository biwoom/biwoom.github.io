import { jungtoEdition } from './jungto-edition.mjs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { personalStage } from './reader-editions.mjs';
import { compareEditionKeys } from './translation-v1/edition-label.mjs';
import { fileURLToPath } from 'node:url';

// Repository root is fixed by this module, independently of the shell's working directory.
export const PROJECT_ROOT = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));
export const ARTICLE_HTML_DIRECTORY = 'article/html';
export const NEWS_JSON_DIRECTORY = 'news/json';
export function projectPaths(root = PROJECT_ROOT) {
  const repository = path.resolve(root);
  const core = path.join(repository, 'ol-core');
  const publicDir = path.join(core, 'public');
  return {
    root: repository,
    core,
    content: path.join(repository, 'content'),
    src: path.join(core, 'src'),
    scripts: path.join(core, 'scripts'),
    public: publicDir,
    generated: path.join(publicDir, 'generated'),
    dist: path.join(repository, 'dist'),
    archiveLock: path.join(core, 'scripts/lib/translation-archive.lock.json'),
    archives: path.join(repository, '.astro/translation-archive'),
    incremental: path.join(repository, '.astro/incremental'),
    astro: path.join(repository, '.astro'),
    registry: path.join(repository, 'content-registry.json'),
  };
}

export function isMainModule(url) {
  return Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(url);
}

// Vault keys are NFC POSIX paths; absolute filesystem roots retain their native spelling.
export function normalizeContentPath(value) {
  return value.split(path.sep).join('/').normalize('NFC');
}
export function relativeContentPath(file, root = PROJECT_ROOT) {
  const { archives, content } = projectPaths(root);
  const derived = path.relative(path.join(projectPaths(root).astro,'editions'),file);
  if (derived.startsWith('text/')) return normalizeContentPath(derived);
  const relative = path.relative(archives, file);
  if (/^[a-f0-9]{40}\/text\//.test(relative)) return normalizeContentPath(relative.slice(41));
  return normalizeContentPath(path.relative(content, file));
}
export function readContentDirectory(directory) {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const seen = new Map();
  for (const entry of entries) {
    const key = normalizeContentPath(entry.name);
    if (seen.has(key)) throw new Error(`Unicode path collision in ${directory}: ${seen.get(key)} / ${entry.name}`);
    seen.set(key, entry.name);
  }
  return entries;
}
// Linux can also contain physically decomposed filenames. Resolve them without renaming files.
export function contentFile(relative, root = PROJECT_ROOT) {
  const base = projectPaths(root).content;
  const canonical = normalizeContentPath(relative);
  const candidate = path.resolve(base, canonical);
  const within = path.relative(base, candidate);
  if (within === '..' || within.startsWith(`..${path.sep}`) || path.isAbsolute(within)) throw new Error(`Path escapes the content vault: ${relative}`);
  if (fs.existsSync(candidate)) return candidate;
  if (canonical.startsWith('text/') && canonical.split('/').length === 5 && canonical.endsWith('.md') && !canonical.endsWith('/index.md')) {
    const archive = archivePaths(root);
    if (archive && Object.hasOwn(archive.files, canonical)) return path.join(archive.directory, canonical);
    const editions = editionPaths(root);
    if (editions && Object.hasOwn(editions.files,canonical)) return path.join(editions.directory,canonical);
  }
  let current = base;
  for (const segment of within.split(path.sep)) {
    const entry = fs.existsSync(current) && fs.statSync(current).isDirectory()
      ? readContentDirectory(current).find(e => normalizeContentPath(e.name) === segment) : undefined;
    current = path.join(current, entry?.name ?? segment);
  }
  return current;
}

// Only the files named by the locked catalogue participate in vault lookup.
// Fixture vaults and repositories without an archive have no second source.
const catalogs = new Map();
export function archivePaths(root = PROJECT_ROOT) {
  const { archiveLock, archives } = projectPaths(root);
  if (!fs.existsSync(archiveLock)) return;
  const pin = JSON.parse(fs.readFileSync(archiveLock, 'utf8'));
  if (!/^[a-f0-9]{40}$/.test(pin.commit)) throw new Error('Invalid archive commit');
  const directory = path.join(archives, pin.commit);
  const key = directory + ':' + pin.catalog_sha256;
  if (!catalogs.has(key)) {
    const file = path.join(directory, 'catalog.json');
    if (!fs.existsSync(file)) throw new Error('기존 번역을 준비하세요. npm run archive -- ensure');
    const bytes = fs.readFileSync(file);
    if (createHash('sha256').update(bytes).digest('hex') !== pin.catalog_sha256) throw new Error('Archive catalogue hash mismatch');
    catalogs.set(key, JSON.parse(bytes.toString('utf8')).files);
  }
  return { directory, files: catalogs.get(key) };
}

// Reconstruct the current Markdown from public edition files, outside the vault.
// Only one default per unit enters the registry. All fixed editions stay addressable.
const editionCache = new Map();
export function editionPaths(root = PROJECT_ROOT) {
  const { public: assets, astro } = projectPaths(root);
  const folder = path.join(assets, 'translation/editions');
  const catalog = path.join(folder, 'catalog.json');
  if (!fs.existsSync(catalog)) return;
  const stat = fs.statSync(catalog);
  const token = [stat.ino, stat.mtimeMs, stat.size].join(':');
  if (editionCache.get(folder)?.token === token) return editionCache.get(folder);
  const directory = path.join(astro, 'editions');
  const files = Object.create(null);
  const sha = raw => createHash('sha256').update(raw).digest('hex');
  const ids = new Set();
  const selected = new Map();
  for (const row of JSON.parse(fs.readFileSync(catalog, 'utf8'))) {
    if (!row.sourceKey) continue;
    const key = row.sourceKey, id = sha(key).slice(0,14);
    if (!/^text\/[^/]+\/[^/]+\/\d{3}\.[^/]+\/\d{3}\.md$/.test(key)
        || key !== key.normalize('NFC') || key.split('/').some(s => /^[._]/.test(s))
        || row.id !== 'text-'+id || row.url !== '/text/read/'+id+'/'
        || row.work !== 'text-'+sha(key.split('/').slice(0,3).join('/')+'/index.md').slice(0,14)
        || row.path !== row.id+'/'+row.key || !personalStage(row.key)
        || ids.has(row.path)) throw Error('Invalid edition route: '+key);
    ids.add(row.path);
    const read = (file, expected) => {
      const bytes = fs.readFileSync(path.join(folder,file));
      if (sha(bytes)!==expected) throw Error('Edition hash mismatch: '+row.path+'/'+file);
      return JSON.parse(bytes.toString());
    };
    const load = (file, expected) => read(row.path+'/'+file,expected);
    const manifest = load('manifest.json',row.manifest);
    const doc = load('edition.json',manifest.files['edition.json']);
    const sources = manifest.files['source.json'] ? load('source.json',manifest.files['source.json']).rows : [];
    const joined = jungtoEdition(row,manifest,doc,read);
    const markdown = joined?.body ?? doc.body.replace(/<!-- source:(\d+) -->/g,(_,n)=>'```original\n'+sources[n-1].text+'\n```');
    if (sha(markdown)!==row.bodyHash || doc.id!==row.id || row.key!==doc.key || doc.work!==row.work)
      throw Error('Edition content mismatch: '+row.path);
    const stage = personalStage(row.key);
    if (manifest.stage!==stage.key || manifest.key!==row.key || row.label!==stage.label)
      throw Error('Edition stage mismatch: '+row.path);
    const prior=selected.get(key);
    if (!prior || compareEditionKeys(row.key,prior.row.key)>0) selected.set(key,{row,markdown});
  }
  for (const [key,{row,markdown}] of selected) {
    files[key]=row;
    const target = path.join(directory,key);
    if (!fs.existsSync(target) || sha(fs.readFileSync(target))!==row.bodyHash) {
      fs.mkdirSync(path.dirname(target),{recursive:true});
      const temp = target+'.'+process.pid+'.tmp';
      fs.writeFileSync(temp,markdown);
      fs.renameSync(temp,target);
    }
  }
  const result = { directory, files, token };
  editionCache.set(folder,result);
  return result;
}
