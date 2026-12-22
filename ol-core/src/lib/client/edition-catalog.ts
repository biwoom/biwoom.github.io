function picker(root: HTMLElement, change: () => void) {
  const trigger = root.querySelector("button")!;
  const label = root.querySelector<HTMLElement>("[data-selection]")!;
  const panel = root.querySelector<HTMLElement>("[role=listbox]")!;
  const options = [...panel.querySelectorAll<HTMLElement>("[role=option]")];
  let selected = 0;
  const close = (focus = false) => {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (focus) trigger.focus({ preventScroll: true });
  };
  const focusOption = (index: number) => {
    const option = options[(index + options.length) % options.length];
    option.focus({ preventScroll: true });
    option.scrollIntoView({ block: "nearest" });
  };
  const show = (index = selected) => {
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    focusOption(index);
  };
  function select(index: number) {
    options[selected].setAttribute("aria-selected", "false");
    selected = index;
    options[index].setAttribute("aria-selected", "true");
    label.textContent = options[index].textContent;
    close();
  }
  trigger.addEventListener("click", () => (panel.hidden ? show() : close()));
  trigger.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      show(
        event.key === "ArrowUp" && selected === 0
          ? options.length - 1
          : selected,
      );
    }
  });
  options.forEach((option, i) => {
    const commit = () => {
      select(i);
      trigger.focus({ preventScroll: true });
      change();
    };
    option.addEventListener("click", commit);
    option.addEventListener("keydown", (e) => {
      switch (e.key) {
        case "ArrowDown":
          focusOption(i + 1);
          break;
        case "ArrowUp":
          focusOption(i - 1);
          break;
        case "Home":
          focusOption(0);
          break;
        case "End":
          focusOption(options.length - 1);
          break;
        case "Escape":
          close(true);
          break;
        case "Enter":
        case " ":
          commit();
          break;
        default:
          return;
      }
      e.preventDefault();
    });
  });
  // Safari can blur an option with a null relatedTarget before the trigger click.
  document.addEventListener("focusin", (e) => {
    if (!root.contains(e.target as Node)) close();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!root.contains(e.target as Node)) close();
  });
  return {
    value: () => options[selected].dataset.value ?? "",
    reset: () => select(0),
  };
}

export function initCatalog() {
  const form = document.querySelector<HTMLFormElement>("[data-catalog-tools]");
  if (!form) return;
  const query = form.querySelector<HTMLInputElement>("#query")!;
  const opener = form.querySelector<HTMLButtonElement>(".search-open")!;
  const mobile = window.matchMedia("(max-width: 700px)");
  function syncSearch() {
    opener.setAttribute("aria-expanded", String(!mobile.matches || !!query.value || document.activeElement === query));
  }
  mobile.addEventListener("change", syncSearch);
  syncSearch();
  opener.addEventListener("click", () => {
    opener.setAttribute("aria-expanded", "true");
    query.focus();
  });
  function closeSearch() {
    if (mobile.matches) {
      opener.setAttribute("aria-expanded", "false");
      opener.focus({ preventScroll: true });
    } else {
      query.focus();
    }
  }
  query.addEventListener("keydown", (event) => {
    if (!mobile.matches || event.key !== "Escape" || event.isComposing) return;
    event.preventDefault();
    query.value = "";
    update();
    closeSearch();
  });
  const body =
    document.querySelector<HTMLTableSectionElement>(".catalog tbody")!;
  const rows = [...body.querySelectorAll<HTMLElement>("[data-work-row]")];
  const status = document.querySelector<HTMLElement>("#result-count")!;
  const empty = document.querySelector<HTMLElement>("#empty")!;
  const more = document.querySelector<HTMLButtonElement>("[data-catalog-more]");
  const pageSize = Number(more?.dataset.catalogMore ?? rows.length);
  let ordered = rows;
  let results: HTMLElement[] = [];
  let shown = 0;
  function showNext() {
    const next = results.slice(shown, shown + pageSize);
    for (const row of next) row.hidden = false;
    shown += next.length;
    const remaining = results.length - shown;
    status.textContent = `목록 ${results.length}건` + (remaining ? ` 중 ${shown}건 표시` : "");
    if (more) {
      more.hidden = !remaining;
      more.textContent = `더보기 (${remaining}종 남음)`;
    }
    return next[0];
  }
  more?.addEventListener("click", () => {
    showNext()?.querySelector<HTMLElement>("[data-work-link]")?.focus({ preventScroll: true });
  });
  const category = picker(
    form.querySelector("[data-picker=category]")!,
    update,
  );
  const stage = picker(form.querySelector("[data-picker=stage]")!, update);
  const key = (s: string) =>
    s.normalize("NFC").toLowerCase().replace(/\s+/g, "");
  const sorts = [
    ...document.querySelectorAll<HTMLButtonElement>("[data-sort]"),
  ];
  let sort = "";
  let direction = 1;
  function update() {
    const word = key(query.value);
    const terms = query.value.trim().split(/\s+/).map(key);
    results = [];
    shown = 0;
    for (const row of ordered) {
      const data = row.dataset;
      const searchable = key(data.search ?? "");
      const eligible = (!category.value() || category.value() === data.category) &&
        (!stage.value() || data.stage?.split(" ").includes(stage.value()));
      const matches = (text: string) => text.includes(word) || terms.every(term => text.includes(term));
      row.hidden = true;
      if (eligible && matches(searchable)) results.push(row);
      for (const badge of row.querySelectorAll<HTMLElement>("[data-edition]")) {
        badge.hidden =
          badge.dataset.edition !== (stage.value() || data.latestStage);
      }
    }
    empty.hidden = results.length > 0;
    showNext();
  }
  for (const button of sorts)
    button.addEventListener("click", () => {
      const field = button.dataset.sort!;
      if (field !== sort) {
        sort = field;
        direction = field === "date" ? -1 : 1;
      } else if (direction === (field === "date" ? -1 : 1)) direction *= -1;
      else sort = "";
      for (const header of sorts) {
        const th = header.closest("th")!;
        if (header.dataset.sort === sort)
          th.setAttribute(
            "aria-sort",
            direction === 1 ? "ascending" : "descending",
          );
        else th.removeAttribute("aria-sort");
      }
      ordered = sort
        ? [...rows].sort((a, b) =>
            direction * a.dataset[sort]!.localeCompare(b.dataset[sort]!, "ko"))
        : rows;
      body.append(...ordered);
      update();
    });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    update();
  });
  query.addEventListener("input", (e) => {
    if (!(e as InputEvent).isComposing) update();
  });
  query.addEventListener("compositionend", update);
  form.addEventListener("reset", (e) => {
    e.preventDefault();
    category.reset();
    stage.reset();
    query.value = "";
    sort = "";
    sorts.forEach((button) =>
      button.closest("th")!.removeAttribute("aria-sort"),
    );
    ordered = rows;
    body.append(...ordered);
    update();
    closeSearch();
  });
  form.hidden = false;
  update();
}
