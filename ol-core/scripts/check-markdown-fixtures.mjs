import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { markdownRemarkPlugins, markdownTree } from './lib/markdown.mjs';
import { textOf, firstHeading, excerpt } from './lib/content.mjs';
import rehypeReaderFootnotes from './rehype-reader-footnotes.mjs';
import path from 'node:path';
import remarkContent from './remark-content.mjs';
import { readerDocument } from './lib/reader-document.mjs';
import { checkBuiltLinks } from './check-built-links.mjs';
import { sitePath } from '../../site-config.mjs';
import fs from 'node:fs';
import os from 'node:os';

const processor = await createMarkdownProcessor({
  remarkPlugins: markdownRemarkPlugins,
  rehypePlugins: [rehypeReaderFootnotes],
});
const html = async source => (await processor.render(source, {
  fileURL: new URL(`file://${path.resolve('content/story/category/series/part/example.md')}`),
})).code;

test('shared parser keeps mutable trees and reference definitions isolated between documents', () => {
  const source = '# 제목\n\n[자료][ref]와 각주[^한글]\n\n[ref]: /text/\n\n[^한글]: 설명';
  const expected = markdownTree(source);
  const changed = markdownTree(source);
  changed.children[0].children[0].value = '변경한 제목';
  changed.children.splice(1);
  assert.deepEqual(markdownTree(source), expected);
  const other = markdownTree('[자료][ref]와 각주[^한글]');
  assert.equal(other.children[0].children.length, 1);
  assert.equal(other.children[0].children[0].type, 'text');
});

test('built link validation accepts generated Unicode footnotes and still reports missing targets', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ol-built-links-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'dist'));
  fs.writeFileSync(path.join(root, 'content-registry.json'), JSON.stringify({ version: 1, files: {}, folders: {}, redirects: {} }));
  const page = path.join(root, 'dist/index.html');
  const rendered = await html('본문[^한글각주]\n\n[^한글각주]: 설명');
  const links = '<h2 id="한글">제목</h2><a href="#%ED%95%9C%EA%B8%80">제목</a><i id="literal%broken"></i><a href="#literal%broken">원형 ID</a>';
  fs.writeFileSync(page, rendered + links + `<a href="${sitePath('/')}#한글">공개 주소</a>`);
  fs.appendFileSync(page, '<p id="FRONT-02-038"></p>');
  for (const separator of ['&amp;', '&#38;', '&#x26;']) {
    fs.appendFileSync(page, `<a href="/?view=compare${separator}compare=versions#FRONT-02-038">대조</a>`);
  }
  assert.deepEqual(checkBuiltLinks(root), { errors: [], pageCount: 1, redirectCount: 0 });
  fs.appendFileSync(page, `<a href="#missing">누락</a><a href="#%xx">잘못된 인코딩</a><a href="${sitePath('/missing/')}">없는 페이지</a><a href="/another-missing/">없는 루트 페이지</a>`);
  fs.appendFileSync(page, '<a href="/?view=compare&#x26;compare=versions#absent">없는 구절</a>');
  assert.deepEqual(checkBuiltLinks(root).errors, [
    'index.html: missing anchor #missing',
    'index.html: missing anchor #%xx',
    `index.html: missing href ${sitePath('/missing/')}`,
    'index.html: missing href /another-missing/',
    'index.html: missing anchor /?view=compare&#x26;compare=versions#absent',
  ]);
});

test('punctuation and attached Korean particles render emphasis without altering text', async () => {
  const cases = [
    ['*아마라와띠(Amaravatī)*라는 도시가 있었다.', '<em>아마라와띠(Amaravatī)</em>라는 도시가 있었다.'],
    ['그 이름은 **“불사의 도시, 신들의 도시”**라는 뜻이다.', '그 이름은 <strong>“불사의 도시, 신들의 도시”</strong>라는 뜻이다.'],
    ['앞**용어(설명)**를 읽는다.', '앞<strong>용어(설명)</strong>를 읽는다.'],
    ['앞**“인용”**뒤', '앞<strong>“인용”</strong>뒤'],
    ['***“중첩”***이다', '<em><strong>“중첩”</strong></em>이다'],
  ];
  for (const [source, expected] of cases) assert.equal(await html(source), `<p>${expected}</p>`);
});

test('Unicode punctuation uses the same rule for italic and bold beside Hangul', async () => {
  for (const [open, close] of [['(',')'],['“','”'],['‘','’'],['「','」'],['『','』'],['〈','〉'],['《','》'],['【','】'],['（','）'],['«','»'],['¿','?'],['','!'],['','…'],['','。'],['',';'],['','—']]) {
    for (const [marker,tag] of [['*','em'],['**','strong']]) {
      const content=`${open}용어${close}`;
      assert.equal(await html(`앞${marker}${content}${marker}라는 말`), `<p>앞<${tag}>${content}</${tag}>라는 말</p>`);
    }
  }
});

test('code, escaped asterisks and malformed whitespace remain literal', async () => {
  assert.equal(await html('`**“용어”**라는`'), '<p><code>**“용어”**라는</code></p>');
  assert.match(await html('```text\n*용어(설명)*라는\n```'), /\*용어\(설명\)\*라는/);
  assert.equal(await html('\\*용어(설명)\\*라는'), '<p>*용어(설명)*라는</p>');
  assert.equal(await html('\\*\\*“용어”\\*\\*라는'), '<p>**“용어”**라는</p>');
  assert.equal(await html('* 용어 *'), '<ul>\n<li>용어 *</li>\n</ul>');
});

