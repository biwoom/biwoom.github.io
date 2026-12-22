import {editionLabel} from '../../scripts/lib/translation-v1/edition-label.mjs';
import terms from '../../scripts/lib/translation-v1/edition-stages.json' with {type:'json'};
export {editionLabel};
const headings = ['어느 판의 어떤 대목인가요?', '해석을 바꿀 단서는 무엇인가요?', '사람이 확정한 범위는 어디까지인가요?', '어느 문안을 인용하면 될까요?'];
export const stages = terms.map((t,i)=>({
  code:t.code==='R'?'R1':t.code, name:t.label, actor:t.detail, heading:headings[i],
  short:t.text,detail:t.text,beforeHumanReview:i<2
}));
export const stageSteps:Record<string,string[][]>={
  D1:[['원문 정리','저본의 위치와 문단의 경계를 적고 본문과 원서주를 구별합니다.'],['초역','원문의 뜻을 처음 옮기고 다시 확인할 글자와 구절을 표시합니다.']],
  D2:[['전편 대조','원문과 초역을 대조해 누락과 논리 관계를 살핍니다. 해석이 갈리는 곳은 영인본과 이본을 다시 봅니다.'],['주석과 이견','역주와 교감주를 쓰고 필요할 때 다른 독법을 검토합니다.']],
  D5:[['감수와 윤문','사람이 전편을 읽고 원문과 번역을 대조합니다. 이견을 살펴 소제목과 본문, 각주를 직접 고칩니다.'],['확정','판단을 보류한 대목도 독자가 알 수 있게 적고 확정한 문안에 기명합니다.']],
  R1:[['편집 마감','감수본과 문안이 일치하는지 확인하고 출처·판 번호·각주 연결을 점검합니다.'],['발행과 정정','판마다 인용할 주소를 남기고 정정한 판을 따로 기록합니다.']]
};
export const stagesForRule = (_rule?:string)=>stages;
export const stageName = (code:string,_rule?:string)=>stages.find(t=>t.code===code)?.name ??
  (/^R/.test(code)?'공개본':code==='D3'?'검토본 · 교차감수 이력':code==='D4'?'전편 대조 · 윤문 전':'원문');
export const beforeHumanReview = (code:string,_rule?:string)=>['D1','D2','D3'].includes(code);

export function researchSummary(key: string, latest: string, label?: string, rule?: string, pilot = false, collectionPilot = false) {
  const stage = key.split('/')[1];
  return [editionLabel(stage,key===latest), label ?? stageName(stage,rule),
    pilot && '시범본 · 예외 공개', collectionPilot && '시범판', beforeHumanReview(stage,rule) && '인간 전편 감수 전',
    stage==='D4' && ['0.10','research-0.11.0'].includes(rule??'') && '한국어 윤문 전'].filter(Boolean).join(' · ');
}
