import type {Copy} from "./i18n.js";
import {element, normalizeGuideQuery, type Site} from "./ui.js";

const labels = {
  open: ["Search guide", "가이드 검색", "搜索指南", "ガイドを検索"],
  placeholder: ["Search a topic or API", "주제 또는 API 검색", "搜索主题或 API", "トピックまたは API を検索"],
  empty: ["No results found.", "검색 결과가 없습니다.", "没有搜索结果。", "検索結果がありません。"],
  close: ["Close search", "검색 닫기", "关闭搜索", "検索を閉じる"],
  guide: ["Guide", "가이드", "指南", "ガイド"],
  api: ["API", "API", "API", "API"],
  troubleshooting: ["Troubleshooting", "문제 해결", "问题排查", "トラブルシューティング"]
} satisfies Record<string, Copy>;

type Entry = {
  id: string; tab: string; title: Copy | string; details: readonly (Copy | string)[];
  category: "guide" | "api" | "troubleshooting"; group?: Copy;
};
async function loadSearchIndex() {
  const [{apiEntryId, apiEntryNames}, {apiSections},
    {gridSetup, guideCallouts, guideTabs, themeTopics, topics, troubleshooting}, {frameworkSamples}] = await Promise.all([
    import("./api-reference.js"), import("./api-reference-content.js"), import("./guide-content.js"), import("./framework-guide.js")
  ]);
  const entries: Entry[] = [
  ...guideTabs.map(({id, title, intro}): Entry => ({
    id, tab: id, title, category: "guide", details: [intro]
  })),
  ...gridSetup.filter(({scenario}) => scenario !== "theme").map(({scenario, title, description}): Entry => ({
    id: scenario ? "example-" + scenario : "setup-container", tab: "setup", title, category: "guide",
    details: [description, ...(guideCallouts[scenario ?? "container"] ?? []).map(({text}) => text)]
  })),
  ...themeTopics.map(({id, title, explanation, keywords}): Entry => ({
    id, tab: "theme", title, category: "guide", details: [...keywords, explanation]
  })),
  ...topics.flatMap(({scenario, tab, title, purpose, explanation, additionalExamples}): Entry[] => {
    const matches: Entry[] = [{
      id: "example-" + scenario, tab, title, category: "guide",
      details: [purpose, explanation, ...(guideCallouts[scenario] ?? []).map(({text}) => text)]
    }];
    for (const example of additionalExamples ?? []) matches.push({
      id: "example-" + example.scenario, tab, title: example.title,
      category: "guide", details: [example.explanation]
    });
    return matches;
  }),
  ...troubleshooting.map(({id, title, cause, solution}): Entry => ({
    id: "troubleshoot-" + id, tab: "troubleshooting", title, category: "troubleshooting", details: [cause, solution]
  })),
  ...frameworkSamples.map(({id, title, description, entry}): Entry => ({
    id, tab: "frameworks", title, category: "guide", details: [description, entry]
  })),
  ...apiSections.flatMap(({id, title, entries}) => entries.flatMap(([name, signature, description, , , fields]) =>
    apiEntryNames(name).map((part): Entry => ({
      id: apiEntryId(id, part), tab: "api", title: part, group: title,
      category: "api", details: [signature, description, ...(fields?.rows.flat() ?? [])]
    }))
  ))
  ];
  return {entries, tabTitles: new Map(guideTabs.map(({id, title}) => [id, title]))};
}

