import { parseFragment, serializeOuter } from 'parse5';
import { markdownTree, textOf } from './content.mjs';

export const workHeadings = ['서지정보', '번역 저본과 참조 문헌', '일러두기', '약어 및 기호'];

export function validateWorkGuide(data, body) {
  for (const key of ['libraryKind', 'originalTitle', 'originalTitleLang', 'bibliography', 'description']) {
    if (!data[key]?.trim()) throw new Error('문헌 개요에 필요한 항목 누락 · ' + key);
  }
  const nodes = markdownTree(body).children;
  const title = nodes.shift();
  if (title?.type !== 'heading' || title.depth !== 1 || !textOf(title).trim())
    throw new Error('문헌명으로 시작하세요.');
  const sections = [];
  for (const node of nodes) {
    if (node.type === 'heading' && node.depth <= 2) {
      if (node.depth !== 2 || textOf(node) !== workHeadings[sections.length] || sections.length >= workHeadings.length)
        throw new Error('문헌 안내 순서 · ' + workHeadings.join(' → '));
      sections.push('');
    } else if (!sections.length) {
      throw new Error('문헌명 다음에 서지정보를 작성하세요.');
    } else if (node.type !== 'heading' && node.type !== 'html') {
      sections[sections.length - 1] += textOf(node).trim();
    }
  }
  workHeadings.forEach((name, i) => {
    if (!sections[i]) throw new Error('문헌 안내 내용 누락 · ' + name);
  });
  if (!sections[2].includes('소제목') || !/역자|번역자|비움/.test(sections[2]))
    throw new Error('일러두기에 소제목의 출처와 역자의 편집 범위를 밝혀 주세요.');
}

// Use the Markdown already rendered by Astro. Only top-level sections travel
// between pages. A fragment's internal links must stay in its own section.
export function splitWorkGuide(html) {
  const sections = [];
  for (const node of parseFragment(html).childNodes) {
    if (node.nodeName === 'h2') {
      const title = node.childNodes[0]?.value;
      if (!title || title !== workHeadings[sections.length]) throw new Error('문헌 안내 제목을 확인하세요.');
      sections.push({ title, html: '' });
    } else if (sections.length) {
      sections.at(-1).html += serializeOuter(node);
    }
  }
  if (sections.length !== workHeadings.length || sections.some(section => !section.html.trim()))
    throw new Error('문헌 안내가 완전하게 생성되지 않았습니다.');
  const [bibliography, sources, notes, symbols] = sections;
  return { bibliography, sources, shared: [notes, symbols] };
}
