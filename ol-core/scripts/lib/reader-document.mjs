import { parse } from './content.mjs';

// Prepare a reading copy only. Edition files, reference IDs and witnesses stay immutable.
const label = String.raw`(?:번역자\s*[주註注]|번역주|역자\s*[주註注]|역\s*[주註注]|譯[註注]|옮긴이(?:의)?\s*주)`;
const pair = {'[':']','{':'}','〔':'〕','【':'】','［':'］','(':')','（':'）','｛':'｝','〖':'〗'};
const openNote = new RegExp('(['+Object.keys(pair).join('')+'])\\s*'+label+'\\s*[:：.·]\\s*','gu');
const headNote = new RegExp('(?:\\*\\*)?(?:[\\[〔【(（{［]'+label+'[\\]〕】)）}］]|'+label+'[.：:])(?:\\*\\*)?\\s*','u');
const ref = /\[\^[^\]\s]+\]/g;
const anchor = /^<a id="([\w-]+)"><\/a>$/;
const definition = /^\s*\[\^([^\]]+)\]:\s*/;
const sourceLabel = /^\*\*(?:(?:(?:길장|범어|한문|티베트어|빨리어|저본) )?원문(?: · [^*]+)?|한국어 (?:번역|역문)|역문|편집 소제목)\*\*(.*)$/;

// Walk nested brackets so that Chinese glosses and Markdown links inside a note survive.
function inlineNotes(line, add) {
  let output='', start=0;
  openNote.lastIndex=0;
  for (let match; (match=openNote.exec(line));) {
    const open=match[1], close=pair[open];
    let end=openNote.lastIndex, depth=1;
    for (;end<line.length;end++) {
      if (line[end]==='\\') {end++; continue;}
      if (line[end]===open) depth++;
      if (line[end]===close && --depth===0) break;
    }
    if (depth) throw Error('역주 닫는 괄호 확인 '+line.slice(0,48));
    output+=line.slice(start,match.index).trimEnd()+add(line.slice(openNote.lastIndex,end));
    start=openNote.lastIndex=end+1;
  }
  return output+line.slice(start);
}

