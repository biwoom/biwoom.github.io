// Use one drawer on every screen. Opening or closing it never changes the reading mode.
function initReadingDrawer(root: HTMLElement, options: HTMLElement) {
  const trigger = root.querySelector<HTMLButtonElement>('[data-reading-toggle]');
  if (!trigger) return;
  const mobile = window.matchMedia('(max-width: 980px)');
  const show = (open: boolean) => {
    options.hidden = !open;
    options.toggleAttribute('data-reading-open', open);
    trigger.setAttribute('aria-expanded', String(open));
    const label = open ? '읽기 설정 닫기' : '읽기 설정 열기';
    trigger.setAttribute('aria-label', label);
    trigger.title = label;
    if (!open) {
      for (const picker of options.querySelectorAll<HTMLDetailsElement>('details[open]')) picker.open = false;
    }
  };
  const isOpen = () => options.hasAttribute('data-reading-open');
  const reset = () => {
    const moveFocus = mobile.matches && options.contains(document.activeElement);
    show(!mobile.matches);
    if (moveFocus) trigger.focus({preventScroll:true});
  };
  reset();
  mobile.addEventListener('change', reset);
  trigger.addEventListener('click', event => {
    show(!isOpen());
    if (isOpen() && event.detail === 0) {
      options.querySelector<HTMLElement>('summary, button:not([disabled])')?.focus({preventScroll:true});
    }
  });
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !isOpen()) return;
    if (event.target !== trigger && !options.contains(event.target as Node)) return;
    event.preventDefault();
    show(false);
    trigger.focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
    // Keep the trigger visible while interacting with its guide, including the close click.
    if ((event.target as Element | null)?.closest?.('.reader-guide')) return;
    if (!mobile.matches || !isOpen() || trigger.contains(event.target as Node) || options.contains(event.target as Node)) return;
    show(false);
  });
}

