import { createReaderDrawer } from "./reader-drawer";

export function initReaderTools() {
  const reader = document.querySelector<HTMLElement>(".ol-story-doc-page");
  if (!reader) return;
  const backToTop = reader.querySelector<HTMLButtonElement>("[data-reader-back-to-top]");
  if (backToTop) {
    const prose = reader.querySelector<HTMLElement>(".ol-story-chapter > .ol-prose");
    const updateBackToTop = () => {
      backToTop.hidden = window.scrollY < 240;
      if (prose) {
        const right = Math.max(16, window.innerWidth - prose.getBoundingClientRect().right + 8);
        backToTop.style.setProperty("--ol-reader-top-right", `${right}px`);
      }
    };
    let scheduled = false;
    const scheduleBackToTop = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; updateBackToTop(); });
    };
    backToTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    });
    window.addEventListener("scroll", scheduleBackToTop, { passive: true });
    window.addEventListener("resize", scheduleBackToTop);
    if (prose && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(scheduleBackToTop);
      observer.observe(prose);
      const article = prose.closest("article");
      if (article) observer.observe(article);
    }
    updateBackToTop();
  }
  const drawer = reader.querySelector<HTMLDialogElement>("#ol-reader-footnotes");
  const trigger = reader.querySelector<HTMLButtonElement>("[data-reader-footnotes-trigger]");
  if (drawer && trigger) {
    trigger.disabled = false;
    trigger.title = "문서 각주";
    trigger.setAttribute("aria-label", "문서 각주 열기");
    const lastReferences = new Map<string, HTMLElement>();
    const markReference = (reference: HTMLElement) => {
      reader.querySelectorAll("[data-active-footnote-ref]").forEach(el => el.removeAttribute("data-active-footnote-ref"));
      reference.setAttribute("data-active-footnote-ref", "");
    };
    const controller = createReaderDrawer(drawer, trigger, drawer.querySelector("[data-reader-footnotes-close]"));
    const filter = drawer.querySelector<HTMLInputElement>('[data-note-search]');
    const searchNotes = () => {
      if (!filter) return;
      const query = filter.value.trim().toLocaleLowerCase();
      let found = 0;
      for (const list of drawer.querySelectorAll<HTMLOListElement>('.edition-notes > ol')) {
        const visible = list.getClientRects().length > 0;
        [...list.children].forEach((item,i) => {
          if (!(item instanceof HTMLLIElement)) return;
          item.value=i+1;
          const text = Array.from(item.querySelectorAll('.note-prose, .note-original, .note-meta'),el=>el.textContent).join(' ');
          item.hidden=!!query && !text.toLocaleLowerCase().includes(query);
          const detail = item.querySelector<HTMLDetailsElement>('details.note-full');
          if (detail && query && !item.hidden) detail.open = true;
          if (visible && !item.hidden) found++;
        });
      }
      const count=drawer.querySelector<HTMLElement>('[data-note-count]');
      if (count) count.textContent=query ? found+'개' : '';
    };
    filter?.addEventListener('input',searchNotes);
    const open = (source: HTMLElement, note?: HTMLElement) => {
      if (!controller.open(source)) return;
      drawer.querySelectorAll("[data-active-note]").forEach(el => el.removeAttribute("data-active-note"));
      if (note) {
        if (filter) {
          if (filter.value) { filter.value=''; searchNotes(); }
          const full = note.closest('details.note-full') ?? note.querySelector('details.note-full');
          if (full) full.setAttribute('open','');
        }
        note.setAttribute("data-active-note", "");
        if (!note.hasAttribute("tabindex")) note.tabIndex = -1;
        const scroller = drawer.querySelector<HTMLElement>(".ol-reader-footnotes-content");
        if (scroller) {
          // Scroll only the note list, never the viewport/translated dialog.
          scroller.scrollTop += note.getBoundingClientRect().top - scroller.getBoundingClientRect().top
            - Math.max(0, (scroller.clientHeight - note.offsetHeight) / 2);
        }
        note.focus({ preventScroll: true });
      }
    };
    const hashTarget = (hash: string) => {
      const id = hash.slice(1);
      // Markdown footnote IDs contain literal percent escapes for Unicode labels.
      // Resolve that exact ID before decoding an ordinary URL fragment.
      const target = document.getElementById(id);
      if (target) return target;
      try { return document.getElementById(decodeURIComponent(id)); }
      catch { return null; }
    };
    trigger.addEventListener("click", () => drawer.open ? controller.close() : open(trigger));
    const boundRefs = new WeakSet<HTMLAnchorElement>();
    const bindRefs = () => reader.querySelectorAll<HTMLAnchorElement>("a[data-footnote-ref]").forEach(link => {
      if (boundRefs.has(link)) return;
      boundRefs.add(link);
      link.addEventListener("click", event => {
        const note = hashTarget(link.hash);
        if (!note || !drawer.contains(note)) return;
        event.preventDefault();
        lastReferences.set(note.id, link);
        markReference(link);
        open(link, note);
      });
    });
    if (filter) {
      // One copy in the published markup. Show the same Chinese passage beside
      // its translation only in the comparison drawer, without re-parsing HTML.
      for (const link of reader.querySelectorAll<HTMLAnchorElement>('a[data-source-note]')) {
        const note = hashTarget(link.hash);
        const prose = note?.querySelector<HTMLElement>('.note-prose');
        if (!note || !prose) continue;
        const text=document.createElement('p');
        text.className='note-original';
        text.lang='lzh';
        text.textContent=link.textContent;
        prose.before(text);
        link.addEventListener('click',event=>{
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          lastReferences.set(note.id,link);
          open(link,note);
        });
      }
      drawer.addEventListener('click',async event=>{
        if (!(event.target instanceof Element)) return;
        const button=event.target.closest<HTMLButtonElement>('[data-copy-note]');
        if (!button) return;
        const parent=button.closest<HTMLElement>('.note-copy');
        const response=parent?.querySelector<HTMLElement>('[role=status]');
        if (!parent || !response) return;
        const link=parent.querySelector<HTMLAnchorElement>('.note-actions a')!;
        const original = reader.matches('[data-mode=compare][data-pair=source]')
          ? Array.from(parent.querySelectorAll('.note-original'),n=>n.textContent) : [];
        const value=[...original,parent.querySelector('.note-prose')?.textContent?.trim(),link.href].join('\n\n');
        try {
          await navigator.clipboard.writeText(value);
          response.textContent='복사했습니다.';
        } catch { response.textContent='내용을 직접 선택해 복사해 주세요.'; }
      });
      reader.addEventListener('reader:comparison-ready',searchNotes);
    }
    const returnToReference = (event: MouseEvent | KeyboardEvent) => {
      if (!drawer.open || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const note = target.closest<HTMLElement>(".footnotes > ol > li[id][data-footnote-return]");
      if (!note || !drawer.contains(note)) return;
      if (event.type === "keydown") {
        if (target !== note) return;
      } else {
        if (target.closest("a, button, input, select, textarea, label, summary, [contenteditable]")) return;
        const selection = window.getSelection();
        if (selection && !selection.isCollapsed && selection.containsNode(note, true)) return;
      }

      const prior = lastReferences.get(note.id);
      const reference = prior?.isConnected === false ? hashTarget(note.dataset.footnoteReturn ?? "")
        : prior ?? hashTarget(note.dataset.footnoteReturn ?? "");
      if (!reference) return;
      event.preventDefault();
      if (filter && drawer.contains(reference)) {
        const parent=reference.closest<HTMLElement>('li[data-footnote-return]');
        if (parent) { open(trigger,parent); reference.focus(); return; }
      }
      history.replaceState(null, "", `#${encodeURIComponent(reference.id)}`);
      const restore = () => {
        reference.scrollIntoView({block:'center'});
        if (reference.hasAttribute('data-note')) reference.focus({preventScroll:true});
        markReference(reference);
      };
      if (!reference.hasAttribute('data-note') || drawer.dataset.docked === 'true') restore();
      else controller.close(restore, false);
    };
    drawer.addEventListener("click", returnToReference);
    drawer.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") returnToReference(event);
    });
    const followHash = () => {
      if (location.hash === '#ol-reader-footnotes') {
        // Let the workspace dock or relocate the drawer before opening it.
        requestAnimationFrame(() => { if (location.hash === '#ol-reader-footnotes') open(trigger); });
        return;
      }
      const note = hashTarget(location.hash);
      if (note && drawer.contains(note) && note.closest(".footnotes li")) open(trigger, note);
    };
    window.addEventListener("hashchange", followHash);
    bindRefs();
    reader.addEventListener('reader:comparison-ready', () => {
      bindRefs();
      followHash();
    });
    followHash();
  }

  initReaderFont(reader, ".ol-story-part-content-head :is(h1,h2), .ol-story-chapter > .ol-prose, .ol-story-chapter > .ol-prose :is(h1,h2,h3,h4,h5,h6,pre code,table,th), .ol-reader-footnotes-content, .ol-reader-footnotes-content .footnotes");
}

