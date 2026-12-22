import { catalogRows, catalogSummary } from "./library-series";
import { getCollection } from "astro:content";
import { getLibrary, getWorkEditions, stageCounts } from "./library";
import { url } from "./url";

export async function getArchivePageLinks() {
  const pages = await getCollection("pages", entry => entry.data.published);
  const links = new Map(pages.map(({data}) => [data.source, url(data.url)]));
  return {
    brand: links.get("pages/brand.md"),
    support: links.get("pages/support.md"),
    contact: links.get("pages/contact.md"),
    cc0: links.get("pages/cc0.md"),
  };
}
export type ArchivePageLinks = Awaited<ReturnType<typeof getArchivePageLinks>>;

export const publicationDay = new Intl.DateTimeFormat("en-CA", {
  dateStyle: "short", timeZone: "Asia/Seoul",
});

export async function getArchiveWorks() {
  const text = await getLibrary("text");
  const rows = catalogRows(text);
  const totals = catalogSummary(rows.filter(row => row.entries.some(e => e.collection !== "materials" && e.data.kind === "document")));
  const counts = { text: 0, works: totals.works, series: totals.series };
  const publishedStages = new Set<string>();
  let hasPilot = false;
  let hasCollectionPilot = false;
  const works = rows.flatMap(work => {
    const documents = work.entries.filter(entry => entry.collection !== "materials" && entry.data.kind === "document");
    const latest = documents.reduce<typeof documents[number] | undefined>((newest, entry) =>
      !newest || entry.data.date > newest.data.date ? entry : newest, undefined);
    if (!latest) return [];
    counts.text += documents.length;
    const { publication, units, hasPilot: includesPilot } = getWorkEditions(work);
    hasPilot ||= includesPilot;
    // The historical review notice also covers editions now listed in the archive.
    hasCollectionPilot ||= units.some(unit => Object.values(unit.editionMeta).some(item => item.collectionPilot));
    const countsByStage=stageCounts(documents);
    for (const {code} of countsByStage) publishedStages.add(code);
    let updated = work.meta?.data.updated;
    for (const entry of documents) {
      const revision = entry.data.updated;
      if (revision && (!updated || revision > updated)) updated = revision;
    }
    return [{
      key: work.key, url: work.url, title: work.label, category: work.category,
      kind: work.rowKind === "front" ? "권두 자료" : work.rowKind === "related" ? "관련 자료" : work.literature ? "문학" : "경론",
      publication: publication ?? (countsByStage.map(e=>e.label+" "+e.count+"편").join(" · ") || undefined),
      count: documents.length, date: latest.data.date, updated,
      originalTitle: work.originalTitle, originalTitleLang: work.originalTitleLang,
      bibliography: work.bibliography, description: work.description,
    }];
  }).sort((a, b) => b.date.getTime() - a.date.getTime() || a.key.localeCompare(b.key, "ko"));
  return { works: works.slice(0, 9), counts, publishedStages, hasPilot, hasCollectionPilot };
}

export type ArchiveWork = Awaited<ReturnType<typeof getArchiveWorks>>["works"][number];

export async function getArchivePosts() {
  const posts = await getCollection("blog", entry => entry.data.published && entry.data.kind === "document");
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime()).slice(0, 3).map(({ data }) => {
    return {
      url: data.url, category: data.category, day: publicationDay.format(data.date),
      title: data.title,
      description: data.description,
    };
  });
}

export type ArchivePost = Awaited<ReturnType<typeof getArchivePosts>>[number];
