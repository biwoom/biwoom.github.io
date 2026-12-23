import { parseFragment, serialize } from 'parse5';

// Only the text nodes of the rendered note are annotated. Leave GFM links, IDs
// and attributes (including parenthetical text in URLs) untouched.
export function formatJungtoNote(html:string, note:string, cite:string) {
  const fragment=parseFragment(html);
  let plain='', part=0;
  type Node=typeof fragment.childNodes[number];
  const addParts=(node:Node):Node[]=>{
    if (node.nodeName==='#text' && 'value' in node) {
      plain+=node.value;
      const pieces:Node[]=[];
      let start=0;
      for(const marker of node.value.matchAll(/\(([1-9]\d*)\)(?=\s)/g)) {
        if(Number(marker[1])!==part+1) continue;
        const id=note+'-part-'+(++part);
        if(marker.index>start) pieces.push({...node,value:node.value.slice(start,marker.index)});
        const [link]=parseFragment('<a class="note-part" tabindex="0">'+marker[0]+'</a>').childNodes;
        if ('attrs' in link) {
          link.attrs.push({name:'id',value:id},{name:'href',value:cite+'#'+id},
            {name:'aria-label',value:part+'번 구절 고정 주소'});
          pieces.push(link);
        }
        start=marker.index+marker[0].length;
      }
      if (start) return pieces.concat({...node,value:node.value.slice(start)});
    } else if ('childNodes' in node && node.tagName!=='a' && node.tagName!=='code') {
      node.childNodes=node.childNodes.flatMap(addParts);
    }
    return [node];
  };
  fragment.childNodes=fragment.childNodes.flatMap(addParts);
  const content='<div class="note-prose">'+(part?serialize(fragment):html)+'</div>';
  const preview=plain.trim().slice(0,65).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const body=plain.length>300
    ? '<details class="note-full"><summary data-pagefind-ignore><span>'+preview+'… </span>각주 전문</summary>'+content+'</details>'
    : content;
  return body+'<div class="note-actions" data-pagefind-ignore><button type="button" data-copy-note>각주 복사</button>'+
    '<a href="'+cite+'#'+note+'">고정 주소</a><span role="status"></span></div>';
}
