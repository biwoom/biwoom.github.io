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
  for (let i=0; i<localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(prefix)) continue;
    const raw = localStorage.getItem(k);
    if (!raw) continue;
    try {
      const row = JSON.parse(raw);
      if (valid(row) && key(row) === k) rows.push(row);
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
export function destination(line: Line, local = true) {
  const url = new URL(line.href, location.origin);
  if (local) url.searchParams.set('underline',line.id);
  if (line.edition) {
    url.searchParams.set('view','read');
    url.searchParams.set('language',line.source ? 'both' : 'ko');
  }
  if (!line.edition && line.source) url.searchParams.set('view','study');
  if (line.passage) url.hash = line.passage;
  return url.href;
}
export function description(item: Saved) {
  return [item.work, item.edition, item.kind === 'line' && item.source && '원문',
    item.kind === 'line' && item.passage, new Date(item.time).toLocaleDateString('ko-KR')].filter(Boolean).join(' · ');
}
function escapeMarkdown(value: string) {
  return value.replace(/([\\\x60*_[\]<>#|~!&])/g, '\\$1');
}
export function markdown(lines: Line[]) {
  return '# 비움에서 밑줄 친 문장\n\n' + lines.map(line => [
    '## ' + escapeMarkdown(line.title),
    escapeMarkdown(description(line)) + ' · ' + colors[line.color][0],
    escapeMarkdown(line.quote).split(/\r?\n/).map(row => '> ' + row).join('\n'),
    '[본문 읽기](<' + destination(line,false) + '>)',
  ].join('\n\n')).join('\n\n---\n\n') + '\n';
}
