// Reader vocabulary only. Signed manifests and the rules that validate them stay unchanged.
export const stageNames = Object.freeze({
  "D0": "저본 확인과 원문 전사",
  "D1": "AI 초역",
  "D2": "AI 초역 재검토",
  "D3": "AI 교차감수와 토론",
  "D4": "인간 1차 전편 감수 · 원문 대조",
  "D5": "인간 2차 전편 감수 · 한국어 윤문",
  "R": "역경 완료 및 편집 마감"
});
const titles = Object.freeze({
  "D0": "원문 전사판",
  "D1": "AI 초역본",
  "D2": "AI 재검토본",
  "D3": "AI 교차감수본",
  "D4": "인간 1차 감수본",
  "D5": "인간 2차 감수본"
});

/** @param {string} code */
export function editionTitle(code) {
  if (/^R[1-9]\d*$/.test(code)) return '역경 완료 '+code.slice(1)+'차본';
  return titles[code] ?? code;
}
