const tourKey = 'biwoom:tour:v2';
type Tool = [selector: string, name: string, detail: string];
type Step = { title: string; tools: Tool[] };

function stepsForReader() {
  const steps: Step[] = [];
  function step(title: string, tools: Tool[]) {
    const available = tools.filter(([selector]) => document.querySelector(selector));
    if (available.length) steps.push({title,tools:available});
  }
  step('리더기에서 글을 찾는 법', [
    ['[data-text-left-toggle]', '문헌 목차', '현재 파트의 글을 모두 볼 수 있습니다. 다른 파트로 이동하려면 상단 탭을 누르세요.'],
    ['[data-reader-toc-trigger]', '본문 목차', '지금 읽는 글에 소제목이 있으면 원하는 대목으로 바로 이동합니다.'],
    ['[data-reader-footnotes-trigger]', '각주', '각주가 있는 글에서는 본문의 작은 번호를 눌러 설명을 읽고 본문으로 돌아올 수 있습니다.'],
  ]);
  step('읽기 화면 조절하기', [
    ['[data-reader-font-trigger]', '글자 크기', '조절 막대로 글자 크기를 바꿉니다. 초기화를 누르면 100%로 돌아갑니다.'],
    ['[data-copy-dropdown]', '복사', '읽는 문서의 링크나 마크다운 형식의 링크를 복사합니다.'],
    ['[data-text-focus]', '집중', '양쪽 패널을 잠시 숨깁니다. 기본을 누르면 이전 배치로 돌아갑니다.'],
  ]);
  step('읽기 설정과 도움말', [
    ['[data-reading-toggle]', '읽기 설정', '문헌 목차 옆 조절 아이콘으로 읽기 도구를 펼칩니다. 작은 화면에서는 처음에 접혀 있습니다.'],
    ['[data-view="read"]', '독서', '본문을 중심으로 읽습니다. 번역판은 한국어로 시작합니다.'],
    ['[data-view="study"]', '학술', '원문이나 주석을 함께 살펴봅니다. 도구 모음의 도움말에서 용어와 약어를 확인할 수 있습니다.'],
    ['[data-original-toggle]', '원문 보기', '번역과 함께 실린 원문을 표시하거나 숨깁니다.'],
  ]);
  step('판본과 번역 대조하기', [
    ['[data-edition-choice] summary', '판 선택', '현재 번역 단계와 공개일을 확인하고 다른 판을 선택해 같은 구절을 읽습니다.'],
    ['[data-view="compare"]', '대조', document.querySelector('[data-compare="versions"]')
      ? '원문과 번역을 나란히 읽거나 두 번역판을 선택해 표현의 차이를 비교합니다.'
      : '원문과 현재 번역을 나란히 읽습니다.'],
    ['[data-aid-trigger="history"]', '감수이력', '판별 감수 단계와 변경 근거를 살펴봅니다.'],
  ]);
  step('다시 읽을 글과 구절 모으기', [
    ['.reader-saves [data-save-entry]', '북마크', '문헌정보에서는 문헌 전체를, 리더기에서는 읽고 있는 문서와 판본을 보관함에 추가합니다.'],
    ['[data-line-picker]', '구절 발췌', '한 문단에서 문장을 선택하고 색을 고르세요. 휴대폰에서는 문장을 길게 누릅니다. 표시한 곳을 다시 누르면 색을 바꾸거나 지울 수 있습니다.'],
    ['.shelf-link', '보관함', '상단 책갈피에서 이 브라우저에 저장한 자료를 열거나 색상별로 발췌록을 내려받습니다.'],
  ]);
  return steps;
}

export function initTour() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-reader-tour]');
  const launch = document.querySelector<HTMLButtonElement>('[data-start-tour]');
  if (!dialog || !launch || !dialog.showModal) return;
  const steps = stepsForReader();
  if (!steps.length) return;
  const prev = dialog.querySelector<HTMLButtonElement>('[data-prev]')!;
  const next = dialog.querySelector<HTMLButtonElement>('[data-next]')!;
  const title = dialog.querySelector<HTMLElement>('#tour-title')!;
  const list = dialog.querySelector<HTMLElement>('#tour-body')!;
  const count = dialog.querySelector<HTMLElement>('[data-tour-count]')!;
  const progress = dialog.querySelector<HTMLProgressElement>('progress')!;
  progress.max = steps.length;
  let index = 0;

  // Show the real icons without moving the reading position or operating the reader.
  function show(i: number) {
    index = i;
    count.textContent = (i+1) + ' / ' + steps.length;
    progress.value = i+1;
    title.textContent = steps[i].title;
    list.replaceChildren();
    for (const [selector,name,detail] of steps[i].tools) {
      const row = document.createElement('li');
      const icon = document.createElement('span');
      icon.className = 'tour-icon';
      icon.setAttribute('aria-hidden','true');
      const svg = document.querySelector(selector)?.querySelector('svg');
      if (svg) icon.append(svg.cloneNode(true));
      else if (selector === '[data-line-picker]') icon.classList.add('tour-color');
      else icon.textContent = 'Aa';
      const text = document.createElement('div');
      const label = document.createElement('strong');
      label.textContent = name;
      const description = document.createElement('p');
      description.textContent = detail;
      text.append(label,description);
      row.append(icon,text);
      list.append(row);
    }
    prev.disabled = !i;
    next.textContent = i === steps.length-1 ? '읽기 시작' : '다음';
    dialog!.scrollTop = 0;
  }
  function start() {
    if (dialog!.open) return;
    show(0);
    dialog!.showModal();
  }
  prev.addEventListener('click',()=>{ if (index) show(index-1); });
  next.addEventListener('click',()=>{
    if (index === steps.length-1) dialog.close();
    else show(index+1);
  });
  dialog.querySelectorAll('[data-skip]').forEach(b=>b.addEventListener('click',()=>dialog.close()));
  dialog.addEventListener('click',event=>event.stopPropagation());
  dialog.addEventListener('keydown',event=>{
    event.stopPropagation();
    if (event.key === 'ArrowLeft' && index) show(index-1);
    if (event.key === 'ArrowRight' && index < steps.length-1) show(index+1);
  });
  dialog.addEventListener('close',()=>{
    try { localStorage.setItem(tourKey,'done'); }
    catch { try { sessionStorage.setItem(tourKey,'done'); } catch {} }
  });
  launch.addEventListener('click',start);

  function welcome() {
    try { if (localStorage.getItem(tourKey) === 'done') return; }
    catch { try { if (sessionStorage.getItem(tourKey) === 'done') return; } catch {} }
    // Wide screens keep the TOC open as a docked, non-modal dialog.
    const other = document.querySelector('dialog[open]:not([data-docked])');
    if (other) other.addEventListener('close',welcome,{once:true});
    else start();
  }
  welcome();
}
