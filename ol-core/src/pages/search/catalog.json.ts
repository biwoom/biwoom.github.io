import type { APIRoute } from 'astro';
import { translationGuide, literatureIndex } from "../../data/nav";
import { getCollection } from 'astro:content';
import { readNewsEditions, newsIssuePath } from '../../../scripts/lib/news.mjs';
import { storyTagPath } from '../../../scripts/lib/story-tags.mjs';
import { getHomeArticles } from '../../lib/home-articles';
import { researchSummary } from '../../lib/translation-stages';
import { getLibrary, materialLabel } from '../../lib/library';
import { type CatalogRecord, searchUrl } from '../../lib/search.mjs';
import { getStoryTags, storyTagTypeLabels } from '../../lib/story-tags';
import { url } from '../../lib/url';

export const GET: APIRoute = async () => {
  const [text, tags, articles, blog, pages] = await Promise.all([
    getLibrary('text'),
    getStoryTags(),
    getHomeArticles(),
    getCollection('blog', entry => entry.data.published && entry.data.kind === 'document'),
    getCollection('pages', entry => entry.data.published),
  ]);
  const records: CatalogRecord[] = [{
    id: translationGuide.id, title: translationGuide.label, url: translationGuide.href,
    kind: 'document', section: 'PAGES', context: '비움 번역과정 안내',
    aliases: ['역경 안내', '번역 과정', '역경 단계'], searchText: '원전 저본 대조본 초역 감수 판본 약어 저장소 역경완료 교차감수 독립독해 주모델 협의 정합성 윤문 시범본 예외 공개 감수이력 Development Release D0 D1 D2 D3 D4 D5 R1',
  }, {
    id: 'literature-directory', title: literatureIndex.label, url: literatureIndex.href,
    kind: 'document', section: 'PAGES', context: '불교문헌 · 불전문학 전체 보기',
    aliases: ['불전문헌 전체 보기'], searchText: '전기 일화 문헌 목록 목차',
  }];
  const section = 'TEXT';
  for (const work of text) {
      const workId = work.meta?.id ?? work.url;
      records.push({
        id: workId, kind: 'work', section,
        title: work.label, url: work.url, context: work.category,
        aliases: work.originalTitle ? [work.originalTitle] : undefined,
        searchText: [work.literature ? '불전문학' : '경론', work.category, work.bibliography, work.description].filter(Boolean).join(' '),
      });
      for (const entry of work.entries) {
        records.push({
          id: entry.id, kind: 'document', section,
          title: entry.data.title, url: entry.data.url,
          workId, work: work.label, context: entry.collection === 'published'
            ? [entry.data.part,entry.latestEdition,researchSummary(entry.latestEdition,entry.latestEdition,undefined,entry.rule,entry.pilot,entry.editionMeta[entry.latestEdition].collectionPilot)].join(' · ')
            : materialLabel(entry),
          searchText: entry.collection === 'published' ? [entry.data.description,work.label].join(' ') : undefined,
        });
      }
  }
  for (const tag of tags) {
    const href = storyTagPath(tag);
    records.push({
      id: href, kind: 'tag', section,
      title: tag.label, url: href, aliases: tag.aliases,
      context: storyTagTypeLabels[tag.type], tagType: tag.type, documentCount: tag.documents.length,
    });
  }
  for (const article of articles) {
    records.push({
      id: `article-${article.id}`, kind: 'document', section: 'ARTICLE',
      title: article.title, url: `/stories/${article.id}/`,
      context: article.topicLabel,
    });
  }
  for (const [section, entries] of [['BLOG', blog], ['PAGES', pages]] as const) {
    for (const entry of entries) {
      records.push({
        id: entry.id, kind: 'document', section,
        title: entry.data.title, url: entry.data.url, context: entry.data.category,
        searchText: section === 'BLOG' ? entry.data.description : undefined,
      });
    }
  }
  for (const {issue, items} of readNewsEditions()) {
    const href = newsIssuePath(issue.id);
    records.push({ id: `news/${issue.id}`, kind: 'work', section: 'NEWS', title: issue.titleKo, url: href });
    for (const item of items) {
      records.push({
        id: `news/${issue.id}/${item.id}`, kind: 'document', section: 'NEWS',
        title: item.titleKo, aliases: [...new Set(item.sources.map(source => source.titleOriginal))],
        url: `${href}#${item.id}`, context: issue.titleKo,
      });
    }
  }
  for (const record of records) record.url = searchUrl(url(record.url));
  records.sort((a, b) => a.url.localeCompare(b.url));
  return Response.json(records);
};
