interface Row { partKey: string; title: string; url: string; editions?: string[] }

export function partLinks(rows: Row[], key: string, edition?: string) {
  const part = rows.filter(row => row.partKey === key);
  if (!part.length) throw new Error('Missing part');
  return part.map(row => {
    if (!/^\/text\/read\/[a-f0-9]{14}\/$/.test(row.url) || typeof row.title !== 'string') throw new Error('Invalid document');
    const fixed = edition && row.editions?.includes(edition);
    return { title: row.title, href: fixed ? row.url + 'editions/' + edition + '/' : row.url };
  });
}

export function initPartCatalog() {
  const list = document.querySelector<HTMLElement>('[data-part-catalog]');
  if (!list) return;
  let catalog: Promise<Row[]> | undefined;
  for (const slot of list.querySelectorAll<HTMLElement>('[data-load-part]')) {
    const group = slot.closest('details')!;
    const expand = async () => {
      if (!group.open || !slot.dataset.loadPart || slot.hasAttribute('aria-busy')) return;
      slot.setAttribute('aria-busy','true');
      try {
        catalog ??= fetch(list.dataset.partCatalog!, { mode:'same-origin', redirect:'error' })
          .then(response => {
            if (!response.ok) throw new Error('Catalog unavailable');
            return response.json();
          }).catch(error => { catalog = undefined; throw error; });
        const links = partLinks(await catalog!, slot.dataset.loadPart, list.dataset.listEdition);
        slot.replaceChildren(...links.map(({title,href}, index) => {
          const a = document.createElement('a');
          a.href = href;
          const number = document.createElement('span');
          number.textContent = String(index+1).padStart(2,'0');
          const label = document.createElement('strong');
          label.textContent = title;
          a.append(number,label);
          return a;
        }));
        delete slot.dataset.loadPart;
      } catch {
        // The static link still opens the exact group without JavaScript or on a network failure.
      } finally {
        slot.removeAttribute('aria-busy');
      }
    };
    group.addEventListener('toggle', expand);
    if (group.open) void expand();
  }
}
