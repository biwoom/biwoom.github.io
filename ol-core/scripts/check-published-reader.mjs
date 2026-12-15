import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import { parse } from 'parse5';
import { projectPaths } from './lib/paths.mjs';
import { editionModels, loadProjects, identity, readerDocument, editionKeys, latestEdition, abbreviationsForUnit, comparisonKeys } from './lib/translation-v1/projects.mjs';

const {dist} = projectPaths();
const read = route => fs.readFileSync(path.join(dist, route, 'index.html'),'utf8');
const catalog = JSON.parse(fs.readFileSync(path.join(dist,'search/catalog.json'),'utf8'));
const originals = JSON.parse(fs.readFileSync(path.join(dist,'search/originals.json'),'utf8'));
const attr = (el,key) => el?.attrs?.find(a=>a.name===key)?.value;
const walk = el => [el,...(el.childNodes??[]).flatMap(walk)];
const plain = el => el.nodeName==='#text' ? el.value : (el.childNodes??[]).map(plain).join('');
const text = s=>s.replace(/\s+/g,' ').trim();
let pages=0, markers=0;
let citations=0;
for (const project of loadProjects()) for (const unit of project.library.units) {
  const {library,id:projectId,pin,abbreviations}=project;
  const {url,id} = identity(projectId,unit);
  const keys=editionKeys(library,unit);
  const lazy=library.contractVersion==='1.5.0';
  const latest=latestEdition(library,unit);
  const original=projectId==='jungto-front';
  const fixed = key=>url+'editions/'+key+'/';
  const records = catalog.filter(row=>row.id===id || row.url.startsWith(url));
  assert.equal(records.length,1);
  assert.equal(records[0].url,url);
  const passages = originals.find(item=>item.url===url)?.passages;
  assert.ok(passages?.length,unit);
  for (const key of [undefined,...keys]) {
    const route = key ? fixed(key) : url;
    const html = read(route);
    const primary = readerDocument(library,unit,key,null);
    const groups=abbreviationsForUnit(abbreviations,library,unit,primary.key);
    assert.equal(primary.key,key??latest);
    const peers = comparisonKeys(library,unit,primary.key).map(k=>readerDocument(library,unit,k,null));
    const cycle=primary.key.split('/')[0];
    const sameRule=k=>(library.get(unit,k).manifest.rule==='0.10')===(primary.rule==='0.10');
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
    assert.ok(plain(hero[0]).includes(primary.key===latest?'최신연구본':'연구본'));
    const saved=JSON.parse(attr(nodes.find(n=>attr(n,'data-save-entry')),'data-save-entry'));
    assert.equal(saved.edition,primary.key);
    assert.equal(saved.href,fixed(primary.key));
    assert.equal(attr(nodes.find(n=>attr(n,'data-copy-url')),'data-copy-url'),fixed(primary.key));
    const heroLinks=walk(hero[0]).filter(n=>n.tagName==='a');
    assert.ok(heroLinks.every(n=>attr(n,'href')!==route),'hero self-link '+route);
    const switchLinks=heroLinks.filter(n=>attr(n,'data-latest-edition'));
    assert.deepEqual(switchLinks.map(n=>attr(n,'href')),primary.key===latest?[]:[fixed(latest)]);
    if(primary.key!==latest) assert.ok(plain(switchLinks[0]).includes(latest.split('/')[1]));
    else assert.ok(plain(hero[0]).includes('최신연구본'));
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
    assert.equal(help.some(n=>n.tagName==='dt' && plain(n)==='판본 기호'),!abbreviations);
    const hasClass = (node, name) => attr(node,'class')?.split(' ').includes(name);
    const toolbar = walk(nodes.find(n => hasClass(n,'ol-reader-toolbar')));
    const menu = walk(toolbar.find(n => attr(n,'data-edition-choice') !== undefined));
    const choices = menu.filter(n=>attr(n,'data-edition-link')!==undefined);
    assert.deepEqual(choices.map(n=>attr(n,'href')),keys.map(fixed),route);
    assert.equal(attr(choices.find(n=>attr(n,'aria-current')==='true'),'href'),fixed(primary.key),route);
    const notice='시범본 · 예외 공개 · 인간 전편 감수 전';
    assert.equal(plain(hero[0]).includes(notice),primary.pilot,route+' 시범본 안내');
    if(primary.pilot) assert.ok(plain(ids.get('ol-reader-history')).includes(notice));
    for (const [i,choice] of choices.entries()) {
      assert.equal(plain(choice).includes(notice),readerDocument(library,unit,keys[i],null).pilot);
      assert.ok(plain(choice).includes(keys[i]===latest ? ' · 최신연구본' : ' · 연구본'));
      assert.equal(plain(choice).includes('최신연구본'),keys[i]===latest);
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
    const stages = nodes.filter(n=>attr(n,'data-stage-code'));
    assert.deepEqual(stages.map(n=>attr(n,'data-stage-code')),['D0','D1','D2','D3','D4','D5','R'+Number(cycle.slice(1))]);
    assert.equal(attr(stages.find(n=>attr(n,'aria-current')==='step'),'data-stage-code'),primary.key.split('/')[1]);
    const timeline = walk(ids.get('ol-reader-history')).filter(n=>attr(n,'data-released')!==undefined);
    assert.equal(timeline.length,7);
    assert.deepEqual(timeline.filter(n=>attr(n,'data-released')==='true').map(n=>plain(n).trim().split(' ')[0]),[...released]);
    const cards=nodes.filter(n=>attr(n,'data-version-card'));
    assert.equal(cards.length,choices.length);
    const verifyModels=(container,k,compact)=>{
      const expected=k ? editionModels(project,unit,k) : [];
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
        if (info.origin==='plan') assert.ok(!JSON.stringify([records,passages]).includes(info.model));
        citations++;
      }
    };
    for(const step of timeline) {
      const code=plain(step).trim().split(' ')[0];
      const matches=keys.filter(k=>sameRule(k) && k.startsWith(cycle+'/'+code+'/'));
      verifyModels(step,matches.includes(primary.key)?primary.key:matches.at(-1),false);
    }
    cards.forEach((card,i)=>verifyModels(card,keys[i],true));
    assert.equal(nodes.filter(n=>attr(n,'data-revision')).length,primary.comparison.changes.length,route);
    assert.equal(nodes.filter(n=>attr(n,'data-variant')).length,primary.variants.length,route);
    assert.doesNotMatch(html,/D2 → D1|원문 · B|예시 판|시나리오/);
    const rail = walk(nodes.find(n=>attr(n,'data-text-reader-links')!==undefined));
    const all=library.units.slice().sort((a,b)=>Number(a)-Number(b));
    assert.deepEqual(rail.filter(n=>n.tagName==='a').map(n=>attr(n,'href')),all.map(id=>{
      const route=identity(projectId,id).url;
      return key && editionKeys(library,id).includes(key) ? route+'editions/'+key+'/' : route;
    }));
    assert.equal(nodes.filter(n=>attr(n,'data-segment')!==undefined).length,primary.paragraphs.length);
    const links=walk(nodes.find(n=>attr(n,'data-story-toc-list')!==undefined)).filter(n=>n.tagName==='a');
    assert.deepEqual(links.map(n=>[attr(n,'href'),plain(n),attr(n,'data-level')]),primary.toc.map(h=>['#'+h.id,h.text,String(h.level)]));
    for (const h of primary.toc) assert.ok(ids.has(h.id) && ids.has(h.segment));
    for (const p of primary.paragraphs) {
      assert.ok(ids.has(p.id), p.id);
      assert.equal(text(plain(ids.get('han-'+p.id))),text(p.original),p.id);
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
        assert.ok(summary.startsWith(doc.key===latest?'최신연구본 · ':'연구본 · '));
        assert.equal(summary.includes('인간 전편 감수 전'),/\/D[12]\//.test(doc.key));
        if (doc.key.includes('/D2/')) assert.ok(summary.includes('동일 계열 AI 재검토본'));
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
console.log('Verified '+pages+' published reader routes, original text, all comparable editions and '+markers+' references with returns.');

console.log('감수이력과 하단 판별 카드의 모델명·근거 검증',citations,'곳');