export function mountSearch(ui: Site): HTMLButtonElement {
  const trigger = element("button", "site-search-trigger");
  trigger.id = "site-search";
  trigger.type = "button";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-keyshortcuts", "Control+K Meta+K /");
  const dialog = element("dialog", "site-search-dialog");
  const heading = element("h2");
  heading.id = "site-search-title";
  dialog.setAttribute("aria-labelledby", heading.id);
  const header = element("div", "site-search-heading");
  const close = element("button");
  close.type = "button";
  close.textContent = "×";
  const input = element("input", "site-search-input");
  input.type = "search";
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "true");
  const results = element("ul", "site-search-results");
  results.id = "site-search-results";
  results.setAttribute("role", "listbox");
  input.setAttribute("aria-controls", results.id);
  const empty = element("p", "guide-empty");
  empty.setAttribute("role", "status");
  header.append(heading, close);
  dialog.append(header, input, empty, results);
  document.body.append(dialog);

  let active = -1;
  let options: HTMLAnchorElement[] = [];
  let navigating = false;
  let pendingIndex: ReturnType<typeof loadSearchIndex> | undefined;
  let index: Awaited<ReturnType<typeof loadSearchIndex>> | undefined;
  const local = (value: Copy | string) => typeof value === "string" ? value : ui.t(value);
  const select = (index: number, scroll = false) => {
    active = index;
    options.forEach((option, position) => option.setAttribute("aria-selected", String(position === index)));
    const current = options[index];
    if (current) {
      input.setAttribute("aria-activedescendant", current.id);
      if (scroll) current.scrollIntoView({block: "nearest"});
    } else input.removeAttribute("aria-activedescendant");
  };
  const render = () => {
    const query = normalizeGuideQuery(input.value);
    const matches = query && index ? index.entries.flatMap(entry => {
      const title = local(entry.title);
      const normalized = normalizeGuideQuery(title);
      const rank = normalized === query ? 0 : normalized.startsWith(query) ? 1 : normalized.includes(query) ? 2
        : entry.details.some(text => normalizeGuideQuery(local(text)).includes(query)) ? 3 : -1;
      return rank >= 0 ? [{entry, title, rank}] : [];
    }).sort((left, right) => left.rank - right.rank).slice(0, 20) : [];

    empty.hidden = !query || !index || matches.length > 0;
    results.replaceChildren();
    options = matches.map(({entry, title}, position) => {
      const item = element("li");
      item.setAttribute("role", "presentation");
      const link = element("a");
      link.id = "site-search-option-" + position;
      link.tabIndex = -1;
      link.setAttribute("role", "option");
      link.href = new URL("guide/#" + entry.id, ui.root).href;
      const label = element("strong");
      label.textContent = title;
      const meta = element("small");
      const category = ui.t(labels[entry.category]);
      const path = [local(index!.tabTitles.get(entry.tab)!), entry.group && local(entry.group)].filter(label => label && label !== category && label !== title);
      meta.textContent = [category, [...new Set(path)].join(" › ")].filter(Boolean).join(" · ");
      link.append(label, meta);
      link.addEventListener("click", event => {
        navigating = true;
        dialog.close();
        if (location.href === link.href) {
          event.preventDefault();
          window.dispatchEvent(new HashChangeEvent("hashchange"));
        }
      });
      item.append(link);
      results.append(item);
      return link;
    });
    select(options.length ? 0 : -1);
  };

  const show = () => {
    if (!dialog.open) {
      navigating = false;
      input.value = "";
      render();
      dialog.showModal();
      if (!pendingIndex) {
        input.setAttribute("aria-busy", "true");
        pendingIndex = loadSearchIndex();
        void pendingIndex.then(loaded => {
          index = loaded;
          input.removeAttribute("aria-busy");
          if (dialog.open) render();
        });
      }
    }
    input.focus();
  };
  trigger.addEventListener("click", show);
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.isComposing) return;
    event.preventDefault();
    dialog.close();
  });
  dialog.addEventListener("close", () => {if (!navigating) trigger.focus();});
  input.addEventListener("input", render);
  input.addEventListener("keydown", event => {
    if (event.isComposing || !options.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      select((active + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length, true);
    } else if (event.key === "Enter") {
      event.preventDefault();
      options[active]?.click();
    }
  });
  document.addEventListener("keydown", event => {
    if (event.isComposing || event.defaultPrevented) return;
    const command = (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k";
    const typing = event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]");
    const slash = event.key === "/" && !dialog.open && !typing && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (command || slash) {event.preventDefault(); show();}
  });
  ui.localize(() => {
    trigger.textContent = heading.textContent = ui.t(labels.open);
    close.setAttribute("aria-label", ui.t(labels.close));
    input.placeholder = ui.t(labels.placeholder);
    input.setAttribute("aria-label", ui.t(labels.placeholder));
    empty.textContent = ui.t(labels.empty);
    render();
  });
  return trigger;
}