export function readerDocument(source) {
  // The catalogue owns the document's tags. Give every reader path only the prose.
  const {body}=parse(source);
  const notes=[], kinds=new Map(), lines=[];
  const add=(text,kind='역주')=>{
    text=text.trim().replace(/번역자\s*주는/g,'역주는').replace(/번역자\s*주에/g,'역주에');
    if (!text || text.match(ref)) throw Error('역주 본문 또는 중첩 각주 확인 '+text);
    const key='bw-note-'+(notes.length+1);
    if (body.includes('[^'+key+']')) throw Error('각주 ID 중복 '+key);
    kinds.set(key,kind);
    notes.push('[^'+key+']: '+text);
    return '[^'+key+']';
  };
  // Separate notes following a definition still belong to the last translated sentence.
  let previous=-1;
  const attach=mark=>{
    if (previous<0) throw Error('역주가 가리키는 문장을 찾을 수 없습니다. '+mark);
    lines[previous]=lines[previous].trimEnd()+mark;
  };
  const prepared=body
    // A reading prompt can appear just before the anchor or just after its heading.
    .replace(/^(> \*\*읽기 도움\*\*[^\n]+)\n+(<a id="unit-cj-[\w-]+"><\/a>\n+\[CJ-[^\n]+\n+## [^\n]+)$/gm,'$2\n\n$1')
    .replace(/^<!-- source:\d+ -->$/gm,'')
    .replace(/^## (각주|역주)\s*$(?=\s*\[\^[^\]]+\]:)/gm,'')
    .replace(/^(## [^\n]+)\n+(<a id="unit-(?!cj-)[\w-]+"><\/a>)$/gm,'$2\n\n$1');
  for (let line of prepared.split('\n')) {
    const def=definition.exec(line);
    if (def) {
      let text=line.slice(def[0].length);
      const annotation=text.match(/^(원서주|교감주)\.\s+/);
      if (annotation) {
        kinds.set(def[1],annotation[1]);
        text=text.slice(annotation[0].length);
      }
      const found=annotation ? null : text.match(headNote);
      if (found?.index===0) {
        kinds.set(def[1],'역주');
        text=text.slice(found[0].length);
      }
      text=text.replace(/번역자\s*주|역자\s*주/g,'역주')
        .replace(/^(?:범어 )?원문 뒤에 한국어 번역을 배치하며,?\s*/,'')
        .replace(/각 단위는 범어 원문과 한국어 번역문의 순서로 배열하였다\.\s*/g,'')
        .replace(/원문 뒤에 한국어 번역을 배치하였다\.\s*/g,'');
      lines.push(def[0]+text);
      continue;
    }
    if (anchor.test(line)) previous=-1;
    if (/^(?:원문 뒤에 한국어 번역|범어 원문(?:은 | 뒤에 )|원문 표기와 역주 범위|범어란은 )/.test(line)) {
      const refs=(line.match(ref)??[]).join('');
      if (refs) attach(refs);
      // Retain the edition's abbreviation key and facsimile links.
      const key=line.indexOf('W는 오기하라');
      if (key>=0) attach(add(line.slice(key)));
      continue;
    }
    if (/^> \*\*읽기 도움\*\*/.test(line)) {
      attach(add(line.slice(2)));
      continue;
    }
    if (/^---$/.test(line) && lines[previous]?.startsWith('**범위**')) continue;
    if (/^##? (한국어 번역|범어 원문|편집 소제목)$/.test(line)) continue;
    const source=sourceLabel.exec(line);
    if (source && (!source[1] || line.includes('원문'))) {
      const location=source[1].replace(/^[\s·]+/,'');
      if (location) lines.push('**저본 위치** '+location);
      continue;
    }
    line=line.replace(/^\*\*이 판의 범위\*\*/,'**범위**')
      .replace(/^\[(CJ-\d+-\d+ · SJRB-.*)\]$/,'**저본 위치** $1')
      .replace(/^### (?:[A-D0-9]+\.\d+\.\d+\s+|[IVX]+[.-][\w-]+ · )/,'### ');
    if (/^\*\*(채택 독법(?:과 판면 대조)?|판독 유보)\*\*/.test(line)) {
      attach(add(line,'교감주'));
      continue;
    }
    const head=headNote.exec(line);
    if (head?.index===0) {
      attach(add(line.slice(head[0].length)));
      continue;
    }
    line=inlineNotes(line,add)
      // Keep a separate reference to the textual evidence beside the translator's note.
      .replace(/[ \t]*\[([^\[\]\n]+미정이다)((?:\[\^[^\]]+\])+)\.\]/g,(_,text,refs)=>add(text+'.')+refs)
      .replace(/〔(독법 미정|뜻 미확정|잠정역)〕/g,(_,text)=>add(text))
      .replace(/\((세라제 소자에서 촉을 두 번 열거한다)\)/g,(_,text)=>add(text))
      .replace(/\s*〔번역 유보〕\s*(.*?)(?=\s*〔|$)/g,(_,text)=>add('번역 유보. '+text))
      .replace(/[ \t]*(?:\[([^\[\]\n]+)\]|〔([^〔〕\n]+)〕)(?!\()/g,(whole,square,round)=>{
        const text=square??round;
        // Keep source annotations, speaker labels and supplied words in the translation.
        if (/^보충 풀이/.test(text) || text.includes('[^')) return whole;
        // Distinguish the translator's decisions from the edition's own marginalia.
        if (/^(?:원문은 (?:거듭 셋째라 하며|열한 가지라고)|원문에서 거듭 셋째라 한 대목으로|독법 미정$|뜻 미확정$|잠정역$|문맥상 자신의 선심으로)/.test(text) ||
            /(?:유보(?:한다)?|재검토할 대목이다|살필 대목이다|옮겼다|읽었다|미정이다|잠정역이다|연결이 불분명하다)\.?$/.test(text) ||
            /관계 유보\.|다음 대역(?: 원문)?에 (?:이어진다|실려 있다)|세라제.*따랐다\./.test(text) ||
            /^세라제판(?:은 |의 (?:이 자리|이중 부정|인용은)| 본문은 )|^마지막 항목은 세라제판에/.test(text)) return add(text);
        return whole;
      });
    if (/^(\[\^bw-note-\d+\])+$/.test(line.trim())) {
      attach(line.trim());
      continue;
    }
    if (line.trim() && !anchor.test(line) && !line.startsWith('**저본 위치**')) previous=lines.length;
    lines.push(line);
  }
  return {markdown:lines.join('\n').trimEnd()+'\n\n'+notes.join('\n\n')+'\n',kinds,notes};
}
