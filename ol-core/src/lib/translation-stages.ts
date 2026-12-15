export const stages = [
  {
    code: "D0",
    name: "원자료",
    short: "저본·출전·이용 조건 확인",
    actor: "자료 준비",
    heading: "어느 판본을 읽을까요?",
    detail:
      "번역의 바탕으로 삼을 판본을 정하고 글자를 확인합니다. 구절마다 원전에서 찾을 수 있는 위치를 붙이고, 자료를 어디까지 이용할 수 있는지 살핍니다.",
  },
  {
    code: "D1",
    beforeHumanReview: true,
    name: "AI 초역",
    short: "원문에서 시작한 첫 번역",
    actor: "AI",
    heading: "첫 번역을 만듭니다",
    detail:
      "AI가 원문과 앞뒤 문맥을 읽고 처음으로 한국어 문장을 만듭니다. 인용한 말과 저자의 말을 구별하고, 두 가지 이상으로 읽히는 대목은 따로 표시합니다. 이 초역은 인간 감수자가 한 편 전체를 검토하기 전의 판입니다.",
  },
  {
    code: "D2",
    beforeHumanReview: true,
    name: "동일 계열 AI 재검토본",
    short: "같은 계열 AI의 원전·교학 검토",
    actor: "AI",
    heading: "빠지거나 달라진 뜻을 찾습니다",
    detail:
      "초역을 맡은 AI와 같은 계열의 AI가 원문과 초역을 대조합니다. 빠진 말, 잘못 읽은 문장, 불교 용어의 쓰임을 살피고 수정한 이유를 남깁니다. 인간 감수자가 전편을 처음 대조하는 단계는 D3입니다.",
  },
  {
    code: "D3",
    name: "인간 1차 전편 감수",
    short: "전편 독해와 수정",
    actor: "인간 감수자",
    heading: "원문과 번역을 처음부터 끝까지 읽습니다",
    detail:
      "인간 감수자가 한 편의 원문과 번역, 주석을 모두 대조합니다. 문맥과 불교 교리에 비추어 역문과 주석을 고치고, 판단을 유보한 곳에는 이유를 적습니다.",
  },
  {
    code: "D4",
    name: "AI 협업감수",
    short: "다른 계열 AI의 검토와 협의",
    actor: "AI와 인간 감수자",
    heading: "다른 해석의 근거를 비교합니다",
    detail:
      "다른 계열의 AI가 원문과 역문을 독립적으로 대조한 뒤 앞선 판단의 근거를 살핍니다. 인간 감수자는 초역에 참여한 AI와 협의하고 제안마다 어떤 수정을 받아들일지 결정합니다.",
  },
  {
    code: "D5",
    name: "인간 2차 전편 감수",
    short: "협의 반영본 전체 재검토",
    actor: "인간 감수자",
    heading: "협의를 마친 뒤 한 편을 다시 읽습니다",
    detail:
      "인간 감수자가 협의 결과를 반영한 원고 전체를 원문과 다시 대조합니다. 고치지 않은 대목까지 읽으며 번역과 각주가 서로 맞는지 확인합니다. 끝내 의견이 갈리는 곳은 독자가 그 이유를 알 수 있도록 정리합니다.",
  },
  {
    code: "R1",
    name: "역경완료-1차본",
    short: "첫 완료본 출판·공개 승인",
    actor: "책임 편집자",
    heading: "첫 완료본의 출판과 공개를 승인합니다",
    detail:
      "책임 편집자가 두 차례의 전편 감수와 협의 결과를 원고와 대조하고 남은 쟁점을 확인합니다. 첫 완료본을 승인한 뒤에도 개정은 이어질 수 있습니다. 새 주기에 전편을 다시 감수하고 승인하면 R2가 됩니다.",
  },
] as const;

export const stageName = (code: string) => {
  const stage = stages.find(item => item.code === code);
  if (stage) return stage.name;
  return /^R[1-9]\d*$/.test(code) ? '역경완료-' + code.slice(1) + '차본' : code;
};

export const beforeHumanReview = (code: string) =>
  stages.some(stage => stage.code === code && 'beforeHumanReview' in stage && stage.beforeHumanReview);

export function researchSummary(key: string, latest: string, label?: string) {
  const stage = key.split('/')[1];
  return [key===latest ? '최신연구본' : '연구본', label ?? stageName(stage),
    beforeHumanReview(stage) && '인간 전편 감수 전'].filter(Boolean).join(' · ');
}
