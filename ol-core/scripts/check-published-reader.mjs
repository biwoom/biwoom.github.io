import './check-jungto.mjs';
import {editionLabel,readerEditionKeys} from './lib/translation-v1/edition-label.mjs';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import { parse } from 'parse5';
import { requireWork } from './lib/translation-v1/cli.mjs';
import { readRegistry } from './lib/content.mjs';
import { projectDocuments } from './lib/translation-v1/projects.mjs';
import vm from 'node:vm';
import { projectPaths } from './lib/paths.mjs';
import {matchingEdition} from "./lib/reader-editions.mjs";
import { editionModels, standardFiles, loadProjects, identity, readerDocument, editionKeys, latestEdition, abbreviationsForUnit, comparisonKeys } from './lib/translation-v1/projects.mjs';

const {dist} = projectPaths();
const read = route => fs.readFileSync(path.join(dist, route, 'index.html'),'utf8');
const catalog = JSON.parse(fs.readFileSync(path.join(dist,'search/catalog.json'),'utf8'));
const originals = JSON.parse(fs.readFileSync(path.join(dist,'search/originals.json'),'utf8'));
const attr = (el,key) => el?.attrs?.find(a=>a.name===key)?.value;
const walk = el => [el,...(el.childNodes??[]).flatMap(walk)];
const plain = el => el.nodeName==='#text' ? el.value : (el.childNodes??[]).map(plain).join('');
const text = s=>s.replace(/\s+/g,' ').trim();
let pages=0, markers=0, redirects=0;
const registry=readRegistry();
let citations=0;
const projects=loadProjects();
for (const project of projects) {
  const expected=standardFiles(project);
  // Match the two original pilot downloads even when reader terminology changes.
  if (project.id==='samnon-sl13') {
    const pilotManifests = {
      p001:'aceae81be3108081742d17e5dd9f0d3da8a5eee30c37fbc23dce67cd0de9821e',
      p002:'69dfddde8ce052a6ba28e7e4ae142d2429029e652e0ced8649d2cef4fd4abb8d'
    };
    for (const [number,digest] of Object.entries(pilotManifests)) {
      const name='001/C01/D2/'+number+'/manifest.json';
      assert.equal(createHash('sha256').update(expected.get(name)).digest('hex'),digest,name);
    }
  }
  const root=path.join(dist,'translation/standard');
  for(const [name,body] of expected) if(name.startsWith('v2/')) {
    const file=path.join(root,'v2',project.id,name.slice(3));
    assert.equal(fs.readFileSync(file,'utf8'),body,file);
  }
  if(project.library.v4) {
    const dir=path.join(root,'v2',project.id);
    const files=fs.readdirSync(dir,{recursive:true}).filter(n=>fs.statSync(path.join(dir,n)).isFile());
    assert.deepEqual(files.sort(),[...project.library.v4.files.keys()].sort());
    for(const file of files) expected.delete('v2/'+file);
    if(!expected.size) continue;
  }
  const dir=path.join(root,project.id);
  const files=fs.readdirSync(dir,{recursive:true}).filter(name=>fs.statSync(path.join(dir,name)).isFile());
  assert.deepEqual(files.sort(),[...expected.keys()].sort(),'표준 공개 파일 목록 '+project.id);
  for (const [name,body] of expected) {
    assert.ok(fs.readFileSync(path.join(dir,name),'utf8')===body,'표준 공개 파일 불일치 '+name);
  }
}
const documents=projectDocuments(projects);
const historyPages=new Map();
for(const workId of new Set(documents.map(d=>d.workId))) {
  const base=requireWork(workId,registry)+'editions/';
  const archived=documents.filter(d=>d.workId===workId).flatMap(d=>d.archive);
  if(!archived.length) {
    assert.ok(!fs.existsSync(path.join(dist,base,'index.html')),base);
    continue;
  }
  const body=read(base),nodes=walk(parse(body));
  historyPages.set(workId,{base,nodes});
  assert.ok(!catalog.some(d=>d.url===base));
  assert.ok(!fs.readFileSync(path.join(dist,'sitemap-0.xml'),'utf8').includes(base));
  assert.doesNotMatch(body,/data-pagefind-body|data-current-edition|data-segment=|data-edition-choice|data-footnote-ref/);
  assert.equal(nodes.filter(n=>attr(n,'data-previous-key')).length,archived.length);
  assert.equal(nodes.filter(n=>attr(n,'data-previous-editions')!==undefined && attr(n,'aria-current')==='page').length,1);
}
for (const project of projects) for (const unit of project.library.units) {
  const {library,id:projectId,abbreviations}=project;
  const {url,id} = identity(projectId,unit);
  const allKeys=editionKeys(library,unit);
  const visible=readerEditionKeys(allKeys);
  const lazy=library.contractVersion==='1.5.0';
  const latest=latestEdition(library,unit);
  const original=projectId==='jungto-front';
  const fixed = key=>url+'editions/'+key+'/';
  const records = catalog.filter(row=>row.id===id || row.url.startsWith(url));
  assert.equal(records.length,1);
  assert.equal(records[0].url,url);
  const passages = originals.find(item=>item.url===url)?.passages;
  if(!library.get(unit,latest).v4) assert.ok(passages?.length,unit);
  for (const key of [undefined,...allKeys]) {
    const route = key ? fixed(key) : url;
    const html = read(route);
    const historyPage=historyPages.get(project.workId);
    const token=url.split('/')[3];
    const archive=documents.find(d=>d.url===url).archive;
    if(key && !visible.includes(key)) {
      const id='ed-'+token+'-'+key.replaceAll('/','-');
      const target=historyPage.base+'#'+id;
      for(const page of [html,read('/hub'+route)]) {
        assert.doesNotMatch(page,/data-current-edition|data-segment=|data-pagefind-body|data-footnote-ref|data-reader-section/);
        assert.ok(page.includes('content="noindex"') && page.includes('0;url='+target+'"'),route);
        const tree=walk(parse(page));
        const a=tree.find(n=>n.tagName==='a');
        assert.equal(attr(a,'href'),target);
        let destination;
        const href='https://biwoom.github.io'+target;
        vm.runInNewContext(plain(tree.find(n=>n.tagName==='script')),{
          document:{getElementById:()=>({href,hasAttribute:name=>attr(a,name)!==undefined})},
          URL,location:{search:'?view=compare&underline=test',hash:'#fn-old',replace:to=>{destination=to;}}
        },{timeout:1000});
        assert.equal(destination,href);
      }
      const items=historyPage.nodes.filter(n=>attr(n,'id')===id);
      assert.equal(items.length,1);
      const item=items[0],row=archive.find(r=>r.key===key);
      assert.equal(attr(item,'data-previous-key'),key);
      assert.doesNotMatch(plain(item),/타 계열 AI 교차감수/);
      const links=walk(item).map(n=>attr(n,'href'));
      assert.ok(links.includes(row.href) && links.includes(fixed(row.latest)));
      if(row.reading) assert.ok(links.includes(row.reading));
      assert.ok(plain(item).includes(row.title) && plain(item).includes(row.published));
      const downloads=walk(item).filter(n=>attr(n,'download'));
      assert.equal(downloads.length,Number(row.download));
      if(downloads.length) assert.equal(JSON.parse(fs.readFileSync(path.join(dist,attr(downloads[0],'href')))).key,key);
      redirects++;
      continue;
    }
    assert.match(html, /<main [^>]*data-mode="study"[^>]*data-text-workspace/);
    const init=html.indexOf('data-reader-view-init');
    assert.ok(init>0 && init<html.indexOf('data-reader-resizable-grid'),route+' 첫 패널 배치');
    const primary = readerDocument(library,unit,key,null);
    const pin=primary.v4 ? project.pin : (library.legacy??project).pin;
    const groups=primary.v4?.groups??abbreviationsForUnit(abbreviations,library.legacy?.library??library,unit,primary.key);
    assert.equal(primary.key,key??latest);
    const keys=allKeys.filter(k=>visible.includes(k) || k===primary.key);
    const peers = comparisonKeys(library,unit,primary.key).filter(k=>visible.includes(primary.key) && visible.includes(k)).map(k=>readerDocument(library,unit,k,null));
    const cycle=primary.key.split('/')[0];
    const modern=rule=>['0.10','research-0.11.0'].includes(rule);
    const sameRule=k=>modern(library.get(unit,k).manifest.rule)===modern(primary.rule);
    const released=new Set(keys.filter(k=>sameRule(k) && k.startsWith(cycle+'/')).map(k=>k.split('/')[1]));
    assert.equal(html.includes('data-pagefind-body'),!key,route);
    for(const other of peers) assert.ok(html.includes('href="'+fixed(other.key)+'"'),route);
    assert.ok(html.includes(primary.key));
    assert.doesNotMatch(html,/simulation|check-candidate|development\/v05|staging\/v05|data\/preview|\.jsonl"\s*type="application\/json"/);
    const nodes=walk(parse(html));
    assert.ok(text(plain(nodes[0])).includes(text(primary.warning)));
    const hero=nodes.filter(n=>attr(n,'data-current-edition'));
    assert.deepEqual(hero.map(n=>attr(n,'data-current-edition')),[primary.key],route);
    assert.equal(attr(hero[0],'data-latest-key'),latest);
    assert.doesNotMatch(html,/기본판|최신판|AI 학술감수/);
    assert.ok(plain(hero[0]).includes(editionLabel(primary.key.split('/')[1],primary.key===latest)));
    const saved=JSON.parse(attr(nodes.find(n=>attr(n,'data-save-entry')),'data-save-entry'));
    assert.equal(saved.edition,primary.key);
    assert.equal(saved.href,fixed(primary.key));
    const menuLinks=walk(nodes.find(n=>attr(n,'data-edition-choice')!==undefined));
    const choicesInMenu=menuLinks.filter(n=>attr(n,'data-edition-link')!==undefined);
    assert.deepEqual(choicesInMenu.map(n=>attr(n,'href')),keys.map(fixed),route);
    choicesInMenu.forEach((n,i)=>assert.ok(plain(n).includes(keys[i]),route+' 전체 판 번호 '+keys[i]));
    assert.deepEqual(menuLinks.filter(n=>attr(n,'href')).map(n=>attr(n,'href')),keys.map(fixed),route+' 판 선택 내부 링크');
    const tabs=nodes.filter(n=>attr(n,'data-previous-editions')!==undefined);
    assert.deepEqual(tabs.map(n=>attr(n,'href')),historyPage?[historyPage.base+(archive.length?'#unit-'+token:'')]:[]);
    for(const prior of archive) assert.ok(!nodes.some(n=>attr(n,'href')===fixed(prior.key)),route+' 이전판 본문 링크');
    if(primary.v4) {
      assert.deepEqual(nodes.filter(n=>attr(n,'data-against')).map(n=>attr(n,'data-against')),peers.map(p=>p.key));
      assert.equal(nodes.some(n=>attr(n,'data-compare')==='versions'),!!peers.length);
      assert.equal(nodes.some(n=>attr(n,'data-compare')==='source'),primary.v4.hasOriginal);
      if(!primary.v4.hasOriginal && peers.length) assert.ok(nodes.some(n=>attr(n,'data-pair')==='versions'),route);
      const ids=new Map(nodes.filter(n=>attr(n,'id')).map(n=>[attr(n,'id'),n]));
      assert.equal(ids.size,nodes.filter(n=>attr(n,'id')).length,route+' 중복 ID');
      assert.equal(nodes.some(n=>attr(n,'data-view')==='compare'),primary.v4.hasOriginal || peers.length>0,route);
      assert.ok(!nodes.some(n=>attr(n,'data-language')==='zh'),route);
      assert.ok(html.includes(primary.v4.commit) && html.includes(primary.v4.release),route);
      for(const name of ['checks','edition','manifest']) assert.ok(html.includes('/translation/standard/v2/'+projectId+'/'+primary.citation+'/'+name+'.json'));
      for(const p of primary.paragraphs) {
        const section=walk(ids.get(p.id));
        assert.equal(attr(section[0],'data-source-address'),p.address);
        const sources=section.filter(n=>attr(n,'data-source-lang'));
        assert.deepEqual(sources.map(n=>[attr(n,'lang'),attr(n,'dir'),plain(n)]),p.originals.map(r=>[r.lang,r.dir??'auto',r.text]));
        for(const doc of [primary,...peers]) {
          const row=section.find(n=>attr(n,'data-version')===doc.key);
          assert.equal(attr(row,'lang'),doc.v4.targetLang);
          const pieces=doc.paragraphs.find(r=>r.id===p.id).parts;
          assert.equal(text(walk(row).filter(n=>attr(n,'data-translation-run')!==undefined)
            .flatMap(n=>n.childNodes).map(n=>n.tagName==='sup'?'['+attr(walk(n).find(c=>c.tagName==='a'),'data-note')+']':plain(n)).join('')),
            text(pieces.map(part=>part.text??'['+part.noteId+']').join('')),route);
          for(const ref of walk(row).filter(n=>attr(n,'data-note'))) {
            const note=ids.get(attr(ref,'href').slice(1));
            assert.ok(plain(note).includes(doc.paragraphs.flatMap(p=>p.notes).find(n=>n.id===attr(ref,'data-note')).body));
            assert.ok(ids.has(attr(note,'data-footnote-return').slice(1)));
            markers++;
          }
        }
      }
      if(!key) for(const lang of Object.keys(primary.v4.searchBlocks)) {
        const rows=JSON.parse(fs.readFileSync(path.join(dist,'search','originals-'+lang+'.json')));
        const expected=primary.paragraphs.flatMap(p=>p.originals.filter(s=>s.lang===lang &&
          primary.v4.sources.find(src=>src.id===s.sourceId).rights.search).map(s=>s.text));
        assert.deepEqual(rows.find(r=>r.url===url).passages.map(item=>item[1]),expected);
      }
      pages++;
      continue;
    }
    if (pin.work) {
      const title = primary.metadata.title;
      assert.equal(text(plain(nodes.find(n=>n.tagName==='h1'))),text(title),route);
      assert.ok(plain(nodes.find(n=>n.tagName==='title')).includes(title),route);
      assert.equal(saved.title,title,route);
    }
    assert.equal(attr(nodes.find(n=>attr(n,'data-copy-url')),'data-copy-url'),fixed(primary.key));
    const heroLinks=walk(hero[0]).filter(n=>n.tagName==='a');
    assert.ok(heroLinks.every(n=>attr(n,'href')!==route),'hero self-link '+route);
    const switchLinks=heroLinks.filter(n=>attr(n,'data-latest-edition'));
    assert.deepEqual(switchLinks.map(n=>attr(n,'href')),primary.key===latest?[]:[fixed(latest)]);
    if(primary.key!==latest) assert.ok(plain(switchLinks[0]).includes(latest.split('/')[1]));
    else assert.ok(plain(hero[0]).includes(editionLabel(latest.split('/')[1],true)));
    assert.ok(plain(hero[0]).includes(primary.label) && plain(hero[0]).includes(primary.date));
    const peerButtons=nodes.filter(n=>attr(n,'data-against'));
    assert.deepEqual(peerButtons.map(n=>attr(n,'data-against')),peers.map(p=>p.key));
    assert.deepEqual(nodes.filter(n=>attr(n,'data-history-id')).map(n=>attr(n,'data-history-id')).sort(),
      (primary.history??[]).map(item=>item.id).sort(),route+' 구절별 감수이력');
    if(lazy) {
      assert.equal(nodes.filter(n=>attr(n,'data-version')).length,primary.paragraphs.length,route+' 대조판 사전 삽입 금지');
      for (const [index,peer] of peers.entries()) {
        const button=peerButtons[index];
        const file=attr(button,'data-pair-file');
        assert.match(file,/^\/reader-data\/[0-9a-f]{64}\.json$/);
        const bytes=fs.readFileSync(path.join(dist,file));
        assert.equal(createHash('sha256').update(bytes).digest('hex'),path.basename(file,'.json'));
        const data=JSON.parse(bytes);
        assert.equal(data.key,peer.key);
        assert.equal(attr(button,'data-peer-cite'),fixed(peer.key));
        assert.deepEqual(data.paragraphs,peer.paragraphs.map(({id,title,role,parts})=>({id,title,role,parts})));
        assert.deepEqual(data.notes,[...new Map(peer.paragraphs.flatMap(p=>p.notes).map(n=>[n.id,n])).values()]);
      }
    }
    const ids=new Map();
    for (const node of nodes) {
      const id=attr(node,'id');
      if (!id) continue;
      assert.ok(!ids.has(id),route+' duplicate '+id);
      ids.set(id,node);
    }
    const help=walk(ids.get('ol-reader-help'));
    assert.deepEqual(help.filter(n=>attr(n,'data-abbr-group')).map(n=>attr(n,'data-abbr-group')),groups.map(g=>g.id));
    const entries=groups.flatMap(g=>g.entries);
    const rendered=help.filter(n=>attr(n,'data-abbr-id'));
    assert.deepEqual(rendered.map(n=>attr(n,'data-abbr-id')),entries.map(e=>e.id));
    for (const [i,entry] of entries.entries()) {
      const n=rendered[i];
      assert.equal(attr(n,'id'),['abbr',projectId,pin.release,unit,entry.id].join(':'));
      assert.equal(attr(n,'data-abbr-code'),entry.code);
      for (const field of ['label','description','example']) assert.ok(text(plain(n)).includes(text(entry[field])),entry.id);
      assert.equal(attr(walk(n).find(child=>child.tagName==='a'),'href'),'https://github.com/'+pin.project+'/blob/'+pin.commit+'/'+entry.source);
    }
    assert.equal(help.some(n=>n.tagName==='dt' && plain(n)==='판본 기호'),!abbreviations && !pin.work);
    if(pin.work) {
      assert.ok(help.some(n=>n.tagName==='dt' && plain(n)==='저본 위치'));
      assert.ok(help.some(n=>attr(n,'href')===primary.metadata.source.catalog));
    }
    const hasClass = (node, name) => attr(node,'class')?.split(' ').includes(name);
    const toolbar = walk(nodes.find(n => hasClass(n,'ol-reader-toolbar')));
    const menu = walk(toolbar.find(n => attr(n,'data-edition-choice') !== undefined));
    const choices = menu.filter(n=>attr(n,'data-edition-link')!==undefined);
    assert.deepEqual(choices.map(n=>attr(n,'href')),keys.map(fixed),route);
    assert.equal(attr(choices.find(n=>attr(n,'aria-current')==='true'),'href'),fixed(primary.key),route);
    const notice='시범본 · 예외 공개 · 인간 전편 감수 전';
    assert.equal(plain(hero[0]).includes(notice),primary.pilot,route+' 시범본 안내');
    if(!primary.v4 && pin.work && primary.key.includes('/D2/')) {
      assert.ok(plain(hero[0]).includes('시범판 · 인간 전편 감수 전'));
      assert.ok(plain(ids.get('ol-reader-history')).includes(primary.warning));
      assert.doesNotMatch(plain(hero[0]),/감수·협의 완료/);
    }
    if(primary.pilot) assert.ok(plain(ids.get('ol-reader-history')).includes(notice));
    for (const [i,choice] of choices.entries()) {
      assert.equal(plain(choice).includes(notice),readerDocument(library,unit,keys[i],null).pilot===true);
      assert.ok(plain(choice).includes(' · '+editionLabel(keys[i].split('/')[1],keys[i]===latest)));
      assert.equal(plain(choice).includes(editionLabel(keys[i].split('/')[1],true)),keys[i]===latest);
      assert.equal(plain(choice).includes('읽는 중'),keys[i]===primary.key);
    }
    const drawer=toolbar.filter(n=>hasClass(n,'reading-options'));
    assert.equal(drawer.length,1);
    const trigger=toolbar.filter(n=>attr(n,'data-reading-toggle')!==undefined);
    assert.equal(trigger.length,1);
    assert.equal(attr(trigger[0],'aria-controls'),attr(drawer[0],'id'));
    assert.equal(attr(trigger[0],'aria-expanded'),'false');
    assert.equal(attr(drawer[0],'data-reading-open'),undefined);
    const nav=trigger[0].parentNode.childNodes.filter(n=>n.tagName==='button');
    assert.equal(trigger[0],nav[1]);
    assert.ok(attr(nav[0],'data-text-left-toggle')!==undefined);
    assert.deepEqual(toolbar.filter(n=>attr(n,'data-view')).map(n=>attr(n,'data-view')),['read','study','compare']);
    assert.deepEqual(toolbar.filter(n=>attr(n,'data-aid-trigger')).map(n=>attr(n,'data-aid-trigger')),['history','help']);
    for(const panel of ['history','help','toc',...([primary,...peers].some(d=>d.paragraphs.some(p=>p.notes.length))?['footnotes']:[])]) assert.ok(ids.has('ol-reader-'+panel),route);
    assert.equal(nodes.filter(n=>attr(n,'data-close-aid')!==undefined).length,1);
    const history=ids.get('ol-reader-history'),bottom=ids.get('stage-guide');
    const stages = walk(bottom).filter(n=>attr(n,'data-stage-code'));
    assert.deepEqual(stages.map(n=>attr(n,'data-stage-code')),['D1','D2','D5','R'+Number(cycle.slice(1))]);
    assert.equal(attr(stages.find(n=>attr(n,'aria-current')==='step'),'data-stage-code'),primary.key.split('/')[1]);
    const timeline = walk(history).filter(n=>attr(n,'data-released')!==undefined);
    if (primary.pilot) {
      assert.equal(timeline.length,2,route+' 시범본은 D1·D2의 실제 발행만 이력에 표시');
      const unchanged=primary.comparison.changes.filter(c=>c.before===c.after).length;
      const scope=primary.source.some(s=>s.layer==='소자')?'표제와 소자':'표제';
      assert.ok(plain(history).includes(scope+'를 포함한 '+primary.source.length+'개 구절 중 '+
        (primary.source.length-unchanged)+'곳에서 문구가 달라졌습니다.'),route+' 대조 구절과 실제 변경 구절 구분');
      if (unchanged) assert.ok(plain(history).includes('나머지 '+unchanged+'곳은 그대로입니다.'));
      for (const panel of [history, bottom]) {
        const reference=walk(panel).find(n=>hasClass(n,'pilot-procedure'));
        assert.ok(reference,route+' 시범본과 현행 절차 구별');
        const earlier=walk(reference).find(n=>n.tagName==='details');
        assert.ok(earlier && attr(earlier,'open')===undefined,route+' 발행 당시 절차는 접어 두기');
        assert.ok(plain(earlier).includes(primary.date+' 시범본 발행 당시 절차 · 규칙 '+primary.rule));
        assert.match(plain(earlier),/AI-초역본[\s\S]*AI-검토본/);
        assert.equal((plain(earlier).match(/공개 기록 없음/g)??[]).length,2);
        const current=text(plain(reference).split(plain(earlier))[0]);
        assert.match(current,/비움역경시스템 2\.0.*인간 전편 감수 전/);
        assert.doesNotMatch(current,/AI 협업감수/);
      }
      for (const panel of [history,bottom,ids.get('ol-reader-help')]) {
        assert.ok(walk(panel).some(n=>attr(n,'href')==='/translation/#stage-guide'),route+' 현행 절차 연결');
      }
      const helpText=plain(ids.get('ol-reader-help'));
      assert.ok(helpText.includes(notice) && helpText.includes('이 시범본에서는 초역본과 검토본을 대조할 수 있습니다.'));
      assert.doesNotMatch(helpText,/전편 감수는 D3에서 시작한다/);
      if (abbreviations) assert.match(helpText,/AI-초역본|AI-검토본/);
      assert.deepEqual(timeline.map(n=>plain(n).trim().split(' ')[0]),['D1','D2']);
    } else {
      assert.equal(timeline.length,4);
      assert.ok(!nodes.some(n=>hasClass(n,'pilot-procedure')));
    }
    assert.deepEqual(timeline.filter(n=>attr(n,'data-released')==='true').map(n=>plain(n).trim().split(' ')[0]),
      primary.pilot?['D1','D2']:[...released]);
    const downloads=nodes.find(n=>attr(n,'data-public-files')!==undefined);
    assert.ok(downloads,'공통 공개 파일 링크 누락 '+route);
    assert.deepEqual(walk(downloads).filter(n=>n.tagName==='a').map(n=>attr(n,'href')),
      ['edition','checks','manifest'].map(name=>'/translation/standard/'+projectId+'/'+unit+'/'+primary.key+'/'+name+'.json'));
    const cards=nodes.filter(n=>attr(n,'data-version-card'));
    assert.equal(cards.length,choices.length);
    const verifyModels=(container,k,compact,phase)=>{
      const expected=k ? editionModels(project,unit,k).filter(row=>!phase || row.phase===phase) : [];
      const rows=walk(container).filter(n=>attr(n,'data-model-origin'));
      assert.equal(rows.length,expected.length,route+' '+k);
      for(const [i,row] of rows.entries()) {
        const info=expected[i];
        assert.equal(attr(row.parentNode,'data-model-edition'),k);
        assert.equal(attr(row,'data-model-origin'),info.origin);
        const part=cls=>walk(row).find(n=>hasClass(n,cls));
        assert.equal(text(plain(part('edition-model-name'))),info.model);
        assert.equal(text(plain(part('edition-model-label'))),info.role.endsWith('모델')?info.role:info.role+' 모델');
        const detail=part('edition-model-detail');
        assert.equal(detail?text(plain(detail)):'',compact?'':info.detail);
        const link=walk(row).find(n=>n.tagName==='a');
        assert.equal(decodeURI(attr(link,'href')),info.href);
        assert.ok(text(plain(link)).includes(info.source));
        let parent=row;
        while(parent && attr(parent,'data-pagefind-ignore')===undefined) parent=parent.parentNode;
        assert.ok(parent,'모델 정보가 검색 본문에 노출됨');
        if (info.origin==='plan' || info.origin==='receipt') assert.ok(!JSON.stringify([records,passages]).includes(info.model));
        citations++;
      }
    };
    for(const step of timeline) {
      const code=plain(step).trim().split(' ')[0];
      const matches=keys.filter(k=>sameRule(k) && k.startsWith(cycle+'/'+code+'/') &&
        (!primary.pilot || readerDocument(library,unit,k,null).pilot));
      if(primary.rule==='0.10') verifyModels(step,primary.key,false,code);
      else verifyModels(step,matches.includes(primary.key)?primary.key:matches.at(-1),false);
      if(projectId==='samnon-sl13' && unit==='001' && ['C01/D2/p001','C01/D2/p002'].includes(primary.key) && ['D1','D2'].includes(code)) {
        const content=text(plain(step));
        assert.ok(content.includes(code==='D1'?'초역 모델':'재검토 모델') && content.includes('GPT-6.3 Astra Ultra'),route);
        if(code==='D1') {
          const published=matches.at(-1);
          assert.equal(attr(step,'data-released'),String(!!published));
          if(published) assert.ok(walk(step).some(n=>attr(n,'href')===fixed(published)),route+' 독립 초역 고정판 링크');
          else assert.ok(content.includes('별도 발행 없음'));
        }
        else assert.ok(content.includes('독립 선독'));
      }
    }
    cards.forEach((card,i)=>verifyModels(card,keys[i],true));
    assert.equal(nodes.filter(n=>attr(n,'data-revision')).length,primary.comparison.changes.length,route);
    assert.equal(nodes.filter(n=>attr(n,'data-variant')).length,primary.variants.length,route);
    assert.doesNotMatch(html,/data-original-toggle|data-reader-original|<small[^>]*>편집 소제목<\/small>/,route);
    assert.doesNotMatch(html,/D2 → D1|원문 · B|예시 판|시나리오/);
    const rail = walk(nodes.find(n=>attr(n,'data-text-reader-links')!==undefined));
    const front=['01','02','03','04','05'];
    const all=library.units.filter(n=>projectId!=='jungto-front' ||
      front.includes(n)===front.includes(unit)).sort((a,b)=>Number(a)-Number(b));
    assert.deepEqual(rail.filter(n=>n.tagName==='a').map(n=>attr(n,'href')),all.map(id=>{
      const route=identity(projectId,id).url;
      const chosen=id===unit ? key : matchingEdition(readerEditionKeys(editionKeys(library,id)),primary.key);
      return chosen && (key || chosen!==latestEdition(library,id)) ? route+'editions/'+chosen+'/' : route;
    }));
    assert.equal(nodes.filter(n=>attr(n,'data-segment')!==undefined).length,primary.paragraphs.length);
    const links=walk(nodes.find(n=>attr(n,'data-story-toc-list')!==undefined)).filter(n=>n.tagName==='a');
    assert.deepEqual(links.map(n=>[attr(n,'href'),plain(n),attr(n,'data-level')]),primary.toc.map(h=>['#'+h.id,h.text,String(h.level)]));
    for (const h of primary.toc) assert.ok(ids.has(h.id) && ids.has(h.segment));
    for (const p of primary.paragraphs) {
      assert.ok(ids.has(p.id), p.id);
      // Translation text belongs inside its run. An empty study panel must not emit a bare 0.
      const stray = ids.get(p.id).childNodes.filter(n=>n.nodeName==='#text' && n.value.trim());
      assert.deepEqual(stray.map(n=>n.value.trim()), [], route+' '+p.id+' 구절 밖에 출력된 문자');
      if (pin.work) {
        assert.equal(p.original,'');
        assert.equal(attr(ids.get('han-'+p.id),'href'),primary.metadata.source.catalog);
        assert.ok(plain(ids.get(p.id)).includes(p.address));
        assert.ok(html.includes('/blob/'+pin.commit+'/'+primary.citation+'/edition.json'));
        assert.ok(html.includes('/works/'+pin.work+'/releases/'+pin.release+'.json'));
      } else assert.equal(text(plain(ids.get('han-'+p.id))),text(p.original),p.id);
    }
    for (const s of primary.source) {
      if (s.parent && !ids.has('han-'+s.id)) assert.ok(plain(ids.get(s.id)).includes(s.original),s.id);
    }
    for (const [index,doc] of [primary,...(lazy ? [] : peers)].entries()) {
      const anchor=/^C01\/D[1-5]\/p001$/.test(doc.key) ? doc.key.split('/')[1] : doc.key.replaceAll('/','-');
      const baseline=original && ['C01/D1/p001','C01/D2/p001'].includes(doc.key);
      const stage = doc.key.split('/')[1];
      for (const p of doc.paragraphs) {
        const row = walk(ids.get(p.id)).find(n=>attr(n,'data-version')===doc.key);
        if (p.role==='main') {
          const titles=walk(row).filter(n=>attr(n,'data-heading-segment')===p.id);
          assert.deepEqual(titles.map(n=>attr(n,'id')),p.headings.map((h,i)=>i ? (index?anchor+'-':'')+h.id : index ? anchor+'-'+p.id+'-title' : 'passage-'+p.id));
          assert.deepEqual(titles.map(n=>n.tagName),p.headings.map(h=>'h'+h.level));
          titles.forEach((n,i)=>assert.ok(plain(n).endsWith(p.headings[i].text)));
        }
        assert.equal(attr(row,'data-other'),index?doc.key:undefined);
        const summary=attr(row,'data-research');
        assert.ok(summary.startsWith(editionLabel(doc.key.split('/')[1],doc.key===latest)+' · '));
        assert.equal(summary.includes('인간 전편 감수 전'),/\/D[12]\//.test(doc.key));
        if (doc.key.includes('/D2/')) assert.ok(summary.includes('검토본'));
        assert.equal(attr(row,'hidden')!==undefined,index>1);
        const displayed = walk(row).filter(n=>attr(n,'data-translation-run')!==undefined).flatMap(n=>n.childNodes).map(el=>el.tagName==='sup' ? '['+attr(walk(el).find(n=>n.tagName==='a'),'data-note')+']' : plain(el)).join('');
        const expected = p.parts.filter(piece=>!piece.heading).map(piece=>'text' in piece ? piece.text : '['+piece.noteId+']').join('');
        assert.equal(text(displayed),text(expected),route+p.id+' '+stage);
        if (baseline && p.id === 'FRONT-02-038') {
          assert.equal(p.notes.length,6);
          assert.ok(displayed.includes((stage==='D2'?'오로지':'전칭하여')+'[FRONT-02-P30]'));
        }
        if (baseline && p.id==='FRONT-04-003' && stage==='D2') assert.ok(displayed.startsWith('이 책[FRONT-04-P01][FRONT-04-N001]'));
        for (const link of walk(row).filter(el=>attr(el,'data-note'))) {
          const note = ids.get(attr(link,'href').slice(1));
          const data=p.notes.find(n=>n.id===attr(link,'data-note'));
          assert.ok(note && plain(note).includes(data.body),attr(link,'href'));
          const content = walk(note);
          const body = content.findIndex(n=>hasClass(n,'note-body'));
          const meta = content.findIndex(n=>hasClass(n,'note-meta'));
          assert.ok(body > 0 && meta > body, route+' note metadata below text');
          assert.equal(plain(content[body]),data.body);
          assert.ok(plain(content[meta]).includes(data.id));
          const back = ids.get(attr(note,'data-footnote-return').slice(1));
          assert.equal(attr(back,'href'),attr(link,'href'));
          assert.ok(attr(link,'id').includes(stage));
          markers++;
        }
      }
    }
    if(original && unit==='01' && ['C01/D1/p001','C01/D2/p001'].includes(primary.key)) assert.ok(plain(ids.get('FRONT-01-010')).includes('偏界') && html.includes('미결'));
    pages++;
  }
}
assert.equal(redirects,documents.reduce((n,d)=>n+d.archive.length,0));
console.log('이전판 목록',historyPages.size,'개 · 이전판 이동',redirects,'개');
console.log('Verified '+pages+' published reader routes, original text, all comparable editions and '+markers+' references with returns.');

console.log('감수이력과 하단 판별 카드의 모델명·근거 검증',citations,'곳');
