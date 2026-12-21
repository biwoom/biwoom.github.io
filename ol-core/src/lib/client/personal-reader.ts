// Keep original anchors and native footnote targets when switching views.
function group(prose: HTMLElement) {
  let current: HTMLElement | undefined;
  for (const node of Array.from(prose.childNodes)) {
    const anchor = node instanceof HTMLElement && (node.matches('a[id]') ? node :
      node.querySelector(':scope > a[id]:not([href])'));
    if (anchor && /^(SLX-|DXL-|cscd-|JGS-|unit-)/.test(anchor.id)) {
      current=document.createElement('section');
      current.className='aligned-passage';
      current.dataset.segment=anchor.id;
      // The same fragment must remain navigable even if its Korean column is hidden.
      current.id=anchor.id;
      anchor.removeAttribute('id');
      prose.insertBefore(current,node);
      current.append(document.createElement('div'));
    }
    if (current && !(anchor && !anchor.id && node instanceof HTMLElement && node.tagName==='P' &&
        node.childNodes.length===1 && !node.textContent?.trim())) current.firstElementChild!.append(node);
    else if (current) node.remove();
  }
  for (const row of prose.querySelectorAll<HTMLElement>('.aligned-passage')) {
    const target=row.firstElementChild!;
    target.className='paired-text';
    const original=target.querySelector<HTMLElement>('[data-reader-original]');
    if(original){
      original.classList.add('paired-source');
      row.prepend(original);
    }
  }
}
export function initPersonalReader(){
  const reader=document.querySelector<HTMLElement>('[data-personal-edition]');
  const prose=reader?.querySelector<HTMLElement>('.ol-story-chapter > .ol-prose');
  if(!reader || !prose) return;
  if(reader.dataset.personalPeer || prose.querySelector('[data-reader-original]')) group(prose);
  const roles=JSON.parse(reader.dataset.alignmentRoles || '{}');
  for (const row of prose.querySelectorAll<HTMLElement>('.aligned-passage')) {
    const role=roles[row.dataset.segment!];
    if (!role) continue;
    row.dataset.alignment=role;
    const source=row.querySelector<HTMLElement>('.paired-source');
    if(source) {
      const label=document.createElement('small');
      label.textContent=role==='metadata'?'표제·문서 정보':'원문 연결구';
      source.prepend(label);
    }
  }
  const peer=reader.dataset.personalPeer;
  if(!peer) return;
  let loading=false,loaded=false;
  const message=reader.querySelector<HTMLElement>('[data-personal-message]')!;
  const show=async()=>{
    if(loaded || loading || reader.dataset.mode!=='compare'||reader.dataset.pair!=='versions')return;
    loading=true;
    message.hidden=false;message.textContent='대조판을 불러오는 중입니다.';
    try {
      const addr=new URL(peer,location.href);
      if(addr.origin!==location.origin) throw Error('잘못된 주소');
      const response=await fetch(addr);
      if(!response.ok)throw Error();
      const doc=new DOMParser().parseFromString(await response.text(),'text/html');
      const other=doc.querySelector<HTMLElement>('[data-personal-edition] .ol-story-chapter > .ol-prose');
      if(!other)throw Error();
      group(other);
      const rows=Array.from(prose.querySelectorAll<HTMLElement>('[data-segment]'));
      const peers=Array.from(other.querySelectorAll<HTMLElement>('[data-segment]'));
      if(!rows.length || rows.length!==peers.length || rows.some((row,n)=>row.dataset.segment!==peers[n].dataset.segment))throw Error();
      const columns=peers.map(row=>{
        const col=row.querySelector<HTMLElement>('.paired-text')!;
        col.className='paired-peer';
        col.dataset.pagefindIgnore='';
        col.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
        col.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(link=>{
          link.href=addr.pathname+link.getAttribute('href');
          link.removeAttribute('data-footnote-ref');
          link.removeAttribute('aria-describedby');
        });
        return col;
      });
      rows.forEach((row,n)=>row.append(columns[n]));
      loaded=true; message.hidden=true;
    } catch {
      message.textContent='대조판을 불러오지 못했습니다. 판 선택에서 다른 판을 열어 주세요.';
    } finally { loading=false; }
  };
  new MutationObserver(show).observe(reader,{attributes:true,attributeFilter:['data-mode','data-pair']});
  void show();
}
