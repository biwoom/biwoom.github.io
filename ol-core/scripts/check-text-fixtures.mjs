import { splitWorkGuide, validateWorkGuide, workHeadings } from './lib/work-guide.mjs';
import {matchingEdition,personalStage,readerVersion,selectVersions} from './lib/reader-editions.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as content from './lib/content.mjs';
import * as libraryWorks from './lib/library-works.mjs';
import { summarizeEditions } from './lib/library-works.mjs';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { markdownRemarkPlugins } from './lib/markdown.mjs';
import rehypeReaderFootnotes from './rehype-reader-footnotes.mjs';
import { contentFile } from './lib/paths.mjs';
import { pathToFileURL } from 'node:url';
import { BRAND } from '../../site-config.mjs';
test('문헌 안내의 순서·누락·중복과 소제목 출처를 검사하고 공통 두 항목만 리더에 전달한다', async () => {
  const meta = {libraryKind:'text',originalTitle:'書',originalTitleLang:'zh-Hant',bibliography:'전1권',description:'소개'};
  const blocks = ['저자', '### 대조 자료\n\n영인본', '역자가 덧붙인 소제목입니다.', '- **W** · 판본'];
  const body = (items) => '# 문헌\n\n' + items.join('\n\n');
  const sections = workHeadings.map((title,i) => '## '+title+'\n\n'+blocks[i]);
  validateWorkGuide(meta, body(sections));
  const [a,b,c,d] = sections;
  for (const items of [[a,b,d],[a,b,c,c,d],[a,b,d,c],[a,b,'## 일러두기',d],
    [a,b,c.replace('소제목','설명'),d],[a,b,c,d+'\n\n## 자료 목록']]) {
    assert.throws(() => validateWorkGuide(meta, body(items)));
  }
  assert.throws(() => validateWorkGuide({...meta, description:''},body(sections)));
  const processor = await createMarkdownProcessor();
  const guide = splitWorkGuide((await processor.render(body(sections))).code);
  assert.match(guide.sources.html, /영인본/);
  assert.deepEqual(guide.shared.map(s=>s.title),['일러두기','약어 및 기호']);
  assert.match(guide.shared[1].html, /<strong>W<\/strong>/);
  assert.throws(() => splitWorkGuide('<h2>서지정보</h2>'));
});

function evaluate(file, globals={}, imports={}) {
  const module={exports:{}};
  const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(source,{module,exports:module.exports,require:name=>{assert.ok(name in imports,name);return imports[name];},...globals});
  return module.exports;
}
class El {
  dataset={}; attrs={}; handlers={}; children=[]; open=false; hidden=false; style={overflow:''}; value=''; textContent='';
  setAttribute(k,v){this.attrs[k]=v;} removeAttribute(k){delete this.attrs[k];} hasAttribute(k){return k in this.attrs;}
  toggleAttribute(k,on){if(on)this.attrs[k]='';else delete this.attrs[k];}
  addEventListener(k,fn){(this.handlers[k]??=[]).push(fn);}
  dispatchEvent(e){for(const fn of this.handlers[e.type]??[])fn(e);return true;}
  fire(type,extra={}){this.dispatchEvent({type,target:this,preventDefault(){},...extra});}
  closest(){return null;}
  replaceWith(el){el.parentElement=this.parentElement;}
  focus(){this.focused=true;} show(){this.open=true;} showModal(){this.open=true;} close(){this.open=false;}
  querySelector(s){return this.select?.[s]??null;} querySelectorAll(s){return this.lists?.[s]??[];}
  append(el){el.parentElement=this;this.children.push(el);} before(marker){marker.parentElement=this.parentElement;} after(el){el.parentElement=this.parentElement;}
  classList={add(){},remove(){}};
}

function touch(panel, type, x, y, extra = {}) {
  const points = [{ identifier: 1, clientX: x, clientY: y }];
  let prevented = false;
  panel.fire(type, {
    touches: type === 'touchend' || type === 'touchcancel' ? [] : points,
    changedTouches: points,
    preventDefault() { prevented = true; },
    ...extra,
  });
  return prevented;
}
test('TEXT bibliography reads explicit prose labels and never invents source facts from code or headings',()=>{
  const api=evaluate('ol-core/src/lib/text-bibliography.ts',{}, {'../../scripts/lib/content.mjs':content});
  const result=api.readTextBibliography('# 대승현론\n\n**저자**: 길장 찬  \n**출처**: CBETA T45n1853\n\n```\n저본: 가짜\n```\n\n이 글은 저자: 추정하지 않음');
  assert.deepEqual(JSON.parse(JSON.stringify(result)),[{label:'저자',value:'길장 찬'},{label:'출처',value:'CBETA T45n1853'}]);
  assert.equal(api.readTextBibliography('# 제목만 있는 문헌').length,0);
});
test('TEXT library searches title/description, expands matches, hides empty groups and restores collapsed state',()=>{
  const search=new El(),reset=new El(),status=new El(),empty=new El(),a=new El(),b=new El(),ga=new El(),gb=new El();
  a.dataset.searchText='제1권 번역 이제';b.dataset.searchText='제1권 연구 중관';
  ga.open=false;gb.open=true;const ca=new El(),cb=new El();
  ga.lists={'[data-text-material-item]':[a]};gb.lists={'[data-text-material-item]':[b]};ga.select={'[data-text-group-count]':ca};gb.select={'[data-text-group-count]':cb};
  const document={querySelector:s=>({'#text-material-search':search,'[data-text-search-status]':status,'[data-text-search-empty]':empty,'[data-text-search-reset]':reset}[s]),querySelectorAll:s=>s==='[data-text-material-group]'?[ga,gb]:[a,b]};
  const window=Object.assign(new El(), {location:{hash:''}});
  evaluate('ol-core/src/lib/client/text-library.ts',{document,window}).initTextLibrary();
  search.value='이제';search.fire('input');assert.equal(a.hidden,false);assert.equal(b.hidden,true);assert.equal(ga.open,true);assert.equal(gb.hidden,true);assert.equal(status.textContent,'1개 자료');
  search.value='없음';search.fire('input');assert.equal(empty.hidden,false);
  reset.fire('click');assert.equal(ga.open,false);assert.equal(gb.open,true);assert.equal(status.textContent,'2개 자료');assert.ok(search.focused);
});
test('검색창이 없어도 문헌 바로가기와 리더기 링크가 해당 안내만 펼친다', () => {
  const document = new El(), bibliography = new El(), sources = new El(), shortcuts = new El();
  const notes = new El(), symbols = new El();
  document.select = {'#text-intro details':bibliography, '#work-sources':sources,
    '#work-notes':notes, '#work-symbols':symbols, '.shortcuts':shortcuts};
  const panels = [bibliography, sources, notes, symbols];
  for (const panel of panels) panel.scrollIntoView = () => { panel.scrolled = true; };
  const window = Object.assign(new El(), {location:{hash:'#work-sources'}});
  evaluate('ol-core/src/lib/client/text-library.ts',{document,window}).initTextLibrary();
  assert.deepEqual(panels.filter(p => p.open), [sources]);
  for (const [hash, panel] of [['#text-intro', bibliography], ['#work-bibliography', bibliography],
    ['#'+encodeURIComponent('서지정보'), bibliography], ['#work-notes', notes], ['#work-symbols', symbols]]) {
    for (const p of panels) p.open = p.scrolled = false;
    window.location.hash = hash;
    window.fire('hashchange');
    assert.deepEqual(panels.filter(p => p.open), [panel]);
    assert.ok(panel.scrolled);
    panel.open = false;
    shortcuts.fire('click',{target:{closest:()=>({hash})}});
    assert.ok(panel.open);
  }
});
test('large works start closed, reveal a linked chapter, and filter every group without pagination', () => {
  const search = new El(), reset = new El(), status = new El(), empty = new El();
  const groups = [new El(),new El()];
  const items = Array.from({length:374},(_,i)=>{
    const row = new El();
    row.dataset.searchText = '공개 자료 '+i;
    row.closest = () => groups[i<60 ? 0 : 1];
    row.scrollIntoView = () => { row.scrolled = true; };
    return row;
  });
  for (const group of groups) group.lists = {'[data-text-material-item]':items.filter(row=>row.closest()===group)};
  const document = new El();
  document.select = {'#text-material-search':search,'[data-text-search-status]':status,'[data-text-search-empty]':empty,'[data-text-search-reset]':reset};
  document.lists = {'[data-text-material-group]':groups,'[data-text-material-item]':items};
  document.getElementById = id => id==='text-material-last' ? items.at(-1) : null;
  const window = Object.assign(new El(),{location:{hash:''}});
  evaluate('ol-core/src/lib/client/text-library.ts',{document,window}).initTextLibrary();
  assert.ok(groups.every(group=>!group.open));
  search.value='공개'.normalize('NFD');
  search.fire('input',{isComposing:true});
  assert.ok(groups.every(group=>!group.open));
  search.fire('compositionend');
  assert.equal(status.textContent,'374개 자료');
  assert.ok(groups.every(group=>group.open));
  reset.fire('click');
  assert.ok(groups.every(group=>!group.open));
  search.value='자료 0';
  search.fire('input');
  assert.equal(status.textContent,'1개 자료');
  window.location.hash='#text-material-last';
  window.fire('hashchange');
  assert.equal(search.value,'');
  assert.equal(groups[0].open,false);
  assert.equal(groups[1].open,true);
  assert.ok(!items.at(-1).hidden && items.at(-1).scrolled);
});
test('docked document panels are nonmodal, do not lock body scroll, and close without animation',()=>{
  const dialog=new El(),trigger=new El(),panel=new El(),root=new El(),active=new El();dialog.dataset.docked='true';dialog.select={'.ol-reader-toc-panel':panel};dialog.parentElement=new El();dialog.closest=()=>root;
  const document={body:new El(),activeElement:active};document.body.style.overflow='scroll';
  const Event=class{constructor(type,options){this.type=type;Object.assign(this,options);}};
  const api=evaluate('ol-core/src/lib/client/reader-drawer.ts',{document,window:{matchMedia:()=>({matches:false})},HTMLElement:El,Event,CustomEvent:Event});
  dialog.show=()=>{throw new Error('Docked panels must not invoke dialog autofocus');};
  const controller=api.createReaderDrawer(dialog,trigger,null);controller.open();assert.ok(dialog.open);assert.equal(document.body.style.overflow,'scroll');assert.equal(active.focused,undefined);assert.equal(trigger.attrs['aria-expanded'],'true');
  let returned=false;controller.close(()=>returned=true);assert.equal(dialog.open,false);assert.ok(returned);assert.equal(document.body.style.overflow,'scroll');
});
test('mobile aid focuses its heading and dismisses only after an outward one-finger swipe', () => {
  const dialog = new El(), panel = new El(), heading = new El(), trigger = new El(), body = new El();
  dialog.select = { '.ol-reader-toc-panel': panel };
  panel.select = { '.ol-reader-toc-head h2': heading };
  body.style.overflow = 'auto';
  const narrow = { matches: true };
  let selection = null;
  const window = { matchMedia: query => query.includes('max-width') ? narrow : { matches: true }, getSelection: () => selection };
  const { createReaderDrawer } = evaluate('ol-core/src/lib/client/reader-drawer.ts', {
    document: { body }, window, getComputedStyle: () => ({ transform: 'none' }),
  });
  const controller = createReaderDrawer(dialog, trigger, null);
  controller.open();
  assert.ok(heading.focused);
  assert.equal(body.style.overflow, 'hidden');

  const swipe = (x, y) => {
    touch(panel, 'touchstart', 140, 100);
    return touch(panel, 'touchend', x, y);
  };
  assert.equal(swipe(55, 104), false);
  assert.equal(swipe(165, 104), false);
  assert.equal(swipe(219, 168), false);
  touch(panel, 'touchstart', 140, 100);
  touch(panel, 'touchmove', 144, 130);
  assert.equal(touch(panel, 'touchend', 240, 130), false);
  touch(panel, 'touchstart', 140, 100);
  touch(panel, 'touchcancel', 175, 104);
  assert.equal(touch(panel, 'touchend', 240, 104), false);
  touch(panel, 'touchstart', 140, 100);
  touch(panel, 'touchmove', 170, 104, { touches: [{ identifier: 1 }, { identifier: 2 }] });
  assert.equal(touch(panel, 'touchend', 240, 104), false);
  selection = { isCollapsed: false, containsNode: node => node === panel };
  assert.equal(swipe(220, 104), false);
  assert.ok(dialog.open);

  selection = null;
  assert.equal(swipe(220, 104), true);
  assert.equal(dialog.open, false);
  assert.ok(trigger.focused);
  assert.equal(trigger.attrs['aria-expanded'], 'false');
  assert.equal(body.style.overflow, 'auto');

  narrow.matches = false;
  heading.focused = false;
  controller.open();
  assert.equal(heading.focused, false);
  assert.equal(swipe(220, 104), false);
  assert.ok(dialog.open);
});
const readerMarkup=fs.readFileSync('ol-core/src/components/common/TextReader.astro','utf8');
const initialScript=readerMarkup.match(/<script is:inline data-reader-view-init[\s\S]*?>\n([\s\S]*?)<\/script>/);
function beforePanels(root,{url='',saved='',wide=true,source=true,peers='D1 fn-C01-D1-p001 ref-C01-D1-p001',published=true}={}) {
  assert.ok(initialScript);
  const script = new El();
  script.parentElement=root;
  if(source)script.setAttribute('data-has-source','');
  if(peers)script.dataset.peerAnchors=peers;
  if(published)script.setAttribute('data-published','');
  const location=new URL(url,'https://example.test/text/read/unit/');
  vm.runInNewContext(initialScript[1],{
    document:{currentScript:script},location,URLSearchParams,
    localStorage:{getItem:key=>{if(saved===null)throw new Error('blocked');return key==='biwoom:reader:v1:'+root.dataset.work?saved:'';}},
    matchMedia:q=>{assert.equal(q,'(min-width: 1360px)');return {matches:wide};},
  });
}
function startModes(globals) {
  const root=globals.document.querySelector('[data-text-workspace]');
  const options=root.querySelector('.reading-options');
  const pairs=options.querySelectorAll('[data-compare]').map(b=>b.dataset.compare);
  beforePanels(root,{url:globals.location.href,saved:globals.localStorage?.getItem('biwoom:reader:v1:'+root.dataset.work),
    source:pairs.includes('source'),peers:pairs.includes('versions')?'D1':'',published:pairs.length>0});
  evaluate('ol-core/src/lib/client/reader-modes.ts',globals).initReaderModes();
}

