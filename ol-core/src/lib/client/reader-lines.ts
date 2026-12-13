import { colors, items, save, watch, type Color, type Line, type Source } from './shelf';

const blocks = 'p,li,h1,h2,h3,h4,h5,h6,td,th,figcaption,blockquote,pre,dt,dd,[data-reader-original]';
const skip = 'sup,button,script,style,.reading-address,.reading-study,small[data-pagefind-ignore],.footnotes';

// Count text, not markup. Footnote labels are different between editions.
function parts(block: HTMLElement) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let text = '';
  const nodes: { node: Text; start: number }[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.parentElement!.closest(skip)) continue;
    nodes.push({node,start:text.length});
    text += node.data;
  }
  return {text,nodes};
}
function readSelection(range: Range, block: HTMLElement) {
  const {text,nodes} = parts(block);
  let from = text.length, to = 0;
  for (const {node,start} of nodes) {
    if (!range.intersectsNode(node)) continue;
    from = Math.min(from,start + (node === range.startContainer ? range.startOffset : 0));
    to = Math.max(to,start + (node === range.endContainer ? range.endOffset : node.length));
  }
  const raw = text.slice(from,to);
  return {quote:raw.trim(),start:from + raw.length - raw.trimStart().length};
}
function paint(block: HTMLElement, line: Line) {
  const {text,nodes} = parts(block);
  const end = line.start + line.quote.length;
  if (text.slice(line.start,end) !== line.quote) return;
  for (const {node,start} of nodes) {
    const a = Math.max(0,line.start-start), b = Math.min(node.length,end-start);
    if (a >= b) continue;
    const mark = document.createElement('mark');
    mark.dataset.underline = line.id;
    mark.style.setProperty('--line-color',colors[line.color][1]);
    mark.title = colors[line.color][0] + ' 밑줄 · 색 변경 또는 삭제';
    const part = node.splitText(a);
    if (part.length > b-a) part.splitText(b-a);
    part.replaceWith(mark);
    mark.append(part);
  }
}

