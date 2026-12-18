import {apiEntryNames, apiGroups, apiSections, type ApiEntry, type ApiFieldTable, type ApiKind} from "./api-reference-content.js";
import type {Copy} from "./i18n.js";
import {codeBlock, copiedLabel, copyText, element, normalizeGuideQuery, source, type Site} from "./ui.js";

const kindLabels: Record<ApiKind, Copy> = {
  constructor: ["Constructor", "생성자", "构造函数", "コンストラクター"],
  function: ["Function", "함수", "函数", "関数"],
  property: ["Property", "프로퍼티", "属性", "プロパティ"],
  type: ["Type", "타입", "类型", "型"],
  event: ["Event", "이벤트", "事件", "イベント"]
};
const headers: readonly Copy[] = [
  ["Name", "이름", "名称", "名前"],
  ["Type, signature and usage", "타입·시그니처와 사용법", "类型、签名与用法", "型・シグネチャと使い方"]
];
const backToApiIndex: Copy = ["Back to API index", "API 목차로", "返回 API 目录", "API 目次へ"];
const guideExampleLabel: Copy = ["Guide example", "가이드 예제", "指南示例", "ガイドの例"];
const sectionDetailsLabel: Copy = ["{name} details", "{name} 상세 보기", "{name} 详情", "{name} の詳細"];
const sectionTitles: Record<string, Copy> = {
  "api-grid": ["Grid creation and methods", "그리드 생성과 메서드", "表格创建与方法", "グリッドの作成とメソッド"],
  "api-store": ["Store creation and methods", "Store 생성과 메서드", "数据存储创建与方法", "Store の作成とメソッド"],
  "api-widgets": ["HGridXWidget", "HGridXWidget", "HGridXWidget", "HGridXWidget"]
};
export type GuideExampleLink = {id: string; title: Copy};

export function apiIdentifiers(name: string): string[] {
  return name.replace(/^new |<[^>]+>/g, "").match(/\w+/g) ?? [];
}

