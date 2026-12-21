import { frontIdentity, jungtoWorkId } from "../../scripts/lib/library-works.mjs";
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

const prefaces = new Set(["01","02","03","04"].map(unit => frontIdentity(unit).id));
const contents = frontIdentity("05").id;
const frontId = "jungto-front-matter";
const frontLabel = "정토십요 서문 모음";
export const isCompilation = (work: Library) => work.meta?.id === jungtoWorkId;
export function frontRole(id: string) {
  return prefaces.has(id) ? "서문" : id === contents ? "총목" : undefined;
}
function declaredSeries(work: Library) {
  const ids = work.meta?.data?.seriesIds ?? [];
  for (const id of ids) {
    if (isCompilation(work) || !authorSeries.some(s => s.id === id))
      throw new Error("문헌 소개의 시리즈 ID를 확인하세요. " + work.label + " / " + id);
  }
  return ids;
}
export function memberships(item: Library | Row) {
  const work = 'host' in item ? item.host : item;
  if (!work.count) return [];
  if (isCompilation(work)) return [{ id: jungtoWorkId, label: work.label, url: work.url }];
  const declared = declaredSeries(work);
  return authorSeries.filter(series => series.members.includes(work.meta?.id ?? "") || declared.includes(series.id));
}

type Row = Library & { rowId: string; rowKind: "work" | "front" | "related"; host: Library; anchor?: string };
export function catalogRows(works: Library[]): Row[] {
  return works.flatMap((work): Row[] => {
    const base = { ...work, host: work };
    if (!isCompilation(work)) return [{ ...base, rowId: work.meta?.id ?? work.key, rowKind: "work" }];
    // FRONT also reserves 06–14 for the first work. Never treat a whole project as prefatory matter.
    const front: Entry[] = [], first: Entry[] = [];
    for (const entry of work.entries) {
      if (frontRole(entry.id)) front.push(entry);
      else if (entry.collection === "published" && entry.projectId === "jungto-front" && /^(0[6-9]|1[0-4])$/.test(entry.unit)) first.push(entry);
      else throw new Error("정토십요 수록 저술과 자료 역할을 등록하세요. " + entry.id);
    }
    const result: Row[] = [];
    const destination = (rowId: string) => {
      const anchor = "text-group-" + rowId;
      return { rowId, anchor, url: work.url + "#" + anchor };
    };
    if (first.length) {
      const hasBody = first.some(e => e.collection === "published" && /^(0[89]|1[0-3])$/.test(e.unit));
      result.push({ ...base, ...destination("jungto-w001"), rowKind: hasBody ? "work" : "related",
        label: "불설아미타경요해" + (hasBody ? "" : " 관련 자료"), originalTitle: undefined,
        description: "정토십요 제1요 · 공개 자료 " + first.length + "편", entries: first, count: first.length });
    }
    if (front.length) {
      const n = front.filter(e => prefaces.has(e.id)).length;
      result.push({ ...base, ...destination(frontId), rowKind: "front", label: frontLabel, originalTitle: undefined,
        description: [n && "서문 " + n + "편", front.length > n && "총목 1편"].filter(Boolean).join(" · "),
        entries: front, count: front.length });
    }
    return result;
  });
}

export function catalogSummary(rows: Row[]) {
  const works = rows.filter(row => row.rowKind === "work").length;
  const front = rows.filter(row => row.rowKind === "front").length;
  const related = rows.length - works - front;
  const documents = rows.reduce((n,row) => n + row.count, 0);
  const series = new Set(rows.flatMap(row => memberships(row).map(s => s.id))).size;
  const labels = [works && works+"종 문헌", front && "권두 자료 "+front+"묶음", related && "관련 자료 "+related+"묶음"];
  return { works, front, related, documents, series, label: [...labels, documents+"개 문서"].filter(Boolean).join(" · ") };
}

// Join only against the public library. Reuse each work across any number of author lists.
export function seriesDirectory(library: Library[]) {
  const byId = new Map(library.filter(w => w.count && w.meta).map(w => [w.meta!.id, w]));
  const host = byId.get(jungtoWorkId);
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