export function initLines(doc: Source) {
  const prose = document.querySelector<HTMLElement>('.ol-text-document .ol-story-chapter.active > .ol-prose');
  if (!prose) return;
  const bar = document.querySelector<HTMLElement>('[data-line-picker]')!;
  const feedback = document.querySelector<HTMLElement>('[data-line-feedback]')!;
  document.body.append(bar,feedback);
  const remove = bar.querySelector<HTMLButtonElement>('[data-remove-line]')!;
  const byBlock = new Map<string,HTMLElement>();
  const byId = new Map<HTMLElement,string>();
  prose.querySelectorAll<HTMLElement>(blocks).forEach((block,i) => {
    const key = block.id ? 'id:' + block.id : 'block:' + i;
    byBlock.set(key,block);
    byId.set(block,key);
  });
  let active: Line | undefined;
  let lines: Line[] = [];
  let timer = 0;
  const hint = (message: string) => {
    feedback.textContent = message;
    clearTimeout(timer);
    timer = window.setTimeout(()=>feedback.textContent='',3500);
  };
  function hide() {
    active = undefined;
    bar.hidden = true;
  }
  function display(line: Line, rect: DOMRect) {
    active = line;
    const editing = lines.some(i=>i.id===line.id);
    remove.hidden = !editing;
    bar.querySelectorAll<HTMLButtonElement>('[data-paint]').forEach(b=>{
      b.setAttribute('aria-pressed',String(editing && b.dataset.paint === line.color));
    });
    bar.hidden = false;
    const x = (rect.left + rect.right - bar.offsetWidth)/2;
    const y = rect.top > bar.offsetHeight + 75 ? rect.top - bar.offsetHeight - 14 : rect.bottom + 16;
    bar.style.left = Math.max(6,Math.min(x,innerWidth-bar.offsetWidth-6)) + 'px';
    // Keep the touch palette away from the system text-selection menu.
    bar.style.top = matchMedia('(pointer: coarse)').matches
      ? (rect.bottom < innerHeight - bar.offsetHeight - 64 ? 'auto' : 'max(10px, env(safe-area-inset-top))')
      : Math.max(8,Math.min(y,innerHeight-bar.offsetHeight-8)) + 'px';
    bar.style.bottom = bar.style.top === 'auto' ? 'max(18px, env(safe-area-inset-bottom))' : 'auto';
  }
  function selected() {
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (!prose!.contains(range.commonAncestorContainer)) return;
    const parent = (node: Node) => (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>(blocks);
    const block = parent(range.startContainer);
    const end = parent(range.endContainer);
    hide();
    if (!block || !byId.has(block) || (end !== block && !(range.endOffset === 0 && block.nextElementSibling === end))) {
      hint('한 문단 안에서 밑줄을 그을 문장을 선택해 주세요.');
      return;
    }
    const {quote,start} = readSelection(range,block);
    if (!quote) return;
    const key = byId.get(block)!;
    const target = block.closest<HTMLElement>('[data-version]');
    const edition = target?.dataset.version || doc.edition;
    const old = lines.find(l=>l.block===key && l.edition===edition && l.start < start+quote.length && start < l.start+l.quote.length);
    if (old && (old.start!==start || old.quote!==quote)) {
      hint('기존 밑줄과 겹칩니다. 밑줄을 눌러 색을 바꾸거나 삭제할 수 있습니다.');
      return;
    }
    const line: Line = old ?? {...doc, edition, href:target?.dataset.cite || doc.href,
      kind:'line', id:crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-'), time:Date.now(), color:'yellow', start, quote, block:key,
      source:!!block.closest('.reading-source,[data-reader-original]'),
      passage:block.closest('[data-segment]')?.id || block.id || undefined};
    display(line,range.getBoundingClientRect());
  }
  let debounce = 0;
  document.addEventListener('selectionchange',()=>{
    clearTimeout(debounce);
    if (window.getSelection()?.isCollapsed) return;
    debounce = window.setTimeout(selected,150);
  });
  document.addEventListener('pointerdown',e=>{
    if (!bar.contains(e.target as Node)) { clearTimeout(debounce); hide(); }
  });
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape') { clearTimeout(debounce); hide(); }
  });
  bar.addEventListener('pointerdown', e=>e.preventDefault());
  bar.addEventListener('click',e=>{
    const button = (e.target as Element).closest('button');
    if (!active || !button) return;
    const color = button.dataset.paint as Color;
    if (color || button===remove) {
      if (!save(color ? {...active,color} : active, button===remove)) return;
      hint(color ? colors[color][0] + ' 밑줄을 보관함에 저장했습니다.' : '밑줄을 삭제했습니다.');
    }
    hide();
    window.getSelection()?.removeAllRanges();
  });
  prose.addEventListener('click', e=>{
    const mark = (e.target as Element).closest<HTMLElement>('mark[data-underline]');
    const line = mark && lines.find(l=>l.id===mark.dataset.underline);
    if (line && window.getSelection()?.isCollapsed) {
      e.preventDefault();
      display(line,mark.getBoundingClientRect());
    }
  });
  watch(()=>{
    try { lines = items().filter((l): l is Line=>l.kind==='line' && l.itemId===doc.itemId); }
    catch { return; }
    prose.querySelectorAll('mark[data-underline]').forEach(mark=>{
      const parent = mark.parentNode!;
      mark.replaceWith(...mark.childNodes);
      parent.normalize();
    });
    for (const line of lines) {
      const block = byBlock.get(line.block);
      if (block && (block.closest<HTMLElement>('[data-version]')?.dataset.version || doc.edition) === line.edition)
        paint(block,line);
    }
  });
  const requested = new URLSearchParams(location.search).get('underline');
  if (requested) requestAnimationFrame(()=>{
    const mark = [...prose.querySelectorAll<HTMLElement>('mark[data-underline]')].find(m=>m.dataset.underline===requested);
    if (!mark) return hint('밑줄 위치를 찾지 못했습니다. 보관함에서 저장한 문장을 확인해 주세요.');
    mark.closest('details')?.setAttribute('open','');
    mark.scrollIntoView({block:'center'});
    mark.classList.add('found-line');
  });
}