function workspace({ withGuide = false, opened = true, initialNote = false, wideScreen = true, initial, emptyToc = false, withNotes = true } = {}) {
  const root=new El(),slot=new El(),printSlot=new El(),left=new El(),list=new El(),mobile=new El(),mobileSlot=new El(),leftBtn=new El(),focusBtn=new El(),focusLabel=new El();
  const toc=new El(),notes=new El();toc.id='ol-reader-toc';notes.id='ol-reader-footnotes';
  if (!opened) { root.setAttribute('data-text-left-hidden',''); root.setAttribute('data-text-right-hidden',''); }
  root.dataset={mode:'study',lang:'both',pair:'source',work:'test'};
  beforePanels(root,{...initial,wide:wideScreen});
  const before=[root.dataset.mode,root.hasAttribute('data-text-left-hidden'),root.hasAttribute('data-text-right-hidden')];
  const openedAids=[];
  toc.parentElement=root;notes.parentElement=root;notes.open=initialNote;
  if (emptyToc) toc.setAttribute('data-reader-toc-empty','');
  const dialogs=withNotes?[toc,notes]:[toc],tabs=['toc','footnotes'].map(type=>{const e=new El();e.dataset.textPanel=type;return e;});
  const wide=new El(),narrow=new El();wide.matches=wideScreen;narrow.matches=false;
  const mobilePanel = new El(), closeBtn = new El();
  const closeAid=new El();
  root.select={'[data-close-aid]':closeAid,'[data-text-panel-slot]':slot,'[data-text-print-notes]':printSlot,'#text-document-list':left,'[data-text-list-content]':list,'#text-list-dialog':mobile,'[data-text-left-toggle]':leftBtn,'[data-text-focus]':focusBtn,'[data-text-focus-label]':focusLabel};
  root.lists={'.ol-reader-toc':dialogs,'[data-text-panel]':tabs};mobile.select={'[data-reader-mobile-list-slot]':mobileSlot,'.ol-reader-list-panel':mobilePanel,'[data-reader-list-close]':closeBtn};
  if (withGuide) {
    const guide = new El(), trigger = new El(), shortcut = new El();
    guide.id = 'ol-reader-help';
    guide.select = {'.ol-reader-toc-panel': new El()};
    trigger.dataset.aidTrigger = 'help';
    trigger.setAttribute('data-aid-trigger','help');
    root.lists['[data-aid-trigger]'] = [trigger];
    root.select['[data-open-work-guide]'] = shortcut;
    dialogs.push(guide);
  }
  for(const dialog of dialogs){
    if (dialog.id === 'ol-reader-help') continue;
    dialog.addEventListener('reader:open',()=>{openedAids.push(dialog.id);dialogs.forEach(d=>{d.open=false;});dialog.open=true;root.removeAttribute('data-text-right-hidden');root.fire('reader:panel');});
    dialog.addEventListener('reader:reset',()=>{dialog.open=false;root.fire('reader:panel');});
  }
  const body=new El();body.style.overflow='auto';
  const document={body,querySelector:()=>root,createComment:()=>new El()};
  const window=new El(); window.matchMedia=query=>query.includes('reduced-motion')?{matches:true}:query.includes('1360')?wide:narrow; window.getSelection=()=>null;
  const Event=class{constructor(type){this.type=type;}};
  const drawer=evaluate('ol-core/src/lib/client/reader-drawer.ts',{document,window});
  evaluate('ol-core/src/lib/client/text-workspace.ts',{document,Event,window},{'./reader-drawer':drawer}).initTextWorkspace();
  if (initial) {
    root.select['.reading-options']=new El();
    document.getElementById=()=>null;
    const location=new URL(initial.url??'', 'https://example.test/text/read/unit/');
    root.addEventListener('reader:view',()=>assert.fail('Mount should not reset panels after the first layout'));
    evaluate('ol-core/src/lib/client/reader-modes.ts',{document,window,location,URLSearchParams,Event}).initReaderModes();
  }
  return {root,before,openedAids,closeAid,slot,printSlot,window,left,list,mobile,mobileSlot,mobilePanel,closeBtn,leftBtn,focusBtn,focusLabel,toc,notes,tabs,wide,narrow,body};
}
test('모바일 문헌명 옆의 일러두기는 리더기를 떠나지 않고 공통 안내를 연다', () => {
  const {root,body} = workspace({wideScreen:false, withGuide:true});
  const shortcut = root.querySelector('[data-open-work-guide]');
  const guide = root.querySelectorAll('.ol-reader-toc').find(d => d.id === 'ol-reader-help');
  shortcut.fire('click',{ctrlKey:true});
  assert.equal(guide.open,false);
  let stayed = false;
  shortcut.fire('click',{preventDefault(){stayed=true;}});
  assert.ok(stayed && guide.open);
  assert.equal(body.style.overflow,'hidden');
  guide.fire('reader:reset');
  assert.equal(body.style.overflow,'auto');
});
test('TEXT first layout and mounted panels agree for defaults, preferences, links and panel overrides',()=>{
  for (const [initial,mode,leftHidden,rightHidden,aid] of [
    [{},'study',false,false,'toc'],
    [{saved:null},'study',false,false,'toc'],
    [{url:'?view=compare',source:false,peers:'',published:false},'study',false,false,'toc'],
    [{saved:'view=read'},'read',true,true],
    [{url:'/text/read/unit/',saved:'view=compare&compare=source'},'study',false,false,'toc'],
    [{url:'/text/read/unit/editions/C01/D1/p001/',saved:'view=compare&compare=versions'},'study',false,false,'toc'],
    [{url:'/text/read/unit/editions/C01/D2/p001/',saved:'view=compare&compare=source',peers:''},'study',false,false,'toc'],
    [{url:'?view=compare&compare=source',saved:'view=read'},'compare',true,false,'toc'],
    [{url:'#source-01',saved:'view=read'},'compare',true,false,'toc'],
    [{url:'?view=read&language=ko'},'read',true,true],
    [{url:'?view=study',saved:'view=read'},'study',false,false,'toc'],
    [{url:'?view=study&panels=closed-none'},'study',true,true],
    [{url:'?view=compare&compare=versions'},'compare',true,false,'toc'],
    [{url:'?view=compare&panels=open-footnotes'},'compare',false,false,'footnotes'],
    [{url:'?view=read&panels=invalid'},'read',true,true],
    [{url:'#ol-reader-footnotes'},'study',false,false,'footnotes'],
    [{url:'#passage-01',saved:'view=read'},'study',false,false,'toc'],
    [{url:'#D1-FRONT-02-038',saved:'view=read'},'compare',true,false,'toc'],
  ]) {
    const h=workspace({initial});
    assert.deepEqual(h.before,[mode,leftHidden,rightHidden],JSON.stringify(initial));
    assert.equal(h.root.hasAttribute('data-text-left-hidden'),leftHidden);
    assert.equal(h.root.hasAttribute('data-text-right-hidden'),rightHidden);
    assert.deepEqual(h.openedAids,aid?['ol-reader-'+aid]:[]);
    const compact=workspace({initial,wideScreen:false});
    assert.deepEqual(compact.before,[mode,true,true]);
    assert.ok(compact.root.hasAttribute('data-text-left-hidden') && compact.root.hasAttribute('data-text-right-hidden'));
    assert.deepEqual(compact.openedAids,[]);
  }
});

