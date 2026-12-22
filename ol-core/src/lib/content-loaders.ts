import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { glob, type Loader } from "astro/loaders";
import { projectPaths, normalizeContentPath, relativeContentPath, archivePaths, editionPaths } from "../../scripts/lib/paths.mjs";
import { normalize, mediaEntries, readRegistry, parse, isPublicSource, hash } from "../../scripts/lib/content.mjs";
import { watchContent } from "../../scripts/lib/watch-content.mjs";
import { acceptsCollectionChange, isDocumentEdit, isNewsContentChange, registryPolicy, refreshMode } from "../../scripts/lib/content-refresh.mjs";
import { digest, resultCache, markdownRules } from '../../scripts/lib/incremental.mjs';
import { defaultVersion, personalEdition } from './personal-editions';
import { markdownTree } from '../../scripts/lib/markdown.mjs';
import { visit } from 'unist-util-visit';
import { resolveReference } from '../../scripts/remark-content.mjs';
import { prepare } from "../../scripts/prepare-content.mjs";

// Archive files share the text collection, schema and Markdown processor. The
// ordinary glob may delete old IDs, so always attach the verified snapshot last.
async function loadArchive(context: Parameters<Loader["load"]>[0], registry: ReturnType<typeof prepare>) {
  for (const archive of [archivePaths(),editionPaths()]) {
  if (!archive) continue;
  const cache = resultCache("bodies", projectPaths().root);
  const rules = markdownRules(projectPaths().root);
  for (const key of Object.keys(archive.files)) {
    const filePath = path.join(archive.directory, key);
    const source = fs.readFileSync(filePath, "utf8");
    const record = registry.files[key];
    const { id, seriesKey } = record;
    if (hash(source) !== record.hash) throw new Error("Archive changed during load: " + key);
    const category = key.split("/").slice(0,2).join("/");
    const fingerprint = digest([rules,key,record,defaultVersion(record.url)?.manifest,registry.folders[seriesKey],
      registry.files[seriesKey+"/index.md"], registry.files[category+"/index.md"],
      isPublicSource(key,registry)]);
    const targets = (refs: string[]) => digest(refs.map(url => resolveReference(key,url,registry)));
    let entry = cache.read(id,fingerprint);
    if (!entry || targets(entry.refs) !== entry.targets) {
      const book = personalEdition(record.url);
      const {body} = parse(book.markdown);
      const refs: string[] = [];
      const hasOriginal = book.original;
      visit(markdownTree(body), node => {
        if ('url' in node && typeof node.url === 'string') refs.push(node.url);
      });
      const data = {...normalize(key,source,registry), archived:true, hasOriginal};
      const rendered = await context.renderMarkdown(book.markdown,{fileURL:pathToFileURL(filePath)});
      entry = cache.write(id,fingerprint,{data,body,rendered,refs,targets:targets(refs)});
    }
    const data = await context.parseData({id,data:entry.data,filePath});
    context.store.set({id,data,body:entry.body,rendered:entry.rendered,digest:fingerprint,
      filePath:path.relative(projectPaths().root,filePath)});
  }
  cache.report();
  }
}

export function markdownLoader(name: string): Loader {
  return {
    name: "glob",
    async load(context) {
      let policy: string | undefined;
      type Change = { event: string; file: string; relative: string | null };
      const refresh = async (changes: Change[] = []) => {
        // Preparation writes hashes back to the registry. Do not let that echo
        // rescan the vault or trigger unrelated collections again.
        if (changes.length && changes.every(change => change.relative === null)
          && policy === registryPolicy(readRegistry())) return;
        // Source changes always prepare afresh; never cache privacy or paths.
        let registry = prepare();
        const nextPolicy = registryPolicy(registry);
        const mode = refreshMode(changes, policy, nextPolicy);
        if (mode === "skip") return;
        // Failed refreshes must retry conservatively rather than reuse partial data.
        policy = undefined;
        const loader = glob({
          base: pathToFileURL(path.join(projectPaths().content, name)),
          pattern: [
            "**/*.{md,mdx}",
            "!**/{assets,_assets,_drafts,_templates,.obsidian}/**",
            "!**/_*/**",
          ],
          generateId({ entry }) {
            const relative = normalizeContentPath(`${name}/${entry}`);
            // A file may arrive while the asynchronous glob is loading.
            if (!registry.files[relative]) registry = prepare();
            return registry.files[relative].id;
          },
        });
        // Folder names and registry policy can change while Markdown is unchanged.
        if (mode === "full") context.store.clear();
        await loader.load({
          ...context,
          watcher: undefined,
          parseData(options) {
            const relative = relativeContentPath(options.filePath!);
            return context.parseData({
              ...options,
              data: {
                ...options.data,
                ...normalize(relative, fs.readFileSync(options.filePath!, "utf8"), registry),
              },
            });
          },
        });
        if (name === "text") await loadArchive(context,registry);
        policy = nextPolicy;
      };
      await refresh();
      watchContent(context.watcher, refresh, (error: Error) => context.logger.error(error.message), {
        accept: (change: Change) => acceptsCollectionChange(name, change),
      });
    },
  };
}

export const materialsLoader: Loader = {
  name: "ol-materials",
  async load(context) {
    const update = async () => {
      context.store.clear();
      for (const entry of mediaEntries()) {
        context.store.set({
          id: entry.id,
          data: await context.parseData({ id: entry.id, data: entry.data }),
        });
      }
    };
    let policy = registryPolicy(prepare());
    await update();
    watchContent(context.watcher, async (changes: { relative: string | null }[]) => {
      if (changes.every(change => change.relative === null) && policy === registryPolicy(readRegistry())) return;
      const nextPolicy = registryPolicy(prepare());
      await update();
      policy = nextPolicy;
    }, (error: Error) => context.logger.error(error.message), {
      accept: (change: { event: string; relative: string | null }) => !isNewsContentChange(change) && !isDocumentEdit(change),
    });
  },
};
