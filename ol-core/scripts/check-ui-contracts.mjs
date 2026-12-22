import {readerVersion,selectVersions} from './lib/reader-editions.mjs';
import {editionLabel} from './lib/translation-v1/edition-label.mjs';
import { projectPaths, contentFile, editionPaths } from './lib/paths.mjs';
import { frontIdentity, isLiterature, jungtoWorkId, summarizeEditions } from './lib/library-works.mjs';
import { loadProjects, projectDocuments, readerDocument } from './lib/translation-v1/projects.mjs';
const projects=loadProjects(), publications=projectDocuments(projects);
const { dist } = projectPaths();
const personalCatalog=JSON.parse(fs.readFileSync(path.join(dist,'translation/editions/catalog.json'),'utf8')).map(readerVersion);
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import sharp from "sharp";
import { parse as parseHtml } from "parse5";
import { syncMediaGallery, getMediaCategories } from "./lib/media-gallery.mjs";
import { readHomeArticleIndex, readHomeArticles, readHomeSeries } from "./lib/home-articles.mjs";
import { readHomeHtmlCards, selectTodayArticles } from "./lib/home-html-cards.mjs";
import { readBlogCatalog } from "./lib/blog.mjs";
import { indexStoryTags, storyTagInitial, storyTagInitials, storyTagPath, storyTagsPath, storyTagsPageSize } from "./lib/story-tags.mjs";
import { ARTICLE_LABEL, BLOG, BRAND, REPOSITORY_URL, SERIES_LABELS, SITE_URL, sitePath } from "../../site-config.mjs";
import {
  readRegistry,
  categoryFolders,
  isPublicSource,
  normalize,
  walk,
  markdownPattern,
} from "./lib/content.mjs";

// Regression checks for UI failures that a successful build and link audit cannot detect.
const css = walk(path.join(dist, "_astro"), { assets: true })
  .filter((p) => p.endsWith(".css"))
  .map((p) => fs.readFileSync(p, "utf8"))
  .join("\n");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
