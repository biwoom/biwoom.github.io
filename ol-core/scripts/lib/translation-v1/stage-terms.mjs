// Original identifiers and signed manifests remain unchanged.
import terms from './edition-stages.json' with {type:'json'};
const names=Object.fromEntries(terms.map(t=>[t.code,t.label]));
export const stageNames=Object.freeze({...names,D0:'원문',D3:'검토본 · 교차감수 이력',D4:'전편 대조 · 윤문 전'});
export function editionTitle(code) {
  return /^R[1-9]\d*$/.test(code)?stageNames.R:stageNames[code]??code;
}
