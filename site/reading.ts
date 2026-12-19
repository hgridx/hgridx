import {HGridXStore, HGridX} from "../src/index.js";
import {apiEntryId, apiIdentifiers, mountApiReference, type GuideExampleLink} from "./api-reference.js";
import {apiSections, type ApiEntry} from "./api-reference-content.js";
import {mountFrameworkGuide} from "./framework-guide.js";
import {
  componentRelationships, componentSummary, eventPractice, firstGridEnvironment, firstGridFiles, gridSetup, guideCallouts, guideOverview, guideTabs,
  onThisPage, overviewExampleTitle, overviewParts, overviewPartsHeadings, overviewPartsTitle, selectionPractice,
  themeTopics, topics, troubleshooting
} from "./guide-content.js";
import {guidePreview, guidePreviewDetails, guideSourceDetails} from "./guide-preview.js";
import {entriesForScenario, type GuideScenario} from "./guide-scenarios.js";
import {themeTopicPreview} from "./theme-guide-preview.js";
import {gridCodes, languages, type Copy} from "./i18n.js";
import {columns, keepOrderColumnLabels, orderRows, type Order} from "./orders.js";
import {codeBlock, element, guideParagraph, observeDemoNavHeight,
  renderExampleCode, revealCurrentTab, Site, source, titles} from "./ui.js";

const startSteps: readonly Copy[] = [
  ["Give the grid container a height and import @hgridx/core/style.css.",
    "그리드 컨테이너에 높이를 지정하고 @hgridx/core/style.css를 불러옵니다.",
    "为表格容器设置高度，并导入 @hgridx/core/style.css。",
    "グリッドのコンテナーに高さを指定し、@hgridx/core/style.css を読み込みます。"],
  ["Pass your JSON array to HGridXStore and set each column’s bind to a field in the data.",
    "JSON 배열을 HGridXStore에 넣고 각 열의 bind에 데이터 필드명을 지정합니다.",
    "将 JSON 数组传入 HGridXStore，并将每列的 bind 设为数据中的字段名。",
    "JSON 配列を HGridXStore に渡し、各列の bind にデータのフィールド名を指定します。"],
  ["Pass the columns and store to HGridX, then call grid.mount() with the container.",
    "열과 Store를 HGridX에 넘긴 뒤, grid.mount()에 컨테이너를 전달합니다.",
    "将列和 Store 传给 HGridX，然后将容器传入 grid.mount()。",
    "列と Store を HGridX に渡し、grid.mount() にコンテナーを渡します。"]
];
const topicDetailsLabel: Copy = ["Details", "상세 문서", "详细文档", "詳細ドキュメント"];
const themeTabLabel: Copy = ["Theme guide", "테마 가이드", "主题指南", "テーマガイド"];
const themeDocsLabel: Copy = ["Theme options", "테마 옵션", "主题选项", "テーマの設定"];
const relatedLinksLabel: Copy = ["Related links", "관련 링크", "相关链接", "関連リンク"];

export function mountReading(ui: Site, main: HTMLElement, page: "start" | "guide"): void {
  const layout = element("div", "container page-content");
  layout.append(ui.text(element("h1"), titles[page]));
  main.append(layout);
  if (page === "guide") mountGuide(ui, layout);
  else mountStart(ui, layout);
}

type PreviewLifecycle = Pick<ReturnType<typeof guidePreview>, "sync" | "dispose">;

