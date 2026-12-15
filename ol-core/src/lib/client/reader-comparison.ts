import type { ComparisonData } from '../translation';

// Use the fixed edition selected at build time. Never parse a data string as markup.
function element<K extends keyof HTMLElementTagNameMap>(tag:K, className='', text?:string) {
  const node=document.createElement(tag);
  if(className) node.className=className;
  if(text!==undefined) node.textContent=text;
  return node;
}

function renderPeer(data:ComparisonData,button:HTMLButtonElement) {
  const {key,notes,anchor}=data;
  const label=[button.dataset.code,button.dataset.peerStatus].filter(Boolean).join(' · ');
  const noteKey=(id:string)=>key.replaceAll('/','-')+'-'+id;
  const numbers=new Map(notes.map((note,i)=>[note.id,i+1]));
  const previous=new Map<string,string>();
  const targets=data.paragraphs.map(row=>{
    const target=element('div','reading-target');
    target.lang='ko';
    Object.assign(target.dataset,{other:key,version:key,cite:button.dataset.peerCite,
      versionDate:data.date,research:button.dataset.peerResearch,pagefindIgnore:'',loadedPeer:''});
    const title=element('small','',label+' · '+data.label);
    title.dataset.pagefindIgnore='';
    target.append(title);
    const block=anchor+'-'+row.id;
    const heading=row.role==='main' ? element('h2','edition-heading') : element('div','inline-title');
    heading.id=block+'-title';
    if(row.role==='main') {
      heading.dataset.headingSegment=row.id;
      heading.append(element('small','','편집 소제목'));
    }
    heading.append(row.title);
    target.append(heading);
    let line:HTMLParagraphElement|undefined;
    let first=true, run=0;
    row.parts.forEach((part,index)=>{
      if ('heading' in part) {
        const h=part.heading;
        const next=element(h.level===2?'h2':'h3','edition-heading additional',h.text);
        next.id=anchor+'-'+h.id;
        next.dataset.headingSegment=h.segment;
        target.append(next);
        line=undefined;
        run++;
        return;
      }
      if(!line) {
        line=element('p');
        line.id=first ? block : block+'-part-'+run;
        line.dataset.translationRun='';
        target.append(line);
        first=false;
      }
      if ('text' in part) {
        line.append(part.text);
        return;
      }
      const mark=element('sup');
      const id=noteKey(part.noteId);
      const link=element('a','',String(numbers.get(part.noteId)));
      link.id='ref-'+id+'-'+row.id+'-'+index;
      link.href='#fn-'+id;
      link.dataset.note=part.noteId;
      link.dataset.footnoteRef='';
      link.setAttribute('aria-label',label+' 각주 '+link.textContent);
      if(!previous.has(id)) previous.set(id,'#'+link.id);
      mark.append(link);
      line.append(mark);
    });
    return target;
  });

  const section=element('section','footnotes edition-notes');
  Object.assign(section.dataset,{footnotes:'',other:key,loadedPeer:''});
  section.append(element('strong','',label+' · '+data.label+' · 각주 '+notes.length+'개'));
  const list=element('ol');
  const originals=new Map(data.originalNotes.map(item=>[item.id,item]));
  for(const note of notes) {
    const item=element('li');
    const id=noteKey(note.id);
    const back=previous.get(id);
    if(!back) throw new Error('각주 위치 없음');
    item.id='fn-'+id;
    item.tabIndex=0;
    item.dataset.footnoteReturn=back;
    const entry=element('div','note-copy');
    entry.append(element('p','note-body',note.body));
    const original=originals.get(note.id);
    if(original) {
      const originalText=element('p','note-original',(original.anchor??'')+'　〔'+original.original+'〕');
      originalText.lang=data.language;
      entry.append(originalText);
    }
    const meta=element('div','note-meta');
    meta.append(element('small','',[label,note.kind,note.id].join(' · ')),
      element('small','',[note.source,note.responsibility,note.status].filter(Boolean).join(' · ')));
    entry.append(meta);
    item.append(entry);
    list.append(item);
  }
  section.append(notes.length ? list : element('p','','이 판에는 각주가 없습니다.'));
  return {targets,section};
}

export async function retrievePeer(button:HTMLButtonElement, signal:AbortSignal) {
  const url=new URL(button.dataset.pairFile!,location.href);
  const expected=url.pathname.match(/\/reader-data\/([0-9a-f]{64})\.json$/)?.[1];
  if (!expected || url.origin!==location.origin) throw new Error('대조판 주소');
  const response=await fetch(url,{signal,redirect:'error',mode:'same-origin'});
  if(!response.ok) throw new Error('대조판을 읽을 수 없습니다.');
  const bytes=await response.arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const actual=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  if(actual!==expected) throw new Error('대조판 무결성 검사');
  const data:ComparisonData=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(data.key!==button.dataset.against) throw new Error('대조판 번호');
  return data;
}

export function initReaderComparison() {
  const root=document.querySelector<HTMLElement>('[data-text-workspace]');
  const message=root?.querySelector<HTMLElement>('[data-peer-message]');
  if (!root || !message) return;
  const status=message.querySelector('span')!;
  const retry=message.querySelector('button')!;
  const fixed=message.querySelector('a')!;
  const sections=[...root.querySelectorAll<HTMLElement>('.reading-translation [data-segment]')];
  const notes=root.querySelector('.ol-reader-footnotes-content');
  let inFlight:AbortController|undefined;
  let selected:HTMLButtonElement|undefined;

  const load=async (button?:HTMLButtonElement, position?:()=>HTMLElement|undefined)=>{
    if(selected===button) return;
    selected=button;
    inFlight?.abort();
    message.hidden=true;
    if(!button) return;
    if(root.querySelector<HTMLElement>('[data-loaded-peer]')?.dataset.other===button.dataset.against) return;
    const request=new AbortController();
    inFlight=request;
    message.hidden=false;
    status.textContent='대조판을 불러오는 중입니다.';
    retry.hidden=true;
    fixed.hidden=true;
    try {
      const data=await retrievePeer(button,request.signal);
      if(request.signal.aborted) return;
      if(sections.length!==data.paragraphs.length || data.paragraphs.some((p,i)=>
          p.id!==sections[i].id || p.role!==sections[i].dataset.segment) || data.notes.length && !notes)
        throw new Error('대조판 구절과 각주 일치 확인');
      const content=renderPeer(data,button);
      const current=position?.();
      const top=current?.getBoundingClientRect().top;
      root.querySelectorAll('[data-loaded-peer]').forEach(node=>node.remove());
      for(const [i,target] of content.targets.entries()) sections[i].querySelector('.reading-columns')!.append(target);
      notes?.append(content.section);
      message.hidden=true;
      if(current && top!==undefined) window.scrollBy(0,current.getBoundingClientRect().top-top);
      root.dispatchEvent(new Event('reader:comparison-ready'));
      const requested=document.getElementById(location.hash.slice(1));
      if(requested?.closest('.reading-target[data-loaded-peer]')) requested.scrollIntoView({block:'center'});
    } catch {
      if(request.signal.aborted) return;
      status.textContent='대조판을 불러오지 못했습니다. 현재 본문은 그대로 읽을 수 있습니다.';
      fixed.href=button.dataset.peerCite!;
      fixed.hidden=false;
      retry.hidden=false;
      retry.onclick=()=>{
        selected=undefined;
        root.querySelector<HTMLElement>('[data-peer-choice] summary')?.focus({preventScroll:true});
        void load(button,position);
      };
    }
  };
  return load;
}
