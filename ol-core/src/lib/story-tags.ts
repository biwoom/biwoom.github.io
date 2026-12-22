import { indexStoryTags } from "../../scripts/lib/story-tags.mjs";
import { getLibrary } from "./library";

export const storyTagTypeLabels = { person: "인물", place: "장소", topic: "주제" } as const;

export async function getStoryTagIndex() {
  const series = await getLibrary("text");
  // Multiple editions share one document ID, metadata record and canonical reader link.
  const byId = new Map(series.flatMap(work => work.entries
    .filter(entry => (entry.collection === "text" || entry.collection === "published") && entry.data.kind === "document")
    .map(entry => [entry.id, entry.data] as const)));
  const documents = [...byId.values()];
  const keys = new Set(documents.filter(doc => doc.storyTags.length).map(doc => doc.seriesKey));
  const works = series.filter(work => keys.has(work.key)).map(({label,url})=>({label,url}));
  return {tags: indexStoryTags(documents), works};
}

export async function getStoryTags() {
  return (await getStoryTagIndex()).tags;
}