test('links, headings, tables and footnotes retain CJK emphasis and metadata agrees', async () => {
  assert.equal(await html('[**“용어”**라는 링크](https://example.com)'), '<p><a href="https://example.com"><strong>“용어”</strong>라는 링크</a></p>');
  const heading = '# **“제목”**이라는 글';
  assert.equal(textOf(firstHeading(heading)), '“제목”이라는 글');
  assert.equal(excerpt('*용어(설명)*라는 문장'), '용어(설명)라는 문장');
  assert.equal(markdownTree('*용어(설명)*라는').children[0].children[0].type, 'emphasis');
  assert.match(await html('| 제목 |\n| --- |\n| **“용어”**라는 |'), /<td><strong>“용어”<\/strong>라는<\/td>/);
  const note = await html('본문[^1]\n\n[^1]: *용어(설명)*라는 **“인용”**이다.');
  assert.match(note, /<em>용어\(설명\)<\/em>라는 <strong>“인용”<\/strong>이다/);
  assert.match(note, /data-footnote-return/);
  assert.ok(!note.includes('data-footnote-backref'));
  assert.match(await html('~~취소~~와 **일반 강조**다'), /<del>취소<\/del>와 <strong>일반 강조<\/strong>다/);
});


for (const section of ['text', 'story']) test(`${section.toUpperCase()} footnotes retain inline web links and surrounding prose`, async () => {
  const source = '본문[^1]\n\n[^1]: 앞 [출처](https://example.com/source) 뒤';
  const { code } = await processor.render(source, {
    fileURL: new URL(`file://${path.resolve(`content/${section}/category/series/part/example.md`)}`),
  });
  assert.match(code, /<section[^>]*data-footnotes[\s\S]*<li [^>]*data-footnote-return[^>]*>[\s\S]*<p>앞 <a href="https:\/\/example\.com\/source" class="ol-footnote-source-link" target="_blank" rel="noopener">출처<\/a> 뒤\s*<\/p>/);
});

for (const section of ['text', 'story']) test(section+' rejects original fences but keeps ordinary code',async()=>{
  const renderer=await createMarkdownProcessor({remarkPlugins:[...markdownRemarkPlugins,remarkContent],syntaxHighlight:false});
  const options={fileURL:new URL(`file://${path.resolve(`content/${section}/category/work/part/example.md`)}`)};
  await assert.rejects(renderer.render('```original\n原文\n```',options),/대조 자료/);
  const {code}=await renderer.render('```text\nordinary code\n```\n\n`inline original`',options);
  assert.match(code,/<pre><code/);
  assert.match(code,/<code>inline original<\/code>/);
});

test('translator notes preserve nested glosses, links, attribution and sentence order',()=>{
  const {markdown,kinds,notes}=readerDocument('첫째. [번역자 주: 해석[釋]과 [전거](https://example.org).] 둘째.{역자주：뜻.}\n\n〔역주〕 판본.\n\n[문] [생략한 말] 셋째.[^n]\n\n[^n]: **번역자 주.** 판독.');
  assert.match(markdown,/첫째\.\[\^bw-note-1\] 둘째\.\[\^bw-note-2\]\[\^bw-note-3\]/);
  assert.ok(markdown.includes('[문] [생략한 말] 셋째.[^n]'));
  assert.ok(notes[0].endsWith('해석[釋]과 [전거](https://example.org).'));
  assert.equal(kinds.get('n'),'역주');
  assert.equal(kinds.size,4);
  assert.throws(()=>readerDocument('본문 [역주: 미완'),/닫는 괄호/);
  const variants=readerDocument('그리한다.〔이 문답은 세라제판의 부정형을 따랐다.〕 [수식어의 연결은 미정이다.] [문]〔보충 풀이 · 본래의 설명〕');
  assert.equal(variants.notes.length,2);
  assert.ok(variants.markdown.startsWith('그리한다.[^bw-note-1][^bw-note-2] [문]〔보충 풀이 · 본래의 설명〕'));
  assert.equal(variants.kinds.get('bw-note-2'),'역주');
  const cited=readerDocument('본문. [수식어의 연결은 미정이다[^n].]\n\n[^n]: 출전.');
  assert.ok(cited.markdown.startsWith('본문.[^bw-note-1][^n]'));
  assert.deepEqual(cited.notes,['[^bw-note-1]: 수식어의 연결은 미정이다.']);
});

test('BLOG and permanent pages keep original-labelled fences as ordinary code',async()=>{
  const renderer=await createMarkdownProcessor({remarkPlugins:[...markdownRemarkPlugins,remarkContent],syntaxHighlight:false});
  for(const section of ['blog','pages']){
    const result=(await renderer.render('```original\n原文 <literal>\n```',{fileURL:new URL(`file://${path.resolve(`content/${section}/example.md`)}`)})).code;
    assert.ok(!result.includes('data-reader-original'));assert.match(result,/<pre><code/);
  }
});

test('판별 본문을 렌더링하기 전에 문서 태그를 분리하고 본문의 구분선은 보존한다',async()=>{
  const source='---\npersonTags: [붓다]\nplaceTags: [사왓티]\ntopicTags: [예경]\naliasTags:\n  person:\n    붓다: [세존]\n---\n';
  const body='## 이야기\n\n첫 단락.\n\n---\n\n다음 단락.[^n]\n\n[^n]: 역주. 설명.';
  const {markdown}=readerDocument(source+body);
  assert.equal(markdown,readerDocument(body).markdown);
  const output=await html(markdown);
  assert.doesNotMatch(output,/Tags:|붓다|사왓티|예경|세존/);
  assert.match(output,/<hr/);
  assert.match(output,/다음 단락/);
});
