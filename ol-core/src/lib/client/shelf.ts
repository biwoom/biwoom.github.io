import { selectionCitation } from './reader-copy';

export const colors = {
  yellow: ['노랑', '#f5da87'],
  mint: ['민트', '#91dfc2'],
  sky: ['하늘', '#9dcffa'],
  pink: ['분홍', '#f5b1c0'],
  lilac: ['보라', '#c9b5f6'],
} as const;
export type Color = keyof typeof colors;
export const palette = Object.keys(colors) as Color[];
export interface Source {
  itemId: string;
  title: string;
  href: string;
  work?: string;
  edition?: string;
}
export type Bookmark = Source & { kind: 'work' | 'document'; time: number };
export type Line = Source & {
  kind: 'line'; time: number; id: string; color: Color;
  block: string; start: number; quote: string; source: boolean;
  passage?: string;
};
export type Saved = Bookmark | Line;
declare const __RESTORED_REVIEWS__: string[];
declare const __RESTORED_DRAFTS__: string[];
const restored = new Set(__RESTORED_REVIEWS__);
const restoredDrafts = new Set(__RESTORED_DRAFTS__);
const prefix = 'biwoom:shelf:v1:';
export function key(item: Saved) {
  return prefix + (item.kind === 'line' ? 'line:' + item.id :
    JSON.stringify([item.kind,item.itemId,item.edition || '']));
}
function valid(item: Saved) {
  if (!item || !['work','document','line'].includes(item.kind) ||
    ![item.title,item.itemId,item.href].every(s => typeof s === 'string' && s.length) ||
    ![item.work,item.edition].every(s => s === undefined || typeof s === 'string') ||
    !Number.isFinite(new Date(item.time).getTime()) || typeof item.time !== 'number' ||
    !/^\/text\/(read|library)\/[a-zA-Z0-9_/%-]+$/.test(item.href)) return false;
  return item.kind !== 'line' || (typeof item.id === 'string' && /^[\w-]+$/.test(item.id)
    && palette.includes(item.color) && typeof item.quote === 'string' && item.quote.trim().length > 0
    && typeof item.block === 'string' && typeof item.source === 'boolean'
    && (item.passage === undefined || typeof item.passage === 'string')
    && Number.isSafeInteger(item.start) && item.start >= 0);
}
export function items(): Saved[] {
  const rows: Saved[] = [];
  const keys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i));
  for (const k of keys) {
    if (!k?.startsWith(prefix)) continue;
    const raw = localStorage.getItem(k);
    if (!raw) continue;
    try {
      const row = JSON.parse(raw);
      if (!valid(row) || key(row)!==k) continue;
      // Keep the cited wording when an inherited edition changes its public label.
      const original = /^\/text\/read\/[a-f0-9]{14}\/$/.test(row.href);
      const former = (restored.has(row.itemId) && row.href.endsWith('/editions/C01/D1/p001/')) ||
        (restoredDrafts.has(row.itemId) && row.href.endsWith('/editions/C01/D2/p001/'));
      if (row.kind!=='work' && (original || former) &&
        (row.edition==='C01/D1/p001' || (row.edition==='C01/D2/p001' && row.itemId.startsWith('story-')))) {
        row.edition=restored.has(row.itemId) ? 'C01/D2/p001' : 'C01/D1/p001';
        row.href=row.href.split('editions/')[0]+'editions/'+row.edition+'/';
        const updatedKey=key(row);
        try {
          if (updatedKey!==k && localStorage.getItem(updatedKey)) continue;
          localStorage.setItem(updatedKey,JSON.stringify(row));
          if(updatedKey!==k) localStorage.removeItem(k);
        } catch { /* A read-only shelf still opens the original edition. */ }
      }
      rows.push(row);
    } catch { /* Leave unreadable records untouched. */ }
  }
  return rows.sort((a,b) => b.time-a.time);
}
export function save(item: Saved, remove = false) {
  try {
    if (!valid(item)) throw new Error('Invalid shelf entry');
    if (remove) localStorage.removeItem(key(item));
    else localStorage.setItem(key(item), JSON.stringify(item));
  } catch {
    alert('보관함을 변경하지 못했습니다. 이 브라우저의 사이트 데이터 허용 여부와 남은 용량을 확인해 주세요.');
    return false;
  }
  window.dispatchEvent(new Event('shelfchange'));
  return true;
}
export function watch(refresh: () => void) {
  window.addEventListener('shelfchange', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', e => {
    if (e.key === null || e.key.startsWith(prefix)) refresh();
  });
  refresh();
}
export function destination(line: Line, local = true, origin = location.origin) {
  const url = new URL(line.href, origin);
  if (local) url.searchParams.set('underline',line.id);
  if (line.edition) {
    url.searchParams.set('view','read');
    url.searchParams.set('language',line.source ? 'both' : 'ko');
  }
  if (!line.edition && line.source) url.searchParams.set('view','study');
  if (line.passage) url.hash = line.passage;
  return url.href;
}
export function excerptType(line: Line) {
  return line.source ? '원문' : line.edition ? '번역문' : '본문';
}
function escapeMarkdown(value: string) {
  return value.replace(/([\\\x60*_[\]<>#|~!&])/g, '\\$1');
}
function isoDay(date: Date) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
export function excerptFilename(lines: Line[], now = new Date()) {
  const work = lines[0]?.work;
  const collection = work && lines.every(line => line.work === work) ? work : '불교문헌';
  const safe = collection.normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1f]/g,'').trim().replace(/\s+/g,'_');
  return '비움_' + Array.from(safe || '불교문헌').slice(0,40).join('') + '_독서발췌록_' + isoDay(now) + '.md';
}

export type CitationIndex = Record<string, {
  edition: string;
  research: string;
  label: string;
  transcription: string;
  issued: string;
  addresses: Record<string,string>;
}>;

// Ignore duplicate saves of the same range, but keep parallel editions and repeated passages.
export function uniqueExcerpts(lines: Line[]) {
  const seen = new Set<string>();
  return lines.filter(line => {
    const identity = JSON.stringify([line.href, line.edition, line.source, line.passage, line.block, line.start, line.quote]);
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

function citationBlock(line: Line, origin: string, index: CitationIndex) {
  const entry = index[line.href];
  const edition = entry && entry.edition === line.edition ? entry : undefined;
  const link = new URL(line.href, origin);
  if (line.passage) link.hash = line.passage;
  const citation = selectionCitation({
    quote: line.quote,
    title: line.title,
    edition: line.edition,
    research: edition?.research,
    passage: line.passage,
    label: edition?.label,
    address: line.passage ? edition?.addresses[line.passage] : undefined,
    transcription: edition?.transcription,
    issued: edition?.issued,
    link,
  });
  // A quotation can itself contain a Markdown fence.
  const length = (citation.match(/`{3,}/g) ?? []).reduce((n,run)=>Math.max(n,run.length+1),3);
  const fence = '`'.repeat(length);
  return [fence + 'yaml', citation, fence].join('\n');
}

// Keep each edition separate. The displayed page URL may be a local preview.
export function markdown(excerpts: Line[], origin = location.origin, now = new Date(), citations: CitationIndex = {}) {
  const lines = uniqueExcerpts(excerpts);
  const works = new Map<string, Map<string, Line[]>>();
  for (const line of lines) {
    const work = line.work || '문헌명 미기록';
    if (!works.has(work)) works.set(work, new Map());
    const docs = works.get(work)!;
    if (!docs.has(line.href)) docs.set(line.href, []);
    docs.get(line.href)!.push(line);
  }
  const out = [
    '# 불교문헌 독서 발췌록',
    ['- 자료 제공처  비움(BIWOOM)', '- 작성일  ' + isoDay(now),
      '- 수록 범위  문헌 ' + works.size + '종 · 발췌 ' + lines.length + '건'].join('\n'),
    '발췌일은 구절을 저장한 날짜입니다. 인용할 때는 연결된 문서에서 판본과 문맥, 각주를 확인하세요.',
  ];
  let index = 0;
  for (const [work, docs] of works) {
    out.push('## 『' + escapeMarkdown(work) + '』');
    for (const group of docs.values()) {
      const doc = group[0];
      out.push('### 「' + escapeMarkdown(doc.title) + '」' + (doc.edition ? ' · ' + escapeMarkdown(doc.edition) : ''));
      for (const line of group) {
        out.push('#### 발췌 ' + String(++index).padStart(2,'0') + ' · ' + excerptType(line));
        out.push(citationBlock(line,origin,citations));
        out.push(['- 발췌일  ' + isoDay(new Date(line.time)), '- 분류 색상  ' + colors[line.color][0]].join('\n'));
      }
    }
  }
  return out.join('\n\n') + '\n';
}
