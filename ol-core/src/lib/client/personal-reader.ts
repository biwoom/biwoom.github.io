// Fetch the published peer only on demand. Pair passages by the verified identifiers.
export function initPersonalReader(){
  const reader=document.querySelector<HTMLElement>('[data-personal-edition]');
  const peer=reader?.dataset.personalPeer;
  if(!reader || !peer) return;
  const rows=[...reader.querySelectorAll<HTMLElement>('.aligned-passage')];
  const message=reader.querySelector<HTMLElement>('[data-personal-message]')!;
  const drawer=reader.querySelector<HTMLElement>('.ol-reader-footnotes-content')!;
  let selected:HTMLButtonElement|undefined;
  let pending:AbortController|undefined;
  return async (button?:HTMLButtonElement, position?:()=>HTMLElement|undefined)=>{
    if(selected===button) return;
    selected=button;
    pending?.abort();
    message.hidden=true;
    if(!button || reader.querySelector<HTMLElement>('[data-loaded-peer]')?.dataset.other===button.dataset.against) return;
    const request=new AbortController();
    pending=request;
    message.hidden=false;message.textContent='대조판을 불러오는 중입니다.';
    try {
      const addr=new URL(button.dataset.peerHref!,location.href);
      if(addr.origin!==location.origin) throw Error('잘못된 주소');
      const response=await fetch(addr,{signal:request.signal});
      if(!response.ok)throw Error();
      const doc=new DOMParser().parseFromString(await response.text(),'text/html');
      const other=doc.querySelector<HTMLElement>('[data-personal-edition]');
      const key=other?.dataset.personalEdition;
      if(request.signal.aborted) return;
      if(!other || !key || button.dataset.against!==key) throw Error();
      const peers=[...other.querySelectorAll<HTMLElement>('.aligned-passage')];
      if(!rows.length || rows.length!==peers.length || rows.some((row,n)=>row.id!==peers[n].id)) throw Error();
      const notes=other.querySelector<HTMLElement>('.ol-reader-footnotes-content [data-footnotes]');
      // The bibliography and scope can have their own footnote references.
      const intro=reader.querySelector<HTMLElement>('.edition-intro');
      const peerIntro=other.querySelector<HTMLElement>('.edition-intro .reading-target');
      if(!!intro!==!!peerIntro) throw Error();
      const columns=peers.map(row=>row.querySelector<HTMLElement>('.reading-target')!);
      // Keep references in the same drawer, with distinct IDs even for matching footnote names.
      const prefix='peer-'+key.replaceAll('/','-')+'-';
      const copies=[...columns];
      if(peerIntro) copies.push(peerIntro);
      if(notes) copies.push(notes);
      for(const copy of copies) {
        copy.dataset.other=key;
        copy.dataset.loadedPeer='';
        copy.dataset.pagefindIgnore='';
        for(const node of copy.querySelectorAll<HTMLElement>('[id]')) node.id=prefix+node.id;
        for(const node of copy.querySelectorAll('[aria-describedby]')) node.setAttribute('aria-describedby',prefix+'footnote-label');
        for(const link of copy.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')){
          const hash=link.getAttribute('href')!;
          link.setAttribute('href',link.hasAttribute('data-footnote-ref') ? '#'+prefix+hash.slice(1) : addr.pathname+hash);
        }
        for(const item of copy.querySelectorAll<HTMLElement>('[data-footnote-return]')){
          item.dataset.footnoteReturn='#'+prefix+item.dataset.footnoteReturn!.slice(1);
        }
      }
      const current=position?.();
      const top=current?.getBoundingClientRect().top;
      reader.querySelectorAll('[data-loaded-peer]').forEach(node=>node.remove());
      if(peerIntro) intro!.append(peerIntro);
      rows.forEach((row,n)=>row.querySelector('.reading-columns')!.append(columns[n]));
      if(notes) drawer.append(notes);
      message.hidden=true;
      if(current && top!==undefined) window.scrollBy(0,current.getBoundingClientRect().top-top);
      reader.dispatchEvent(new Event('reader:comparison-ready'));
      if (location.hash.startsWith('#'+prefix)) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'center'});
      }
    } catch {
      if(request.signal.aborted) return;
      selected=undefined;
      message.textContent='대조판을 불러오지 못했습니다. 대조판을 다시 선택해 주세요.';
    }
  };
}
