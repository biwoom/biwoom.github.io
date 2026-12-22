export function initTextLibrary() {
  const revealGuide = (hash: string) => {
    const bibliography = ['#text-intro', '#work-bibliography', '#'+encodeURIComponent('서지정보')];
    const selector = bibliography.includes(hash) ? '#text-intro details'
      : ['#work-sources', '#work-notes', '#work-symbols'].includes(hash) ? hash : null;
    if (!selector) return;
    const section = document.querySelector<HTMLDetailsElement>(selector);
    if (section) {
      section.open = true;
      section.scrollIntoView({block: 'start'});
    }
  };
  document.querySelector('.shortcuts')?.addEventListener('click', event => {
    const link = (event.target as Element).closest('a');
    if (link?.hash && link.hash === window.location.hash) revealGuide(link.hash);
  });
  window.addEventListener('hashchange', () => revealGuide(window.location.hash));
  revealGuide(window.location.hash);

  const search = document.querySelector<HTMLInputElement>('#text-material-search');
  if (!search) return;
  const form = search.form;
  form?.addEventListener('submit', event => event.preventDefault());
  const groups = [...document.querySelectorAll<HTMLDetailsElement>('[data-text-material-group]')];
  const items = [...document.querySelectorAll<HTMLElement>('[data-text-material-item]')];
  const status = document.querySelector<HTMLElement>('[data-text-search-status]');
  const empty = document.querySelector<HTMLElement>('[data-text-search-empty]');
  const beforeSearch = new Map<HTMLDetailsElement, boolean>();
  let searching = false;
  const filter = () => {
    const query = search.value.trim().normalize('NFC').toLocaleLowerCase('ko');
    if (query && !searching) groups.forEach(group => beforeSearch.set(group, group.open));
    let count = 0;
    items.forEach(item => {
      item.hidden = !((item.dataset.searchText ?? '').normalize('NFC').toLocaleLowerCase('ko').includes(query));
      if (!item.hidden) count++;
    });
    groups.forEach(group => {
      const matched = [...group.querySelectorAll<HTMLElement>('[data-text-material-item]')].filter(item => !item.hidden).length;
      group.hidden = matched === 0;
      if (query && matched) group.open = true;
      else if (!query && searching) group.open = beforeSearch.get(group) ?? false;
      const label = group.querySelector('[data-text-group-count]');
      if (label) label.textContent = `${matched}개 자료`;
    });
    if (status) status.textContent = `${count}개 자료`;
    if (empty) empty.hidden = count !== 0;
    searching = !!query;
  };
  search.addEventListener('input', event => {
    if (!(event as InputEvent).isComposing) filter();
  });
  search.addEventListener('compositionend', filter);
  document.querySelector('[data-text-search-reset]')?.addEventListener('click', () => {
    search.value = ''; filter(); search.focus();
  });

  // Plain work URLs start closed. Reader backlinks and saved chapter URLs reveal their row.
  const reveal = (hash: string) => {
    if (!/^#text-(group-|material-)/.test(hash)) return;
    const target = document.getElementById(hash.slice(1));
    const group = target?.closest<HTMLDetailsElement>('[data-text-material-group]');
    if (!target || !group) return;
    if (searching) { search.value = ''; filter(); }
    group.open = true;
    (target.tagName === 'STRONG' ? group : target).scrollIntoView({block: 'start'});
  };
  window.addEventListener('hashchange', () => reveal(window.location.hash));
  document.querySelector('.ol-text-library-nav')?.addEventListener('click', event => {
    const link = (event.target as Element).closest('a');
    if (link && link.hash === window.location.hash) reveal(link.hash);
  });
  reveal(window.location.hash);
}
