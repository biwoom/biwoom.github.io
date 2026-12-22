// Fetch the published peer only on demand. Pair passages by the verified identifiers.
export function initPersonalReader(){
  const reader=document.querySelector<HTMLElement>('[data-personal-edition]');
  const peer=reader?.dataset.personalPeer;
  if(!reader || !peer) return;
  const rows=[...reader.querySelectorAll<HTMLElement>('.aligned-passage')];
  const message=reader.querySelector<HTMLElement>('[data-personal-message]')!;
  const drawer=reader.querySelector<HTMLElement>('.ol-reader-footnotes-content')!;
  let loading=false,loaded=false;
  const show=async()=>{
    const comparing=reader.dataset.mode==='compare' && reader.dataset.pair==='versions';
    if (!comparing) message.hidden=true;
    if(loaded || loading || !comparing)return;
    loading=true;
    message.hidden=false;message.textContent='대조판을 불러오는 중입니다.';
    try {
      const addr=new URL(peer,location.href);
      if(addr.origin!==location.origin) throw Error('잘못된 주소');
      const response=await fetch(addr);
      if(!response.ok)throw Error();
      const doc=new DOMParser().parseFromString(await response.text(),'text/html');
      const other=doc.querySelector<HTMLElement>('[data-personal-edition]');
      const key=other?.dataset.personalEdition;
      if(!other || !key || reader.querySelector('[data-against]')?.getAttribute('data-against')!==key) throw Error();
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
      if(peerIntro) intro!.append(peerIntro);
      rows.forEach((row,n)=>row.querySelector('.reading-columns')!.append(columns[n]));
      if(notes) drawer.append(notes);
      loaded=true; message.hidden=true;
      reader.dispatchEvent(new Event('reader:comparison-ready'));
    } catch {
      message.textContent='대조판을 불러오지 못했습니다. 판 선택에서 다른 판을 열어 주세요.';
    } finally { loading=false; }
  };
  new MutationObserver(show).observe(reader,{attributes:true,attributeFilter:['data-mode','data-pair']});
  void show();
}
