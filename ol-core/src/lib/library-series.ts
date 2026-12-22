import { jungtoWorkId } from "../../scripts/lib/library-works.mjs";
import { defaultVersion } from "./personal-editions";
import type { Entry, Library } from "./library";

// Series membership is a catalogue relation. Reader order and publication IDs belong to the work.
export const seriesPath = "/text/series/";
export const authorSeries = [
  {
    id: "jizang", kind: "저자별 모음", label: "길장 저술", original: "吉藏",
    description: "길장이 지은 것으로 서지에 기록된 문헌을 모았습니다. 문헌별로 찬자 표기와 번역 범위를 확인할 수 있습니다.",
    members: ["text-2232d4ff6b88a8", "text-cf06bceeef0f8e"],
  },
  {
    id: "kosa", kind: "주석서 모음", label: "구사론", original: "俱舍論",
    description: "세친의 『아비달마구사론』을 야쇼미뜨라는 범어로, 침잠빼양은 티베트어로 풀이했습니다. 두 주석에서 같은 품을 찾아 각 논사가 어떤 질문을 던지는지 비교할 수 있습니다.",
    members: ["text-0284e68bb30588", "text-b0f2088e65c9ec"],
  },
].map(series => ({ ...series, url: seriesPath + series.id + "/" }));

export function validateSeries(definitions: typeof authorSeries, knownWorks?: Set<string>) {
  const ids = new Set<string>();
  for (const { id, members } of definitions) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || ids.has(id)) throw new Error("잘못된 문헌 시리즈 ID " + id);
    if (!members.length || members.includes(jungtoWorkId) || new Set(members).size !== members.length)
      throw new Error("시리즈 구성 문헌을 확인하세요. " + id);
    for (const member of members) {
      if (knownWorks && !knownWorks.has(member)) throw new Error("등록되지 않은 문헌 ID " + member);
    }
    ids.add(id);
  }
}

export const isCompilation = (work: Library) => work.meta?.id === jungtoWorkId;
export const jungtoSeries = {id:jungtoWorkId, label:"정토십요", url:"/text/library/f921223a9d8139/"};
export const jungto = (entry: Entry) => defaultVersion(entry.data.url)?.jungto;
export const sectionNames = [
  "제1요 · 불설아미타경요해", "제2요 · 참원과 행원", "제3요 · 관상과 수지", "제4요 · 정토십의론과 결사",
  "제5요 · 염불삼매보왕론", "제6요 · 정토혹문", "제7요 · 서재정토시", "제8요 · 보왕삼매염불직지",
  "제9요 · 생무생론과 정토법어", "제10요 · 서방합론", "제4책 부록 · 철오선사어록과 염불가타",
  "제5책 별책(부본) · 정토 논서와 시", "전책 분재 시문 · 아미타불백송",
];
// Short titles from the collected edition are search keys, not separate works.
const alternateTitles = new Map<string,string[]>([
  ["불설아미타경요해",["아미타경요해","요해"]],
  ["수지불설아미타경행원의",["아미타경행원의"]],
  ["염불삼매보왕론",["보왕론"]],
  ["보왕삼매염불직지",["염불직지"]],
  ["유계무진법사정토법어",["정토법어"]],
  ["철오선사어록",["철오어록"]],
  ["왕생론",["무량수경우바제사원생게","정토론"]],
  ["왕생론주",["무량수경우바제사원생게주","정토론주"]],
  ["연화세계시",["白雲","白云","蘿月","羅月"]],
]);
export const titleAliases = (label:string) => alternateTitles.get(label) ?? [];

export function editionBasis(entry:Entry) {
  const pos=jungto(entry);
  if (!pos) return "";
  if (pos.basis==="B") return "B · 합본";
  return pos.supplement ? "A · 성시본 추가 수록" : "A · 성시본";
}

// Only the overview combines entries. Each reader, search record and edition belongs to one work.
export function compilation(library: Library[]) {
  const host = library.find(isCompilation);
  if (!host) return;
  const members = library.filter(w=>!isCompilation(w) && w.entries.some(e=>jungto(e)));
  const entries = [...host.entries,...members.flatMap(w=>w.entries)].sort((a,b)=>jungto(a)!.order-jungto(b)!.order);
  const parts = sectionNames.map((label,i)=>({
    key:"jungto-"+(i+1),label,entries:entries.filter(e=>jungto(e)!.section===i+1)
  }));
  if(host.url!==jungtoSeries.url || members.length!==24 || entries.length!==391 ||
    entries.some((e,i)=>jungto(e)?.order!==i+1) || parts.flatMap(p=>p.entries).some((e,i)=>e!==entries[i]) ||
    parts.reduce((n,p)=>n+p.entries.length,0)!==entries.length) throw Error("정토십요 편차와 수록 범위 확인");
  return {...host, members, entries, parts, count:entries.length};
}
function declaredSeries(work: Library) {
  const ids = work.meta?.data?.seriesIds ?? [];
  for (const id of ids) {
    if (isCompilation(work) || !authorSeries.some(s => s.id === id))
      throw new Error("문헌 소개의 시리즈 ID를 확인하세요. " + work.label + " / " + id);
  }
  return ids;
}
export function memberships(work: Library) {
  if (!work.count) return [];
  if (isCompilation(work) || jungto(work.entries[0])) return [jungtoSeries];
  const declared = declaredSeries(work);
  return authorSeries.filter(series => series.members.includes(work.meta?.id ?? "") || declared.includes(series.id));
}

type Row = Library & { rowKind: "work" };
export function catalogRows(works: Library[]): Row[] {
  return works.filter(w=>!isCompilation(w)).map(work=>({...work, rowKind:"work"}));
}
export function catalogSummary(rows: Row[], scope: Library[]=rows) {
  const works = rows.length;
  const documents = new Set(scope.flatMap(w=>w.entries.map(e=>e.id))).size;
  const series = new Set(rows.flatMap(row => memberships(row).map(s => s.id))).size;
  return {works,documents,series,label:works+"종 문헌 · "+documents+"개 문서"};
}

// Join only against the public library. Reuse each work across any number of author lists.
export function seriesDirectory(library: Library[]) {
  const byId = new Map(library.filter(w => w.count && w.meta).map(w => [w.meta!.id, w]));
  const host = compilation(library);
  const additions = new Map<string, Library[]>();
  for (const work of byId.values()) {
    for (const id of declaredSeries(work)) {
      const rows = additions.get(id) ?? [];
      rows.push(work);
      additions.set(id, rows);
    }
  }
  const authors = authorSeries.flatMap(series => {
    const works = series.members.flatMap(id => byId.get(id) ?? []);
    for (const work of additions.get(series.id) ?? []) {
      if (!series.members.includes(work.meta!.id)) works.push(work);
    }
    return works.length ? [{...series, works}] : [];
  });
  return { host, authors };
}
export type AuthorSeries = ReturnType<typeof seriesDirectory>["authors"][number];
