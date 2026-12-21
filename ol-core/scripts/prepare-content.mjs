import { PROJECT_ROOT, projectPaths, isMainModule, editionPaths, relativeContentPath, contentFile } from './lib/paths.mjs';
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { archiveFiles } from "./lib/translation-archive.mjs";
import { storyTagInputFields } from "./lib/story-tags.mjs";
import {
  walk,
  parse,
  hash,
  shortId,
  readRegistry,
  folderParts,
  nameInfo,
  markdownPattern,
  mediaPattern,
  linkMove,
  isIntroduction,
  publicationDay,
  resolveAlias,
  isBlogCategoryIntroduction,
  isLibraryCategoryIntroduction,
  categoryUrl,
  folderMetadata,
  blogFolders,
  isPublicSource,
} from "./lib/content.mjs";
export function prepare(root = PROJECT_ROOT) {
  const file = projectPaths(root).registry;
  const initial = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  const registry = readRegistry(root),
    base = projectPaths(root).content;
  const today = publicationDay();
  registry.aliases ??= {};
  for (const [alias, target] of Object.entries(registry.aliases)) if (alias === target) delete registry.aliases[alias];
  for (const alias of Object.keys(registry.aliases)) resolveAlias(alias, registry);
  const files = ["text", "story", "blog", "pages"]
    .flatMap((c) => walk(path.join(base, c)))
    .filter((p) => markdownPattern.test(p) || mediaPattern.test(p));
  const editions = editionPaths(root);
  if (editions) {
    for (const key of Object.keys(editions.files)) {
      if (fs.existsSync(path.join(base,key))) throw Error('Duplicate public source: '+key);
      files.push(path.join(editions.directory,key));
    }
  }
  // Locked documents are existing registry members, never candidates for inferred moves.
  const archived = archiveFiles(registry, root);
  const relativeSet = new Set(
    [...files, ...archived].map((p) => relativeContentPath(p, root)),
  );
  for (const p of files) {
    const relative = relativeContentPath(p, root);
    const source = markdownPattern.test(p)
      ? fs.readFileSync(p, "utf8")
      : fs.readFileSync(p);
    const digest = hash(source),
      info = folderParts(relative);
    let data = {};
    try { if (markdownPattern.test(p)) data = parse(source).data; }
    catch (error) { throw new Error(`${relative}: ${error.message}`); }
    if (storyTagInputFields.some(field => Object.hasOwn(data, field))
      && (!["story", "text"].includes(info.collection) || relative.split("/").length !== 5 || isIntroduction(relative)))
      throw new Error(`${relative}: structured tags are only supported on library documents`);
    let record = registry.files[relative];
    if (!record) {
      const moved = Object.entries(registry.files).filter(
        ([old, r]) =>
          !relativeSet.has(old) &&
          r.hash === digest &&
          old.split("/")[0] === info.collection,
      );
      const newMatches = files.filter(file => {
        const name = relativeContentPath(file, root);
        return !registry.files[name] && name.split("/")[0] === info.collection && hash(fs.readFileSync(file)) === digest;
      });
      if (moved.length && (moved.length !== 1 || newMatches.length !== 1))
        throw new Error(`Ambiguous move for ${relative}: use content:move before preparing identical files.`);
      if (moved.length === 1) {
        const [old, previous] = moved[0];
        record = previous;
        delete registry.files[old];
        linkMove(registry, old, relative);
      } else {
        const id = shortId(relative);
        record = {
          id: `${info.collection}-${id}`,
          url:
            info.collection === "pages"
              ? `/pages/${id}/`
              : `/${info.collection}/read/${id}/`,
          date: null,
        };
      }
      registry.files[relative] = record;
    }
    if (isLibraryCategoryIntroduction(relative)) {
      const meta = folderMetadata(info.seriesPath, root);
      registry.folders[info.seriesPath] ??= { url: categoryUrl(info.seriesPath) };
      registry.folders[info.seriesPath].title = meta.title;
      if (!meta.published) registry.folders[info.seriesPath].hidden = true;
      else delete registry.folders[info.seriesPath].hidden;
    } else if (info.collection === "blog" && info.seriesPath !== "blog/standalone") {
      const ensure = (key, kind, oldKey) => {
        const previous = oldKey && registry.folders[oldKey] && !fs.existsSync(contentFile(oldKey, root)) ? registry.folders[oldKey] : null;
        registry.folders[key] ??= previous ? { ...previous } : { url: `/blog/${kind}/${shortId(key)}/` };
        const meta = folderMetadata(key, root);
        registry.folders[key].title = meta.title;
        if (!meta.published) registry.folders[key].hidden = true;
        else delete registry.folders[key].hidden;
      };
      ensure(info.seriesPath, "series", record.seriesKey);
      if (info.category) ensure(`${info.seriesPath}/${info.category}`, "category", record.categoryKey);
    } else if (info.collection !== "blog" && info.collection !== "pages") {
      if (!registry.folders[info.seriesPath]) {
        const oldSeries = record.seriesKey;
        const previous =
          oldSeries &&
          registry.folders[oldSeries] &&
          !fs.existsSync(contentFile(oldSeries, root))
            ? registry.folders[oldSeries]
            : null;
        registry.folders[info.seriesPath] = previous
          ? {
              ...previous,
              title: nameInfo(info.seriesPath.split("/").at(-1)).label,
            }
          : {
              title: nameInfo(info.seriesPath.split("/").at(-1)).label,
              url: `/${info.collection}/library/${shortId(info.seriesPath)}/`,
            };
      }
      const intro = contentFile(`${info.seriesPath}/index.md`, root);
      const hidden =
        fs.existsSync(intro) &&
        parse(fs.readFileSync(intro, "utf8")).data.published === false;
      if (hidden) registry.folders[info.seriesPath].hidden = true;
      else delete registry.folders[info.seriesPath].hidden;
    }
    if (isIntroduction(relative)) {
      const key = isBlogCategoryIntroduction(relative) ? `${info.seriesPath}/${info.category}` : info.seriesPath;
      const url = registry.folders[key].url;
      if (record.url !== url) registry.redirects[record.url] = url;
      record.url = url;
    }
    if (data?.libraryKind !== undefined) {
      if (relative !== info.seriesPath + '/index.md' || info.collection !== 'text' ||
          !['text','literature'].includes(data.libraryKind)) throw new Error('Invalid libraryKind in '+relative);
      record.libraryKind = data.libraryKind;
    } else delete record.libraryKind;
    record.seriesKey = info.seriesPath;
    if (info.collection === "blog" && info.category) record.categoryKey = `${info.seriesPath}/${info.category}`;
    const revisedLibraryFile = record.date && record.hash && record.hash !== digest &&
      ["text", "story"].includes(info.collection) && markdownPattern.test(p) && !isLibraryCategoryIntroduction(relative);
    if (
      (!record.date || revisedLibraryFile) &&
      data.published !== false &&
      !registry.folders[info.seriesPath]?.hidden &&
      isPublicSource(relative, registry, root)
    ) {
      if (record.date) record.updated = today;
      else record.date = today;
    }
    const edition = editions?.files[relative];
    if (edition && (edition.id!==record.id || edition.url!==record.url || edition.bodyHash!==digest ||
        registry.files[record.seriesKey+'/index.md']?.id!==edition.work)) throw Error('Edition registry mismatch: '+relative);
    record.hash = digest;
  }
  // Empty public series/categories are authorable even before their first post.
  for (const series of blogFolders(root)) {
    for (const [key, kind] of [[series.key, "series"], ...series.categories.map(key => [key, "category"])]) {
      registry.folders[key] ??= { url: `/blog/${kind}/${shortId(key)}/` };
      const meta = folderMetadata(key, root);
      registry.folders[key].title = meta.title;
      if (!meta.published) registry.folders[key].hidden = true;
      else delete registry.folders[key].hidden;
    }
  }
  const serialized = JSON.stringify(registry, null, 2) + "\n";
  if (initial !== serialized) {
    // Other builds and the registration CLI must never observe a truncated registry.
    const temp = file + "." + randomUUID() + ".tmp";
    const fd = fs.openSync(temp, "wx", initial === null ? 0o666 : fs.statSync(file).mode & 0o777);
    try {
      try { fs.writeFileSync(fd, serialized); } finally { fs.closeSync(fd); }
      const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
      if (current !== initial && current !== serialized)
        throw new Error("주소 대장이 준비 중 변경되었습니다. 내용을 확인한 뒤 다시 실행하세요.");
      if (current !== serialized) fs.renameSync(temp, file);
    } finally {
      if (fs.existsSync(temp)) fs.unlinkSync(temp);
    }
  }
  return registry;
}
if (isMainModule(import.meta.url)) {
  const option = process.argv.indexOf("--root");
  const root = option >= 0 ? path.resolve(process.argv[option + 1]) : PROJECT_ROOT;
  if (process.argv.includes("--init")) {
    const file = projectPaths(root).registry;
    if (fs.existsSync(file)) throw new Error("Registry already exists; initialization never overwrites it.");
    fs.writeFileSync(file, JSON.stringify({version: 1, files: {}, folders: {}, redirects: {}, aliases: {}}, null, 2) + "\n", { flag: "wx" });
  }
  prepare(root);
}
