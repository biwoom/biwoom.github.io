// Only these public pages have a downloadable edition. The order also sets the reading order.
export const researchGuides = [
  { source: "pages/translation-philosophy.md", file: "philosophy", link: "연구논문 읽기", toc: "연구논문 목차" },
  { source: "pages/translation-plan.md", file: "plan", link: "연구기획 읽기", toc: "연구기획 목차" },
  { source: "pages/translation-guide.md", file: "guide", link: "연구자 안내서 읽기", toc: "연구자 안내서 목차" },
] as const;
