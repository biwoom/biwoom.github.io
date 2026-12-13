import { getCollection } from "astro:content";
import { getLibrary, getWorkEditions } from "./library";

export const publicationDay = new Intl.DateTimeFormat("en-CA", {
  dateStyle: "short", timeZone: "Asia/Seoul",
});

export async function getArchiveWorks() {
  const text = await getLibrary("text");
  const counts = { text: 0, works: 0 };
  const works = text.flatMap(work => {
    const documents = work.entries.filter(entry => entry.collection !== "materials" && entry.data.kind === "document");
    const latest = documents.reduce<typeof documents[number] | undefined>((newest, entry) =>
      !newest || entry.data.date > newest.data.date ? entry : newest, undefined);
    if (!latest) return [];
    counts.text += documents.length;
    counts.works++;
    const { units, codes, scope } = getWorkEditions(work);
    let updated = work.meta?.data.updated;
    for (const entry of documents) {
      const revision = entry.data.updated;
      if (revision && (!updated || revision > updated)) updated = revision;
    }
    return [{
      key: work.key, url: work.url, title: work.label, category: work.category,
      kind: work.literature ? "문학" : "경론",
      publication: units.length ? [scope, units.length+'편', codes.join('·'), '공개'].join(' ') : undefined,
      count: documents.length, date: latest.data.date, updated,
      originalTitle: work.originalTitle, originalTitleLang: work.originalTitleLang,
      bibliography: work.bibliography, description: work.description,
    }];
  }).sort((a, b) => b.date.getTime() - a.date.getTime() || a.key.localeCompare(b.key, "ko"));
  return { works: works.slice(0, 9), counts };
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
