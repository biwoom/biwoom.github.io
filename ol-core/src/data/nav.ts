import { url } from "../lib/url";

export const sharedMenuVisibility = {
  cards: false,
  news: false,
  media: false,
  ebook: false,
  blogSeries: false,
};
export const textIndex = { href: url("/text/"), label: "불교문헌" };
export const textSeriesIndex = { href: url("/text/series/"), label: "시리즈" };
export const literatureIndex = { href: url("/text/literature/"), label: "불전문학" };
export const translationGuide = {
  href: url("/translation/"),
  label: "역경안내",
  id: "translation-guide",
};

export const navItems = [
  {
    href: url("/articles/"),
    label: "카드",
    visible: sharedMenuVisibility.cards,
  },
  textIndex,
  translationGuide,
  { href: url("/news/"), label: "뉴스", visible: sharedMenuVisibility.news },
].filter((item) => !("visible" in item) || item.visible);

export function isCurrentMenu(pathname: string, href: string) {
  return pathname === href.slice(0, -1) || pathname.startsWith(href);
}