function mountGuide(ui: Site, layout: HTMLElement): void {
  const nav = element("nav", "demo-nav");
  ui.localize(() => nav.setAttribute("aria-label", ui.t(titles.guide)));
  const previews: PreviewLifecycle[] = [];
  const guideExamples = new Map<ApiEntry, GuideExampleLink>();
  const appendScenario: AppendScenario = (section, scenario, title, previewLabel, exampleCode) => {
    section.id = `example-${scenario}`;
    section.tabIndex = -1;
    const entries = entriesForScenario(scenario);
    for (const entry of entries) guideExamples.set(entry, {id: section.id, title});
    if (exampleCode) section.append(guideSourceDetails(ui, [exampleCode]));
    const preview = guidePreview(ui, scenario, previewLabel);
    previews.push(preview);
    section.append(preview.element);
    const storeEventNames = scenario === "storeevents"
      ? ["beforeValueChange", "valueChange", "load", "rowCountChange", "beforeAppend"] : [];
    const apiDetails = scenarioApiDetails(ui, exampleApiEntries(section, entries, storeEventNames));
    if (apiDetails) section.append(apiDetails);
  };
  const tabs = guideTabs.map(({id, title, menuTitle, intro}, index) => {
    const link = ui.link(menuTitle ?? title, "guide", "#" + id);
    const panel = element("section", "guide-section");
    if (id === "overview" || id === "api") panel.classList.add("guide-section--wide");
    panel.id = id;
    const heading = ui.text(element("h2"), title);
    heading.id = "guide-heading-" + id;
    panel.setAttribute("aria-labelledby", heading.id);
    const header = element("header", "guide-section-intro");
    header.append(heading, guideParagraph(ui, intro, [], false, id === "data" ? ["CSV"] : []));
    panel.append(header);
    const body = element("div", "guide-body");
    const aside = id === "overview" ? null : element("aside", "guide-aside");
    if (aside) {panel.classList.add("guide-section--with-outline"); panel.append(aside);}
    panel.append(body);
    if (id === "overview") mountOverview(ui, body);
    if (id === "setup") mountGridSetup(ui, body, appendScenario);
    if (id === "theme") {
      const {id: exampleId, title: exampleTitle} = themeTopics[0];
      for (const entry of entriesForScenario("theme")) guideExamples.set(entry, {id: exampleId, title: exampleTitle});
      mountThemeGuide(ui, body, previews);
    }
    if (id === "frameworks") mountFrameworkGuide(ui, body);
    if (id === "troubleshooting") mountTroubleshooting(ui, body);
    for (const topic of topics.filter(topic => topic.tab === id)) mountGuideTopic(ui, body, topic, appendScenario);
    const apiContent = id === "api" ? element("div") : null;
    if (apiContent) body.append(apiContent);
    const outline = aside && !apiContent ? mountTopicOutline(ui, aside, body) : null;
    body.append(guidePageNavigation(ui, index));
    nav.append(link);
    return {id, link, panel, apiContent, aside, outline};
  });

  layout.append(nav, ...tabs.map(({panel}) => panel));

  const navHeight = observeDemoNavHeight(nav, layout);

  let revealApi: ((target: HTMLElement) => void) | undefined;
  let active = tabs[0];
  const wide = window.matchMedia("(min-width: 1200px)");
  const resizeOutlines = () => {
    for (const tab of tabs) if (tab.outline) tab.outline.details.open = wide.matches;
    revealCurrentTab(nav);
    paintOutline();
  };
  let frame = 0;
  const paintOutline = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      active.outline?.highlight(nav.getBoundingClientRect().bottom + 28);
    });
  };
  const selectTab = () => {
    const hash = location.hash.slice(1);
    const apiSection = hash.startsWith("api-");
    const anchor = document.getElementById(hash);
    const parentTab = anchor?.closest(".guide-section")?.id;
    const id = parentTab ?? (apiSection ? "api" : hash === "selection" ? "events" : hash === "filter" ? "data" : hash);
    active = tabs.find(tab => tab.id === id) ?? tabs[0];
    for (const tab of tabs) {
      tab.panel.hidden = tab !== active;
      if (tab === active) tab.link.setAttribute("aria-current", "location");
      else tab.link.removeAttribute("aria-current");
    }
    for (const {sync} of previews) sync();
    if (active.apiContent && active.aside && !revealApi) {
      revealApi = mountApiReference(ui, active.apiContent, active.aside, guideExamples);
    }
    const target = document.getElementById(hash);
    const destination = target?.closest<HTMLElement>("tr") ?? target;
    if (destination && apiSection) revealApi?.(destination);
    navHeight.update();
    revealCurrentTab(nav);
    if (destination) {
      destination.scrollIntoView({block: "start"});
      if (destination.tabIndex === -1 && destination.hasAttribute("tabindex")) destination.focus({preventScroll: true});
    } else if (id === active.id) active.panel.scrollIntoView({block: "start"});
    paintOutline();
  };
  resizeOutlines();
  selectTab();
  ui.localize(() => revealCurrentTab(nav));
  const disposePreviews = () => {
    previews.forEach(({dispose}) => dispose());
  };
  const onPageHide = (event: PageTransitionEvent) => { if (!event.persisted) disposePreviews(); };
  window.addEventListener("hashchange", selectTab);
  window.addEventListener("scroll", paintOutline, {passive: true});
  window.addEventListener("resize", paintOutline);
  wide.addEventListener("change", resizeOutlines);
  window.addEventListener("pagehide", onPageHide);
  if (import.meta.hot) import.meta.hot.dispose(() => {
    disposePreviews();
    navHeight.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("hashchange", selectTab);
    window.removeEventListener("scroll", paintOutline);
    window.removeEventListener("resize", paintOutline);
    wide.removeEventListener("change", resizeOutlines);
    window.removeEventListener("pagehide", onPageHide);
  });
}