test('TEXT focus restores the actual previous panel/list state and selecting a panel leaves focus mode',()=>{
  const h=workspace();assert.ok(h.toc.open);assert.equal(h.tabs[0].attrs['aria-pressed'],'true');
  h.tabs[1].fire('click');assert.ok(h.notes.open);assert.equal(h.toc.open,false);
  h.focusBtn.fire('click');assert.ok(h.root.hasAttribute('data-text-focus'));assert.equal(h.notes.open,false);
  h.focusBtn.fire('click');assert.ok(h.notes.open);assert.equal(h.focusBtn.attrs['aria-pressed'],'false');assert.equal(h.root.hasAttribute('data-text-left-hidden'),false);
  h.leftBtn.fire('click');assert.ok(h.root.hasAttribute('data-text-left-hidden'));
  h.focusBtn.fire('click');h.focusBtn.fire('click');assert.ok(h.root.hasAttribute('data-text-left-hidden'));
  h.focusBtn.fire('click');h.tabs[0].fire('click');assert.equal(h.root.hasAttribute('data-text-focus'),false);assert.ok(h.toc.open);
});
test('TEXT responsive layout moves original nodes, closes modal with Esc, and restores body scrolling',()=>{
  const h=workspace();h.wide.matches=false;h.narrow.matches=true;h.wide.fire('change');
  assert.equal(h.list.parentElement,h.mobileSlot);assert.equal(h.toc.dataset.docked,undefined);assert.equal(h.leftBtn.attrs['aria-controls'],'text-list-dialog');
  h.leftBtn.fire('click');assert.ok(h.mobile.open);assert.equal(h.body.style.overflow,'hidden');
  h.mobile.fire('cancel');assert.equal(h.mobile.open,false);assert.equal(h.body.style.overflow,'auto');assert.equal(h.leftBtn.attrs['aria-expanded'],'false');
  h.leftBtn.fire('click');h.closeBtn.fire('click');assert.equal(h.mobile.open,false);
  h.wide.matches=true;h.narrow.matches=false;h.wide.fire('change');assert.equal(h.list.parentElement,h.left);assert.equal(h.toc.parentElement,h.slot);assert.ok(h.toc.open);
});


test('TEXT print uses the original footnotes once, then restores the research workspace',()=>{
  const h=workspace();h.tabs[1].fire('click');assert.ok(h.notes.open);
  h.window.fire('beforeprint');assert.equal(h.notes.parentElement,h.printSlot);assert.ok(h.notes.hasAttribute('data-text-printing'));assert.equal(h.notes.open,false);
  h.window.fire('afterprint');assert.equal(h.notes.parentElement,h.slot);assert.equal(h.notes.hasAttribute('data-text-printing'),false);assert.ok(h.notes.open);
});

test('shared document copy tools copy the selected quote with provenance, section URL, and report clipboard failures', async()=>{
  const document=new El(),feedback=new El(),prose={innerText:'본문 단락'},note={innerText:'각주 설명'};
  const heading={id:'현재-h5-절',tagName:'H5',getBoundingClientRect:()=>({top:120})};
  document.querySelector=s=>s==='[data-reader-feedback]'?feedback:s==='.ol-prose'?prose:s==='.ol-reader-footnotes-content .footnotes'?note:null;
  document.querySelectorAll=s=>s==='.ol-story-chapter > .ol-prose :is(h2,h3,h4,h5)'?[heading]:[];
  const copied=[];let selected='',clipboardFails=false;
  const navigator={clipboard:{async writeText(text){if(clipboardFails)throw Error('denied');copied.push(text);}}};
  const window={location:{pathname:'/text/read/example/',origin:'https://example.test'},addEventListener(){},setTimeout(){},getSelection:()=>({toString:()=>selected,anchorNode:{parentElement:{closest:()=>selected?{}:null}}})};
  const dropdown=new El(),trigger=new El();
  dropdown.dataset={copyTitle:'문서 제목',copyUrl:'/text/read/example/'};
  dropdown.select={button:trigger};
  const findHeadings=document.querySelectorAll;
  document.querySelectorAll=s=>s==='[data-copy-dropdown]'?[dropdown]:findHeadings(s);
  const copy=evaluate('ol-core/src/lib/client/reader-copy.ts',{document,window,navigator,URL},{'../site-config':{BRAND}});
  evaluate('ol-core/src/lib/client/document-reader.ts',{document,window},{'./reader-copy':copy,'./reader-drawer':{},'./reader-tools':{initReaderTools(){}}}).initDocumentReader();
  const click=async kind=>{
    const button=new El();button.dataset.copyKind=kind;button.closest=()=>dropdown;
    await dropdown.handlers.click[0]({target:{closest:()=>button}});
  };
  await click('citation');assert.equal(copied.length,0);assert.match(feedback.textContent,/먼저 선택/);
  selected='선택한 문장';await click('citation');assert.equal(copied.at(-1),'선택한 문장\n\n문서 제목 — BIWOOM · TEXT\nhttps://example.test/text/read/example/');
  await click('section');assert.equal(new URL(copied.at(-1)).hash,`#${encodeURIComponent(heading.id)}`);
  await click('markdown');assert.equal(copied.at(-1),'# 문서 제목\n\n본문 단락\n\n각주 설명');
  clipboardFails=true;await click('link');assert.match(feedback.textContent,/복사할 수 없습니다/);
});


test('TEXT below 1360px starts closed and allows manual opening',()=>{
  const h=workspace({opened:false,wideScreen:false});
  assert.equal(h.toc.open,false);assert.equal(h.notes.open,false);
  assert.ok(h.root.hasAttribute('data-text-left-hidden'));assert.ok(h.root.hasAttribute('data-text-right-hidden'));
  assert.equal(h.leftBtn.attrs['aria-expanded'],'false');
  h.leftBtn.fire('click');assert.equal(h.root.hasAttribute('data-text-left-hidden'),false);
  h.tabs[0].fire('click');assert.ok(h.toc.open);assert.equal(h.root.hasAttribute('data-text-right-hidden'),false);
});


test('an explicit incoming footnote link may open its aid without opening the document list',()=>{
  const h=workspace({opened:false,initialNote:true,wideScreen:false});
  assert.ok(h.notes.open);assert.equal(h.toc.open,false);assert.ok(h.root.hasAttribute('data-text-left-hidden'));
});


test('TEXT at 1360px and above starts with document list and TOC docked open',()=>{
  const h=workspace({opened:false});
  assert.ok(h.toc.open);assert.equal(h.notes.open,false);
  assert.equal(h.root.hasAttribute('data-text-left-hidden'),false);
  assert.equal(h.root.hasAttribute('data-text-right-hidden'),false);
  assert.equal(h.leftBtn.attrs['aria-expanded'],'true');
  h.leftBtn.fire('click');h.focusBtn.fire('click');h.focusBtn.fire('click');
  assert.ok(h.root.hasAttribute('data-text-left-hidden'));
});


test('STORY focus toggles its chapter sidebar layout and restores the default mode',()=>{
  const root=new El(),button=new El(),label=new El(),document=new El();
  root.select={'[data-story-focus]':button};button.select={'[data-text-focus-label]':label};
  document.select={'.ol-story-doc-page:not(.ol-text-reader)':root};
  const window={addEventListener(){}};
  evaluate('ol-core/src/lib/client/document-reader.ts',{document,window,Event:class{constructor(type){this.type=type;}}},{'./reader-copy':{initReaderCopy(){}},'./reader-drawer':{},'./reader-tools':{initReaderTools(){}}}).initDocumentReader();
  assert.equal(root.hasAttribute('data-story-focus'),false);
  button.fire('click');assert.ok(root.hasAttribute('data-story-focus'));
  assert.equal(button.attrs['aria-pressed'],'true');assert.equal(label.textContent,'기본');
  button.fire('click');assert.equal(root.hasAttribute('data-story-focus'),false);
  assert.equal(button.attrs['aria-pressed'],'false');assert.equal(label.textContent,'집중');
});