export function initReaderModes(loadPeer?: (button?:HTMLButtonElement,position?:()=>HTMLElement|undefined)=>void) {
  const root = document.querySelector<HTMLElement>('[data-text-workspace]');
  if (!root) return;
  const options = root.querySelector<HTMLElement>('.reading-options')!;
  initReadingDrawer(root, options);
  for (const picker of [root.querySelector<HTMLDetailsElement>('[data-peer-choice]'), root.querySelector<HTMLDetailsElement>('[data-edition-choice]')]) {
    if (!picker) continue;
    const summary = picker.querySelector('summary')!;
    const choices = [...picker.querySelectorAll<HTMLElement>(picker.hasAttribute('data-peer-choice') ? '[data-against]' : '[data-edition-link]')];
    const dismiss = () => { picker.open = false; };
    document.addEventListener('click', event => {
      if (!picker.contains(event.target as Node)) dismiss();
    });
    picker.addEventListener('focusout', event => {
      if (event.relatedTarget && !picker.contains(event.relatedTarget as Node)) dismiss();
    });
    picker.addEventListener('keydown', event => {
      if (event.key === 'Escape' && picker.open) {
        event.preventDefault();
        dismiss();
        summary.focus();
      }
      if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key) || !choices.length) return;
      event.preventDefault();
      picker.open = true;
      const index = choices.indexOf(document.activeElement as HTMLAnchorElement);
      const last = choices.length - 1;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
        : event.key === 'ArrowDown' ? (index + 1) % choices.length : index <= 0 ? last : index - 1;
      choices[next].focus();
    });
  }
  const groups = { mode:'view', lang:'language', pair:'compare' };
  const storage = 'biwoom:reader:v1:' + root.dataset.work;
  const params = new URLSearchParams(location.search);
  // TextReader has already resolved the link, saved settings and initial panel layout.
  const initialMode = root.dataset.mode;
  const buttons = (key:string) => [...options.querySelectorAll<HTMLButtonElement>('[data-'+key+']')];
  const translated = buttons('compare').length > 0 || !!root.querySelector('.reading-translation');
  const position = () => {
    const limit = (root.querySelector('.ol-reader-toolbar') ?? options).getBoundingClientRect().bottom + 42;
    const rows = [...root.querySelectorAll<HTMLElement>(root.dataset.personalEdition ? '.aligned-passage[data-segment]' : translated ? '.reading-translation [data-segment]' : '.ol-story-chapter :is(h2,h3,h4,h5)')];
    return rows.filter(el=>el.getBoundingClientRect().top <= limit && el.getClientRects().length).at(-1);
  };
  const peerMenu = root.querySelector<HTMLDetailsElement>('[data-peer-choice]');
  const peers = buttons('against');
  const edition = root.querySelector<HTMLElement>('[data-current-edition]')?.dataset;
  const primary = edition?.currentEdition;
  let against = peers.find(b => b.dataset.against === params.get('against')) ?? peers[0];
  const showPeer = () => {
    if (!against || !peerMenu) return;
    for (const b of peers) b.setAttribute('aria-pressed',String(b===against));
    for (const element of root.querySelectorAll<HTMLElement>('[data-other]')) {
      element.hidden = element.dataset.other !== against.dataset.against;
    }
    peerMenu.querySelector<HTMLElement>('[data-peer-label]')!.textContent=against.dataset.code!;
    loadPeer?.(root.dataset.mode==='compare' && root.dataset.pair==='versions' ? against : undefined,position);
  };
  for (const button of peers) button.addEventListener('click',()=>{
    const current=position();
    const top=current?.getBoundingClientRect().top;
    against=button;
    showPeer();
    const address=new URL(location.href);
    address.searchParams.set('view','compare');
    address.searchParams.set('compare','versions');
    address.searchParams.set('against',button.dataset.against!);
    if (current) address.hash=current.id || current.dataset.segment || location.hash;
    else address.hash='';
    history.replaceState(history.state,'',address);
    peerMenu!.open=false;
    peerMenu!.querySelector('summary')!.focus({preventScroll:true});
    if (current && top!==undefined) window.scrollBy(0,current.getBoundingClientRect().top-top);
  });
  const apply = (modeChange:boolean, initial = false) => {
    for (const [attr,key] of Object.entries(groups)) {
      for (const button of buttons(key)) button.setAttribute('aria-pressed', String(root.dataset[attr] === button.dataset[key]));
    }
    showPeer();
    if (modeChange || initial || root.dataset.personalEdition) {
      const original = root.querySelector<HTMLButtonElement>('[data-original-toggle]');
      const hideOriginal = root.dataset.personalEdition
        ? root.dataset.mode!=='compare' && root.dataset.lang==='ko' : root.dataset.mode==='read';
      if (original && (original.getAttribute('aria-pressed') === 'true') !== hideOriginal) {
        const lang=root.dataset.lang;
        original.click();
        if(root.dataset.personalEdition && lang) {
          root.dataset.lang=lang;
          for(const b of buttons('language')) b.setAttribute('aria-pressed',String(b.dataset.language===lang));
        }
      }
    }
    if (modeChange) root.dispatchEvent(new Event('reader:view'));
  };
  for (const [attr,key] of Object.entries(groups)) {
    for (const button of buttons(key)) button.addEventListener('click', () => {
      const current = position() ?? document.getElementById(location.hash.slice(1))?.closest<HTMLElement>('[data-segment]');
      const top = current?.getBoundingClientRect().top;
      root.dataset[attr] = button.dataset[key];
      if (attr === 'mode' && root.dataset.mode !== 'compare') root.dataset.lang = root.dataset.mode === 'read' ? 'ko' : 'both';
      apply(attr === 'mode');
      const address = new URL(location.href);
      const state = new URLSearchParams();
      for (const [name,param] of Object.entries(groups)) if (buttons(param).length) {
        state.set(param,root.dataset[name]!);
        address.searchParams.set(param,root.dataset[name]!);
      }
      address.searchParams.delete('panels');
      // A heading number only identifies a location in one edition.
      const destination = document.getElementById(location.hash.slice(1));
      if (destination?.dataset?.headingSegment && !destination.getClientRects().length) {
        address.hash=destination.dataset.headingSegment;
      }
      if (against && root.dataset.mode==='compare' && root.dataset.pair==='versions') address.searchParams.set('against',against.dataset.against!);
      else address.searchParams.delete('against');
      if (current?.id || current?.dataset.segment) address.hash = current.id || current.dataset.segment!;
      history.replaceState(history.state,'',address);
      try { localStorage.setItem(storage,state.toString()); } catch {}
      if (current && top !== undefined) window.scrollBy(0,current.getBoundingClientRect().top-top);
    });
  }
  const hash = document.getElementById(location.hash.slice(1));
  const deferredHash=!hash && loadPeer && peers.find(button=>{
    const key=button.dataset.against!;
    const full=key.replaceAll('/','-');
    const prefix=/^C01\/D[1-5]\/p001$/.test(key) ? key.split('/')[1] : full;
    return [prefix+'-', 'fn-'+full+'-', 'ref-'+full+'-'].some(start=>location.hash.startsWith('#'+start));
  });
  if (deferredHash) {
    against=deferredHash;
    root.dataset.mode='compare'; root.dataset.pair='versions';
  } else if (hash?.id?.startsWith('passage-') || hash?.matches('.reading-address')) {
    root.dataset.mode='study'; root.dataset.lang='both';
  } else if (translated && hash?.closest('[data-other]')) {
    const key=hash.closest<HTMLElement>('[data-other]')?.dataset.other;
    against=peers.find(b=>b.dataset.against===key) ?? against;
    root.dataset.mode='compare'; root.dataset.pair='versions';
  } else if (hash?.closest('.reading-source')) {
    root.dataset.lang='both'; root.dataset.pair='source';
  } else if (hash?.closest('.reading-target')) root.dataset.lang='both';
  apply(root.dataset.mode !== initialMode && !root.dataset.initialPanel, true);
  delete root.dataset.initialPanel;
  for (const link of root.querySelectorAll<HTMLAnchorElement>('[data-edition-link]')) {
    link.addEventListener('click', () => {
      const address = new URL(link.href);
      for (const [attr,key] of Object.entries(groups)) address.searchParams.set(key,root.dataset[attr]!);
      const right = root.querySelector('[data-docked][open]')?.id.replace('ol-reader-','') ?? 'none';
      if (matchMedia('(min-width: 1360px)').matches) {
        address.searchParams.set('panels',(root.hasAttribute('data-text-left-hidden')?'closed':'open')+'-'+right);
      }
      const segment = position() ?? document.getElementById(location.hash.slice(1))?.closest('[data-segment]');
      address.hash = segment?.id || (segment as HTMLElement)?.dataset.segment || location.hash;
      if (against && root.dataset.mode==='compare' && root.dataset.pair==='versions') {
        const peer = against.dataset.against!;
        const target = address.pathname.split('/editions/')[1]?.replace(/\/$/,'') ?? edition?.latestKey;
        address.searchParams.set('against',target===peer && primary ? primary : peer);
      } else address.searchParams.delete('against');
      const menu = root.querySelector<HTMLDetailsElement>('[data-edition-choice]');
      if (menu?.contains(link)) menu.open = false;
      link.href = address.href;
    });
  }
}
