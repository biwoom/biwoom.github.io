// @ts-check
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import { markdownRemarkPlugins } from "./ol-core/scripts/lib/markdown.mjs";
import remarkContent from "./ol-core/scripts/remark-content.mjs";
import rehypeReaderFootnotes from "./ol-core/scripts/rehype-reader-footnotes.mjs";
import contentDevelopment from "./ol-core/scripts/dev-content.mjs";
import { readRegistry } from "./ol-core/scripts/lib/content.mjs";
import { projectPaths } from "./ol-core/scripts/lib/paths.mjs";
import { SITE_URL } from "./site-config.mjs";

import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
const paths = projectPaths();
/** @type {{id:string,formerKey?:string}[]} */
const editions = JSON.parse(readFileSync(path.join(paths.public,"translation/editions/catalog.json"),"utf8"));
/** @type {Set<string> | undefined} */
let redirectRoutes;

export default defineConfig({
  site: SITE_URL,
  srcDir: paths.src,
  publicDir: paths.public,
  outDir: paths.dist,

  markdown: {
    remarkPlugins: [...markdownRemarkPlugins, remarkContent],
    rehypePlugins: [rehypeReaderFootnotes],
    remarkRehype: {
      footnoteLabel: "각주",
      footnoteBackLabel: "본문으로 돌아가기",
    },
  },

  vite: {
    define: {
      __PUBLISHED_READER__: JSON.stringify(pathToFileURL(path.join(paths.scripts, "lib/translation-v1/front-release.mjs")).href),
      __RESTORED_DRAFTS__: JSON.stringify(editions.filter(row=>row.formerKey==='C01/D2/p001').map(row=>row.id)),
      __RESTORED_REVIEWS__: JSON.stringify(editions.filter(row=>row.formerKey==='C01/D1/p001').map(row=>row.id)),
    },
    plugins: [tailwindcss()],
  },

  integrations: [
    contentDevelopment(),
    mdx(),
    sitemap({
      filter(page) {
        redirectRoutes ??= new Set(Object.keys(readRegistry().redirects));
        const pathname = new URL(page).pathname;
        return !pathname.startsWith("/story/") && !pathname.includes("/editions/") && !pathname.includes("/materials/") && !redirectRoutes.has(pathname) && pathname !== "/categories/";
      },
    }),
  ],
});