function storyWorkspace(wideScreen = true, withList = false, { emptyToc = false, withNotes = true } = {}) {
  const root=new El(),slot=new El(),empty=new El(),body=new El(),wide=new El();
  wide.matches=wideScreen;
  const dialogs=(withNotes?['toc','footnotes']:['toc']).map(type=>{const dialog=new El();dialog.id=`ol-reader-${type}`;dialog.parentElement=root;return dialog;});
  if (emptyToc) dialogs[0].setAttribute('data-reader-toc-empty','');
  const buttons=['toc','footnotes'].map(type=>{const button=new El();button.dataset.readerPanel=type;return button;});
  root.select={'[data-reader-panel-slot]':slot,'[data-reader-panel-empty]':empty};
  root.lists={'.ol-reader-toc':dialogs,'[data-reader-panel]':buttons};
  slot.querySelectorAll=()=>dialogs.filter(dialog=>dialog.parentElement===slot && dialog.open);
  const document={body,querySelector:()=>root,createComment:()=>new El()};
  const Event=class{constructor(type,options){this.type=type;Object.assign(this,options);}};
  const narrow=new El(),left=new El(),list=new El(),mobile=new El(),mobileSlot=new El(),mobilePanel=new El(),leftBtn=new El(),closeBtn=new El();
  narrow.matches=!wideScreen;
  if(withList) Object.assign(root.select,{'[data-story-left-toggle]':leftBtn,'#story-document-list':left,'[data-story-list-content]':list,'#story-list-dialog':mobile});
  mobile.select={'[data-reader-mobile-list-slot]':mobileSlot,'.ol-reader-list-panel':mobilePanel,'[data-reader-list-close]':closeBtn};
  const window={matchMedia:query=>query.includes('1360')?wide:narrow,getSelection:()=>null};
  const drawer=evaluate('ol-core/src/lib/client/reader-drawer.ts',{document,window,Event,CustomEvent:Event});
  const controllers=dialogs.map(dialog=>{
    dialog.addEventListener('reader:panel',()=>root.fire('reader:panel'));
    return drawer.createReaderDrawer(dialog,new El(),null);
  });
  evaluate('ol-core/src/lib/client/story-workspace.ts',{document,window,Event},{'./reader-drawer':drawer}).initStoryWorkspace();
  return {root,slot,empty,body,wide,dialogs,buttons,controllers,narrow,left,list,mobile,mobileSlot,mobilePanel,leftBtn,closeBtn};
}
test('STORY desktop keeps one original aid open, switches tabs and preserves footnote return callbacks',()=>{
  const h=storyWorkspace();const [toc,notes]=h.dialogs;
  assert.ok(toc.open);assert.equal(toc.parentElement,h.slot);assert.equal(toc.dataset.persistent,'true');
  assert.equal(h.body.style.overflow,'');
  h.buttons[1].fire('click');assert.ok(notes.open);assert.equal(toc.open,false);
  assert.equal(h.buttons[1].attrs['aria-pressed'],'true');
  let returned=false;h.controllers[1].close(()=>returned=true);
  assert.ok(returned);assert.ok(notes.open);
  h.buttons[0].fire('click');assert.ok(toc.open);assert.equal(notes.open,false);
});
test('STORY resize restores original modal nodes without opening or locking the compact screen',()=>{
  const h=storyWorkspace();const [toc,notes]=h.dialogs;
  h.wide.matches=false;h.wide.fire('change');
  for(const dialog of h.dialogs){assert.equal(dialog.open,false);assert.equal(dialog.parentElement,h.root);assert.equal(dialog.dataset.docked,undefined);}
  h.controllers[1].open();assert.ok(notes.open);assert.equal(h.body.style.overflow,'hidden');
  h.wide.matches=true;h.wide.fire('change');
  assert.ok(notes.open);assert.equal(toc.open,false);assert.equal(notes.parentElement,h.slot);assert.equal(h.body.style.overflow,'');
  const compact=storyWorkspace(false);assert.equal(compact.dialogs.some(dialog=>dialog.open),false);
});


test('STORY focus hides both aids and restores the selected desktop tab',()=>{
  const h=storyWorkspace();h.buttons[1].fire('click');
  h.root.setAttribute('data-story-focus','');h.root.fire('reader:focus');
  assert.equal(h.dialogs.some(dialog=>dialog.open),false);
  h.root.removeAttribute('data-story-focus');h.root.fire('reader:focus');
  assert.ok(h.dialogs[1].open);assert.equal(h.dialogs[0].open,false);
});


test('STORY chapter toggle preserves desktop choice through focus and uses one modal list on mobile',()=>{
  const h=storyWorkspace(true,true);
  assert.equal(h.list.parentElement,h.left);
  assert.equal(h.leftBtn.attrs['aria-expanded'],'true');
  h.leftBtn.fire('click');
  assert.ok(h.root.hasAttribute('data-story-left-hidden'));
  assert.equal(h.leftBtn.attrs['aria-expanded'],'false');
  h.root.setAttribute('data-story-focus','');h.root.fire('reader:focus');
  h.root.removeAttribute('data-story-focus');h.root.fire('reader:focus');
  assert.equal(h.leftBtn.attrs['aria-expanded'],'false');
  h.leftBtn.fire('click');assert.equal(h.leftBtn.attrs['aria-expanded'],'true');
  h.narrow.matches=true;h.narrow.fire('change');
  assert.equal(h.list.parentElement,h.mobileSlot);
  assert.equal(h.leftBtn.attrs['aria-controls'],'story-list-dialog');
  assert.equal(h.mobile.open,false);
  h.leftBtn.fire('click');assert.ok(h.mobile.open);assert.equal(h.body.style.overflow,'hidden');
  h.mobile.fire('cancel');assert.equal(h.mobile.open,false);assert.equal(h.body.style.overflow,'');assert.ok(h.leftBtn.focused);
  h.leftBtn.fire('click');h.closeBtn.fire('click');assert.equal(h.mobile.open,false);
  h.leftBtn.fire('click');h.mobile.fire('click');assert.equal(h.mobile.open,false);
  h.leftBtn.fire('click');h.narrow.matches=false;h.narrow.fire('change');
  assert.equal(h.list.parentElement,h.left);assert.equal(h.mobile.open,false);assert.equal(h.body.style.overflow,'');
  assert.equal(h.leftBtn.attrs['aria-expanded'],'true');
});

test('both mobile document lists close on a left swipe and restore scroll and trigger focus', () => {
  for (const h of [workspace({ wideScreen: false }), storyWorkspace(false, true)]) {
    h.narrow.matches = true;
    h.narrow.fire('change');
    h.body.style.overflow = 'auto';
    h.leftBtn.fire('click');
    assert.ok(h.mobile.open);
    touch(h.mobilePanel, 'touchstart', 140, 100);
    assert.equal(touch(h.mobilePanel, 'touchend', 220, 105), false);
    assert.ok(h.mobile.open);
    touch(h.mobilePanel, 'touchstart', 140, 100);
    assert.equal(touch(h.mobilePanel, 'touchend', 60, 105), true);
    assert.equal(h.mobile.open, false);
    assert.equal(h.body.style.overflow, 'auto');
    assert.equal(h.leftBtn.attrs['aria-expanded'], 'false');
    assert.ok(h.leftBtn.focused);
  }
});


test('reader TOC excludes generated footnote labels while retaining authored headings named 각주', async () => {
  const processor = await createMarkdownProcessor({ remarkPlugins: markdownRemarkPlugins, rehypePlugins: [rehypeReaderFootnotes], remarkRehype: { footnoteLabel: '각주' } });
  const { readerTocHeadings } = evaluate('ol-core/src/lib/reader-toc.ts');
  for (const section of ['text', 'story']) {
    for (const body of ['본문[^1]\n\n[^1]: 설명', '## 각주\n\n### 하위\n\n#### 세부\n\n##### 상세\n\n###### 제외\n\n본문[^1]\n\n[^1]: 설명']) {
      const result = await processor.render(body, { fileURL: pathToFileURL(contentFile(`${section}/category/work/part/item.md`)) });
      assert.ok(result.metadata.headings.some(heading => heading.slug === 'footnote-label'));
      const headings = readerTocHeadings(result.metadata.headings);
      assert.deepEqual(Array.from(headings, heading => heading.text), body.startsWith('##') ? ['각주', '하위', '세부', '상세'] : []);
    }
  }
});

test('TEXT empty TOC defaults to notes on desktop, permits the empty TOC and keeps mobile closed', () => {
  const h = workspace({ emptyToc: true });
  assert.equal(h.notes.open, true); assert.equal(h.toc.open, false);
  h.tabs[0].fire('click'); assert.equal(h.toc.open, true); assert.equal(h.notes.open, false);
  const compact = workspace({ emptyToc: true, wideScreen: false });
  assert.equal(compact.toc.open || compact.notes.open, false);
  const empty = workspace({ emptyToc: true, withNotes: false });
  assert.equal(empty.toc.open, true); assert.equal(empty.tabs[1].disabled, true);
});

