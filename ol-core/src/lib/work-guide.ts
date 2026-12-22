import type { Library } from './library';
import { splitWorkGuide, validateWorkGuide } from '../../scripts/lib/work-guide.mjs';

export type WorkGuide = ReturnType<typeof splitWorkGuide>;

export function workGuide(series: Library): WorkGuide | undefined {
  const meta = series.meta;
  const registered = series.entries.some(entry => entry.collection === 'published' || entry.data.archived);
  if (!registered && !meta?.data.libraryKind) return;
  if (!meta || meta.collection === 'published' || !meta.rendered)
    throw new Error(series.key + '/index.md · 공개 문헌 안내가 필요합니다.');
  try {
    validateWorkGuide(meta.data, meta.body);
    return splitWorkGuide(meta.rendered.html);
  } catch (error) {
    throw new Error(series.key + '/index.md · ' + error);
  }
}
