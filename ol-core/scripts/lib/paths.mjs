import { createHash } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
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
