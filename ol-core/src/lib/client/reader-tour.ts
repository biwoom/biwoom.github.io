export function initTour() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-reader-tour]')!;
  if (!dialog.showModal) return;
  const launch = document.querySelector<HTMLButtonElement>('[data-start-tour]')!;
  const spot = dialog.querySelector<HTMLElement>('.tour-spot')!;
  const card = dialog.querySelector<HTMLElement>('.tour-card')!;
  const prev = dialog.querySelector<HTMLButtonElement>('[data-prev]')!;
  const next = dialog.querySelector<HTMLButtonElement>('[data-next]')!;
  const drawer = document.querySelector<HTMLButtonElement>('[data-reading-toggle]')!;
  const published = !!document.querySelector('[data-edition-choice]');
  const key = 'biwoom:tour:v1:' + (published ? 'edition' : 'reader');
  const steps: {target: HTMLElement; title:string; body:string}[] = [];
  function step(selector: string, title: string, body: string) {
    const target = document.querySelector<HTMLElement>(selector);
    if (target) steps.push({target,title,body});
  }
  step('[data-text-left-toggle]', '문헌 안에서 이동하기', '문헌 목차에서 다른 글을 고릅니다. 위쪽의 자료 구분을 누르면 다른 부분으로 이동할 수 있습니다.');
  step('.ol-reader-toolbar [data-reader-font-tools]', '본문을 읽는 도구', '목차와 각주가 있는 글은 해당 버튼으로 펼쳐 보세요. Aa로 글자 크기를 조절하고, 복사로 주소를 가져옵니다. 집중을 누르면 본문에 집중할 수 있습니다.');
  step('[data-original-toggle]', '원문 보기', '원문과 번역을 함께 읽거나 원문을 잠시 숨길 수 있습니다.');
  step('.reading-options', '읽기 설정', '독서와 학술 모드를 전환합니다. 작은 화면에서는 문헌 목차 옆 설정 버튼으로 이 도구를 엽니다. 도움말에서 용어와 사용법을 다시 확인할 수 있습니다.');
  step('[data-edition-choice]', '공개판 선택', '판 선택을 눌러 읽을 번역 단계를 고릅니다. 감수이력에서 공개된 판의 변경 근거를 확인하세요.');
  step('[data-view="compare"]', '나란히 대조하기', document.querySelector('[data-compare="versions"]')
    ? '대조를 누르면 원문과 번역을 함께 읽거나 두 번역판을 선택해 차이를 살펴볼 수 있습니다.'
    : '대조를 눌러 원문과 현재 번역을 함께 읽을 수 있습니다.');
  step('.reader-saves', '문서 저장과 밑줄', '문서 저장을 누르거나 한 문단에서 문장을 드래그하세요. 휴대폰에서는 길게 눌러 선택한 뒤 다섯 가지 색 중 하나를 고릅니다. 밑줄을 다시 누르면 변경하거나 지울 수 있습니다.');
  step('.shelf-link', '보관함에서 다시 읽기', '상단 책갈피에서 이 브라우저에 저장한 문헌과 문서를 찾고, 밑줄을 색별로 모아 내려받습니다. ‘사용 안내’를 누르면 설명을 다시 볼 수 있습니다.');
  let index = 0, wasOpen = false, scroll = 0;
  const expanded = () => drawer.getAttribute('aria-expanded') === 'true';
  function position() {
    if (!dialog.open) return;
    const rect = steps[index].target.getBoundingClientRect();
    const center = rect.left + rect.width/2;
    Object.assign(spot.style,{top:rect.top-4+'px',left:rect.left-4+'px',width:rect.width+8+'px',height:rect.height+8+'px'});
    const below = innerHeight-rect.bottom >= rect.top;
    const y = below ? rect.bottom + 18 : rect.top - card.offsetHeight - 18;
    card.style.top = Math.max(10,Math.min(y,innerHeight-card.offsetHeight-10))+'px';
    card.style.left = Math.max(10,Math.min(center-card.offsetWidth/2,innerWidth-card.offsetWidth-10))+'px';
  }
  function show() {
    const {target,title,body} = steps[index];
    const needsDrawer = !!target.closest('.reading-options');
    if ((wasOpen || needsDrawer) !== expanded() && drawer.getClientRects().length) drawer.click();
    dialog.querySelector('small')!.textContent = '리더기 사용 안내   ' + (index+1) + ' / ' + steps.length;
    dialog.querySelector('h2')!.textContent = title;
    dialog.querySelector('p')!.textContent = body;
    prev.disabled = !index;
    next.textContent = index === steps.length-1 ? '시작하기' : '다음';
    card.scrollTop = 0;
    target.scrollIntoView({block:'center',behavior:'instant'});
    position();
    requestAnimationFrame(position);
    next.focus({preventScroll:true});
  }
  function start() {
    if (dialog.open) return;
    wasOpen = expanded();
    scroll = window.scrollY;
    index = 0;
    document.querySelector<HTMLButtonElement>('[data-reader-font-open] [data-reader-font-close]')?.click();
    dialog.showModal();
    show();
  }
  dialog.addEventListener('click',e=>e.stopPropagation());
  dialog.querySelector('[data-skip]')!.addEventListener('click',()=>dialog.close());
  prev.addEventListener('click',()=>{ if (index) { index--; show(); } });
  next.addEventListener('click',()=>{
    if (index===steps.length-1) dialog.close();
    else { index++; show(); }
  });
  dialog.addEventListener('close',()=>{
    if (expanded()!==wasOpen) drawer.click();
    window.scrollTo({top:scroll,behavior:'instant'});
    try { localStorage.setItem(key,'done'); } catch {}
  });
  window.addEventListener('resize',position);
  window.addEventListener('scroll',position,{passive:true});
  launch.addEventListener('click',start);
  try {
    if (!location.hash && !location.search && !localStorage.getItem(key) && !document.querySelector('dialog[open]')) start();
  } catch { /* Private storage may be unavailable. Manual replay still works. */ }
}