export function initReaderFont(reader: HTMLElement, targetSelector: string) {
  const toolbar = reader.querySelector<HTMLElement>("[data-reader-font-toolbar]");
  const font = toolbar?.querySelector<HTMLElement>("[data-reader-font]");
  const fontTrigger = font?.querySelector<HTMLButtonElement>("[data-reader-font-trigger]");
  const panel = font?.querySelector<HTMLElement>(".ol-reader-font-panel");
  const slider = font?.querySelector<HTMLInputElement>("[data-reader-font-size]");
  const output = font?.querySelector<HTMLOutputElement>("[data-reader-font-value]");
  if (!toolbar || !font || !fontTrigger || !panel || !slider || !output) return;
  const key = "ol-reader-font-percent";
  const min = Number(slider.min);
  const max = Number(slider.max);
  let percent = 100;
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isFinite(saved) && saved >= min && saved <= max) percent = saved;
  } catch { /* Reading controls also work when storage is unavailable. */ }
  // Measure the existing cascade, including responsive heading/table/code sizes.
  const measure = () => {
    // Edition headings inherit their size from the scaled prose on both sides.
    const targets = Array.from(reader.querySelectorAll<HTMLElement>(targetSelector))
      .filter(el => !el.closest('.reading-source, .edition-heading'));
    // Initial CSS already uses the saved scale. Measure at 100% to avoid
    // multiplying it a second time, including after a responsive resize.
    const previousScale = reader.style.getPropertyValue("--ol-reader-font-scale");
    reader.style.setProperty("--ol-reader-font-scale", "1");
    targets.forEach(el => el.removeAttribute("data-reader-scalable"));
    const sizes = targets.map(el => getComputedStyle(el).fontSize);
    targets.forEach((el, i) => {
      el.style.setProperty("--ol-reader-base-font", sizes[i]);
      el.setAttribute("data-reader-scalable", "");
    });
    if (previousScale) reader.style.setProperty("--ol-reader-font-scale", previousScale);
    else reader.style.removeProperty("--ol-reader-font-scale");
  };
  const apply = () => {
    slider.value = String(percent);
    output.value = `${percent}%`;
    slider.style.setProperty("--slider-value", `${(Number(slider.value) - min) / (max - min) * 100}%`);
    reader.style.setProperty("--ol-reader-font-scale", String(percent / 100));
    try { localStorage.setItem(key, String(percent)); } catch { /* Optional persistence. */ }
  };
  const closeFont = (restoreFocus = false) => {
    if (panel.hidden) return;
    panel.hidden = true;
    toolbar.removeAttribute("data-reader-font-open");
    fontTrigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) fontTrigger.focus({ preventScroll: true });
  };
  fontTrigger.addEventListener("click", () => {
    panel.hidden = false;
    toolbar.setAttribute("data-reader-font-open", "");
    fontTrigger.setAttribute("aria-expanded", "true");
    slider.focus({ preventScroll: true });
  });
  slider.addEventListener("input", () => { percent = Number(slider.value); apply(); });
  font.querySelector("[data-reader-font-reset]")?.addEventListener("click", () => { percent = 100; apply(); });
  font.querySelector("[data-reader-font-close]")?.addEventListener("click", () => closeFont(true));
  document.addEventListener("click", event => {
    if (event.target instanceof Node && !font.contains(event.target)) closeFont();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault(); closeFont(true);
    }
  });
  measure();
  apply();
  reader.addEventListener('reader:comparison-ready', measure);
  window.addEventListener("resize", measure);
}