test('STORY empty TOC defaults to notes on desktop, permits the empty TOC and keeps mobile closed', () => {
  const h = storyWorkspace(true, false, { emptyToc: true });
  assert.equal(h.dialogs[1].open, true); assert.equal(h.dialogs[0].open, false);
  h.buttons[0].fire('click'); assert.equal(h.dialogs[0].open, true); assert.equal(h.dialogs[1].open, false);
  const compact = storyWorkspace(false, false, { emptyToc: true });
  assert.equal(compact.dialogs.some(dialog => dialog.open), false);
  const empty = storyWorkspace(true, false, { emptyToc: true, withNotes: false });
  assert.equal(empty.dialogs[0].open, true); assert.equal(empty.buttons[1].disabled, true);
});

test('published reader restores shared settings and keeps the active segment, edition and panels together',()=>{
  const root=new El(), settings=new El(), swap=new El(), segment=new El();
  root.dataset={work:'text-6f14593ddc5b97',mode:'study',lang:'both',pair:'source'};
  settings.getBoundingClientRect=()=>({bottom:120});
  const group=(key,values)=>values.map(value=>{const button=new El();button.dataset[key]=value;return button;});
  const views=group('view',['read','study','compare']);
  const pairs=group('compare',['source','versions']);
  settings.lists={'[data-view]':views,'[data-compare]':pairs};
  segment.id='FRONT-02-038';
  segment.getClientRects=()=>[{}];
  segment.getBoundingClientRect=()=>({top:root.dataset.mode==='read'?10:110});
  segment.matches=()=>false;
  root.lists={'.reading-translation [data-segment]':[segment],'[data-edition-link]':[swap]};
  root.select={'.reading-options':settings,'[data-docked][open]':{id:'ol-reader-footnotes'}};
  const location=new URL('https://example.test/text/read/d1797f100a278f/?view=compare&compare=versions&language=bogus#FRONT-02-038');
  swap.href=new URL('editions/C01/D1/p001/',location).href;
  const document={querySelector:()=>root,getElementById:()=>segment};
  let saved='view=read&language=both',offset=0;
  const localStorage={getItem:()=>saved,setItem:(k,v)=>{assert.equal(k,'biwoom:reader:v1:'+root.dataset.work);saved=v;}};
  const history={replaceState:(_state,_title,address)=>{location.href=address.href;}};
  const window={scrollBy:(_dx,dy)=>{offset+=dy;}};
  startModes({
    document,window,history,location,localStorage,URLSearchParams,URL,Event,CustomEvent,matchMedia:()=>({matches:true}),
  });
  assert.equal(root.dataset.mode,'compare');
  assert.equal(root.dataset.mode,'compare');
  assert.equal(pairs[1].attrs['aria-pressed'],'true');
  views[0].fire('click');
  assert.equal(location.searchParams.has('language'),false);
  assert.equal(offset,-100);
  views[2].fire('click');
  assert.equal(offset,0);
  assert.equal(location.hash,'#FRONT-02-038');
  swap.fire('click');
  assert.equal(new URL(swap.href).searchParams.get('panels'),'closed-footnotes');
  // The reader explicitly reopens the list before switching editions.
  root.removeAttribute('data-text-left-hidden');
  swap.fire('click');
  const target=new URL(swap.href);
  assert.equal(target.pathname,'/text/read/d1797f100a278f/editions/C01/D1/p001/');
  assert.equal(target.searchParams.get('panels'),'open-footnotes');
  assert.equal(target.searchParams.get('compare'),'versions');
  assert.equal(target.hash,location.hash);
  assert.equal(target.searchParams.get('view'),'compare');
  assert.equal(new URLSearchParams(saved).get('view'),'read');
  assert.equal(new URLSearchParams(saved).get('compare'),'versions');
});