const decode = (value) => value.replace(/&(?:quot|#34|#x22);/g, '"').replace(/&(?:apos|#39|#x27);/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function rule(selector, property) {
  assert.ok(
    rules.some(
      ([, selectors, body]) =>
        selectors.includes(selector) && property.test(body),
    ),
    `Missing compiled CSS: ${selector} (${property})`,
  );
}
function hasClass(html, name) {
  return [...html.matchAll(/\bclass="([^"]*)"/g)].some(([, value]) =>
    value.split(/\s+/).includes(name),
  );
}
function classes(html, names, label) {
  for (const name of names)
    assert.ok(hasClass(html, name), `${label}: missing ${name}`);
}
function checkFontToolbar(html, label) {
  function* descendants(node) {
    yield node;
    for (const child of node.childNodes ?? []) yield* descendants(child);
  }
  const attr = (node, name) => node.attrs?.find((item) => item.name === name)?.value;
  const toolbar = [...descendants(parseHtml(html))].find((node) => attr(node, "data-reader-font-toolbar") !== undefined);
  assert.ok(toolbar, `${label}: font toolbar`);
  const panel = [...descendants(toolbar)].find((node) => attr(node, "id") === "ol-reader-font-panel");
  assert.ok(panel && attr(panel, "hidden") !== undefined, `${label}: font panel begins hidden inside the toolbar`);
  const controls = [...descendants(panel)];
  const sliders = controls.filter((node) => attr(node, "type") === "range");
  assert.equal(sliders.length, 1, `${label}: one shared reading slider`);
  assert.deepEqual(["class", "min", "max", "step", "value"].map((name) => attr(sliders[0], name)), ["input w-full", "80", "150", "5", "100"]);
  for (const [action, title] of [["reset", "초기화"], ["close", "닫기"]]) {
    const button = controls.find((node) => attr(node, `data-reader-font-${action}`) !== undefined);
    assert.equal(button?.tagName, "button", label);
    assert.equal(button.childNodes[0]?.value, title, label);
    assert.equal(attr(button, "class"), undefined, `${label}: plain text action`);
  }
}
function checkSeriesOrderControls(html, label) {
  const controls = html.match(/(<div class="ol-series-order-controls"[^>]*>)([\s\S]*?)<\/div>/);
  assert.ok(controls, `${label}: the series sort controls must be present`);
  assert.doesNotMatch(controls[1], /\shidden(?:\s|=|>)/, `${label}: the sort controls must be visible on initial render`);
  assert.match(controls[2], /<button\b[^>]*data-series-order="forward"[^>]*>순서대로<\/button>/, label);
  assert.match(controls[2], /<button\b[^>]*data-series-order="reverse"[^>]*>최신순으로<\/button>/, label);
}
function overlay(html, id, label) {
  const tag = html.match(new RegExp(`<div[^>]*id="${id}"[^>]*>`))?.[0];
  assert.ok(tag, `${label}: missing ${id}`);
  assert.match(tag, /\shidden(?:\s|=|>)/, `${label}: ${id} must start hidden`);
  assert.match(tag, /\sinert(?:\s|=|>)/, `${label}: ${id} must start inert`);
  assert.match(
    tag,
    /aria-hidden="true"/,
    `${label}: ${id} must start aria-hidden`,
  );
}
rule(":root", /--ol-page-width:1600px/);
const pageFrame = "body:not(:has(.ol-story-doc-page)) .ol-container:not(:where(.ol-footer *))";
rule(pageFrame, /max-width:var\(--ol-page-width\)/);
rule(pageFrame, /padding-inline:var\(--ol-page-gutter\)/);
rule(".ol-container", /max-width:1200px/);
rule(".ol-reading-column", /max-width:656px/);
rule(".ol-home-reader", /max-width:704px/);
rule(".ol-home-reader-back", /min-height:44px/);
rule(".ol-home-reader-heading", /margin-block:clamp\(32px/);
rule(".ol-home-reader-heading h1", /margin-block:clamp\(18px/);
const readingFrame = /<div\b[^>]*\bclass="ol-container"[^>]*>\s*<div\b[^>]*\bclass="ol-reading-column"[^>]*>/;
rule(".ol-search-overlay", /position:fixed/);
rule(".ol-search-overlay[hidden]", /display:none/);
rule(".ol-mobile-overlay", /position:fixed/);
rule(".ol-mobile-overlay[hidden]", /display:none/);
rule(".ol-search-modal", /display:flex/);
rule(".ol-story-doc-hero h1", /font-size:/);
rule(".ol-blog-detail-title", /font-size:/);
rule(".ol-post", /display:grid/);
rule(".ol-story-reader-page.ol-story-doc-page", /width:100%/);
rule(".ol-story-doc-page .ol-story-part-content .ol-prose", /max-width:780px/);
rule(".ol-story-doc-page .ol-story-part-content .ol-prose", /font-size:17px/);
rule(".ol-story-doc-page .ol-story-part-content .ol-prose", /line-height:1.95/);
rule(".ol-story-doc-page .ol-story-part-content .ol-prose", /font-family:var\(--ol-reader-serif\)/);
rule(".ol-story-doc-page :is(.ol-prose,.ol-reader-footnotes-content) :is(em,i)", /font-family:var\(--ol-reader-pali-serif\),var\(--ol-reader-emphasis-fallback\)/);
rule(".ol-story-doc-page .ol-reader-footnotes-content", /--ol-reader-emphasis-fallback:var\(--ol-font-ui\)/);
rule(".ol-story-doc-page :is(.ol-prose,.ol-reader-footnotes-content) :is(em,i)", /font-feature-settings:normal/);
const gentiumFiles = { 400: 'Gentium-Italic.woff2', 700: 'Gentium-BoldItalic.woff2' };
for (const file of Object.values(gentiumFiles)) {
  const source = fs.readFileSync(path.join(projectPaths().public, 'fonts/gentium', file));
  const deployed = fs.readFileSync(path.join(dist, 'fonts/gentium', file));
  assert.equal(source.subarray(0, 4).toString(), 'wOF2');
  assert.deepEqual(deployed, source, `Unmodified font asset must be present: ${file}`);
}
assert.ok(fs.readFileSync(path.join(dist, 'fonts/gentium/OFL.txt'), 'utf8').includes('SIL OPEN FONT LICENSE'));
assert.ok(!css.includes('/fonts/gentium/'), 'Gentium URLs are rendered in the reader head');
rule(".ol-story-reader-page.ol-story-doc-page [data-reader-scalable]", /font-size:calc/);

rule(".ol-ebook-dialog", /position:fixed/);
rule(".ol-ebook-dialog", /inset:0/);
rule(".ol-ebook-dialog", /margin:auto/);
rule(".ol-reader-toc:not([open])", /display:none/);
rule(".ol-reader-toc", /(?:^|;)overflow:clip(?:;|$)/);
rule(".ol-reader-toc-panel", /transform:translate(?:X)?\(0\)/);
rule(".ol-reader-toc-panel nav a", /display:block/);
rule(".ol-reader-footnotes-content .ol-footnote-source-link", /text-decoration-color:currentcolor/i);
assert.ok(!rules.some(([, selectors]) => /\.ol-reader-toc-panel\s+a\b/.test(selectors)),
  "TOC link styles must be scoped to its navigation so footnote links retain prose styling");
rule(":root:has(.ol-story-doc-page)", /scrollbar-gutter:stable/);
rule(".ol-reader-toc::backdrop", /animation:[^;]*ol-reader-backdrop-in/);
rule(".ol-story-doc-page .ol-reader-toolbar", /position:sticky/);
rule(".ol-story-doc-page .ol-story-reader-shell", /overflow:clip/);
rule(".ol-story-doc-page .ol-story-part-content-head h2", /max-width:1200px/);
rule(".ol-reader-font-panel", /grid-template-columns:minmax\(0,1fr\) auto/);
rule("[data-reader-font-open] [data-reader-font-trigger]", /display:none/);
rule(".ol-reader-footnotes-label", /display:inline/);
rule("[data-active-footnote-ref]", /font-weight:800/);
rule("body:has(.ol-text-academic)", /--ol-accent:#274e65/);
rule("body:has(.ol-text-reader) .ol-header", /position:relative/);
rule(".ol-story-doc-page .ol-text-parts", /position:static/);
rule(".ol-story-reader-page.ol-story-doc-page .ol-story-doc-hero", /padding:20px var\(--ol-reader-heading-gutter\) 12px/);
rule(".ol-story-doc-page:not(.ol-text-reader) .ol-story-doc-hero", /grid-template-columns:minmax\(0,1fr\) fit-content\(50%\)/);
rule(".ol-story-doc-page:not(.ol-text-reader) .ol-story-doc-hero .ol-text-crumb", /justify-content:flex-end/);
rule(".ol-story-doc-page .ol-text-parts", /padding:0 var\(--ol-reader-heading-gutter\)/);
rule(".ol-text-reader .ol-reader-toolbar", /top:0/);
rule(".ol-text-reader [data-text-focus]", /display:none/);
rule(".ol-text-reader .ol-text-list-label-compact", /display:inline/);
rule(".ol-text-workspace-grid", /grid-template-columns:240px minmax\(0,1fr\) var\(--ol-reader-aid-width\)/);
rule(".ol-reader-panel-resize", /cursor:col-resize/);
rule(".ol-reader-panel-resize", /touch-action:none/);
rule(".ol-story-doc-page [data-reader-resizable-grid]", /--ol-reader-body-min-width:480px/);
rule(".ol-text-reading-column", /width:/);
rule(".ol-story-doc-page", /--ol-reader-font-scale:var\(--ol-reader-initial-scale,1\)/);
rule(".ol-story-doc-page .ol-story-chapter>.ol-prose:not([data-reader-scalable])", /font-size:calc\(17px\s*\*\s*var\(--ol-reader-font-scale\)\)/);
rule(".ol-text-reader:not([data-text-ready]) .ol-text-workspace-grid", /grid-template-columns:minmax\(0,1fr\)/);
rule(".ol-story-reader-rail", /background:var\(--ol-surface\)/);
rule(".ol-story-reader-rail", /position:sticky/);
rule(".ol-story-doc-page .ol-reader-toolbar", /top:0(?:;|$)/);
rule(".ol-story-doc-page:not(.ol-text-reader) .ol-story-part-sidebar", /(?=.*(?:^|;)top:0(?:;|$))(?=.*(?:^|;)height:100dvh(?:;|$))/);
rule(".ol-story-reader-rail", /(?=.*(?:^|;)top:0(?:;|$))(?=.*(?:^|;)height:100dvh(?:;|$))/);
rule(".ol-story-doc-page .ol-reader-toc[data-docked=", /position:static/);
const registry = readRegistry();
let count = 0;
const publishedBlogTags = [];
const publishedBlogCategories = [];
const taggedStoryDocuments = [];
const checkedSources = new Map();
const drawerCounts = { text: 0 };
for (const [source, record] of Object.entries(registry.files)) {
  const collection = source.split("/")[0],
    file = contentFile(source);
  if (
    !["text", "story", "blog"].includes(collection) ||
    !markdownPattern.test(source) ||
    !fs.existsSync(file)
  )
    continue;
  const data = normalize(source, fs.readFileSync(file, "utf8"), registry);
  checkedSources.set(source,data);
  if (!data.published || data.kind !== "document") continue;
  if (collection === "text" && data.storyTags.length) taggedStoryDocuments.push(data);
  const html = fs.readFileSync(
    path.join(dist, record.url, "index.html"),
    "utf8",
  );
  const tagArea = html.match(/<div[^>]*data-document-tags[^>]*>([\s\S]*?)<\/div>/)?.[1];
  const typed = new Set(data.storyTags.map(tag => tag.label));
  const expectedTags = [
    ...[...new Set(data.tags.map(tag => tag.trim()))].filter(tag => !typed.has(tag.normalize("NFC"))),
    ...data.storyTags.map(tag => tag.label),
  ];
  for (const tag of data.storyTags) {
    assert.ok(tagArea?.includes(`href="${sitePath(storyTagPath(tag))}"`), `${source}: typed tag links to its STORY page`);
  }
  assert.equal(Boolean(tagArea), expectedTags.length > 0, `${record.url}: tags must be optional and document-specific`);
  if (tagArea) {
    const pills = [...tagArea.matchAll(/class="ol-text-tag"/g)];
    assert.equal(pills.length, expectedTags.length, `${record.url}: incorrect tag count`);
    for (const tag of expectedTags) {
      assert.ok(!tag.includes("/"), `${record.url}: old tag prefix`);
      const escaped = tag.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
      assert.ok(tagArea.includes(escaped), `${record.url}: missing tag ${tag}`);
    }
    assert.ok(html.indexOf("data-document-tags") > html.indexOf("</h1>"), `${record.url}: tag placement`);
    assert.ok(html.indexOf("data-document-tags") < html.indexOf('class="ol-prose'), `${record.url}: tags belong above body`);
  }
  if (collection === "blog") {
    assert.ok(readingFrame.test(html), `${record.url}: reading column inside the page container`);
    publishedBlogTags.push(expectedTags);
    const category = { label: data.category, order: data.categoryOrder };
    assert.ok(data.seriesKey === "blog/standalone" || data.categoryKey.startsWith(data.seriesKey + "/"), `${source}: category must belong to its series`);
    publishedBlogCategories.push({ category: category.label || "미분류", order: category.order });
  }
  overlay(html, "ol-search-overlay", record.url);
  assert.ok(html.includes('<header class="site-header" data-archive-frame'), record.url);
  assert.equal(html.includes(`href="/${collection}/" aria-current="location"`), collection !== "blog", record.url);
  assert.ok(html.includes('<footer class="site-footer" data-archive-frame'), record.url);
  overlay(html, "ol-mobile-overlay", record.url);
  const isLibrary = collection === "text" || collection === "story";
  if (isLibrary) {
    const head = html.slice(0, html.indexOf('</head>'));
    const styles = [...head.matchAll(/<style\s+data-reader-gentium[^>]*>([\s\S]*?)<\/style>/g)];
    assert.equal(styles.length, 1, `${record.url}: one Gentium stylesheet in the head`);
    const faces = [...styles[0][1].matchAll(/@font-face\s*\{([^}]+)\}/g)].map(([, body]) => body);
    assert.equal(faces.length, 2, `${record.url}: two genuine Gentium italic faces`);
    for (const [weight, file] of Object.entries(gentiumFiles)) {
      const face = faces.find(body => body.includes(`font-weight: ${weight};`));
      assert.ok(face, `${record.url}: missing Gentium weight ${weight}`);
      assert.ok(face.includes(`src: url('${sitePath(`/fonts/gentium/${file}`)}')`), `${record.url}: wrong URL for ${file}`);
      assert.match(face, /font-family:\s*'Gentium';/);
      assert.match(face, /font-style:\s*italic;/);
      const ranges = face.match(/unicode-range:([^;}]+)/i)?.[1].split(',') ?? [];
      const covers = codepoint => ranges.some(range => {
        const [first, last = first] = range.trim().replace(/^u\+/i, '').split('-');
        return codepoint >= parseInt(first.replaceAll('?', '0'), 16)
          && codepoint <= parseInt(last.replaceAll('?', 'f'), 16);
      });
      for (const char of 'aāīūṅñṭḍṇḷṃṁ\u0304\u0307\u0323') assert.ok(covers(char.codePointAt(0)), `Pali character range missing: ${char}`);
      assert.ok(!covers(0xac00) && !covers(0x1000), 'Korean and Myanmar retain their existing fonts');
    }
    const fontInit = html.indexOf('data-reader-font-init');
    assert.ok(fontInit >= 0 && fontInit < html.indexOf('</head>'), `${record.url}: restore saved reading size before first paint`);
    assert.match(html, /data-save-entry=[^>]+aria-label="북마크"/);
    assert.match(html, /<dialog[^>]+data-reader-tour/);
    assert.match(html, /data-start-tour/);
    const panelInit = html.indexOf('data-reader-panel-init');
    assert.ok(panelInit >= 0 && panelInit < html.indexOf('</head>'), `${record.url}: restore saved aid width before first paint`);
    assert.match(html, /data-reader-resizable-grid/);
    assert.equal((html.match(/<div[^>]*\sdata-reader-panel-resize(?:\s|>)/g) ?? []).length, 1, `${record.url}: one shared resize handle`);
    assert.match(html, /role="separator"[^>]*aria-label="문서 보조 패널 너비"[^>]*aria-orientation="vertical"[^>]*aria-controls="reader-aid"/);
    assert.equal((html.match(/id="reader-aid"/g) ?? []).length, 1);
  }
  const expected = isLibrary
    ? [
        "ol-story-doc-page",
        "ol-story-doc-hero",
        "ol-story-part-sidebar",
        "ol-story-part-content",
      ]
    : ["ol-blog-detail-header", "ol-blog-detail-title", "ol-blog-detail-meta"];
  classes(html, [...expected, "ol-prose"], record.url);
  if (isLibrary) {
    assert.match(html, /<nav class="ol-text-crumb" aria-label="현재 위치">/, `${record.url}: shared reader breadcrumb`);
    assert.match(html, /<nav class="ol-story-part-nav ol-text-parts"/, `${record.url}: shared reader part navigation`);
  }
  if (collection === "text") {
    const main = html.match(/<main [^>]*data-text-workspace[^>]*>/)?.[0];
    assert.match(main, /data-mode="study"/, record.url);
    assert.doesNotMatch(main, /data-text-(left|right)-hidden/, record.url);
    const init = html.indexOf('data-reader-view-init');
    assert.ok(init > html.indexOf(main) && init < html.indexOf('data-reader-resizable-grid'), record.url);
    assert.ok(html.includes('data-view="read"') && html.includes('data-view="study"'), record.url);
    assert.equal(html.includes('data-view="compare"'), html.includes('data-personal-edition=') && (!!editionPaths()?.files[source] || html.includes('data-compare="source"') || html.includes('data-compare="versions"')), record.url);
    assert.equal((html.match(/data-text-list-content/g) ?? []).length, 1);
    assert.equal((html.match(/data-text-panel-slot/g) ?? []).length, 1);
    assert.match(html, /data-text-panel="toc"/);
    assert.match(html, /data-text-panel="footnotes"/);
  }
  if (isLibrary) {
    assert.doesNotMatch(html,/data-original-toggle|data-reader-original|원문 숨기기|data-languages/,record.url);
    assert.equal(html.includes('class="reading-source"'),html.includes('data-compare="source"'),record.url);
  }
  if (collection === "text") {
    classes(html, ["ol-text-academic", "ol-text-workspace-grid", "ol-text-reader-rail"], record.url);
    assert.match(html, /<main[^>]*data-text-workspace/);
    assert.match(html, /data-text-focus/);
    assert.match(html, /data-text-left-toggle/);
    assert.match(html, /class="ol-text-list-label-compact">문헌<\/span>/);
    assert.match(html, /id="text-list-dialog"/);
    assert.ok(!html.includes('class="ol-story-mobile-controls"'), `${record.url}: TEXT has one responsive left navigation`);
  }
  if (isLibrary) {
    assert.equal((html.match(/data-reader-back-to-top/g) ?? []).length, 1, `${record.url}: one back-to-top control`);
    assert.match(html, /<button[^>]*data-reader-back-to-top[^>]*hidden/);
    assert.match(html, /data-reader-footnotes-trigger/);
    assert.match(html, /class="ol-text-tool-label ol-reader-footnotes-label">각주<\/span>/);
    checkFontToolbar(html, record.url);
    const notesDialog = html.match(/<dialog[^>]*id="ol-reader-footnotes"[^>]*>([\s\S]*?)<\/dialog>/)?.[0];
    const notesCount = (html.match(/<section[^>]*data-footnotes/g) ?? []).length;
    assert.equal(notesCount, notesDialog ? 1 : 0, `${record.url}: notes exist only in their built drawer`);
    if (notesDialog) {
      assert.ok(!/<dialog[^>]*\sopen(?:\s|=|>)/.test(notesDialog));
      assert.match(notesDialog, /data-reader-footnotes-close/);
      assert.match(notesDialog, /data-footnotes/);
      assert.ok(!notesDialog.includes('data-footnote-backref'), `${record.url}: no original Markdown backreferences`);
      const controls = [...notesDialog.matchAll(/<li\b[^>]*data-footnote-return="#([^"]+)"/g)];
      if (notesDialog.includes('data-empty-notes')) {
        assert.ok(html.includes('data-personal-peer=') && !html.includes('data-footnote-ref=') && notesDialog.includes('이 판에는 각주가 없습니다.'),record.url);
      } else assert.ok(controls.length > 0, `${record.url}: note return targets`);
      for (const [, id] of controls) {
        assert.ok(html.includes(`id="${id}"`), `${record.url}: note return destination`);
      }
    }

    assert.ok(!hasClass(html, "ol-doc-side-stack--story"), `${record.url}: obsolete right TOC column`);
    assert.ok(!html.includes("data-story-mobile-toc"), `${record.url}: duplicate mobile TOC`);
    const drawer = html.match(/<dialog[^>]*id="ol-reader-toc"[^>]*>/)?.[0];
    if (drawer) {
      drawerCounts[collection]++;
      assert.ok(!/\sopen(?:\s|=|>)/.test(drawer), `${record.url}: drawer must start closed`);
      assert.match(drawer, /aria-labelledby="ol-reader-toc-title"/);
      assert.match(html, /aria-controls="ol-reader-toc"/);
      assert.match(html, /data-reader-toc-close/);
    }
    assert.ok(
      !hasClass(html, "ol-text-doc-shell"),
      `${record.url}: legacy TEXT layout`,
    );
    assert.ok(
      html.includes(`data-reader-section="${collection}"`),
      `${record.url}: incorrect reader collection`,
    );
    assert.match(
      html,
      new RegExp(
        `data-pagefind-meta="section\\[content\\]" content="${collection.toUpperCase()}"`,
      ),
      `${record.url}: incorrect search section`,
    );
  }
  const titleClass = isLibrary ? "ol-story-doc-hero" : "ol-blog-detail-header";
  const titleTag = isLibrary ? "section" : "header";
  const titleArea = collection === "text" ? html :
    html.match(
      new RegExp(
        `<${titleTag}[^>]*class="[^"]*${titleClass}[^"]*"[^>]*>([\\s\\S]*?)</${titleTag}>`,
      ),
    )?.[1] ?? "";
  assert.equal(
    (titleArea.match(/<h1\b/g) ?? []).length,
    1,
    `${record.url}: expected one primary title`,
  );
  assert.ok(
    !hasClass(html, "ol-reading-page"),
    `${record.url}: obsolete generic reader`,
  );
  count++;
}
const tagDirectoryPage = number => number > 1 ? `${storyTagsPath}${number}/` : storyTagsPath;
const storyTagDirectory = fs.readFileSync(path.join(dist, storyTagsPath, "index.html"), "utf8");
for (const {workId,source,url,publication} of publications) {
  if(!publication?.storyTags.length) continue;
  const seriesUrl=Object.values(registry.files).find(row=>row.id===workId).url;
  taggedStoryDocuments.push({source,url,seriesUrl,storyTags:publication.storyTags});
}
const storyTags = indexStoryTags(taggedStoryDocuments);
const taggedWorks = [...new Set(taggedStoryDocuments.map(data => sitePath(data.seriesUrl)))].sort();
function verifyTagScope(html, route) {
  const scope = html.match(/<p\b[^>]*data-tag-scope[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "";
  assert.ok(scope.includes("에서만"), route);
  assert.deepEqual([...scope.matchAll(/href="([^"]+)"/g)].map(match=>match[1]).sort(), taggedWorks, route);
}
if (storyTags.length) {
  const initialGroups = storyTags.map(tag => storyTagInitial(tag.label));
  const initialButtons = [...storyTagDirectory.matchAll(/<button[^>]*\sdata-story-tag-initial(?:="([^"]*)")?(?=[\s>])/g)]
    .map(match => match[1] ?? "");
  assert.deepEqual(initialButtons, ["", ...storyTagInitials, ...(initialGroups.includes("other") ? ["other"] : [])]);
  for (const control of ["story-tag-search", "story-tag-filters", "story-tag-initials"]) {
    const element = storyTagDirectory.match(new RegExp(`<[^>]+data-${control}[^>]*>`))?.[0];
    assert.ok(element?.includes(" inert"), `STORY explorer ${control} is inert until initialized`);
  }
  const pageCount = Math.ceil(storyTags.length / storyTagsPageSize);
  for (let page = 1; page <= pageCount; page++) {
    const route = tagDirectoryPage(page);
    const html = fs.readFileSync(path.join(dist, route, "index.html"), "utf8");
    verifyTagScope(html, route);
    const actual = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*data-story-tag-card/g)].map(match => match[1]);
    const start = (page - 1) * storyTagsPageSize;
    assert.deepEqual(actual, storyTags.slice(start, start + storyTagsPageSize).map(tag => storyTagPath(tag)), `${route}: its own static cards`);
    assert.equal((html.match(/<li\b[^>]*data-story-tag-entry[^>]*>/g) ?? []).length, actual.length);
    assert.doesNotMatch(html, /<li\b[^>]*data-story-tag-entry[^>]*\shidden/);
    assert.ok(html.includes(`rel="canonical" href="${SITE_URL}${route}"`), `${route}: canonical`);
    assert.match(html, new RegExp(`data-story-tag-page[^>]*>${page} / ${pageCount}</span>`));
    for (const [direction, expected] of [["prev", page > 1 ? tagDirectoryPage(page - 1) : undefined],
      ["next", page < pageCount ? tagDirectoryPage(page + 1) : undefined]]) {
      const link = html.match(new RegExp(`<a[^>]*data-story-tag-${direction}[^>]*>`))?.[0];
      assert.ok(link, `${route}: ${direction} control`);
      assert.equal(link.match(/href="([^"]+)"/)?.[1], expected);
      assert.equal(/\shidden(?=[\s>])/.test(link), !expected);
    }
  }
  const catalog = JSON.parse(fs.readFileSync(path.join(dist, "search/catalog.json"), "utf8"));
  const catalogTags = new Map(catalog.filter(record => record.kind === "tag").map(record => [record.url, record]));
  assert.equal(catalogTags.size, storyTags.length, "STORY tag filter uses the complete public search catalog");
  for (const tag of storyTags) {
    const record = catalogTags.get(storyTagPath(tag));
    assert.deepEqual([record?.tagType, record?.title, record?.aliases.toSorted(), record?.documentCount],
      [tag.type, tag.label, tag.aliases.toSorted(), tag.documents.length]);
  }
  assert.match(storyTagDirectory, /<dialog[^>]*data-story-tag-dialog/);
  assert.ok(storyTagDirectory.includes("data-story-tag-desktop"), "STORY tag explorer has a desktop preview");
  rule(".ol-tag-desktop", /display:block/);
  assert.doesNotMatch(css, /\[data-preview-ready\][^{]*\.ol-tag-desktop/);
  assert.ok(!/<template\b/.test(storyTagDirectory), "STORY tag directory fetches preview fragments on selection");
}
for (const tag of storyTags) {
  const route = storyTagPath(tag);
  const html = fs.readFileSync(path.join(dist, decodeURIComponent(route), "index.html"), "utf8");
  verifyTagScope(html, route);
  const fragment = html.match(/<template[^>]*data-story-tag-preview-fragment[^>]*>([\s\S]*?)<\/template>/)?.[1];
  assert.ok(fragment, `${route}: preview fragment`);
  const previewLinks = [...fragment.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
  assert.equal(previewLinks.length, Math.min(tag.documents.length, 4), `${route}: bounded preview links`);
  const actual = [...html.matchAll(/href="([^"]+)" data-story-tag-document/g)].map((match) => match[1]);
  assert.equal(new Set(actual).size,actual.length,route+' · 태그별 동일 문서 중복');
  assert.ok(actual.every(href=>!href.includes('/editions/')),route+' · 편 대표 주소만 색인');
  assert.equal(new Set(previewLinks).size, previewLinks.length,route+' · 미리보기 중복');
  assert.deepEqual(actual.sort(), tag.documents.map(doc => sitePath(doc.url)).sort(), `${route}: public tagged documents`);
}
for (const [collection, total] of Object.entries(drawerCounts)) {
  assert.ok(total > 0, `${collection}: no document TOC drawer generated`);
}
const homeHtml = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const latestPublicWorks = new Map();
const workRevisionDays = new Map();
const workIntroductions = new Map();
const workPublications = new Map();
const documentCounts = new Map();
const compilation = Object.values(registry.files).find(item=>item.id===jungtoWorkId).url;
const frontHref = compilation+'#text-group-jungto-front-matter';
const firstHref = compilation+'#text-group-jungto-w001';
const frontUnits = publications.filter(d=>d.workId===jungtoWorkId && ['01','02','03','04','05'].some(u=>frontIdentity(u).id===d.id));
const firstUnits = publications.filter(d=>d.workId===jungtoWorkId && !frontUnits.includes(d));
const firstHasBody = firstUnits.some(e=>/^(0[89]|1[0-3])$/.test(e.unit));
const rowTargets = href => href!==compilation ? [href] : [...(firstUnits.length ? [firstHref] : []),frontHref];
const groupOf = doc => doc.seriesUrl!==compilation ? sitePath(doc.seriesUrl) :
  frontUnits.some(unit=>unit.url===doc.url) ? frontHref : firstHref;
const groupedEditions = docs => summarizeEditions(docs.map(unit=>({...unit,data:{part:unit.part}})));
workPublications.set(frontHref,groupedEditions(frontUnits));
workPublications.set(firstHref,groupedEditions(firstUnits));
const frontScope = '서문 '+frontUnits.filter(e=>e.id!==frontIdentity('05').id).length+'편 · 총목 1편';
const seoulDay = new Intl.DateTimeFormat("en-CA", { dateStyle: "short", timeZone: "Asia/Seoul" });
// Menu roots list works and recent documents; category tabs list public categories.
const literaryWorks = new Set();
for (const section of ["text"]) {
  const index = fs.readFileSync(`${dist}/${section}/index.html`, "utf8");
  const categoryIndex = fs.readFileSync(`${dist}/${section}/categories/index.html`, "utf8");
  assert.match(index, /<table[^>]+aria-label="공개 문헌과 서지"/);
  assert.match(index, /id="literature"/);
  const literature = fs.readFileSync(path.join(dist, 'text/literature/index.html'), 'utf8');
  for (const page of [index, categoryIndex, literature]) classes(page, ["layout-c", "hero", "hero-inner", "c-note"], "shared library masthead");
  assert.match(categoryIndex, /aria-label="분류별 문헌과 공개 편수"/);
  assert.match(index, /data-catalog-tools/);
  assert.doesNotMatch(index, /성시 중각서 대조|compare-link|#FRONT-02-038/);
  const guide = fs.readFileSync(path.join(dist, "translation/index.html"), "utf8");
  classes(guide, ["layout-a", "hero-art", "work-grid", "guide-definitions"], "translation guide");
  for (const page of [index, categoryIndex, guide]) {
    assert.match(page, /<section class="stage-guide" id="stage-guide"/);
    assert.match(page, /역경 단계 안내/);
    assert.deepEqual([...page.matchAll(/data-stage-code="(\w+)"/g)].map(m => m[1]), ["D1","D2","D5","R1"]);
    assert.doesNotMatch(page, /<details[^>]*stage-guide|demo-work|시안 1종/);
  }
  const filters = index.match(/<form class="filterbar"[\s\S]*?<\/form>/)?.[0] ?? "";
  assert.match(filters, /<button[^>]*class="search-open"[^>]*aria-controls="query"[^>]*aria-expanded="false"/);
  assert.match(filters, /<input[^>]*id="query"[^>]*type="search"[^>]*aria-label="문헌 검색"/);
  assert.equal(filters.match(/type="reset"/g)?.length, 1);
  assert.doesNotMatch(filters, /<select\b/);
  assert.equal(filters.match(/role="listbox"/g)?.length, 2);
  assert.equal(filters.match(/aria-haspopup="listbox"/g)?.length, 2);
  assert.deepEqual([...filters.matchAll(/data-value="(legacy|[DR]\d+)"/g)].map(m=>m[1]), [...new Set(publications.flatMap(x=>x.readerEditions.map(k=>k.split("/")[1])).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})))]);
  assert.match(index, /비움 번역과정 안내[\s\S]+?href="\/translation\/">역경안내/);
  classes(guide, ["stage-history", "stage-timeline", "edition-key"], "edition history");
  assert.match(guide, /초역본과 검토본도 연구와 대조/);
  assert.match(guide, /사람이 감수를 마친 뒤 편집까지 끝내면 공개본/);
  assert.doesNotMatch(guide, /연구논문|translation-philosophy|philosophy\.md/);
  for (const asset of ['pages/translation-philosophy/index.html','translation/philosophy.md','pages/translation-guide/index.html','translation/guide.md']) {
    assert.ok(!fs.existsSync(path.join(dist,asset)), '숨김 논문 경로 제외 '+asset);
  }
  const guideSection = guide.match(/<section[^>]+id="research-guide"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.ok(guide.includes('href="#research-guide"') && guideSection.includes("04 / RESEARCH GUIDE"));
  assert.deepEqual([...guideSection.matchAll(/href="(\/pages\/translation-[^"]+\/)"[^>]*>/g)].map(m=>m[1]),
    ['/pages/translation-plan/']);
  for (const [file, title, examples] of [
    ["plan", "비움 불교문헌 역경기획 v1.0", ["비움역경시스템 2.0","AI-초역본","AI-검토본","인간-감수본","공개본","신역본","異本·各踈","字部·字聲","수정 변경사항"]],
  ]) {
    const researchUrl = registry.files[`pages/translation-${file}.md`].url;
    assert.equal(researchUrl, `/pages/translation-${file}/`);
    assert.ok(guideSection.includes(title) && guideSection.includes(`href="${researchUrl}"`));
    const research = fs.readFileSync(path.join(dist, researchUrl, "index.html"), "utf8");
    const toc = research.match(/<nav[^>]+aria-label="(?:연구자 안내서|연구기획) 목차"[\s\S]*?<\/nav>/)?.[0] ?? "";
    assert.ok(toc.includes(({ plan: "연구기획 목차", guide: "연구자 안내서 목차" })[file]));
    const download = `/translation/${file}.md`;
    assert.ok(toc.includes(`href="${download}"`) && toc.includes(`download="biwoom-translation-${file}.md"`));
    const anchors = [...toc.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
    assert.ok(anchors.length > 1 && anchors.every(id => research.includes(`id="${id}"`)));
    const markdown = fs.readFileSync(path.join(dist, download), "utf8");
    assert.ok(markdown.split("\n").includes("# " + title));
    if (file === "plan") {
      assert.equal((markdown.match(/^## 제[1-9]부\./gm) ?? []).length, 2);
      assert.doesNotMatch(markdown, /전문가 [12]차(?: 전편 )?감수|전문가 전편 감수 전|D3 전문가 표본감수|D4 전문가 전수감수|R\/D3|AGENTS\.md|\bmermaid\b/);
    }
    assert.doesNotMatch(markdown, /\]\(\//);
    assert.ok(markdown.includes(SITE_URL + "/text/read/"));
    for (const guideText of [research, markdown]) {
      for (const word of examples) assert.ok(guideText.includes(word),file+' / '+word);
      assert.doesNotMatch(guideText,/주모델|부모델|단계 미연계/);
      assert.doesNotMatch(guideText, /(?:동일|타) 계열 AI|(?:같은|다른) 계열의 AI/);
      assert.doesNotMatch(guideText, /\/Users\/|\/staging\/|\/development\//);
    }
  }
  assert.doesNotMatch(guide,/주모델|부모델|비움 불교문헌 역경 안내|translation-guide\//);
  const stageLabels = ['초역본','검토본','감수본','공개본'];
  const stageCodes = ['D1','D2','D5','R1'];
  assert.equal((guide.match(/<details class="stage-fold"/g) ?? []).length,stageCodes.length);
  for (const [i,code] of stageCodes.entries()) {
    const row = guide.split('id="stage-'+code+'"')[1]?.split('</li>')[0];
    assert.ok(row?.includes('>'+stageLabels[i]+'</strong>'), code+' 단계명');
    assert.ok(row.includes('aria-controls="steps-'+code+'"') && row.includes('id="steps-'+code+'"'));
    assert.match(row, /<details [^>]*>\s*<summary[^>]*>[\s\S]*?<\/summary>[\s\S]*?<\/details>/);
    assert.equal(row.match(/<dt>/g)?.length,2,code+' 세부 단계');
    assert.ok(row.includes(['AI-초역본','AI-검토본','인간-감수본','편집 마감'][i]));
  }
  assert.match(guide, /D1은 초역본, D2는 검토본/);
  assert.match(guide, /href="https:\/\/github.com\/biwoom\/"/);
  for (const html of [index, categoryIndex, literature]) assert.match(html, /href="\/text\/literature\/"[^>]*>불전문학<\/a>/);
  assert.match(literature, /href="\/text\/literature\/" aria-current="page">불전문학/);
  assert.match(index, /03 \/ LITERATURE[\s\S]+?href="\/text\/literature\/">불전문헌 전체 보기 ↗<\/a>\s*<a [^>]*href="\/text\/tags\/">인물 · 장소 · 주제로 찾기 ↗/);
  classes(literature, ["categories", "literature-cards", "cat"], "literary work cards");
  // Only inspect rendered elements. The shared script also contains the filter selector.
  const literatureMain = literature.match(/<main\b[^>]*data-library-view="literature"[^>]*>[\s\S]*?<\/main>/)?.[0];
  assert.ok(literatureMain);
  assert.doesNotMatch(literatureMain, /href="\/text\/read\/|data-literature-card|literature-pager|data-literature-tools|data-catalog-tools/);
  assert.match(categoryIndex, /data-library-view="categories"/);
  assert.ok(index.includes(`href="${sitePath(`/${section}/categories/`)}"`));
  assert.ok(index.includes(`href="${sitePath(`/${section}/`)}" aria-current="location"`));
  assert.ok(categoryIndex.includes(`href="${sitePath(`/${section}/categories/`)}" aria-current="page"`));
  assert.ok(!hasClass(categoryIndex, "recent-list"));
  const series = new Map();
  const documents = new Map();
  for (const [source] of Object.entries(registry.files)) {
    if (!source.startsWith(`${section}/`) || !fs.existsSync(contentFile(source))) continue;
    const data = checkedSources.get(source) ?? normalize(source, markdownPattern.test(source) ? fs.readFileSync(contentFile(source), "utf8") : "", registry);
    if (!data.published || data.kind === "category") continue;
    series.set(data.seriesKey, data.seriesUrl);
    if (data.updated && markdownPattern.test(source)) {
      const href = sitePath(data.seriesUrl);
      const day = seoulDay.format(data.updated);
      if (day > (workRevisionDays.get(href) ?? "")) workRevisionDays.set(href, day);
    }
    if (data.kind === "series") {
      workIntroductions.set(sitePath(data.seriesUrl), data);
      const id = registry.files[source].id;
      if (isLiterature(id,data.libraryKind)) literaryWorks.add(sitePath(data.seriesUrl));
      const units = publications.filter(item=>item.workId===id);
      workPublications.set(sitePath(data.seriesUrl), summarizeEditions(units.map(unit=>({...unit,data:{part:unit.part}}))));
      for (const {url,date} of units) {
        documents.set(sitePath(url), {...data,url,date:new Date(date)});
      }
    }
    if (data.kind === "document" && markdownPattern.test(source)) documents.set(sitePath(data.url), data);
  }
  const linkedWorks = [...literature.matchAll(/<a class="cat" data-literature-work="([^"]+)" href="([^"]+)"/g)];
  assert.ok(linkedWorks.every(([,id,href]) => isLiterature(id,workIntroductions.get(href)?.libraryKind)));
  const expectedWorks = [...literaryWorks].filter(url => [...documents.values()].some(doc => sitePath(doc.seriesUrl) === url));
  assert.deepEqual(linkedWorks.map(([, , href]) => href).sort(), expectedWorks.sort(), 'One bibliography link per public literary work');
  const collectionIndex = fs.readFileSync(path.join(dist,'text/series/index.html'),'utf8');
  const author = fs.readFileSync(path.join(dist,'text/series/jizang/index.html'),'utf8');
  const tags = fs.readFileSync(path.join(dist,'text/tags/index.html'),'utf8');
  for (const page of [index, categoryIndex, literature, collectionIndex, author, tags]) {
    assert.match(page, /href="\/text\/series\/"[^>]*>시리즈<\/a>/);
  }
  assert.match(collectionIndex, /href="\/text\/series\/" aria-current="page">시리즈/);
  assert.ok(collectionIndex.includes('data-series="'+jungtoWorkId+'" href="'+compilation+'"'));
  assert.ok(collectionIndex.includes('data-series="jizang" href="/text/series/jizang/"'));
  assert.ok(author.includes('data-author-series="jizang"'));
  assert.ok(author.includes('CBETA 서지상 길장 찬'));
  assert.ok(author.includes('인간 전편 감수 전'));
  assert.ok(index.includes('class="series-tag" href="'+compilation+'">정토십요 시리즈</a>'));
  assert.ok(index.includes(frontScope) && index.includes('정토십요 서문 모음'));
  assert.equal((index.match(/data-row-kind="front"/g)??[]).length,1);
  assert.equal((index.match(/data-front-item[ >]/g)??[]).length,frontUnits.length);
  const rows = [...series.values()].map(sitePath).flatMap(rowTargets);
  assert.ok(index.includes('목록 '+rows.length+'건'));
  assert.ok(index.includes('<b>'+(series.size-1+Number(firstHasBody))+'</b>종 문헌'));
  assert.ok(index.includes('권두 자료 <b>1</b>묶음'));
  for (const id of ['text-2232d4ff6b88a8','text-cf06bceeef0f8e']) {
    const href = Object.values(registry.files).find(item=>item.id===id).url;
    assert.ok(author.includes('data-member="'+id+'"') && author.includes('href="'+href+'"'),href);
    const hub=fs.readFileSync(path.join(dist,href,'index.html'),'utf8');
    assert.ok(hub.includes('href="/text/series/jizang/"'),href);
    const row = [...index.matchAll(/<tr data-library-item[^>]*>[\s\S]*?<\/tr>/g)].map(m=>m[0]).find(item=>item.includes('data-work-link href="'+href+'"'));
    assert.ok(row?.includes('href="/text/series/jizang/"'),href);
  }
  const kosa = fs.readFileSync(path.join(dist,'text/series/kosa/index.html'),'utf8');
  assert.ok(collectionIndex.includes('data-series="kosa" href="/text/series/kosa/"'));
  for (const [seriesId,shelf,ids,category] of [
    ['kosa',kosa,['text-0284e68bb30588','text-b0f2088e65c9ec'],'아비달마부'],
    ['jizang',author,['text-2232d4ff6b88a8','text-cf06bceeef0f8e','text-9058888fb75b3c'],'중관부'],
  ]) {
    assert.deepEqual([...shelf.matchAll(/data-member="([^"]+)"/g)].map(m=>m[1]),ids);
    for(const id of ids) {
      const book=Object.values(registry.files).find(r=>r.id===id);
      assert.ok(book.seriesKey.includes(category));
      assert.ok(shelf.includes('href="'+book.url+'"'));
      assert.ok(fs.readFileSync(path.join(dist,book.url,'index.html'),'utf8').includes('href="/text/series/'+seriesId+'/"'));
    }
  }
  const workLinks = [...index.matchAll(/<a data-work-link[^>]*href="([^"]+)"/g)].map(([, href]) => href);
  assert.deepEqual(workLinks.sort(), rows.sort(), `${section}: menu must list all public works`);
  for (const url of series.values()) {
    const detail = fs.readFileSync(path.join(dist, url, "index.html"), "utf8");
    const overview = detail.match(/<section class="reader-top wrap"[^>]*>[\s\S]*?(?=<div class="wrap ol-text-library-grid")/)?.[0];
    assert.ok(overview, url);
    classes(detail, ["edition-archive", "layout-c", "ol-text-library-grid", "ol-text-filter", "ol-text-material-group", "ol-text-bibliography"], url);
    classes(overview, ["crumb", "overview", "material-list", "reading-links"], url);
    assert.match(overview, /class="button-link primary" href="[^"]+\?view=study"/, url);
    assert.match(overview, /class="button-link" href="[^"]+\?view=read"/, url);
    assert.equal(overview.match(/class="overview-card"/g)?.length, 2, url);
    assert.ok(overview.includes('href="#text-materials"') && overview.includes('href="#text-intro"'), url);
    assert.ok(detail.includes('id="text-material-search"') && detail.includes('id="text-intro"'), url);
    const intro = workIntroductions.get(sitePath(url));
    if (intro?.originalTitle) assert.ok(decode(overview).includes(intro.originalTitle),url);
    if (intro?.bibliography) assert.ok(decode(overview).includes(intro.bibliography),url);
    const entries = [...documents.values()].filter(doc => sitePath(doc.seriesUrl) === sitePath(url));
    assert.ok(overview.includes(entries.length + "개 문서"), url);
    assert.doesNotMatch(overview, /시뮬레이션|발행 미확인|시범 단위/);
    const matched=publications.filter(item=>entries.some(doc=>doc.url===item.url));
    assert.doesNotMatch(detail, /edition-example|성시 중각서의 한 구절|compare=(?:source|versions)#FRONT-02-038/);
    const pins = projects.filter(p=>matched.some(doc=>doc.projectId===p.id)).map(p=>p.pin);
    assert.equal((detail.match(/>발행 기록<\/a>/g) ?? []).length, pins.length);
    for (const pin of pins) {
      const repo = 'https://github.com/'+pin.project;
      const base=repo+'/blob/'+pin.commit+(pin.contract==='4.0.0'?'/publication':'')+(pin.work ? '/works/'+pin.work : '');
      const catalogHref=base+(pin.work ? '/catalog.json' : '/data/catalog.json');
      for (const href of [repo,catalogHref,base+'/releases/'+pin.release+'.json']) {
        assert.ok(detail.includes('href="'+href+'"'),href);
      }
    }
    if (matched.length) {
      const summary = workPublications.get(sitePath(url));
      const items = [...index.matchAll(/<tr data-library-item[^>]*>[\s\S]*?<\/tr>/g)].map(m=>m[0]);
      for (const href of rowTargets(sitePath(url))) {
        const row = items.find(row=>row.includes('data-work-link href="'+href+'"'));
        const scopeSummary = workPublications.get(href);
        assert.ok(row?.includes('data-latest-stage="'+scopeSummary.primary+'"'),href);
        for (const {code,scope} of scopeSummary.editions) {
          const stage = row.split('data-edition="'+code+'"')[1]?.split('</div>')[0];
          assert.ok(stage && decode(stage).includes(scope), href+' '+code);
        }
      }
      assert.ok(decode(overview).includes(summary.publication),url);
      if (matched.some(d=>d.url===frontIdentity('01').url)) {
        if (matched.some(d=>Object.values(d.editionMeta).some(meta=>meta.pilot))) {
          const row = items.find(row=>row.includes('data-work-link href="'+frontHref+'"'));
          assert.ok(row.includes('시범본') && row.includes('예외 공개') && overview.includes('권두의 시범본은 모두 인간 전편 감수 전입니다.'));
        }
        if (matched.every(d=>d.editions.every(k=>/\/D[12]\//.test(k)))) assert.match(overview, /인간 전편 감수 전/);
        assert.equal(detail.match(/<h2\b[^>]*>(?:<span[^>]*>)?서지정보(?:<\/span>)?<\/h2>/g)?.length, 1, url);
        assert.ok(detail.includes('id="서지정보"'), url);
      }
      for (const doc of matched) {
        const record=projects.find(p=>p.id===doc.projectId).library.catalog.units[doc.unit];
        assert.equal(doc.latestEdition,record.default);
        if(doc.archive.length) assert.ok(overview.includes('href="'+url+'editions/#unit-'+doc.url.split('/')[3]+'"'),doc.url);
        for (const item of doc.archive) assert.ok(!overview.includes('href="'+item.href+'"'),item.key);
        for (const key of doc.readerEditions) {
          const label=overview.split('href="'+doc.url+'editions/'+key+'/"')[1].split('</a>')[0];
          assert.ok(label.includes(' · '+editionLabel(key.split('/')[1],key===doc.latestEdition)));
        }
      }
      const first=matched[0];
      const lib=projects.find(p=>p.id===first.projectId).library;
      if (lib.get(first.unit,first.latestEdition).notes.length) assert.match(overview, /#ol-reader-footnotes/);
      const initial=matched.find(d=>overview.includes('href="'+d.url+'?view=study&'))??first;
      const initialView=projects.find(p=>p.id===initial.projectId).library.get(initial.unit,initial.latestEdition);
      assert.equal(overview.includes('view=compare&amp;compare=source'),initialView.v4?.hasOriginal??true,url);
      const links = matched.flatMap(item=>item.readerEditions.map(key=>item.url+'editions/'+key+'/'));
      assert.deepEqual([...overview.matchAll(/href="(\/text\/read\/[^"]+\/editions\/[^"]+)"/g)].map(m=>m[1]).sort(),links.sort());
    } else {
      const initial=selectVersions(personalCatalog.filter(r=>r.url===entries[0].url));
      assert.ok(overview.includes(initial.latest.label),url);
      for (const {key} of initial.current) {
        assert.ok(overview.includes('data-stage-count="'+key.split('/')[1].replace(/^R\d+$/,'R')+'"'),url);
      }
      assert.doesNotMatch(overview,/단계 미연계/);
      const firstPage=fs.readFileSync(path.join(dist,initial.latest.url,'index.html'),'utf8');
      assert.equal(overview.includes('compare=source'),firstPage.includes('data-compare="source"'),url);
      assert.equal(overview.includes('compare=versions'),firstPage.includes('data-compare="versions"'));
      const targets = [...overview.matchAll(/href="#(text-group-\d+)"/g)].map(m => m[1]);
      const groups = [...detail.matchAll(/<details [^>]*id="(text-group-\d+)"[^>]*data-text-material-group[^>]*>/g)].map(m => m[1]);
      assert.ok(groups.length > 0, url);
      assert.deepEqual(targets, groups, url);
    }
  }
  const recentLinks = [...index.matchAll(/<a class="recent-row" href="([^"]+)"/g)].map(([, href]) => href);
  assert.equal(new Set(recentLinks).size, recentLinks.length);
  assert.equal(recentLinks.length, Math.min(3, documents.size));
  assert.ok(recentLinks.every((href) => documents.has(href) || href===frontHref), `${section}: recent links must open public reading pages`);
  for (const data of documents.values()) {
    const href = groupOf(data);
    documentCounts.set(href, (documentCounts.get(href) ?? 0) + 1);
    const latest = latestPublicWorks.get(href);
    if (!latest || data.date > latest.date) latestPublicWorks.set(href, data);
  }
  const categories = categoryFolders(section);
  const listedCategories = categories.filter(category => [...series.keys()].some(key => key.startsWith(category.key + "/")));
  assert.equal((categoryIndex.match(/data-library-category=/g) ?? []).length, listedCategories.length);
  for (const category of categories) {
    const listed = listedCategories.includes(category);
    assert.equal(categoryIndex.includes(`href="${sitePath(category.url)}"`), listed, `${section}: incorrect category visibility ${category.label}`);
    assert.equal(index.includes(`data-value="${category.label}"`), listed, `${section}: incorrect category filter ${category.label}`);
    const html = fs.readFileSync(path.join(dist, category.url, "index.html"), "utf8");
    assert.match(html, /data-library-view="series"/);
    assert.doesNotMatch(html, /성시 중각서 대조|compare-link|#FRONT-02-038/);
    assert.ok(html.includes('href="/text/literature/">불전문학</a>'));
    classes(html, ["layout-c", "hero", "hero-inner", "c-note", "stage-guide"], category.url);
    assert.ok(html.includes(category.label) && html.includes('href="/text/categories/"'),category.url);
    if (listed) assert.ok(html.includes('aria-label="공개 문헌과 서지"'), category.url);
    assert.ok(!hasClass(html, "ol-story-library-card"), `${category.url}: series must use rows instead of category-style cards`);
    const expected = [...series].filter(([key]) => key.startsWith(category.key + "/")).flatMap(([,href])=>rowTargets(href));
    assert.equal((html.match(/data-library-item(?:\s|>|=)/g) ?? []).length, expected.length, `${category.label}: incorrect series count`);
    for (const [key, url] of series) {
      assert.equal(html.includes(`href="${sitePath(url)}"`), key.startsWith(category.key + "/"), `${category.label}: incorrect series membership ${key}`);
      const detail = fs.readFileSync(path.join(dist, url, "index.html"), "utf8");
      assert.ok(!hasClass(detail, "ol-story-tag-area"), `${url}: retired series tag controls`);
      assert.ok(!hasClass(detail, "ol-tag-results-modal"), `${url}: retired series tag modal`);
    }
    if (!expected.length) assert.ok(html.includes("준비 중입니다."));
  }
}
const blog = fs.readFileSync(path.join(dist, "blog/index.html"), "utf8");
const buttons = [...blog.matchAll(/<button[^>]*data-blog-tag="([^"]*)"[^>]*>/g)].map(([, value]) => decode(value));
assert.deepEqual(buttons.slice().sort(), ["", ...new Set(publishedBlogTags.flat())].sort(), "BLOG filter buttons must reflect only published post tags");
const blogSidebar = blog.match(/<aside class="ol-blog-sidebar"[^>]*>([\s\S]*?)<\/aside>/)?.[1] ?? "";
const blogTagPanel = blogSidebar.match(/<details class="ol-card ol-blog-tag-panel"[^>]*>/)?.[0];
assert.ok(blogTagPanel && !/\sopen(?:\s|=|>)/.test(blogTagPanel), "BLOG tag panel must start closed");
assert.ok(blogSidebar.includes('id="blog-chips"'), "BLOG tag filters belong inside the sidebar");
assert.ok(blogSidebar.indexOf('id="blog-archive"') < blogSidebar.indexOf('id="blog-chips"'), "BLOG tags follow the archive");
const categoryGroups = new Map();
for (const item of publishedBlogCategories) {
  const group = categoryGroups.get(item.category) ?? { ...item, count: 0 };
  group.count++; categoryGroups.set(item.category, group);
}
const expectedCategories = [...categoryGroups.values()].sort((a, b) => a.order - b.order || a.category.localeCompare(b.category, "ko"));
const categoryButtons = [...blog.matchAll(/<button[^>]*data-blog-category="([^"]*)"[^>]*>([\s\S]*?)<\/button>/g)];
assert.deepEqual(categoryButtons.map(([, category]) => decode(category)), ["", ...expectedCategories.map(x => x.category)], "BLOG categories follow source folder order");
assert.deepEqual(categoryButtons.map(([, , body]) => Number(body.match(/class="count">(\d+)/)?.[1])), [publishedBlogCategories.length, ...expectedCategories.map(x => x.count)], "BLOG category counts");
assert.ok(blog.indexOf('id="blog-categories"') < blog.indexOf('id="blog-chips"'), "Categories must precede tags");
const renderedCategories = [...blog.matchAll(/<article[^>]*data-category="([^"]*)"/g)].map(([, category]) => decode(category));
assert.deepEqual(renderedCategories.sort(), publishedBlogCategories.map(x => x.category).sort(), "BLOG per-post category data");
const postTags = [...blog.matchAll(/<article[^>]*data-tags="([^"]*)"[^>]*>/g)].map(([, value]) => JSON.parse(decode(value)));
const tagSignatures = (posts) => posts.map((tags) => JSON.stringify([...tags].sort())).sort();
assert.deepEqual(tagSignatures(postTags), tagSignatures(publishedBlogTags), "BLOG filter data must match each post's tags");
classes(
  blog,
  ["ol-post", "ol-blog-sidebar", "ol-blog-archive-list"],
  "BLOG index",
);
const blogCatalog = readBlogCatalog();
rule(".ol-blog-series-card .ol-blog-cover-copy h2", /color:\s*inherit/);
const seriesIndex = fs.readFileSync(path.join(dist, "blog/series/index.html"), "utf8");
assert.equal((seriesIndex.match(/data-series-card(?:\s|=|>)/g) ?? []).length, blogCatalog.filter(s => s.key !== BLOG.journalSeries).length);
assert.ok(seriesIndex.indexOf('class="ol-blog-journal"') > seriesIndex.lastIndexOf('data-series-card'), "Journal stays below randomized covers");
assert.ok(!seriesIndex.includes('role="tab"'), "BLOG views navigate to separate pages");
assert.doesNotMatch(blog, /href="\/blog\/(?:series|category)\//);
assert.equal(seriesIndex.match(/<h1>([^<]*)<\/h1>/)?.[1].trim(), SERIES_LABELS.blog);
const feed = fs.readFileSync(path.join(dist, "rss.xml"), "utf8");
assert.equal((feed.match(/<item>/g) ?? []).length, publishedBlogCategories.length, "Metadata must not enter RSS");
const brandHtml = fs.readFileSync(path.join(dist, registry.files["pages/brand.md"].url, "index.html"), "utf8");
assert.ok(readingFrame.test(brandHtml), "Brand page keeps a reading column inside the page container");
const rulesPagePath = registry.files["pages/cc0.md"].url;
const rulesPage = fs.readFileSync(path.join(dist, rulesPagePath, "index.html"), "utf8");
assert.match(rulesPage, /<h1[^>]*>CC0 안내<\/h1>/);
assert.match(rulesPage, /CC0가 허용하는 이용 범위/);
assert.ok(rulesPage.includes('href="https://creativecommons.org/publicdomain/zero/1.0/deed.ko"'));
assert.doesNotMatch(brandHtml, /CC0가 허용하는 이용 범위/);
assert.ok(brandHtml.includes('id="공개-자료와-이용-조건"') && brandHtml.includes(`href="${rulesPagePath}">CC0 안내</a>`),
  "The former brand anchor links to the standalone usage guide");
const landingHeader = homeHtml.match(/<header class="site-header"[\s\S]*?<\/header>/)?.[0] ?? "";
assert.match(landingHeader, /<a class="brand" href="\/"/);
assert.match(landingHeader, /<strong>비움<span>\.<\/span><\/strong>/);
assert.ok(landingHeader.includes(`class="brand-sub">${BRAND.tagline}</span>`));
const landingNav = landingHeader.match(/<nav[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";
assert.deepEqual([...landingNav.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(([, href, label]) => [href, label]),
  [["/text/", "불교문헌"], ["/translation/", "역경안내"]]);
const expectedPrimaryLinks = [
  [sitePath("/text/"), "불교문헌"], [sitePath("/translation/"), "역경안내"],
];
const primaryLinks = html => Array.from(html.matchAll(/<a href="([^"]+)"(?: aria-current="location")? class="ol-(?:nav-link|mobile-sheet-link)(?: active)?">([^<]+)<\/a>/g),
  ([, href, label]) => [href, label.trim()]);
assert.equal(registry.files["pages/contact.md"].url, "/pages/contact/");
assert.equal(registry.files["pages/support.md"].url, "/pages/support/");
const contactHtml = fs.readFileSync(path.join(dist, "pages/contact/index.html"), "utf8");
assert.match(contactHtml, /<h1[^>]*>문의 및 제안<\/h1>/);
assert.match(contactHtml, /href="\/pages\/support\/">운영 및 기여<\/a>/);
const siteFooter = /<footer class="(?:ol-footer|site-footer)"[\s\S]*?<\/footer>/;
const footer = homeHtml.match(siteFooter)?.[0] ?? "";
assert.ok(footer.includes(`src="${BRAND.logoMonochrome}"`));
assert.ok(footer.indexOf("<img") < footer.indexOf("<strong>"));
assert.match(footer, /<p>열린 불교 서재\. 붓다의 지혜를 오늘의 삶으로<\/p>/);
assert.match(footer, /<span>열린불교 콘텐츠 프로젝트<\/span>/);
assert.ok(footer.includes(`href="${REPOSITORY_URL}" class="icon-button" aria-label="GitHub"`));
assert.match(footer, /href="mailto:biwoom\.ol@gmail\.com" class="icon-button" aria-label="이메일"/);
assert.doesNotMatch(footer, /디자인 시안|5ff32a84|실제 사이트/);
for (const section of ["text", "translation", "blog"]) {
  const html = fs.readFileSync(path.join(dist, section, "index.html"), "utf8");
  const header = html.match(/<header class="site-header"[\s\S]*?<\/header>/)?.[0] ?? "";
  assert.equal(header.includes(`href="/${section}/" aria-current="location"`), section !== "blog");
  assert.equal(header.replace(' aria-current="location"', ''), landingHeader, section);
  assert.equal(html.match(siteFooter)?.[0], footer, section);
}
const informationPages = Object.entries(registry.files)
  .filter(([source]) => source.startsWith("pages/") && markdownPattern.test(source) && isPublicSource(source, registry))
  .map(([, entry]) => entry.url);
for (const page of [...informationPages, "/partners/"]) {
  const html = fs.readFileSync(path.join(dist, page, "index.html"), "utf8");
  assert.equal(html.match(/<header class="site-header"[\s\S]*?<\/header>/)?.[0], landingHeader, page);
  assert.equal(html.match(siteFooter)?.[0], footer, page);
  overlay(html, "ol-search-overlay", page);
  assert.match(html, /pretendardvariable-dynamic-subset\.min\.css/, page);
  assert.doesNotMatch(html, /\bol-support-reading\b|Noto\+Serif\+KR/, page);
}
assert.match(footer, /href="\/pages\/contact\/?">문의 및 제안<\/a>/);
assert.match(footer, /href="\/pages\/support\/?">운영 및 기여<\/a>/);
assert.ok(footer.includes(`href="${rulesPagePath}">CC0 안내</a>`), "Footer license link opens the site's guide");
assert.deepEqual([...footer.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)]
  .map(([, href, label]) => [href, label])
  .filter(([, label]) => ["블로그", "비움 소개"].includes(label)),
  [[sitePath("/blog/"), "블로그"], [sitePath("/pages/brand/"), "비움 소개"]],
  "Footer preserves the BLOG and brand links");
assert.doesNotMatch(footer, /href="\/(?:articles|news)\/?"/, "Cards and news are hidden from the footer");
assert.ok(landingHeader.includes(`href="${REPOSITORY_URL}"`), "Header GitHub link opens the site repository");
assert.ok(homeHtml.includes(`data-pagefind-path="${sitePath("/pagefind/pagefind.js")}"`), "Search loads the site index");
assert.ok(fs.existsSync(path.join(dist, "pagefind/pagefind.js")), "Pagefind script is published");
const hiddenMenuLinks = /href="\/(?:articles|news|media|ebook|blog\/series)(?:[\/#"])/;
for (const menu of [landingHeader, footer]) {
  assert.doesNotMatch(menu, hiddenMenuLinks);
  assert.equal(menu.includes('href="/blog/"'), menu === footer, "BLOG remains in the footer");
}
assert.doesNotMatch(homeHtml, hiddenMenuLinks);
assert.doesNotMatch(homeHtml, /data-home-featured-news|data-home-today-story|data-home-preview-panel/);
classes(homeHtml, ["archive-home", "hero-wordmark", "orbit", "channels", "translation-summary", "stage-list", "bottom", "principles"], "Editorial landing");
for (const heading of ["프로젝트 운영일지", "함께 만들어 가는 비움"]) {
  assert.ok(homeHtml.includes(`<h2>${heading}</h2>`), heading);
}
rule(".archive-home .hero", /background:var\(--paper\)/);
rule(".archive-home .work-grid", /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
for (const [width, columns] of [[1000, "repeat(2,minmax(0,1fr))"], [700, "1fr"]]) {
  assert.ok(css.includes(`@media(max-width:${width}px){`) || css.includes(`@media (max-width:${width}px){`), `Archive breakpoint at ${width}px`);
  assert.ok(css.includes(`.archive-home .work-grid{grid-template-columns:${columns}`));
}
assert.match(homeHtml, /id="ol-search-trigger"/);
assert.match(homeHtml, /id="ol-theme-toggle"/);
assert.match(homeHtml, /data-search-suggestions/);
assert.match(homeHtml, /개인 연구 공간/);
assert.match(homeHtml, /id="collections-title">문헌과 번역 과정/);
const channels = [...homeHtml.matchAll(/<a class="channel (text|translation)" href="([^"]+)">([\s\S]*?)<\/a>/g)];
assert.deepEqual(channels.map(([, , href]) => href), ["/text/", "/translation/"]);
assert.match(channels[0][3], /<h3>불교문헌<\/h3>/);
assert.match(channels[1][3], /<h3>역경안내<\/h3>/);
const countedWorks = [...documentCounts.keys()].filter(href=>href!==frontHref && (href!==firstHref || firstHasBody));
assert.ok(channels[0][3].includes(`<b>${countedWorks.length}</b>종 문헌`));
const seriesCards = fs.readFileSync(path.join(dist,'text/series/index.html'),'utf8').match(/data-series="/g) ?? [];
assert.ok(channels[0][3].includes(`시리즈 <b>${seriesCards.length}</b>개`));
assert.ok(channels[0][3].includes(`<b>${[...documentCounts.values()].reduce((a,b)=>a+b,0)}</b>개 문서`));
assert.deepEqual([...homeHtml.matchAll(/data-stage-code="(\w+)"/g)].map(m=>m[1]),["D1","D2","D5","R1"]);
assert.match(homeHtml, /02 \/ RECENT LIBRARY[\s\S]+03 \/ TRANSLATION PROCESS[\s\S]+04 \/ JOURNAL[\s\S]+05 \/ OUR PRINCIPLES/);
assert.match(homeHtml, /href="\/translation\/#stage-guide"/);
assert.ok(homeHtml.includes('초역본과 검토본도 먼저 읽을 수 있습니다.'));
assert.ok(homeHtml.includes('인간-감수본'));
const recent = homeHtml.match(/<section[^>]*aria-labelledby="ol-home-recent-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
assert.equal(Boolean(recent), latestPublicWorks.size > 0);
if (recent) {
  const expected = [...latestPublicWorks].sort(([, a], [, b]) =>
    b.date - a.date || a.seriesKey.localeCompare(b.seriesKey, "ko")).slice(0, 9);
  const cards = [...recent.matchAll(/<article class="work-card filter-item" data-kind="([^"]+)">([\s\S]*?)<\/article>/g)];
  assert.equal(cards.length, expected.length);
  for (const [index, [, kind, card]] of cards.entries()) {
    const [href, data] = expected[index];
    const hub = data.seriesUrl;
    assert.equal(kind, href===frontHref ? "권두 자료" : href===firstHref && !firstHasBody ? "관련 자료" : literaryWorks.has(href) ? "문학" : "경론");
    assert.deepEqual([...card.matchAll(/href="([^"]+)"/g)].map(([, url]) => url), [href, href]);
    const intro = workIntroductions.get(hub);
    const work=Object.values(registry.files).find(row=>row.url===hub);
    const personal=personalCatalog.filter(v=>v.work===work?.id);
    const labels=new Map();
    for(const rows of Map.groupBy(personal,v=>v.id).values()){
      for (const {label} of selectVersions(rows).current) labels.set(label,(labels.get(label)??0)+1);
    }
    const expectedScope=[...labels].map(([label,count])=>label+' '+count+'편').join(' · ');
    assert.equal(decode(card.match(/<span class="published-scope">([^<]+)<\/span>/)?.[1] ?? ""), workPublications.get(href)?.publication ?? expectedScope, href);
    if (workPublications.get(href)?.publication?.includes('시범본')) {
      assert.ok(card.includes('시범본') && !card.includes('공개 · 권두 D1·D2 시범본 예외 공개'));
    }
    const original = card.match(/<span class="original"(?: lang="([^"]+)")?>([^<]*)<\/span>/);
    assert.equal(decode(original?.[2] ?? ""), hub===compilation ? "" : intro?.originalTitle ?? "", href);
    assert.equal(original?.[1], hub!==compilation && intro?.originalTitle ? intro.originalTitleLang : undefined, href);
    assert.equal(decode(card.match(/<p class="detail">([^<]*)<\/p>/)?.[1] ?? ""), intro?.bibliography ?? "", href);
    assert.equal(decode(card.match(/<p class="desc">([^<]*)<\/p>/)?.[1] ?? ""), href===frontHref ? frontScope : href===firstHref ? '정토십요 제1요 · 공개 자료 '+firstUnits.length+'편' : intro?.description ?? "", href);
    assert.ok(card.includes(`${documentCounts.get(href)}개 문서 · 등록 <time datetime="${seoulDay.format(data.date)}"`));
    assert.equal(card.match(/수정 <time datetime="([^"]+)"/)?.[1], workRevisionDays.get(hub));
  }
  const filters = ["all", ...new Set(cards.map(([,kind])=>kind))];
  assert.equal((recent.match(/data-filter=/g) ?? []).length,filters.length);
  for (const filter of filters) {
    const count = cards.filter(([, kind]) => filter === "all" || kind === filter).length;
    assert.match(recent, new RegExp(`data-filter="${filter}"[^>]*>${filter === "all" ? "전체" : filter} ${count}</button>`));
  }
}
assert.equal((homeHtml.match(/<article class="journal">/g) ?? []).length, Math.min(3, publishedBlogCategories.length));
assert.match(homeHtml, /href="#collections"/);
assert.match(homeHtml, /class="aboutlinks"[\s\S]*?href="\/pages\/brand\/"[\s\S]*?href="\/pages\/support\/"[\s\S]*?href="\/pages\/cc0\/"/);
assert.doesNotMatch(brandHtml, hiddenMenuLinks);

const allArticles = readHomeArticles();
const publishedArticles = allArticles.filter(({ article }) => article.published);
const articleIds = publishedArticles.map(({ article }) => article.id).sort();
const shelfHtml = fs.readFileSync(path.join(dist, "saved/index.html"), "utf8");
assert.match(shelfHtml, /class="site-header"/);
assert.match(shelfHtml, /data-shelf-search/);
assert.match(shelfHtml, /data-export/);
const citationIndex = JSON.parse(decode(shelfHtml.match(/data-citations="([^"]+)"/)?.[1] ?? '{}'));
assert.equal(Object.keys(citationIndex).length,publications.reduce((count,p)=>count+p.editions.length,0));
for (const {projectId,unit,url,editions,latestEdition} of publications) {
  const {library} = projects.find(p=>p.id===projectId);
  for (const key of editions) {
    const route = url+'editions/'+key+'/';
    const page = readerDocument(library,unit,key,null);
    const {manifest} = library.get(unit,key);
    assert.deepEqual(citationIndex[route], {
      research:[editionLabel(key.split('/')[1],key===latestEdition),page.label,
        page.pilot && '시범본 · 예외 공개',
        !page.v4 && (library.legacy?.pin.contract??library.contractVersion)==='3.1.0' && manifest.stage==='D2' && '시범판',
        (['D1','D2'].includes(manifest.stage) || (page.v4 && manifest.stage==='D3')) && '인간 전편 감수 전',
        ['0.10','research-0.11.0'].includes(manifest.rule) && manifest.stage==='D4' && '한국어 윤문 전'].filter(Boolean).join(' · '),
      edition:key, label:page.metadata.sigla.B || page.metadata.source.title,
      transcription:page.v4 || (library.legacy?.pin.contract??library.contractVersion)==='3.1.0' ? page.metadata.source.title : manifest.assets.source.split('/').slice(-3,-1).join('/'),
      issued:page.date, addresses:Object.fromEntries(page.paragraphs.map(p=>[p.id,p.address])),
    },route+' only exports public citation fields');
  }
}
assert.deepEqual([...shelfHtml.matchAll(/data-kind="([^"]+)"/g)].map(([, kind]) => kind), ["work", "document", "line"]);
assert.doesNotMatch(shelfHtml, /data-home-(catalog|workspace)|ol-home-menu|data-story-bookmark/);
const savedCards = fs.readFileSync(path.join(dist, "articles/saved/index.html"), "utf8");
assert.match(savedCards, /data-home-catalog="saved"/);
assert.doesNotMatch(savedCards, /data-shelf-search/);
const articleIndexHtml = fs.readFileSync(path.join(dist, "articles/index.html"), "utf8");
assert.deepEqual(primaryLinks(articleIndexHtml), [...expectedPrimaryLinks, ...expectedPrimaryLinks], "The article catalog also uses the shared visible navigation");
assert.ok(articleIndexHtml.includes('class="ol-container ol-home-workspace"'), "Story card uses the page container");
const articleNav = articleIndexHtml.match(/<nav class="ol-home-menu"[\s\S]*?<\/nav>/)?.[0] ?? "";
assert.deepEqual([...articleNav.matchAll(/href="([^"]+)"/g)].map(([, href]) => href),
  ["/articles/", "/series/", "/topics/", "/tags/", "/articles/saved/"]);
assert.ok(articleNav.includes(`<span>${SERIES_LABELS.article}</span>`));
const articleSeriesIndex = fs.readFileSync(path.join(dist, "series/index.html"), "utf8");
assert.equal(articleSeriesIndex.match(/<h1>([^<]*)<\/h1>/)?.[1].trim(), SERIES_LABELS.article);
assert.ok(articleSeriesIndex.includes('id="ol-home-categories-title">이야기 묶음</h2>'));
assert.match(articleSeriesIndex, /class="ol-blog-series-grid ol-home-series-grid"[^>]*>[\s\S]*?<\/div>\s*<script>[^<]*previousElementSibling[^<]*data-home-series-card/,
  "Article series shuffle runs outside the grid and preserves its positional layout");
const topicsIndex = fs.readFileSync(path.join(dist, "topics/index.html"), "utf8");
assert.match(topicsIndex, /data-home-catalog-title="모든 주제"/);
for (const indexHtml of [articleIndexHtml, topicsIndex]) {
  assert.match(indexHtml, /<script>[^<]*data-home-random-widths[^<]*home-catalog-updated/,
    "Article and topic lists share visit-level row widths that update with the visible results");
}
const articleCatalog = articleIndexHtml.match(/<section class="ol-story-collection"[\s\S]*?<\/section>/)?.[0] ?? "";
const articleCards = [...articleCatalog.matchAll(/<article\b[^>]*data-story-card="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
assert.deepEqual(articleCards.map(([, id]) => id).sort(), articleIds, "One card per public article");
const htmlCards = readHomeHtmlCards(allArticles.map(({ article }) => article));
assert.ok(!fs.existsSync(path.join(dist, "article", "html")), "Standalone HTML sources stay in the vault");
const todayArticles = selectTodayArticles(publishedArticles.map(({ article }) => article), htmlCards);
const todayHtml = articleIndexHtml.match(/<section[^>]*aria-labelledby="ol-home-today-title"[\s\S]*?<\/section>/)?.[0] ?? "";
assert.doesNotMatch(todayHtml, /LATEST · 최근 이야기카드/);
assert.deepEqual([...todayHtml.matchAll(/data-home-today-story="([^"]+)"/g)].map(([, id]) => id), todayArticles.map(article => article.id));
if (todayArticles.length) {
  const hero = articleIndexHtml.match(/<div class="ol-home-intro ol-home-hero">([\s\S]*?)<\/div>\s*(?=<nav class="ol-home-menu")/)?.[1] ?? "";
  assert.match(hero, /class="ol-home-hero-intro"[\s\S]*?<\/div>\s*<section[^>]*aria-labelledby="ol-home-today-title"/,
    "Today is the second column of the hero, after the introduction");
  assert.ok(hero.includes(todayHtml), "Today remains within the hero above the card navigation");
}
assert.equal(todayHtml.includes('data-home-today-toggle'), todayArticles.length > 1, "Pause control appears only for multiple cards");
for (const direction of ['prev', 'next']) {
  assert.equal(new RegExp(`<button[^>]*data-home-today-${direction}[^>]*\\bdisabled\\b`).test(todayHtml), todayArticles.length > 0,
    "Navigation arrows are present and start disabled until there are multiple slides and the controller is ready");
}
assert.doesNotMatch(todayHtml, /data-story-bookmark|data-home-detail-open|ol-home-html-card-actions/);
for (const [index, article] of todayArticles.entries()) {
  assert.ok(todayHtml.includes(`href="/stories/${article.id}/"`), "Today links to the article reader");
  const card = htmlCards.get(article.id);
  if (!card) continue;
  assert.ok(todayHtml.includes(index === 0 ? card.slideHtml : card.deferredSlideHtml), "Today embeds the link-free card fragment");
  rule(".biwoom-card-frame .story-card", /grid-template-areas:/);
}
assert.match(articleIndexHtml.slice(articleIndexHtml.indexOf(articleNav) + articleNav.length),
  /^\s*<div class="ol-home-article-results">\s*<div class="ol-home-article-list">[\s\S]*?<div class="ol-home-detail-dock"[^>]*>\s*<dialog[^>]*data-home-detail-inline/,
  "The preview follows the list in the results below the navigation");
rule(".ol-home-detail[data-home-detail-inline]", /position:static/);
rule(".ol-home-article-results:has", /grid-template-columns:minmax\(0,1fr\) var\(--home-detail-width\)/);
rule(".ol-home-detail[data-home-detail-inline]", /grid-column:1\s*\/\s*-1[^{}]*position:static/);
rule(".ol-home-workspace", /padding-block:[^;{}]*var\(--home-detail-scroll-space,\s*0px\)/);
rule(".ol-home-detail:not([data-home-detail-inline])", /--home-detail-room:\s*75dvh[^{}]*position:fixed[^{}]*inset:auto 0 0[^{}]*height:var\(--home-detail-room\)/);
rule("body:has(.ol-home-detail[open]:not([data-home-detail-inline]))", /overflow:hidden/);
rule(".ol-home-reader :is(.ol-home-reader-heading h1,.ol-home-reader-heading p,.ol-home-reader-copy,.ol-home-reader-source)", /font-family:var\(--ol-font-serif\)/);
const recommendation = articleIndexHtml.match(/<section class="ol-home-recommended"[\s\S]*?<\/section>/)?.[0] ?? "";
const recommendedIds = readHomeArticleIndex().recommendedStories ?? [];
assert.deepEqual([...recommendation.matchAll(/data-story-card="([^"]+)"/g)].map(([, id]) => id),
  recommendedIds);
assert.deepEqual([...recommendation.matchAll(/data-home-html-card="([^"]+)"/g)].map(([, id]) => id),
  recommendedIds.filter(id => htmlCards.has(id)));
const readerDir = path.join(dist, "stories");
const articleReaders = walk(readerDir, { assets: true }).filter(file => path.basename(file) === "index.html");
assert.deepEqual(articleReaders.map(file => path.basename(path.dirname(file))).sort(), articleIds);
for (const [, id, card] of articleCards) {
  assert.ok(card.includes(`href="/stories/${id}/"`), `${id}: direct article link`);
  assert.ok(card.includes(`data-story-bookmark="${id}"`), `${id}: existing bookmark ID`);
  const reader = fs.readFileSync(path.join(readerDir, id, "index.html"), "utf8");
  assert.match(reader, /Noto\+Serif\+KR/, `${id}: story reader loads the reading font`);
  assert.ok(!hasClass(reader, "ol-home-menu"), `${id}: story reader navigation uses the return link`);
  const backLink = reader.match(/<a\b[^>]*class="[^"]*\bol-home-reader-back\b[^"]*"[^>]*>[\s\S]*?<\/a>/)?.[0];
  assert.ok(backLink?.includes('href="/articles/"') && backLink.includes("이야기 목록"), `${id}: labeled return link`);
  checkFontToolbar(reader, id);
  for (const feature of ["data-reader-font-trigger", "data-reader-copy-source", "data-home-reader-share"]) {
    assert.ok(reader.includes(feature), `${id}: missing ${feature}`);
  }
  assert.match(reader, /data-pagefind-meta="section\[content\]" content="ARTICLE"/);
  assert.ok(reader.includes(`data-pagefind-meta="sectionLabel[content]" content="${ARTICLE_LABEL}"`));
}
for (const series of readHomeSeries()) {
  const html = fs.readFileSync(path.join(dist, decodeURIComponent(series.path), "index.html"), "utf8");
  assert.ok(html.includes(` · ${SERIES_LABELS.article} — BIWOOM</title>`), `${series.path}: series title includes the collection`);
  assert.ok(html.includes(`← ${SERIES_LABELS.article} 목록</a>`), `${series.path}: named series index link`);
  checkSeriesOrderControls(html, series.path);
}
const generatedContent = path.join(dist, "generated/content");
const expectedArt = new Map(publishedArticles.filter(({ illustrationFile }) => illustrationFile)
  .map(({ article, illustrationFile }) => [article.illustration.file, illustrationFile]));
for (const card of htmlCards.values()) {
  for (const { source, file } of card.images) expectedArt.set(source, file);
}
const builtArt = ["illustration", "article-html"].flatMap(folder => walk(path.join(generatedContent, folder), { assets: true }));
assert.deepEqual(builtArt.map(file => path.relative(generatedContent, file).split(path.sep).join("/").normalize("NFC")).sort(),
  [...expectedArt.keys()].sort(), "Publish only illustrations referenced by public articles");
for (const [relative, source] of expectedArt) {
  assert.deepEqual(fs.readFileSync(path.join(generatedContent, relative)), Buffer.isBuffer(source) ? source : fs.readFileSync(source), relative);
}

const checkedThumbnails = new Set();
async function checkBlogThumbnails(html, route) {
  const rows = html.match(/<article\b[^>]*class="[^"]*\bol-blog-post-row\b[^"]*"[^>]*>[\s\S]*?<\/article>/g) ?? [];
  for (const [index, row] of rows.entries()) {
    const image = row.match(/<a\b[^>]*class="ol-blog-list-thumbnail"[^>]*>\s*(<img\b[^>]*>)/)?.[1];
    if (!image) continue;
    assert.match(image, new RegExp(`loading="${index === 0 ? "eager" : "lazy"}"`), route);
    const src = image.match(/\bsrc="([^"]+)"/)?.[1];
    if (!src?.startsWith("/generated/blog-thumbnails/")) continue;
    const srcset = image.match(/\bsrcset="([^"]+)"/)?.[1];
    if (srcset) assert.match(image, /sizes="\(max-width: 700px\) 92px, 152px"/, route);
    const variants = srcset?.split(", ") ?? [`${src} 160w`];
    assert.equal(variants[0], `${src} 160w`);
    if (srcset) assert.deepEqual(variants.map(variant => variant.split(" ")[1]), ["160w", "320w"]);
    for (const variant of variants) {
      const [url, width] = variant.split(" ");
      if (checkedThumbnails.has(url)) continue;
      assert.match(url, /^\/generated\/blog-thumbnails\/[a-f0-9]+-v\d+-(160|320)\.webp$/);
      const image = await sharp(path.join(dist, url)).metadata();
      assert.equal(image.format, "webp");
      assert.equal(image.width, Number.parseInt(width, 10));
      assert.equal(image.height, image.width * 3 / 4);
      checkedThumbnails.add(url);
    }
  }
}
await checkBlogThumbnails(blog, "/blog/");
for (const series of blogCatalog) {
  const html = fs.readFileSync(path.join(dist, series.url, "index.html"), "utf8");
  assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1, `${series.url}: one page title`);
  assert.ok(html.includes(` · ${SERIES_LABELS.blog} — BIWOOM</title>`), `${series.url}: series title includes the collection`);
  assert.ok(html.includes(`← ${SERIES_LABELS.blog} 목록</a>`), `${series.url}: named series index link`);
  checkSeriesOrderControls(html, series.url);
  const toc = html.match(/<ol class="ol-blog-series-toc">([\s\S]*?)<\/ol>/)?.[1] ?? "";
  assert.deepEqual([...toc.matchAll(/href="([^"]+)"/g)].map(m => m[1]), series.entries.map(e => sitePath(e.data.url)), `${series.url}: rendered reading order`);
  if (!series.count) {
    assert.ok(html.includes("새로운 이야기를 준비하고 있습니다."));
    assert.ok(!html.includes("처음부터 읽기"), "An empty series cannot have a dead reading link");
  }
  assert.ok(!feed.includes(`<link>${new URL(sitePath(series.url), SITE_URL).href}</link>`), "Series metadata is excluded from RSS");
  for (const category of series.categories) {
    const categoryHtml = fs.readFileSync(path.join(dist, category.url, "index.html"), "utf8");
    assert.equal((categoryHtml.match(/<h1(?:\s|>)/g) ?? []).length, 1);
    assert.ok(categoryHtml.includes(category.description));
    assert.ok(!feed.includes(`<link>${new URL(sitePath(category.url), SITE_URL).href}</link>`), "Category metadata is excluded from RSS");
    await checkBlogThumbnails(categoryHtml, category.url);
  }
  for (const post of series.entries) {
    const html = fs.readFileSync(path.join(dist, post.data.url, "index.html"), "utf8");
    assert.doesNotMatch(html, /class="ol-blog-reading-context"|class="ol-blog-sequence"|href="\/blog\/series\//);
  }
}
const thumbnailRoot = path.join(dist, "generated/blog-thumbnails");
assert.deepEqual(walk(thumbnailRoot, { assets: true }).map(file => path.basename(file)).sort(),
  [...checkedThumbnails].map(url => path.basename(url)).sort(), "Only thumbnails used by public BLOG lists are published");
console.log(`Verified ${checkedThumbnails.size} responsive BLOG thumbnail files.`);
console.log(`BLOG covers, ${blogCatalog.length} series, metadata pages, RSS exclusions and sequential reading verified.`);
const mediaImages = await syncMediaGallery();
const mediaHtml = fs.readFileSync(path.join(dist, "media/index.html"), "utf8");
classes(mediaHtml, ["ol-media-masonry", "ol-media-dialog"], "MEDIA");
assert.equal((mediaHtml.match(/data-media-item(?:\s|>|=)/g) ?? []).length, mediaImages.length);
const mediaDialog = mediaHtml.match(/<dialog[^>]*id="ol-media-dialog"[^>]*>/)?.[0];
assert.ok(mediaDialog && !/\sopen(?:\s|=|>)/.test(mediaDialog), "MEDIA dialog must start closed");
assert.match(mediaDialog, /aria-labelledby="ol-media-dialog-title"/);
const mediaInformation = mediaHtml.match(/<aside[^>]*data-media-information[^>]*>/)?.[0];
assert.ok(mediaInformation && /\shidden(?:\s|=|>)/.test(mediaInformation), "MEDIA information must start hidden");
const informationSources = [...mediaHtml.matchAll(/<template[^>]*data-media-info="([^"]*)"/g)].map(([, source]) => decode(source));
assert.deepEqual(informationSources.sort(), mediaImages.filter(item => item.informationHtml).map(item => item.source).sort());
for (const item of mediaImages) {
  assert.ok(mediaHtml.includes(item.previewUrl), `MEDIA: missing preview ${item.source}`);
  assert.ok(fs.existsSync(path.join(dist, item.previewUrl)), `MEDIA: unpublished preview ${item.source}`);
  assert.ok(fs.existsSync(path.join(dist, decodeURIComponent(item.url))), `MEDIA: unpublished original ${item.source}`);
}
const galleryCategories = [...mediaHtml.matchAll(/<button[^>]*data-media-filter="([^"]*)"[^>]*>/g)].map(([, value]) => decode(value));
assert.deepEqual(galleryCategories.slice().sort(), ["", ...getMediaCategories(mediaImages).map((category) => category.key)].sort(), "MEDIA category filters must match the first folder keys");
assert.deepEqual(fs.readdirSync(path.join(dist, "media")), ["index.html"], "MEDIA must not create detail pages");
for (const html of [homeHtml, mediaHtml]) {
  const footer = html.match(siteFooter)?.[0] ?? "";
  assert.doesNotMatch(footer, hiddenMenuLinks);
  assert.match(footer, /<a href="\/text\/">불교문헌<\/a>\s*<a href="\/translation\/">역경안내<\/a>/);
  assert.equal(footer.match(/href="\/translation\/"/g)?.length, 1);
  const header = html.match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? "";
  assert.ok(!header.includes(`href="${sitePath("/media/")}"`), "MEDIA must stay out of main menu");
  const sheet = html.match(/<nav[^>]*id="ol-mobile-sheet"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";
  assert.ok(sheet.includes('id="ol-mobile-sheet-close"'), "Mobile menu can be closed");
  assert.ok(header.includes('aria-controls="ol-mobile-overlay"'), "Header opens the mobile menu");
  assert.equal((html.match(/data-search-close(?:\s|>|=)/g) ?? []).length, 1, "Search has one touch close control");
  assert.ok(!sheet.includes(`href="${sitePath("/media/")}"`), "MEDIA must stay out of mobile main menu");
}
rule(".ol-media-masonry", /(?:column-count|columns):3/);
rule(".ol-media-card[hidden]", /display:none/);
rule(".ol-media-dialog:not([open])", /display:none/);
console.log(
  `UI markup/CSS regression checks passed for ${count} documents, ${articleIds.length} articles, and BLOG index (not a browser interaction test).`,
);

// Auxiliary ebook navigation and generated package controls must agree with source packages.
const { getEbookLibrary } = await import("./lib/ebooks.mjs");
const { books: ebooks, categories: ebookCategories } = getEbookLibrary();
const ebookHtml = fs.readFileSync(path.join(dist, "ebook/index.html"), "utf8");
const ebookCategoryControls = ebookHtml.match(/<div[^>]*aria-label="전자책 카테고리"[\s\S]*?<\/div>/)?.[0];
assert.ok(ebookCategoryControls);
assert.equal([...ebookCategoryControls.matchAll(/data-ebook-category-filter=/g)].length, ebookCategories.length + 1);
assert.ok(ebookHtml.indexOf('aria-label="전자책 카테고리"') < ebookHtml.indexOf('class="ol-ebook-grid"'));
for (const category of ebookCategories) assert.ok(ebookCategoryControls.includes(`data-ebook-category-filter="${category.key}"`));
for (const book of ebooks) assert.ok(ebookHtml.includes(`data-ebook-category="${book.categoryKey}"`));
assert.equal([...ebookHtml.matchAll(/data-ebook-item(?=[\s>])/g)].length, ebooks.length);
assert.equal([...ebookHtml.matchAll(/download="/g)].length, ebooks.reduce((count, book) => count + book.downloads.length, 0));
assert.ok(ebookHtml.includes('id="ebook-dialog"'));
assert.ok(ebookHtml.includes('CC0'));
const ebookFooter = ebookHtml.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? "";
assert.doesNotMatch(ebookFooter, hiddenMenuLinks);
assert.ok(!ebookHtml.split("</header>")[0].includes('>EBOOK<'));
assert.ok(fs.readFileSync(path.join(dist, "sitemap-0.xml"), "utf8").includes('/ebook/'));
console.log(`EBOOK controls and footer navigation verified for ${ebooks.length} books.`);