function mountTopicOutline(ui: Site, aside: HTMLElement, body: HTMLElement) {
  const details = element("details", "guide-topic-outline");
  const summary = ui.text(element("summary"), onThisPage);
  const nav = element("nav");
  ui.localize(() => nav.setAttribute("aria-label", ui.t(onThisPage)));
  const label = ui.text(element("strong", "guide-outline-title"), onThisPage);
  const list = element("ul");
  const entries = Array.from(body.querySelectorAll<HTMLElement>(":scope > section[id] > h3"), heading => {
    const section = heading.parentElement!;
    heading.id = section.id + "-heading";
    section.setAttribute("aria-labelledby", heading.id);
    const item = element("li");
    const link = element("a");
    link.href = "#" + section.id;
    ui.localize(() => {link.textContent = heading.textContent;});
    link.addEventListener("click", () => {
      if (getComputedStyle(summary).display !== "none") details.open = false;
    });
    item.append(link);
    list.append(item);
    return {section, link};
  });
  nav.append(label, list);
  details.append(summary, nav);
  aside.append(details);
  return {details, highlight(top: number) {
    let current = entries[0];
    for (const entry of entries) {
      if (entry.section.getBoundingClientRect().top > top) break;
      current = entry;
    }
    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      current = entries.at(-1) ?? current;
    }
    for (const entry of entries) {
      if (entry === current) entry.link.setAttribute("aria-current", "location");
      else entry.link.removeAttribute("aria-current");
    }
  }};
}

const calloutLabels: Record<"warning" | "tip", Copy> = {
  warning: ["Caution", "주의", "注意", "注意"],
  tip: ["Tip", "팁", "提示", "ヒント"]
};

function appendCallouts(ui: Site, parent: HTMLElement, key: string): void {
  for (const {kind, text} of guideCallouts[key] ?? []) {
    const note = element("aside", "guide-callout guide-callout--" + kind);
    note.append(ui.text(element("strong"), calloutLabels[kind]), ui.text(element("p"), text));
    parent.append(note);
  }
}

