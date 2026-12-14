import { SITE_URL } from '../site-config';
import {
  colors, destination, excerptFilename, excerptType, items, markdown, save, watch,
  type CitationIndex, type Line, type Saved, uniqueExcerpts,
} from './shelf';

const sections = {
  work: ['01 / WORKS', '문헌 북마크', '북마크한 문헌이 없습니다.', '문헌정보에서 제목 아래의 ‘북마크’를 누르면 이곳에서 목차를 다시 열 수 있습니다.'],
  document: ['02 / DOCUMENTS', '문서 북마크', '북마크한 문서가 없습니다.', '리더기에서 ‘북마크’를 누르면 지금 읽는 문서와 판본을 다시 열 수 있습니다.'],
  line: ['03 / EXCERPTS', '발췌 구절', '발췌한 구절이 없습니다.', '리더기 본문에서 문장을 선택하고 색을 고르세요. 표시한 구절을 발췌록으로 내려받을 수 있습니다.'],
};
type Kind = Saved['kind'];

function row(item: Saved, index: number, afterRemove: () => void) {
  const li = document.createElement('li');
  const number = document.createElement('span');
  number.className = 'shelf-number';
  number.textContent = String(index+1).padStart(2,'0');
  const body = document.createElement('div');
  const meta = document.createElement('p');
  meta.className = 'meta';
  const date = new Date(item.time).toLocaleDateString('ko-KR');
  const fields = [item.work, item.edition];
  if (item.kind === 'line') fields.push(excerptType(item),item.passage,colors[item.color][0]);
  fields.push(date);
  meta.textContent = fields.filter(Boolean).join(' · ');
  const link = document.createElement('a');
  link.href = item.kind === 'line' ? destination(item) : item.href;
  link.textContent = item.title + ' ↗';
  body.append(meta,link);
  if (item.kind === 'line') {
    const quote = document.createElement('blockquote');
    quote.textContent = item.quote;
    quote.style.borderColor = colors[item.color][1];
    body.append(quote);
  }
  const remove = document.createElement('button');
  const action = item.kind === 'line' ? '발췌 삭제' : '북마크 해제';
  remove.type = 'button';
  remove.textContent = action;
  remove.setAttribute('aria-label', item.title + ' ' + action);
  remove.addEventListener('click', () => {
    const message = item.kind === 'line' ? '발췌 구절과 본문의 색 표시를 삭제할까요?' : '이 북마크를 해제할까요?';
    if (confirm(message) && save(item,true)) afterRemove();
  });
  li.append(number,body,remove);
  return li;
}

export function initShelf() {
  const shelf = document.querySelector<HTMLElement>('[data-shelf]')!;
  const tabs = [...shelf.querySelectorAll<HTMLButtonElement>('[data-kind]')];
  const filters = [...shelf.querySelectorAll<HTMLButtonElement>('[data-color]')];
  const download = shelf.querySelector<HTMLButtonElement>('[data-export]')!;
  const search = shelf.querySelector<HTMLInputElement>('[data-shelf-search]')!;
  const sort = shelf.querySelector<HTMLButtonElement>('[data-sort-shelf]')!;
  const status = shelf.querySelector<HTMLElement>('[data-shelf-summary]')!;
  const results = shelf.querySelector<HTMLElement>('.shelf-results')!;
  const empty = shelf.querySelector<HTMLElement>('.shelf-empty')!;
  const clear = empty.querySelector<HTMLButtonElement>('[data-clear]')!;
  let tab: Kind | undefined;
  let color = '', oldest = false, blocked = false;
  let all: Saved[] = [], lines: Line[] = [];
  const normalize = (s: string) => s.normalize('NFC').toLowerCase().trim();

  function render() {
    const kind = tab ?? 'work';
    const [label,title,heading,tip] = sections[kind];
    shelf.querySelector<HTMLElement>('[data-section-label]')!.textContent = label;
    shelf.querySelector('h2#shelf-title')!.textContent = title;
    for (const b of tabs) {
      b.setAttribute('aria-pressed', String(b.dataset.kind === kind));
      b.querySelector('span')!.textContent = String(all.filter(i=>i.kind === b.dataset.kind).length);
    }
    for (const b of filters) b.setAttribute('aria-pressed',String(b.dataset.color === color));
    shelf.querySelector<HTMLElement>('[data-shelf-filters]')!.hidden = kind !== 'line';
    const query = normalize(search.value);
    const list = all.filter(item => {
      if (item.kind !== kind) return false;
      if (item.kind === 'line' && color && item.color !== color) return false;
      const fields = [item.title, item.work, item.edition];
      if (item.kind === 'line') fields.push(item.quote,item.passage,excerptType(item));
      return !query || normalize(fields.join(' ')).includes(query);
    });
    if (oldest) list.reverse();
    sort.textContent = oldest ? '오래된순 ↑' : '최근순 ↓';
    lines = uniqueExcerpts(list.filter((i): i is Line => i.kind === 'line'));
    download.disabled = !lines.length;
    download.textContent = '발췌록 내려받기 · ' + lines.length + '건 (.md)';
    results.replaceChildren(...list.map((item,i) => row(item,i,()=>{
      const next = results.children[Math.min(i,results.children.length-1)]?.querySelector('a');
      (next ?? tabs.find(b=>b.dataset.kind === kind))?.focus();
    })));
    empty.hidden = list.length > 0;
    const filtered = !!query || (kind === 'line' && !!color);
    status.textContent = list.length ? (filtered ? '검색 결과 ' : '전체 ') + list.length + '건' : '';
    empty.querySelector('h3')!.textContent = blocked ? '보관함을 열 수 없습니다.' : filtered ? '조건에 맞는 자료가 없습니다.' : heading;
    empty.querySelector('p')!.textContent = blocked ? '브라우저에서 사이트 데이터 저장을 허용해 주세요.' :
      filtered ? '검색어나 색상 조건을 바꿔 보세요.' : tip;
    empty.querySelector('a')!.hidden = filtered || blocked;
    clear.hidden = !filtered || blocked;
  }
  tabs.forEach(b=>b.addEventListener('click',()=>{
    if (tab === b.dataset.kind) return;
    tab = b.dataset.kind as Kind;
    search.value = '';
    render();
  }));
  filters.forEach(b=>b.addEventListener('click',()=>{ color = b.dataset.color!; render(); }));
  sort.addEventListener('click',()=>{ oldest = !oldest; render(); });
  search.addEventListener('input',render);
  clear.addEventListener('click',()=>{ search.value = color = ''; render(); search.focus(); });
  download.addEventListener('click',()=>{
    if (!lines.length) return;
    const link = document.createElement('a');
    const now = new Date();
    const citations: CitationIndex = JSON.parse(download.dataset.citations ?? '{}');
    link.download = excerptFilename(lines,now);
    link.href = URL.createObjectURL(new Blob([markdown(lines,SITE_URL,now,citations)],{type:'text/markdown;charset=utf-8'}));
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  watch(()=>{
    try { all = items(); blocked = false; } catch { all = []; blocked = true; }
    tab ??= all[0]?.kind ?? 'work';
    render();
  });
}
