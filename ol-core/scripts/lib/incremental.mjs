import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { hash } from './content.mjs';
import { projectPaths, normalizeContentPath } from './paths.mjs';

export const digest = value => hash(JSON.stringify(value));

// One slot per identity. New inputs overwrite the old result atomically.
// Only a computed key from this build can select an entry. No directory replay.
export function resultCache(group, root, force = process.env.BIWOOM_REBUILD === '1') {
  const folder = path.join(projectPaths(root).incremental, group);
  fs.mkdirSync(folder, { recursive: true });
  const start = performance.now();
  const stats = { hits: 0, misses: 0 };
  const file = id => path.join(folder, digest(id) + '.json');
  function read(id, key) {
    if (!force) {
      try {
        const { payload, checksum } = JSON.parse(fs.readFileSync(file(id), 'utf8'));
        if (digest([id,key,payload]) === checksum) {
          const value = JSON.parse(payload);
          stats.hits++;
          return value;
        }
      } catch (error) {
        if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
      }
    }
    stats.misses++;
  }
  function write(id, key, value) {
    const payload = JSON.stringify(value);
    const tmp = file(id) + '.' + randomUUID();
    fs.writeFileSync(tmp, JSON.stringify({ payload, checksum: digest([id,key,payload]) }), {flag:'wx'});
    fs.renameSync(tmp, file(id));
    return value;
  }
  function report() {
    const seconds = ((performance.now()-start)/1000).toFixed(2);
    console.log('[incremental]', group, 'reused', stats.hits, 'generated', stats.misses, 'elapsed', seconds+'s');
  }
  return { read, write, stats, report };
}

export function sourceDigest(root, inputs, filter = () => true) {
  const rows = [];
  function add(relative) {
    const file = path.join(root, relative);
    if (fs.statSync(file).isDirectory()) {
      for (const child of fs.readdirSync(file).sort()) {
        if (!child.startsWith('.')) add(path.join(relative,child));
      }
    } else if (filter(relative)) rows.push([normalizeContentPath(relative), hash(fs.readFileSync(file))]);
  }
  inputs.forEach(add);
  return digest([process.version,process.env.SITE_URL,rows]);
}

export function markdownRules(root) {
  return sourceDigest(root, [
    'astro.config.mjs', 'site-config.mjs', 'package-lock.json', 'ol-core/src/content.config.ts',
    'ol-core/src/lib/content-loaders.ts', 'ol-core/scripts/remark-content.mjs',
    'ol-core/scripts/rehype-reader-footnotes.mjs', 'ol-core/scripts/lib'
  ], file => !file.includes('/translation-v1/') && !file.endsWith('reader-cache.mjs') &&
    (!file.endsWith('.json') || file === 'package-lock.json'));
}