function mountTroubleshooting(ui: Site, panel: HTMLElement): void {
  const causeLabel: Copy = ["Cause", "원인", "原因", "原因"];
  const solutionLabel: Copy = ["Fix", "해결", "解决", "対処"];
  const guideLabel: Copy = ["Related guide", "관련 가이드", "相关指南", "関連ガイド"];
  for (const {id, title, cause, solution, code, guide, api} of troubleshooting) {
    const section = element("section", "guide-topic guide-troubleshooting");
    section.id = "troubleshoot-" + id;
    section.tabIndex = -1;
    const explanation = element("dl", "guide-troubleshooting-explanation");
    const causeCard = element("div", "guide-callout");
    const solutionCard = element("div", "guide-callout guide-callout--tip");
    for (const [card, label, text] of [[causeCard, causeLabel, cause], [solutionCard, solutionLabel, solution]] as const) {
      const description = element("dd");
      description.append(guideParagraph(ui, text, [api[1]]));
      card.append(ui.text(element("dt"), label), description);
      explanation.append(card);
    }
    section.append(ui.text(element("h3"), title), explanation);
    if (code) section.append(guideSourceDetails(ui, [codeBlock(ui, code, [api[1]])]));
    const apiDetails = scenarioApiDetails(ui, relevantApiEntries(
      apiSections.find(({id}) => id === api[0])?.entries ?? [], identifier => identifier === api[1]));
    if (apiDetails) section.append(apiDetails);
    const apiLink = element("a");
    apiLink.href = "#" + apiEntryId(...api);
    apiLink.textContent = api[1] + "()";
    if (api[1] === "bind") apiLink.textContent = api[1];
    appendRelatedLinks(ui, section, [ui.link(guideLabel, "guide", "#" + guide), apiLink]);
    panel.append(section);
  }
}

function scenarioApiDetails(ui: Site, entries: readonly ApiEntry[]): HTMLDetailsElement | null {
  if (!entries.length) return null;
  const details = element("details", "guide-scenario-apis");
  details.append(ui.text(element("summary"), ["Related APIs", "관련 API 사용법", "相关 API 用法", "関連 API の使い方"]));
  const list = element("dl");
  for (const [name, , description, usage] of entries) {
    const term = element("dt");
    const identifier = element("code");
    identifier.textContent = name;
    term.append(identifier);
    const definition = element("dd");
    if (description.some(Boolean)) definition.append(ui.text(element("p"), description));
    definition.append(codeBlock(ui, usage, apiIdentifiers(name)));
    list.append(term, definition);
  }
  details.append(list);
  return details;
}

