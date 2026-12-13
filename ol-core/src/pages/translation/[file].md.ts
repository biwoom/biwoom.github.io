import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { researchGuides } from "../../lib/research-guide";
import { SITE_URL } from "../../lib/site-config";

// Resolve only published guide entries and keep links usable outside the site.
export async function getStaticPaths() {
  const pages = await getCollection("pages", ({ data }) => data.published);
  return researchGuides.flatMap(({ source, file }) => {
    const entry = pages.find(({ data }) => data.source === source);
    if (!entry?.body) return [];
    return [{ params: { file }, props: { body: entry.body } }];
  });
}

export const GET: APIRoute = ({ props }) =>
  new Response(props.body.replaceAll("](/", "](" + SITE_URL + "/"), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