test('시리즈 번역 구분을 전환하면 대상과 집계가 함께 바뀐다', () => {
  const document=new El(), controls=new El(), status=new El();
  const options=['all','archive','new'].map((scope,i)=>{
    const el=new El();
    el.dataset={scope,count:['2종 문헌 · 73개 문서','2종 문헌 · 72개 문서','1종 문헌 · 1개 문서'][i]};
    return el;
  });
  controls.lists={'[data-scope]':options};
  const cards=[['archive','new'],['archive']].map(tags=>{
    const card=new El();
    card.lists={'[data-translation]':tags.map(translation=>Object.assign(new El(),{dataset:{translation}}))};
    return card;
  });
  document.select={'[data-translation-filters]':controls,'[data-series-count]':status};
  document.lists={'[data-member]':cards};
  const script=fs.readFileSync('ol-core/src/components/common/SeriesShelf.astro','utf8').split('<script>')[1].split('</script>')[0];
  vm.runInNewContext(ts.transpileModule(script,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,{document});
  const [legacy,fresh] = cards[0].lists['[data-translation]'];
  options[2].fire('click');
  assert.equal(status.textContent,'1종 문헌 · 1개 문서');
  assert.ok(!cards[0].hidden && legacy.hidden && !fresh.hidden && cards[1].hidden);
  options[1].fire('click');
  assert.equal(status.textContent,'2종 문헌 · 72개 문서');
  assert.ok(!cards[0].hidden && !legacy.hidden && fresh.hidden && !cards[1].hidden);
  options[0].fire('click');
  assert.equal(status.textContent,'2종 문헌 · 73개 문서');
  assert.ok(!legacy.hidden && !fresh.hidden && cards.every(card=>!card.hidden));
  assert.deepEqual(options.map(b=>b.attrs['aria-pressed']),['true','false','false']);
});

test('권두의 고정 위치를 열면 순서에 관계없이 해당 묶음만 펼친다', () => {
  const groups = [new El(),new El()];
  const anchor = Object.assign(new El(),{tagName:'STRONG',closest:()=>groups[1]});
  groups[1].scrollIntoView = ()=>{groups[1].scrolled=true;};
  const document = new El(), search = new El();
  document.select = {'#text-material-search':search};
  document.lists = {'[data-text-material-group]':groups};
  document.getElementById = id => id==='text-group-0' ? anchor : null;
  const window = Object.assign(new El(),{location:{hash:'#text-group-0'}});
  evaluate('ol-core/src/lib/client/text-library.ts',{document,window}).initTextLibrary();
  assert.ok(!groups[0].open && groups[1].open && groups[1].scrolled);
});

test('정토십요 시리즈에서 24종과 공통 자료를 중복 없이 집계한다', () => {
  const editions=JSON.parse(fs.readFileSync('ol-core/public/translation/editions/catalog.json'));
  const byWork=new Map(), index=new Map();
  for (const r of editions.filter(r=>r.jungto && r.label==='검토본')) {
    index.set(r.url,r);
    if(!byWork.has(r.work)) byWork.set(r.work,[]);
    byWork.get(r.work).push({id:r.id,data:{url:r.url}});
  }
  const api=evaluate('ol-core/src/lib/library-series.ts',{}, {'../../scripts/lib/library-works.mjs':libraryWorks,
    './personal-editions':{defaultVersion:href=>index.get(href)}});
  const {jungtoWorkId}=libraryWorks;
  const work=(id,entries)=>({label:id,meta:{id},url:'/'+id+'/',count:entries.length,entries});
  const all=Array.from(byWork,([id,entries])=>work(id,entries));
  const host=all.find(w=>w.meta.id===jungtoWorkId);
  host.url=api.jungtoSeries.url;
  const [a,b]=api.authorSeries[0].members.map(id=>work(id,[{id,data:{url:id}}]));
  const added=work("text-new",[{id:"unit",data:{url:"/unit/"}}]);
  added.meta.data={seriesIds:["jizang"]};
  a.meta.data={seriesIds:["jizang"]};
  assert.equal(api.memberships(added)[0].id,"jizang");
  const members=api.seriesDirectory([added,b,a]).authors[0].works;
  assert.equal(members.length,3);
  assert.equal(members[2],added);
  added.meta.data.seriesIds=["missing"];
  assert.throws(()=>api.seriesDirectory([added]),/시리즈 ID/);
  assert.throws(()=>api.compilation([host]));
  const whole=api.compilation(all);
  assert.equal(whole.members.length,24);
  assert.deepEqual(Array.from(whole.parts,p=>p.entries.length),[14,9,10,17,24,36,36,41,46,88,28,32,10]);
  assert.equal(whole.entries.filter(e=>api.editionBasis(e).includes("추가 수록")).length,14);
  assert.equal(api.seriesDirectory([a,work(b.meta.id,[])]).authors[0].works.length,1);
  assert.equal(api.seriesDirectory([b,a]).authors[0].works[0],a);
  const rows=api.catalogRows(all);
  assert.equal(rows.length,24);
  assert.ok(rows.every(row=>api.memberships(row)[0].url===host.url && row.url!==host.url));
  assert.equal(api.catalogSummary(rows,all).label,'24종 문헌 · 391개 문서');
  const author=api.authorSeries[0];
  assert.throws(()=>api.validateSeries([author,author]));
  assert.throws(()=>api.validateSeries([author],new Set([a.meta.id])));
  assert.throws(()=>api.validateSeries([{...author,members:[a.meta.id,a.meta.id]}]));
  api.authorSeries.push({...author,id:'topic',members:[a.meta.id]});
  assert.equal(api.memberships(a).length,2);
  assert.equal(api.catalogSummary(api.catalogRows([a,b])).works,2);
  assert.equal(api.catalogSummary(api.catalogRows([a,b])).documents,2);
});

test('문헌의 단계별 공개 편수는 재발행을 중복 집계하지 않고 일부 공개와 편별 최신연구본을 구분한다', () => {
  const unit = (part, ...editions) => ({data:{part}, editions, latestEdition:editions[0]});
  const d1='C01/D1/p001', d2='C01/D2/p001', d5='C01/D5/p001';
  const full = summarizeEditions([unit('권두',d2,d1,'C01/D1/p002'), unit('권두',d2,d1)]);
  assert.equal(full.publication, '권두 2편 D1·D2 공개');
  assert.equal(full.primary, 'D2');
  const partial = summarizeEditions([
    unit('권두',d1,d2,d5), unit('권두',d2,d1), ...Array.from({length:3},()=>unit('본문',d1)),
  ]);
  assert.equal(partial.primary, 'mixed');
  assert.deepEqual(partial.editions.map(e=>e.count), [5,2,1]);
  assert.equal(partial.publication, 'D1 권두 2편 · 본문 3편 / D2 권두 2편 / D5 권두 1편 공개');
  assert.equal(summarizeEditions([]).publication, undefined);
});

function catalogFixture(extraCount = 0) {
  function panel(values) {
    const root=new El(), button=new El(), label=new El(), list=new El();
    const options=values.map(value => {
      const li=new El();
      li.dataset.value=value;
      li.textContent=value || '전체';
      li.scrollIntoView=()=>{};
      return li;
    });
    root.select={'button':button,'[data-selection]':label,'[role=listbox]':list};
    root.contains=node=>node===button || options.includes(node);
    list.lists={'[role=option]':options};
    list.hidden=true;
    return {root,button,list,options,label};
  }
  const category=panel(['','중관부','정토부']), stage=panel(['','legacy','D1','D2']);
  const document=new El(), form=new El(), body=new El(), query=new El(), status=new El(), empty=new El();
  const makeRow=(name,category,stage,date)=>{
    const el=new El();
    el.dataset={name,category,stage,date,latestStage:'D2',search:name};
    el.select={'[data-work-link]':new El()};
    return el;
  };
  const old=makeRow('삼론현의','중관부','legacy','2025'), current=makeRow('정토십요','정토부','D1 D2','2026');
  const d1=new El(), d2=new El();
  d1.dataset.edition='D1'; d2.dataset.edition='D2';
  current.lists={'[data-edition]':[d1,d2]};
  const byDate=new El(), th=new El();
  byDate.closest=()=>th;
  byDate.dataset.sort='date';
  const extra=Array.from({length:extraCount},(_,i)=>{
    const n=String(i+1).padStart(2,'0');
    return makeRow('추가 문헌 '+n,'정토부','D2','2026-01-'+n);
  });
  const rows=[old,current,...extra];
  body.lists={'[data-work-row]':rows};
  body.children=rows;
  body.append=(...items)=>{body.children=items};
  const opener=new El(), mobile=new El();
  mobile.matches=true;
  form.select={'.search-open':opener,'#query':query,'[data-picker=category]':category.root,'[data-picker=stage]':stage.root};
  document.select={'[data-catalog-tools]':form,'.catalog tbody':body,'#result-count':status,'#empty':empty};
  const more=new El();
  more.dataset.catalogMore='10';
  if (rows.length>10) document.select['[data-catalog-more]']=more;
  document.lists={'[data-sort]':[byDate]};
  evaluate('ol-core/src/lib/client/edition-catalog.ts',{document,window:{matchMedia:()=>mobile}}).initCatalog();
  return {opener,query,status,d1,d2,stage,category,old,current,empty,document,form,byDate,body,th,mobile,more,rows};
}

test('문헌 목록을 10종씩 더 보고 전체에서 검색·필터·정렬한다', () => {
  const {body,rows,more,status,query,category,stage,byDate,form,empty}=catalogFixture(29);
  const visible=()=>body.children.filter(row=>!row.hidden);
  assert.deepEqual(visible(),rows.slice(0,10));
  assert.equal(status.textContent,'목록 31건 중 10건 표시');
  for (const n of [20,30,31]) {
    assert.ok(!more.hidden);
    more.fire('click');
    assert.deepEqual(visible(),rows.slice(0,n));
  }
  assert.ok(more.hidden && rows[30].select['[data-work-link]'].focused);
  assert.equal(status.textContent,'목록 31건');
  category.options[2].fire('click');
  assert.deepEqual(visible(),rows.slice(1,11));
  more.fire('click');
  more.fire('click');
  assert.ok(more.hidden && visible().length===30);
  byDate.fire('click');
  assert.deepEqual(visible(),rows.slice(-10).reverse());
  more.fire('click');
  assert.deepEqual(visible(),rows.slice(-20).reverse());
  stage.options[2].fire('click');
  assert.deepEqual(visible(),[rows[1]]);
  assert.ok(more.hidden);
  form.fire('reset');
  assert.deepEqual(visible(),rows.slice(0,10));
  assert.ok(!more.hidden);
  query.value='추가 문헌 29';
  query.fire('input');
  assert.deepEqual(visible(),[rows[30]]);
  assert.ok(more.hidden);
  query.value='없음';
  query.fire('input');
  assert.ok(!empty.hidden && more.hidden && !visible().length);
});

test('문헌 선택 패널의 키보드, 복합 필터, 판 표시, 정렬과 초기화', () => {
  const {opener,query,status,d1,d2,stage,category,old,current,empty,document,form,byDate,body,th,mobile}=catalogFixture();
  assert.equal(opener.attrs['aria-expanded'],'false');
  opener.fire('click');
  assert.equal(opener.attrs['aria-expanded'],'true');
  assert.ok(query.focused);
  assert.equal(status.textContent,'목록 2건');
  assert.ok(d1.hidden && !d2.hidden);
  stage.button.fire('keydown',{key:'ArrowUp'});
  assert.ok(!stage.list.hidden && stage.options[3].focused);
  stage.options[3].fire('keydown',{key:'ArrowUp'});
  assert.ok(stage.options[2].focused);
  stage.options[2].fire('keydown',{key:'Enter'});
  assert.ok(stage.list.hidden && stage.button.focused && !d1.hidden && d2.hidden);
  assert.equal(stage.label.textContent,'D1');
  assert.ok(old.hidden && !current.hidden);
  category.button.fire('click');
  category.options[1].fire('click');
  assert.ok(!empty.hidden && current.hidden);
  category.button.fire('click');
  category.options[1].fire('keydown',{key:'Escape'});
  assert.ok(category.list.hidden && !empty.hidden);
  category.button.fire('click');
  document.fire('pointerdown',{target:query});
  assert.ok(category.list.hidden);
  form.fire('reset');
  assert.ok(empty.hidden && !d2.hidden && !current.hidden && !old.hidden);
  assert.equal(opener.attrs['aria-expanded'],'false');
  assert.ok(opener.focused);
  opener.fire('click');
  query.value='삼 론'.normalize('NFD');
  query.fire('input',{isComposing:true});
  assert.ok(!current.hidden);
  query.fire('compositionend');
  assert.ok(!old.hidden && current.hidden);
  current.dataset.search += ' 영봉 우익대사 선정 정토십요 중각서 성시(成時)';
  query.value='성시 중각서';
  query.fire('input');
  assert.ok(old.hidden && !current.hidden);
  current.dataset.search='정토부 정토십요 시리즈 불설아미타경요해';
  query.value='정토십요 요해'; query.fire('input');
  stage.options[3].fire('click');
  assert.equal(status.textContent,'목록 1건');
  query.value='인광 발간서'; query.fire('input');
  assert.equal(status.textContent,'목록 0건');
  form.fire('reset');
  byDate.fire('click');
  assert.equal(body.children[0],current);
  assert.equal(th.attrs['aria-sort'],'descending');
  byDate.fire('click');
  assert.equal(body.children[0],old);
  form.fire('reset');
  assert.equal(query.value,'');
  assert.ok(!old.hidden && !current.hidden && !th.hasAttribute('aria-sort'));
  mobile.matches=false;
  mobile.fire('change');
  query.value='정토';
  query.fire('input');
  mobile.matches=true;
  mobile.fire('change');
  assert.equal(opener.attrs['aria-expanded'],'true');
  query.fire('keydown',{key:'Escape',isComposing:true});
  assert.equal(query.value,'정토');
  stage.options[2].fire('click');
  query.fire('keydown',{key:'Escape'});
  assert.equal(opener.attrs['aria-expanded'],'false');
  assert.equal(query.value,'');
  assert.ok(old.hidden && !current.hidden && !d1.hidden);
  mobile.matches=false;
  mobile.fire('change');
  query.focused=false;
  form.fire('reset');
  assert.ok(query.focused && !old.hidden);
  assert.equal(opener.attrs['aria-expanded'],'true');
});

test('work overview opens the notes drawer after workspace layout only while its hash is current', () => {
  const reader = new El(), drawer = new El(), trigger = new El(), window = new El();
  reader.select = {'#ol-reader-footnotes': drawer, '[data-reader-footnotes-trigger]': trigger};
  const document = {querySelector: () => reader, getElementById: () => null};
  const location = {hash: '#ol-reader-footnotes'};
  const frames = [], opened = [];
  evaluate('ol-core/src/lib/client/reader-tools.ts', {
    document, window, location, requestAnimationFrame: fn => frames.push(fn),
  }, {
    './reader-drawer': {createReaderDrawer: () => ({open(source) { opened.push(source); return true; }})},
  }).initReaderTools();
  assert.equal(opened.length, 0);
  frames.shift()();
  assert.deepEqual(opened, [trigger]);
  window.fire('hashchange');
  location.hash = '#other';
  frames.shift()();
  assert.equal(opened.length, 1);
});

test('edition menu supports keyboard selection, dismissal and outside clicks', () => {
  const root=new El(), picker=new El(), summary=new El(), settings=new El();
  const document=new El(), first=new El(), second=new El();
  document.querySelector=()=>root;
  document.getElementById=()=>null;
  document.activeElement=summary;
  for (const el of [first,second,summary]) el.focus=()=>{document.activeElement=el;};
  picker.select={summary};
  picker.lists={'[data-edition-link]':[first,second]};
  picker.contains=el=>[first,second,summary].includes(el);
  root.select={'.reading-options':settings,'[data-edition-choice]':picker};
  root.dataset={mode:'study',lang:'both',pair:'source'};
  startModes({
    document, location:new URL('https://example.test/text/read/unit/'), URLSearchParams, Event,
  });
  picker.fire('keydown',{key:'ArrowDown'});
  assert.ok(picker.open);
  assert.equal(document.activeElement,first);
  picker.fire('keydown',{key:'ArrowUp'});
  assert.equal(document.activeElement,second);
  picker.fire('keydown',{key:'Escape'});
  assert.equal(picker.open,false);
  assert.equal(document.activeElement,summary);
  picker.fire('keydown',{key:'End'});
  document.fire('click',{target:root});
  assert.equal(picker.open,false);
});

test('desktop tab row closes the active drawer and returns keyboard focus', () => {
  const h=workspace();
  const trigger=new El();
  const controller=evaluate('ol-core/src/lib/client/reader-drawer.ts',{
    document:{body:h.body},window:h.window,CustomEvent,
  }).createReaderDrawer(h.notes,trigger,null);
  const button=new El();
  button.click=()=>controller.close();
  h.notes.select={'.ol-reader-toc-head button':button};
  h.toc.open=false;
  controller.open();
  h.closeAid.fire('click');
  assert.equal(h.notes.open,false);
  assert.equal(trigger.focused,true);
});

test('locator-only SL13 compares both translations, with complete edition keys and no source toggle',()=>{
  const keys=['C01/D1/p001','C01/D2/p003'];
  for (const [selected,other] of [keys,keys.slice().reverse()]) {
    const root=new El(),settings=new El(),menu=new El(),label=new El(),hero=new El(),link=new El();
    root.dataset={mode:'study',lang:'both',pair:'versions',work:'SL13'};
    const segment=new El();
    segment.id='SL13-001-S003';
    segment.getBoundingClientRect=()=>({top:100});
    segment.getClientRects=()=>[{}];
    settings.getBoundingClientRect=()=>({bottom:90});
    const item=(field,value)=>{const el=new El();el.dataset[field]=value;return el;};
    const peer=item('against',other),button=item('view','compare'),pair=item('compare','versions');
    const row=item('other',other),note=item('other',other);
    peer.dataset.code=other;
    hero.dataset.currentEdition=selected;
    menu.setAttribute('data-peer-choice','');
    menu.select={'summary':new El(),'[data-peer-label]':label};
    menu.lists={'[data-against]':[peer]};
    settings.lists={'[data-compare]':[pair],'[data-view]':[item('view','study'),button],'[data-against]':[peer]};
    root.select={'.reading-options':settings,'[data-peer-choice]':menu,'[data-current-edition]':hero};
    root.lists={'[data-other]':[row,note],'.reading-translation [data-segment]':[segment],'[data-edition-link]':[link]};
    const location=new URL('https://example.test/text/read/a/editions/'+selected+'/?compare=source&against=C01/D2/p002');
    link.href=new URL('/text/read/a/editions/'+other+'/',location).href;
    const document=Object.assign(new El(),{querySelector:()=>root,getElementById:()=>null});
    const history={replaceState:(_state,_title,value)=>{location.href=value.href;}};
    startModes({
      document,window:{scrollBy(){}},history,location,URLSearchParams,URL,Event,CustomEvent,matchMedia:()=>({matches:false}),
      localStorage:{getItem:()=> 'compare=source&language=zh',setItem(){}},
    });
    button.fire('click');
    assert.equal(root.dataset.mode,'compare');
    assert.equal(root.dataset.pair,'versions');
    assert.equal(label.textContent,other);
    assert.equal(pair.attrs['aria-pressed'],'true');
    assert.equal(location.searchParams.get('against'),other);
    assert.equal(row.hidden,false);
    assert.equal(note.hidden,false);
    link.fire('click');
    assert.equal(new URL(link.href).searchParams.get('against'),selected);
    assert.equal(new URL(link.href).hash,'#SL13-001-S003');
  }
});

test('D1 and D5 keep the selected pair, notes and segment, including invalid partner fallback',()=>{
  const root=new El(), settings=new El(), menu=new El(), label=new El(), hero=new El(), link=new El();
  root.dataset={mode:'read',lang:'ko',pair:'source',work:'test'};
  const segment=new El();
  segment.id='FRONT-02-038';
  segment.getBoundingClientRect=()=>({top:100});
  segment.getClientRects=()=>[{}];
  settings.getBoundingClientRect=()=>({bottom:90});
  const group=(key,values)=>values.map(value=>{const el=new El();el.dataset[key]=value;return el;});
  const keys=['C01/D5/p001','C01/D2/p001'];
  hero.dataset.currentEdition='C01/D1/p001';
  const choices=group('against',keys);
  choices.forEach(el=>{ el.dataset.code=el.dataset.against.split('/')[1]; });
  const rows=group('other',keys),notes=group('other',keys);
  menu.setAttribute('data-peer-choice','');
  menu.select={'summary':new El(),'[data-peer-label]':label};
  menu.lists={'[data-against]':choices};
  settings.lists={'[data-compare]':group('compare',['source','versions']),'[data-view]':group('view',['read','compare']),'[data-against]':choices};
  root.select={'.reading-options':settings,'[data-peer-choice]':menu,'[data-current-edition]':hero};
  root.lists={'[data-other]':[...rows,...notes],'.reading-translation [data-segment]':[segment],'[data-edition-link]':[link]};
  const location=new URL('https://example.test/text/read/a/editions/C01/D1/p001/?view=compare&compare=versions&against=unknown');
  link.href=new URL('/text/read/a/editions/C01/D5/p001/',location).href;
  const document=Object.assign(new El(),{querySelector:()=>root,getElementById:()=>null});
  const history={replaceState:(_state,_title,value)=>{location.href=value.href;}};
  startModes({
    document,window:{scrollBy(){}},history,location,URLSearchParams,URL,Event,CustomEvent,matchMedia:()=>({matches:false}),
  });
  const check=index=>{
    assert.equal(label.textContent,choices[index].dataset.code);
    for(const elements of [rows,notes]) assert.deepEqual(elements.map(e=>e.hidden),[index!==0,index!==1]);
    assert.equal(choices[index].attrs['aria-pressed'],'true');
    assert.equal(hero.dataset.currentEdition,'C01/D1/p001');
  };
  check(0);
  for (const index of [1,0]) {
    choices[index].fire('click');
    check(index);
    assert.equal(location.searchParams.get('against'),keys[index]);
    assert.equal(location.hash,'#FRONT-02-038');
  }
  link.fire('click');
  assert.equal(new URL(link.href).searchParams.get('against'),hero.dataset.currentEdition);
  assert.equal(new URL(link.href).hash,location.hash);
});

for(const mobileStart of [true,false]) test('reading drawer supports both layouts, initial mobile='+mobileStart,()=>{
  const root=new El(), settings=new El(), trigger=new El(), first=new El(), picker=new El();
  const media=Object.assign(new El(),{matches:mobileStart});
  const document=Object.assign(new El(),{querySelector:()=>root,getElementById:()=>null,activeElement:null});
  settings.contains=target=>[settings,first,picker].includes(target);
  trigger.contains=target=>target===trigger;
  settings.select={'summary, button:not([disabled])':first};
  settings.lists={'details[open]':[picker]};
  root.dataset={work:'test',mode:'study',lang:'both',pair:'source'};
  root.select={'.reading-options':settings,'[data-reading-toggle]':trigger};
  startModes({
    document,window:{matchMedia:q=>{assert.equal(q,'(max-width: 980px)');return media;}},
    location:new URL('https://example.test/text/read/one/'),URLSearchParams,URL,Event,
  });
  const check=open=>{
    assert.equal(settings.hidden,!open);
    assert.equal(settings.hasAttribute('data-reading-open'),open);
    assert.equal(trigger.attrs['aria-expanded'],String(open));
    assert.equal(trigger.attrs['aria-label'],open?'읽기 설정 닫기':'읽기 설정 열기');
  };
  check(!mobileStart);
  if (!mobileStart) {
    document.fire('click',{target:new El()});
    check(true);
    trigger.fire('click',{detail:1});
    check(false);
    trigger.fire('click',{detail:1});
    check(true);
    root.fire('keydown',{key:'Escape',target:trigger});
    check(false);
    media.matches=true;
    media.fire('change');
  }
  check(false);
  trigger.fire('click',{detail:1});
  document.fire('click',{target:trigger});
  document.fire('click',{target:first});
  check(true);
  trigger.fire('click',{detail:1});
  check(false);
  trigger.fire('click',{detail:0});
  assert.ok(first.focused);
  picker.open=true;
  root.fire('keydown',{key:'Escape',target:first,defaultPrevented:true});
  check(true);
  root.fire('keydown',{key:'Escape',target:first});
  check(false);
  assert.ok(trigger.focused && !picker.open);
  trigger.fire('click');
  document.fire('click',{target:new El()});
  check(false);
  trigger.fire('click');
  media.matches=false;
  media.fire('change');
  check(true);
  trigger.fire('click');
  check(false);
  trigger.fire('click');
  check(true);
  media.matches=true;
  media.fire('change');
  check(false);
});

test('the desktop and mobile document panels reveal the selected chapter without scrolling the article',()=>{
  const h=workspace({opened:false,wideScreen:false});
  const active=new El(), strip=new El(), tab=new El();
  active.getBoundingClientRect=()=>({top:1220,bottom:1260,height:40});
  h.list.select={'[aria-current="page"]':active};
  for(const container of [h.left,h.mobile]){
    container.clientHeight=400;container.scrollTop=0;
    container.getBoundingClientRect=()=>({top:20,bottom:420});
  }
  h.leftBtn.fire('click');
  assert.equal(h.list.parentElement,h.left);
  assert.equal(h.left.scrollTop,1020);
  h.root.select['.ol-text-parts']=strip;
  strip.clientWidth=460;strip.scrollWidth=1880;strip.scrollLeft=0;
  strip.select={'[aria-current="location"]':tab};
  strip.getBoundingClientRect=()=>({left:10,right:470});
  tab.getBoundingClientRect=()=>({left:980,right:1080,width:100});
  h.narrow.matches=true;
  h.narrow.fire('change');
  assert.equal(strip.scrollLeft,790);
  h.leftBtn.fire('click');
  assert.ok(h.mobile.open);
  assert.equal(h.list.parentElement,h.mobileSlot);
  assert.equal(h.mobile.scrollTop,1020);
});

test('대조판의 동일 번호 역주가 해당 판의 서지와 본문으로 돌아가며 구절이 다르면 대조하지 않는다', async () => {
  for (const same of [true,false]) {
    const make=()=>Object.assign(new El(),{getAttribute(k){return this.attrs[k];}});
    const reader=make(), message=make(), drawer=make(), button=make(), column=make(), ref=make(), note=make(), notes=make();
    const row=make(), columns=make(), peer=make(), other=make();
    const intro=make(), peerIntro=make(), introRef=make(), introNote=make();
    const key='C01/D2/p001';
    reader.dataset={personalPeer:'/peer/',mode:'compare',pair:'versions'};
    reader.select={'[data-personal-message]':message,'.ol-reader-footnotes-content':drawer,'[data-against]':button};
    reader.select['.edition-intro']=intro;
    button.setAttribute('data-against',key);
    button.dataset={against:key,peerHref:'/peer/'};
    row.id='unit-1';
    row.select={'.reading-columns':columns};
    reader.lists={'.aligned-passage':[row]};
    peer.dataset.personalEdition=key;
    peer.lists={'.aligned-passage':[other]};
    peer.select={'.ol-reader-footnotes-content [data-footnotes]':notes};
    peer.select['.edition-intro .reading-target']=peerIntro;
    other.id=same ? row.id : 'unit-2';
    other.select={'.reading-target':column};
    ref.id='user-content-fnref-1';note.id='user-content-fn-1';
    ref.setAttribute('href','#'+note.id);
    ref.setAttribute('data-footnote-ref','');
    note.dataset.footnoteReturn='#'+ref.id;
    column.lists={'[id]':[ref],'a[href^="#"]':[ref]};
    introRef.id='user-content-fnref-2';introNote.id='user-content-fn-2';
    introRef.setAttribute('href','#'+introNote.id);
    introRef.setAttribute('data-footnote-ref','');
    introNote.dataset.footnoteReturn='#'+introRef.id;
    peerIntro.lists={'[id]':[introRef],'a[href^="#"]':[introRef]};
    notes.lists={'[id]':[note,introNote],'[data-footnote-return]':[note,introNote]};
    let ready=false;
    reader.addEventListener('reader:comparison-ready',()=>{ready=true;});
    const load=evaluate('ol-core/src/lib/client/personal-reader.ts',{
      document:{querySelector:()=>reader}, URL, Event, location:new URL('https://example.org/main/'),
      AbortController,
      DOMParser:class {parseFromString(){return {querySelector:()=>peer};}},
      fetch:async()=>({ok:true,text:async()=>''})
    }).initPersonalReader();
    await load(button);
    assert.equal(ready,same);
    if (same) {
      assert.equal(columns.children[0],column);
      assert.equal(intro.children[0],peerIntro);
      assert.equal(introRef.attrs.href,'#peer-C01-D2-p001-user-content-fn-2');
      assert.equal(introNote.dataset.footnoteReturn,'#'+introRef.id);
      assert.equal(drawer.children[0],notes);
      assert.equal(notes.dataset.other,key);
      assert.equal(ref.attrs.href,'#peer-C01-D2-p001-user-content-fn-1');
      assert.equal(note.dataset.footnoteReturn,'#'+ref.id);
    } else {
      assert.equal(intro.children.length+columns.children.length+drawer.children.length,0);
      assert.match(message.textContent,/불러오지 못했습니다/);
    }
  }
});

test('편별 네 단계와 정정판, 마감 차수, 다음 편의 같은 단계 선택',()=>{
  const keys=['C01/D5/p001','C01/D1/p001','C01/R1/p001','C01/D2/p011','C01/D2/p002'];
  const select=keys=>selectVersions(keys.map(key=>({key})));
  const view=select(keys);
  assert.deepEqual(view.current.map(v=>v.key),['C01/D1/p001','C01/D2/p011','C01/D5/p001','C01/R1/p001']);
  assert.equal(view.latest.key,'C01/R1/p001');
  assert.equal(select([...keys,'C02/D1/p001']).latest.key,'C02/D1/p001');
  assert.equal(select([...keys,'C02/R2/p001']).current.at(-1).key,'C02/R2/p001');
  assert.equal(select(keys.slice(0,2)).latest.key,'C01/D5/p001');
  assert.equal(select(['C01/D1/p001']).latest.key,'C01/D1/p001');
  assert.equal(matchingEdition(['C02/D2/p003'],'C01/D2/p001'),'C02/D2/p003');
  assert.equal(matchingEdition(['C02/R2/p002'],'C01/R1/p001'),'C02/R2/p002');
  assert.equal(matchingEdition(['C01/D1/p001'],'C01/D5/p001'),undefined);
  assert.equal(personalStage('C01/D5/p001').label,'감수본');
  assert.equal(personalStage('C02/R2/p001').label,'공개본');
  for(const key of ['C00/D2/p001','C01/D3/p001','C01/R2/p001','C01/D1/p000']) assert.throws(()=>personalStage(key));
});

test('불전문학 두 종의 보존판만 초역으로 분류하고 후속 검토본과 구분한다',()=>{
  for(const work of ['story-79331fa2225569','story-0c9c534969dce6']){
    const item={work,id:'unit',label:'검토본',key:'C01/D2/p001',path:'unit/C01/D2/p001'};
    const first=readerVersion({...item,archiveHash:'fixed'});
    assert.equal(first.key,'C01/D1/p001');
    assert.equal(first.label,'초역본');
    assert.equal(first.storedKey,item.key);
    assert.equal(first.path,item.path);
    const restored=readerVersion({...item,archiveHash:'fixed',formerKey:first.key});
    assert.equal(restored.key,'C01/D2/p001');
    assert.equal(restored.label,'검토본');
    assert.equal(readerVersion({...item,archiveHash:'fixed',formerKey:item.key}).key,'C01/D1/p001');
    assert.throws(()=>readerVersion({...item,formerKey:first.key}));
    const later=readerVersion({...item,key:'C01/D2/p002',path:'unit/C01/D2/p002'});
    assert.equal(later.label,'검토본');
    assert.equal(selectVersions([later,first]).current.length,2);
    assert.equal(readerVersion({...item,work:'other',archiveHash:'fixed'}).label,'검토본');
    assert.throws(()=>selectVersions([first,first]));
  }
});

// Exercise the production loader without writing mock releases to the public catalogue.
test('인계판 네 단계에서 최신판과 대조 대상, 감수 여부와 구절 대응을 검증한다',async()=>{
  const path=await import('node:path');
  const crypto=await import('node:crypto');
  const editions=await import('./lib/reader-editions.mjs');
  const sources=new Map();
  const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
  const put=(name,data)=>{
    const bytes=Buffer.from(JSON.stringify(data));
    sources.set(path.resolve('ol-core/public/translation/editions',name),bytes);
    return sha(bytes);
  };
  const id='unit', work='book', url='/text/read/unit/', title='모의 자료';
  const catalogue=[];
  for(const key of ['C01/D2/p001','C01/D5/p001','C01/R1/p001','C01/D1/p001','C01/D2/p002']){
    const stage=personalStage(key);
    const folder=id+'/'+key;
    const files={
      'edition.json':put(folder+'/edition.json',{id,key,work,title,body:'<a id="a"></a>\n\n역문',anchors:['a']}),
      'checks.json':put(folder+'/checks.json',{stage:stage.key,label:stage.label,detail:stage.detail,
        human:stage.key==='human'||stage.key==='final',summary:stage.text})
    };
    const manifest=put(folder+'/manifest.json',{schema:'biwoom.edition/2',id,url,key,stage:stage.key,files,newTranslation:false});
    catalogue.push({id,key,work,url,path:folder,label:stage.label,manifest});
  }
  put('catalog.json',catalogue);
  put('models.json',{schema:'biwoom.edition-models/1',works:{[work]:{
    title,draft:'draft',reviewed:'reviewed',editionsHash:sha(catalogue.map(v=>v.manifest).sort().join('\n'))}}});
  const api=evaluate('ol-core/src/lib/personal-editions.ts',{},{
    'node:fs':{readFileSync:name=>sources.get(name)??fs.readFileSync(name)},
    'node:path':path, 'node:crypto':crypto,
    '../../scripts/lib/reader-editions.mjs':editions,
    '../../scripts/lib/jungto-edition.mjs':await import('./lib/jungto-edition.mjs'),
    '../../scripts/lib/reader-document.mjs':await import('./lib/reader-document.mjs')
  });
  const book=api.personalEdition(url);
  assert.equal(book.item.key,'C01/R1/p001');
  assert.equal(book.checks.human,true);
  assert.deepEqual(Array.from(book.list,v=>v.label),['초역본','검토본','감수본','공개본']);
  assert.deepEqual(Array.from(book.peers,v=>v.key),['C01/D1/p001','C01/D2/p002','C01/D5/p001']);
  assert.equal(api.personalEdition(url,'C01/D2/p001').latest,book.item);
  assert.equal(api.personalEdition(url,'C01/D1/p001').checks.human,false);
  assert.equal(api.personalEdition(url,'C01/D5/p001').peer.key,book.item.key);
  assert.throws(()=>api.personalEdition(url,'C01/D5/p002'),/판 미등록/);
  put('unit/C01/D5/p001/checks.json',{human:false});
  assert.throws(()=>api.personalEdition(url,'C01/D5/p001'),/지문 불일치/);
});