export {apiEntryNames} from "./api-reference-content.js";
const apiPrefixes: Record<string, string> = {
  "api-grid": "api-hgridx", "api-options": "api-hgridxoptions", "api-columns": "api-hgridxcolumn",
  "api-store": "api-hgridxstore", "api-theme": "api-hgridxthemeoptions"
};
export function apiEntryId(group: string, name: string): string {
  const slug = name.replace(/^new |<[^>]+>/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // Keep the existing permalinks for Store events and their types.
  if (group === "api-store-events") return (name.startsWith("HGridXStore") ? "api-hgridxstore-" : "api-events-") + slug;
  return (apiPrefixes[group] ?? group) + "-" + slug;
}

function fieldTable(ui: Site, data: ApiFieldTable, nameId: string): HTMLTableElement {
  const table = element("table", "guide-api-fields");
  table.setAttribute("aria-labelledby", nameId);
  const heading = table.createTHead().insertRow();
  for (const label of data.headings) {
    const cell = ui.text(element("th"), label);
    cell.scope = "col";
    heading.append(cell);
  }
  const body = table.createTBody();
  for (const [key, ...values] of data.rows) {
    const row = body.insertRow();
    const label = element("th");
    label.scope = "row";
    const code = element("code");
    if (typeof key === "string") code.textContent = key;
    else ui.text(code, key);
    label.append(code);
    row.append(label);
    for (const value of values) {
      const cell = row.insertCell();
      if (typeof value === "string") cell.textContent = value;
      else ui.text(cell, value);
    }
  }
  return table;
}

export function mountApiReference(
  ui: Site, panel: HTMLElement, outline: HTMLElement, guideExamples: ReadonlyMap<ApiEntry, GuideExampleLink>
): (target: HTMLElement) => void {
  const filterLabel: Copy = ["Filter API names", "API 이름 필터", "筛选 API 名称", "API 名で絞り込み"];
  const input = element("input", "guide-api-filter");
  input.type = "search";
  ui.localize(() => {input.placeholder = ui.t(filterLabel); input.setAttribute("aria-label", ui.t(filterLabel));});
  const links = element("nav", "guide-api-outline");
  links.setAttribute("aria-labelledby", "guide-heading-api");
  const empty = ui.text(element("p", "guide-empty"), ["No matching API names.", "일치하는 API 이름이 없습니다.", "没有匹配的 API 名称。", "一致する API 名がありません。"]);
  empty.setAttribute("role", "status");
  empty.hidden = true;
  const controls = element("div", "guide-api-tree-controls");
  const expandAll = ui.text(element("button", "guide-api-tree-expand"), ["Expand all", "전체 열기", "全部展开", "すべて開く"]);
  const collapseAll = ui.text(element("button", "guide-api-tree-collapse"), ["Collapse all", "전체 닫기", "全部收起", "すべて閉じる"]);
  expandAll.type = collapseAll.type = "button";
  controls.append(expandAll, collapseAll);
  outline.append(input, links);
  panel.append(controls, empty);

  const owners = apiGroups.map(({id, title, sections}, index) => {
    const body = element("section", "guide-api-owner");
    const heading = ui.text(element("h3"), title);
    const children = element("div", "guide-api-owner-sections");
    heading.id = id;
    body.setAttribute("aria-labelledby", id);
    body.append(heading, children);
    panel.append(body);

    const branch = element("details", "guide-api-owner-branch");
    branch.open = index === 0;
    const summary = element("summary");
    summary.append(ui.link(title, "guide", "#" + id));
    branch.append(summary);
    links.append(branch);
    return {body, children, branch, sections};
  });
  const ownerBySection = new Map(owners.flatMap(owner => owner.sections.map(section => [section.id, owner] as const)));

  const groups = apiSections.map(({id, title, summary, kind, entries, example, docs}) => {
    const owner = ownerBySection.get(id)!;
    const sectionTitle = sectionTitles[id] ?? title;
    const section = element("section", "guide-api-section");
    const content = element("details");
    content.open = true;
    const heading = ui.text(element("h4"), sectionTitle);
    heading.id = id;
    const group = element("details", "guide-api-section-branch");
    group.open = id === "api-grid";
    const groupHeading = element("summary");
    groupHeading.append(ui.link(sectionTitle, "guide", "#" + id));
    const groupLinks = element("ul");
    group.append(groupHeading, groupLinks);
    owner.branch.append(group);

    const table = element("table", "guide-api-table");
    table.setAttribute("role", "table");
    table.setAttribute("aria-labelledby", id);
    const head = table.createTHead();
    head.setAttribute("role", "rowgroup");
    const header = head.insertRow();
    header.setAttribute("role", "row");
    for (const label of headers) {
      const cell = ui.text(element("th"), label);
      cell.scope = "col";
      cell.setAttribute("role", "columnheader");
      header.append(cell);
    }
    const body = table.createTBody();
    body.setAttribute("role", "rowgroup");
    const rows = entries.map(entry => {
      const [name, signature, description, usage, entryKind = kind, fields] = entry;
      const names = apiEntryNames(name);
      const row = body.insertRow();
      row.id = apiEntryId(id, names[0]);
      row.tabIndex = -1;
      row.setAttribute("role", "row");
      const item = element("li");
      groupLinks.append(item);
      const nameLinks: {link: HTMLAnchorElement; name: string}[] = [];

      const term = element("th");
      term.scope = "row";
      term.setAttribute("role", "rowheader");
      const nameCode = element("code");
      nameCode.id = row.id + "-name";
      term.setAttribute("aria-labelledby", nameCode.id);
      for (const [nameIndex, part] of names.entries()) {
        const anchor = element("span");
        const anchorId = apiEntryId(id, part);
        if (nameIndex) {nameCode.append("\n"); anchor.id = anchorId;}
        anchor.textContent = part;
        nameCode.append(anchor);
        const link = element("a");
        link.href = "#" + anchorId;
        link.textContent = part;
        item.append(link);
        nameLinks.push({link, name: normalizeGuideQuery(part)});
      }
      const badge = ui.text(element("small", "guide-api-kind"), kindLabels[entryKind]);
      const permalink = element("button", "guide-api-permalink");
      const permalinkLabel: Copy = ["Copy API link", "API 링크 복사", "复制 API 链接", "API リンクをコピー"];
      permalink.type = "button";
      permalink.textContent = "#";
      const status = element("output", "guide-api-copy-status");
      ui.localize(() => permalink.setAttribute("aria-label", ui.t(permalinkLabel) + " " + names[0]));
      permalink.addEventListener("click", async () => {
        const url = new URL(location.href);
        url.hash = row.id;
        if (await copyText(url.href)) {
          status.textContent = ui.t(copiedLabel);
          permalink.textContent = "✓";
          window.setTimeout(() => {permalink.textContent = "#"; status.textContent = "";}, 1800);
        } else location.hash = row.id;
      });
      term.append(nameCode, badge, permalink, status);

      const details = element("td");
      details.setAttribute("role", "cell");
      const signatureCode = element("code", "guide-api-signature");
      signatureCode.textContent = signature;
      const usageBlock = codeBlock(ui, usage, apiIdentifiers(name));
      usageBlock.classList.add("guide-api-usage");
      details.append(signatureCode, ui.text(element("p"), description));
      if (fields) details.append(fieldTable(ui, fields, nameCode.id));
      details.append(usageBlock);
      const guideExample = guideExamples.get(entry);
      if (guideExample) {
        const linkRow = element("div", "guide-api-example-link");
        linkRow.append(ui.text(element("span"), guideExampleLabel), ui.link(guideExample.title, "guide", "#" + guideExample.id));
        details.append(linkRow);
      }
      row.append(term, details);
      return {row, item, nameLinks};
    });

    const toggle = element("summary", "guide-api-section-toggle");
    ui.localize(() => {toggle.textContent = ui.t(sectionDetailsLabel).replace("{name}", () => ui.t(sectionTitle));});
    content.append(toggle, ui.text(element("p", "guide-api-summary"), summary));
    if (example) content.append(codeBlock(ui, example, entries.flatMap(([name]) => apiIdentifiers(name))));
    const tableContainer = element("div", "guide-api-table-container");
    tableContainer.append(table);
    content.append(tableContainer);
    if (docs) {
      const more = element("p");
      more.append(ui.documentationLink(docs[0], docs[1]));
      content.append(more);
    }
    content.append(ui.link(backToApiIndex, "guide", "#api", "guide-api-back"));
    section.append(heading, content);
    owner.children.append(section);
    return {section, content, group, rows, owner};
  });
  let expanded: {outline: boolean; content: boolean}[] | null = null;
  let expandedOwners: boolean[] | null = null;
  const setContentExpanded = (open: boolean) => {
    groups.forEach(({section, content}, index) => {
      if (section.hidden) return;
      content.open = open;
      if (expanded) expanded[index].content = open;
    });
  };
  expandAll.addEventListener("click", () => setContentExpanded(true));
  collapseAll.addEventListener("click", () => setContentExpanded(false));
  const filter = () => {
    const query = normalizeGuideQuery(input.value);
    if (query && !expanded) {
      expanded = groups.map(({group, content}) => ({outline: group.open, content: content.open}));
      expandedOwners = owners.map(({branch}) => branch.open);
    }
    if (!query && expanded) {
      groups.forEach(({group, content}, index) => {
        group.open = expanded![index].outline;
        content.open = expanded![index].content;
      });
      owners.forEach(({branch}, index) => {branch.open = expandedOwners![index];});
      expanded = null;
      expandedOwners = null;
    }
    let count = 0;
    const matchingOwners = new Set<HTMLElement>();
    for (const {section, content, group, rows, owner} of groups) {
      let matches = 0;
      for (const {row, item, nameLinks} of rows) {
        let show = false;
        for (const {link, name} of nameLinks) {
          link.hidden = !name.includes(query);
          if (!link.hidden) show = true;
        }
        row.hidden = item.hidden = !show;
        if (show) matches++;
      }
      section.hidden = group.hidden = matches === 0;
      if (query) group.open = content.open = matches > 0;
      if (matches > 0) matchingOwners.add(owner.body);
      count += matches;
    }
    for (const {body, branch} of owners) {
      body.hidden = branch.hidden = !matchingOwners.has(body);
      if (query) branch.open = !branch.hidden;
    }
    empty.hidden = count > 0;
  };
  input.addEventListener("input", filter);
  return target => {
    const owner = owners.find(({body}) => body.contains(target));
    if (!owner) return;
    if (target.closest("[hidden]")) {input.value = ""; filter();}
    owner.branch.open = true;
    const group = groups.find(({section}) => section.contains(target));
    if (group) group.group.open = group.content.open = true;
  };
}