function relevantApiEntries(entries: readonly ApiEntry[], includes: (identifier: string) => boolean): ApiEntry[] {
  return entries.flatMap((entry): ApiEntry[] => {
    const [name, signature] = entry;
    const names = name.split(" / ");
    const matches = names.filter(part => includes(part.replace(/^new |<.*>$/g, "")));
    if (matches.length === names.length) return [entry];
    if (!matches.length) return [];
    const signatures = signature.split("\n").filter(line =>
      matches.some(part => apiIdentifiers(part).every(identifier => apiIdentifiers(line.split(/[(:<]/, 1)[0]).includes(identifier))));
    return [[matches.join(" / "), signatures.join("\n"), ["", "", "", ""], (signatures.length ? signatures : matches).join("\n")]];
  });
}

function exampleApiEntries(section: HTMLElement, entries: readonly ApiEntry[], includedNames: readonly string[] = []): ApiEntry[] {
  const source = Array.from(section.querySelectorAll(".guide-preview-source pre code"), code => code.textContent).join("\n");
  const identifiers = new Set(source.replace(/^\s*\/\/.*$/gm, "").match(/(?:--)?[\w$]+(?:-[\w$]+)*/g));
  for (const identifier of includedNames) identifiers.add(identifier);
  return relevantApiEntries(entries, name => name.split(".").every(identifier => identifiers.has(identifier)));
}

function themeApiDetails(ui: Site, section: HTMLElement, keywords: readonly string[]): HTMLDetailsElement | null {
  const entries = entriesForScenario("theme").filter(([name]) =>
    apiIdentifiers(name).some(identifier => keywords.includes(identifier)));
  return scenarioApiDetails(ui, exampleApiEntries(section, entries));
}

function guideApiLinks(ui: Site, apiIds: readonly string[]): HTMLAnchorElement[] {
  const links: HTMLAnchorElement[] = [];
  for (const id of apiIds) {
    const api = apiSections.find(section => section.id === id);
    if (api) links.push(ui.link(api.title, "guide", "#" + id));
  }
  return links;
}

function appendRelatedLinks(ui: Site, section: HTMLElement, links: readonly HTMLAnchorElement[]): void {
  if (!links.length) return;
  const group = element("div", "links guide-topic-links");
  group.append(ui.text(element("strong"), relatedLinksLabel), ...links);
  section.append(group);
}

type AppendScenario = (section: HTMLElement, scenario: GuideScenario, title: Copy, previewLabel?: Copy,
  exampleCode?: HTMLElement) => void;

function mountGuideTopic(ui: Site, panel: HTMLElement, topic: (typeof topics)[number], appendScenario: AppendScenario): void {
  const section = element("section", "guide-topic");
  const highlights = topic.highlights ?? entriesForScenario(topic.scenario).flatMap(([name]) => apiIdentifiers(name));
  section.append(ui.text(element("h3"), topic.title), guideParagraph(ui, topic.purpose, highlights, true));
  if (topic.exampleTitle) section.append(ui.text(element("h4", "guide-example-heading"), topic.exampleTitle));
  section.append(guideParagraph(ui, topic.explanation, highlights));
  const practiceContent = topic.scenario === "selection" ? selectionPractice
    : topic.scenario === "events" ? eventPractice : undefined;
  if (practiceContent) {
    const practice = element("div", "guide-selection-practice");
    const methods = element("dl");
    for (const {keys, description} of practiceContent.items) {
      methods.append(ui.text(element("dt"), keys), ui.text(element("dd"), description));
    }
    practice.append(ui.text(element("h4"), practiceContent.title), methods);
    section.append(practice);
  }
  appendCallouts(ui, section, topic.scenario);
  const code = topic.code === undefined ? undefined : codeBlock(ui, topic.code, highlights);
  if (topic.tab === "setup" && code) section.append(guideSourceDetails(ui, [code], true));
  appendScenario(section, topic.scenario, topic.title, topic.previewLabel, topic.tab === "setup" ? undefined : code);

  const links = guideApiLinks(ui, topic.api ?? []);
  if (topic.scenario === "events") {
    const storeEvents = topics.find(({scenario}) => scenario === "storeevents");
    if (storeEvents) links.unshift(ui.link(storeEvents.title, "guide", "#example-storeevents"));
  }
  if (topic.demo) links.push(ui.link(titles[topic.demo], topic.demo, "#demo"));
  if (topic.contract) {
    links.push(ui.documentationLink(topicDetailsLabel, topic.contract));
  }
  appendRelatedLinks(ui, section, links);
  for (const {scenario, title, explanation, code, highlights, previewLabel, contract} of topic.additionalExamples ?? []) {
    const example = element("section", "guide-topic-variant");
    example.append(ui.text(element("h4", "guide-example-heading"), title), guideParagraph(ui, explanation, highlights ?? []));
    const exampleCode = codeBlock(ui, code, highlights);
    if (topic.tab === "setup") example.append(guideSourceDetails(ui, [exampleCode], true));
    appendScenario(example, scenario, title, previewLabel, topic.tab === "setup" ? undefined : exampleCode);
    if (contract) {
      appendRelatedLinks(ui, example, [ui.documentationLink(topicDetailsLabel, contract)]);
    }
    section.append(example);
  }
  panel.append(section);
}

function mountThemeGuide(ui: Site, panel: HTMLElement, previews: PreviewLifecycle[]): void {
  for (const {id, title, explanation, code, keywords} of themeTopics) {
    const topic = element("section", "guide-topic");
    topic.id = id;
    topic.tabIndex = -1;
    topic.append(ui.text(element("h3"), title), guideParagraph(ui, explanation, keywords));
    topic.append(guideSourceDetails(ui, [codeBlock(ui, code, keywords)]));
    const preview = themeTopicPreview(ui, id);
    if (id === "theme-utilities") {
      topic.append(preview.element);
    } else {
      const details = guidePreviewDetails(ui);
      details.append(preview.element);
      const sync = () => {
        if (details.open && !details.closest("[hidden]")) preview.activate();
        else preview.dispose();
      };
      details.addEventListener("toggle", sync);
      previews.push({sync, dispose: () => preview.dispose()});
      topic.append(details);
    }
    const apiDetails = id === "theme-css-variables"
      ? scenarioApiDetails(ui, entriesForScenario("theme").filter(([name]) => name === "Public CSS variables"))
      : id === "theme-column-styles"
        ? scenarioApiDetails(ui, exampleApiEntries(topic, entriesForScenario("style")))
        : themeApiDetails(ui, topic, keywords);
    if (apiDetails) topic.append(apiDetails);
    if (id === "theme-css-variables") {
      appendRelatedLinks(ui, topic, [
        ...guideApiLinks(ui, ["api-theme"]),
        ui.documentationLink(["CSS variables", "CSS 변수", "CSS 变量", "CSS 変数"], "docs/css-variables.md")
      ]);
    }
    panel.append(topic);
  }
}

function guidePageNavigation(ui: Site, index: number): HTMLElement {
  const nav = element("nav", "guide-page-navigation");
  ui.localize(() => nav.setAttribute("aria-label", ui.t(["Adjacent guide pages", "이전·다음 가이드", "相邻指南页面", "前後のガイドページ"])));
  const previous = guideTabs[index - 1];
  if (previous) {
    const link = ui.link(previous.title, "guide", "#" + previous.id);
    link.rel = "prev";
    nav.append(link);
  }
  const next = guideTabs[index + 1];
  if (next) {
    const link = ui.link(next.title, "guide", "#" + next.id);
    link.rel = "next";
    nav.append(link);
  }
  return nav;
}

function mountOverview(ui: Site, panel: HTMLElement): void {
  const overview = element("div", "guide-overview-intro");
  const intro = element("div", "guide-overview-copy");
  for (const copy of guideOverview) {
    const paragraph = element("p");
    ui.localize(() => {
      const parts = ui.t(copy).split("**").map((text, index) => {
        if (index % 2 === 0) return text;
        const emphasis = element("strong");
        emphasis.textContent = text;
        return emphasis;
      });
      paragraph.replaceChildren(...parts);
    });
    intro.append(paragraph);
  }
  overview.append(intro, overviewEmbedFigure(ui));

  const parts = element("table", "guide-overview-parts");
  const partHead = element("tr");
  for (const heading of overviewPartsHeadings) {
    const cell = ui.text(element("th"), heading);
    cell.scope = "col";
    partHead.append(cell);
  }
  parts.createTHead().append(partHead);
  const partBody = parts.createTBody();
  for (const [name, role, relationship] of overviewParts) {
    const part = element("tr");
    const term = element("th");
    term.scope = "row";
    const code = element("code");
    code.textContent = name;
    term.append(code);
    part.append(term, ui.text(element("td"), role), ui.text(element("td"), relationship));
    partBody.append(part);
  }

  const example = element("section", "guide-overview-example");
  example.append(ui.text(element("h3"), overviewExampleTitle), firstGridExample(ui));
  const partsHeading = ui.text(element("h3", "guide-overview-parts-title"), overviewPartsTitle);
  partsHeading.id = "overview-components";
  parts.setAttribute("aria-labelledby", partsHeading.id);
  const relationships = element("ul", "guide-component-relationships");
  const componentNames = overviewParts.map(([name]) => name);
  for (const description of componentRelationships) {
    const item = element("li");
    item.append(guideParagraph(ui, description, componentNames));
    relationships.append(item);
  }
  panel.append(overview, partsHeading, ui.text(element("p"), componentSummary), parts, relationships, example);
}

function firstGridExample(ui: Site): HTMLElement {
  const example = element("div", "first-grid-example");
  example.append(ui.text(element("p"), firstGridEnvironment));
  for (const filename of Object.keys(firstGridFiles(copy => ui.t(copy))) as Array<keyof ReturnType<typeof firstGridFiles>>) {
    const label = element("code");
    label.textContent = filename;
    const file = element("div", "first-grid-file");
    file.dataset.file = filename;
    const block = codeBlock(ui, "");
    const code = block.querySelector<HTMLElement>("pre code")!;
    ui.localize(() => renderExampleCode(code, firstGridFiles(copy => ui.t(copy))[filename]));
    file.append(label, block);
    example.append(file);
  }
  return example;
}

function overviewEmbedFigure(ui: Site): HTMLElement {
  const figure = element("figure", "guide-embed");
  figure.setAttribute("role", "img");
  ui.localize(() => figure.setAttribute("aria-label", ui.t([
    "HGridX sits inside a container on an existing web page, alongside its header, sidebar, and cards.",
    "기존 웹페이지의 헤더, 사이드바, 카드 사이에 있는 컨테이너에 HGridX를 배치한 예시입니다.",
    "HGridX 位于现有网页的容器中，与页眉、侧栏和卡片共存。",
    "既存ページのヘッダー、サイドバー、カードと並ぶコンテナーに HGridX を配置した例です。"
  ])));

  const chrome = ui.text(element("div", "guide-embed__chrome"), ["Existing web page", "기존 웹페이지", "现有网页", "既存のウェブページ"]);
  const layout = element("div", "guide-embed__layout");
  const page = element("div", "guide-embed__page");
  const cards = element("div", "guide-embed__cards");
  cards.append(element("div"), element("div"));

  const container = element("div", "guide-embed__container");
  const label = ui.text(element("code"), ["Container <div>", "컨테이너 <div>", "容器 <div>", "コンテナー <div>"]);
  const grid = element("div", "guide-embed__grid");
  const gridName = element("div", "guide-embed__grid-name");
  gridName.textContent = "HGridX";
  const table = element("table");
  const headers = table.createTHead().insertRow();
  for (const field of ["product", "quantity"]) {
    const header = element("th");
    header.textContent = field;
    headers.append(header);
  }
  const rows = table.createTBody();
  for (const [product, quantity] of [["Mug", "2"], ["Notebook", "3"]]) {
    const row = rows.insertRow();
    row.insertCell().textContent = product;
    row.insertCell().textContent = quantity;
  }

  grid.append(gridName, table);
  container.append(label, grid);
  page.append(cards, container);
  layout.append(element("div", "guide-embed__sidebar"), page);
  figure.append(chrome, layout);
  return figure;
}

function mountGridSetup(ui: Site, setup: HTMLElement, appendScenario: AppendScenario): void {
  for (const {title, description, code, highlights, api, scenario} of gridSetup) {
    const section = element("section", "guide-setup-step");
    section.append(ui.text(element("h3"), title), guideParagraph(ui, description, highlights));
    if (!scenario) {
      section.id = "setup-container";
      section.tabIndex = -1;
      appendCallouts(ui, section, "container");
    }
    section.append(guideSourceDetails(ui, [codeBlock(ui, code, highlights)], true));
    if (scenario === "theme") {
      section.id = "setup-theme";
      section.tabIndex = -1;
      const apiDetails = themeApiDetails(ui, section, highlights);
      if (apiDetails) section.append(apiDetails);
      appendRelatedLinks(ui, section, [
        ui.link(themeTabLabel, "guide", "#theme"),
        ui.link(titles.start, "start"),
        ui.link(titles.basic, "basic", "#demo"),
        ui.documentationLink(themeDocsLabel, "docs/theme.md")
      ]);
    } else {
      if (scenario) appendScenario(section, scenario, title);
      appendRelatedLinks(ui, section, guideApiLinks(ui, api));
    }
    setup.append(section);
  }
}

function mountStart(ui: Site, layout: HTMLElement): void {
  const reading = element("div", "reading");
  reading.append(ui.text(element("p"), [
    'The default Grid language is English. To choose another language, pass language: "ko", "zh", or "ja" in the Grid constructor options.',
    '그리드의 기본 UI 언어는 영어입니다. 생성 옵션 language에 "ko", "zh", "ja"를 지정해 다른 언어를 선택할 수 있습니다.',
    '表格默认使用英语。创建表格时，通过 language 选项指定 "ko"、"zh" 或 "ja" 可切换语言。',
    'グリッドの既定の UI 言語は英語です。作成時の language オプションに "ko"、"zh"、"ja" を指定できます。',
  ]), ui.text(element("p"), [
    "Tested and validated in Edge, Chrome, and Firefox.",
    "Edge·Chrome·Firefox에서 테스트 및 검증하였습니다.",
    "已在 Edge、Chrome 和 Firefox 中进行测试和验证。",
    "Edge・Chrome・Firefox でテストおよび検証を行いました。",
  ]), ui.documentationLink(["README", "README", "README", "README"], "README.md"));
  reading.append(ui.text(element("h2", "start-section-heading"), ["Install the package","패키지 설치","安装软件包","パッケージをインストール"]));
  reading.append(ui.text(element("p"), [
    "Run this command in your Vite app.",
    "Vite 앱에서 아래 명령으로 설치하세요.",
    "在 Vite 应用中运行以下安装命令。",
    "Vite アプリで次のコマンドを実行してください。"
  ]));
  reading.append(codeBlock(ui, "npm install @hgridx/core"));
  reading.append(ui.text(element("h2", "start-section-heading"), ["Mount your first grid","첫 그리드 띄우기","加载第一个表格","最初のグリッドを表示する"]));
  const steps = element("ol");
  steps.append(...startSteps.map(step => ui.text(element("li"), step)));
  reading.append(steps, ui.text(element("p", "start-component-summary"), componentSummary), firstGridExample(ui));

  const links = element("div", "links start-example-links");
  links.append(ui.text(element("strong"), relatedLinksLabel));
  for (const {id, title} of guideTabs) {
    if (id === "setup" || id === "frameworks") links.append(ui.link(title, "guide", "#" + id));
  }
  links.append(ui.link(themeTabLabel, "guide", "#theme"), ui.documentationLink(themeDocsLabel, "docs/theme.md"));
  reading.append(links);

  const host = element("div", "grid-host");
  host.dataset.size = "preview";
  host.id = "tutorial-grid";
  reading.append(ui.text(element("h2", "start-section-heading"), ["Grid preview","그리드 미리보기","表格预览","グリッドのプレビュー"]), host);
  layout.append(reading);

  const store = new HGridXStore<Order>(orderRows(5));
  const language = () => gridCodes[languages.indexOf(ui.language)];
  const grid = new HGridX(columns("preview", ui.language), store, {language: language(), allowScrollChaining: true});
  const updateColumnLabels = keepOrderColumnLabels(grid);
  grid.mount(host);
  let current = ui.language;
  ui.localize(() => {
    if (current === ui.language) return;
    current = ui.language;
    grid.setLanguage(language());
    const definitions = columns("preview", ui.language);
    for (const {bind, text, comboOptions} of definitions) {
      if (typeof bind === "string") grid.updateColumnDefinition(grid.getColumnIndex(bind), {text, comboOptions});
    }
    updateColumnLabels(definitions);
  });
  const dispose = () => {grid.destroy(); store.dispose();};
  window.addEventListener("pagehide", event => {if (!event.persisted) dispose();});
  if (import.meta.hot) import.meta.hot.dispose(dispose);
}

