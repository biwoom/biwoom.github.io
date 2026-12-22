import { versionsFor, defaultVersion } from "./personal-editions";
import { stageOf } from "../../scripts/lib/translation-v1/edition-label.mjs";
import { stageName } from "./translation-stages";
import { editionUrl, publishedEntries } from "./translation";
import { isLiterature, summarizeEditions } from "../../scripts/lib/library-works.mjs";
import { getCollection } from "astro:content";
import { categoryFolders, compareNames } from "../../scripts/lib/content.mjs";
export type Section = "text" | "story";
export type Entry = Awaited<ReturnType<typeof getDocuments>>[number];
export function materialLabel(entry: Entry) {
  return entry.data.part==='번역' ? '본문' : entry.data.part;
}

export function editionKeysFor(entry: Entry): string[] {
  return entry.collection==='published' ? entry.readerEditions : versionsFor(entry.data.url).map(row=>row.key);
}

export function primaryKey(entry: Entry): string | undefined {
  return entry.collection==='published' ? entry.latestEdition : defaultVersion(entry.data.url)?.key;
}

export function editionChoices(entry: Entry) {
  const latest=primaryKey(entry);
  return editionKeysFor(entry).map(key=>{
    const code=key.split('/')[1];
    const meta=entry.collection==='published' ? entry.editionMeta[key] : undefined;
    return {key,code,label:stageName(code,meta?.rule),href:editionUrl(entry.data.url,key),primary:key===latest,
      pilot:meta?.pilot ? '시범본' : meta?.collectionPilot ? '시범판' : undefined};
  });
}

export function stageCounts(entries: Entry[]) {
  const counts=new Map<string,number>();
  for (const entry of entries) {
    for (const key of editionKeysFor(entry)) {
      const code=stageOf(key);
      counts.set(code,(counts.get(code)??0)+1);
    }
  }
  return [...counts].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true}))
    .map(([code,count])=>({code,label:stageName(code),count}));
}

export async function getDocuments(section: Section) {
  const [documents, media] = await Promise.all([
    getCollection(section),
    getCollection("materials"),
  ]);
  return [
    ...documents,
    ...(section === "text" ? await publishedEntries(documents.filter(e => e.collection === "text")) : []),
    ...media.filter((e) => e.data.source.startsWith(section + "/")),
  ].filter((e) => e.data.published && e.data.kind !== "category");
}
export async function getLibrary(section: Section) {
  const entries = await getDocuments(section);
  const keys = [...new Set(entries.map((e) => e.data.seriesKey))];
  return keys
    .map((key) => {
      const items = entries.filter((e) => e.data.seriesKey === key);
      const meta = items.find((e) => e.collection !== "published" && e.data.kind === "series");
      const documents = items.filter((e) => e.data.kind !== "series");
      const first = meta ?? documents[0];
      const parts = [...new Set(documents.map((e) => e.data.partKey))]
        .sort(compareNames)
        .map((partKey) => ({
          key: partKey,
          label: documents.find((e) => e.data.partKey === partKey)!.data.part,
          entries: documents
            .filter((e) => e.data.partKey === partKey)
            .sort((a, b) =>
              a.collection === 'published' && b.collection === 'published' ? a.data.order-b.data.order :
              compareNames(
                a.data.source.split("/").at(-1),
                b.data.source.split("/").at(-1),
              ),
            ),
        }));
      return {
        key,
        literature: isLiterature(meta?.id,meta?.data.libraryKind),
        label: first.data.series,
        url: first.data.seriesUrl,
        category: first.data.category,
        categoryKey: key.split("/").slice(0, 2).join("/"),
        categoryOrder: first.data.categoryOrder,
        description: meta?.data.description ?? "",
        originalTitle: meta?.data.originalTitle,
        originalTitleLang: meta?.data.originalTitleLang,
        bibliography: meta?.data.bibliography,
        meta,
        parts,
        entries: parts.flatMap((p) => p.entries),
        count: documents.length,
        previousCount: documents.reduce((sum,entry)=>sum+(entry.collection==='published'?entry.archive.length:0),0),
      };
    })
    .sort(
      (a, b) =>
        a.categoryOrder - b.categoryOrder ||
        compareNames(a.key.split("/").at(-1), b.key.split("/").at(-1)),
    );
}
export function entryUrl(entry: { data: { url: string } }) {
  return entry.data.url;
}

export type Library = Awaited<ReturnType<typeof getLibrary>>[number];

// Only editions returned by the verified publication loader belong in a stage label.
export function getWorkEditions(work: Library) {
  const units = work.entries.filter(entry => entry.collection === 'published');
  const summary = summarizeEditions(units);
  // A work can contain historical and current editions at the same time.
  const editions = summary.editions.map(group => {
    const meta = units.flatMap(unit => unit.readerEditions
      .filter(key => key.split('/')[1] === group.code)
      .map(key => unit.editionMeta[key]));
    const rules = [...new Set(meta.map(item => item.rule))];
    return { ...group, rules, collectionPilot:meta.some(item=>item.collectionPilot), pilot: meta.every(item => item.pilot), hasPilot: meta.some(item => item.pilot) };
  });
  return { units, ...summary, editions, hasPilot: editions.some(item => item.hasPilot) };
}

export function getRecentLibraryDocuments(library: (Library & { rowKind?: string })[]) {
  const publicationDay = new Intl.DateTimeFormat("en-CA", {
    dateStyle: "short",
    timeZone: "Asia/Seoul",
  });
  const grouped = new Map(library.filter(work => work.rowKind === "front")
    .flatMap(work => work.entries.map(entry => [entry.id, work] as const)));
  const documents = library.flatMap((work) => work.entries)
    .filter((entry) => entry.collection !== "materials" && entry.data.kind === "document")
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
  const byDay = new Map<string, Map<string, typeof documents>>();
  for (const document of documents) {
    const day = publicationDay.format(document.data.date);
    const works = byDay.get(day) ?? new Map<string, typeof documents>();
    const groupKey = grouped.get(document.id)?.url ?? document.data.seriesKey;
    const entries = works.get(groupKey) ?? [];
    entries.push(document);
    works.set(groupKey, entries);
    byDay.set(day, works);
  }

  const recent: { document: (typeof documents)[number]; day: string; group?: Library }[] = [];
  for (const [day, works] of byDay) {
    // Take one document per work before returning to any work on the same day.
    for (let round = 0; round < 3; round++) {
      for (const entries of works.values()) {
        const document = entries[round];
        if (!document) continue;
        const group = grouped.get(document.id);
        if (group && round > 0) continue;
        recent.push({ document, day, group: group && entries.length > 1 ? group : undefined });
        if (recent.length === 3) return recent;
      }
    }
  }
  return recent;
}

export { categoryUrl } from "../../scripts/lib/content.mjs";
export function getCategories(section: Section, library: Library[]) {
  return categoryFolders(section).map((category) => {
    const series = library.filter((item) => item.categoryKey === category.key);
    return { ...category, series, count: series.reduce((sum, item) => sum + item.count, 0) };
  });
}
export type Category = ReturnType<typeof getCategories>[number];
