import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { researchGuideSource, researchGuideFile } from "../../lib/research-guide";
import { SITE_URL } from "../../lib/site-config";

// Export only this public guide. Keep its reader links usable outside the site.
export async function getStaticPaths() {
  const [entry] = await getCollection("pages", ({ data }) =>
    data.published && data.source === researchGuideSource);
  if (!entry?.body) return [];
  return [{
    params: { file: researchGuideFile },
    props: { body: entry.body },
  }];
}

export const GET: APIRoute = ({ props }) =>
  new Response(props.body.replaceAll("](/", "](" + SITE_URL + "/"), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
