import {gridCodes, translate, type Copy, type Language} from "./i18n.js";

export type Page = "home" | "tour" | "basic" | "editing" | "large" | "start" | "guide" | "enterprise";
export const routes: Record<Page, string> = {
  home: "", tour: "tour/", basic: "demo/", editing: "demo/editing/", large: "demo/large-data/", start: "getting-started/", guide: "guide/", enterprise: "enterprise/"
};
export const sourceRoot = "https://github.com/hgridx/hgridx";
export const contactEmail = "hgridx@gmail.com";
const sourceRef = import.meta.env.VITE_SITE_SOURCE_REF || "HEAD";
export const source = (path: string) => sourceRoot + "/blob/" + sourceRef + "/" + path;

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

export function observeDemoNavHeight(nav: HTMLElement, layout: HTMLElement) {
  const update = () => {
    layout.style.setProperty("--demo-nav-height", `${nav.offsetHeight}px`);
    revealCurrentTab(nav);
  };
  update();
  const observer = new ResizeObserver(update);
  observer.observe(nav);
  return {update, disconnect: () => observer.disconnect()};
}

export function revealCurrentTab(nav: HTMLElement): void {
  const current = nav.querySelector<HTMLElement>("[aria-current]");
  if (!current || nav.scrollWidth <= nav.clientWidth) return;
  const bar = nav.getBoundingClientRect(), tab = current.getBoundingClientRect();
  if (tab.left < bar.left) nav.scrollLeft += tab.left - bar.left;
  else if (tab.right > bar.right) nav.scrollLeft += tab.right - bar.right;
}

export const normalizeGuideQuery = (text: string): string => text.toLowerCase().replace(/\s+/g, "");

export class Site {
  private readonly listeners: Array<() => void> = [];
  readonly root: URL;

  constructor(readonly page: Page, private locale: Language) {
    const depth = routes[page].split("/").filter(Boolean).length;
    this.root = new URL(depth ? "../".repeat(depth) : "./", location.href);
  }

  get language(): Language {return this.locale;}
  t(copy: Copy): string {return translate(this.locale)(copy);}

  changeLanguage(language: Language): void {
    this.locale = language;
    document.documentElement.lang = language;
    for (const listener of this.listeners) listener();
  }

  localize(listener: () => void): void {
    this.listeners.push(listener);
    listener();
  }

  text<T extends HTMLElement>(node: T, copy: Copy): T {
    this.localize(() => {node.textContent = this.t(copy);});
    return node;
  }

  link(copy: Copy, target: Page | URL, hash = "", className = ""): HTMLAnchorElement {
    const link = element("a", className);
    link.href = target instanceof URL ? target.href : new URL(routes[target] + hash, this.root).href;
    return this.text(link, copy);
  }

  documentationLink(copy: Copy, path: string): HTMLAnchorElement {
    const link = element("a");
    this.localize(() => {
      const target = path === "README.md" && this.language === "ko" ? "README.ko.md" : path;
      link.href = source(target);
      const language = path.startsWith("docs/") ? this.t([" (Korean)", "", " (韩语)", " (韓国語)"]) : "";
      link.textContent = this.t(copy) + language;
    });
    return link;
  }

  button(copy: Copy, id: string, action: () => void): HTMLButtonElement {
    const button = this.text(element("button"), copy);
    button.type = "button";
    button.id = id;
    button.addEventListener("click", action);
    return button;
  }
}

export const titles: Record<Page, Copy> = {
  home: ["Home","홈","首页","ホーム"],
  tour: ["Feature tour","기능 둘러보기","功能导览","機能ツアー"],
  basic: ["Basic demo","기본 데모","基础演示","基本デモ"],
  editing: ["Order editing","업무용 편집","订单编辑","注文編集"],
  large: ["Large data","대용량 스크롤","大数据滚动","大規模データ"],
  start: ["Getting started","시작하기","快速开始","はじめに"],
  guide: ["Usage guide","사용 가이드","使用指南","利用ガイド"],
  enterprise: ["Enterprise","기업용 확장","企业版扩展","エンタープライズ拡張"]
};
export const demoTitle: Copy = ["Try the demo","데모 체험","体验演示","デモを試す"];
export const reset: Copy = ["Reset sample","샘플 초기화","重置示例","サンプルを初期化"];
export const guideLabel: Copy = ["Read the guide","사용 가이드 보기","查看指南","ガイドを見る"];
export const sourceLabel: Copy = ["View complete source on GitHub","GitHub에서 전체 소스 보기","在 GitHub 查看完整源码","GitHub で全ソースを見る"];

export const copiedLabel: Copy = ["Copied", "복사했습니다", "已复制", "コピーしました"];
export const copyUnavailable: Copy = ["Select and copy the code below.", "아래 코드를 선택해 복사하세요.", "请选择并复制下方代码。", "下のコードを選択してコピーしてください。"];

export async function copyText(text: string): Promise<boolean> {
  try {await navigator.clipboard.writeText(text); return true;}
  catch {return false;}
}

export function guideParagraph(ui: Site, copy: Copy, highlights: readonly string[], purpose = false,
  plainTerms: readonly string[] = []): HTMLParagraphElement {
  const paragraph = element("p", purpose ? "guide-topic-copy guide-topic-purpose" : "guide-topic-copy");
  const terms = new Set(["HGridX", "HGridXStore", "Store", "Widget", "CSV", "DOM", "CSS", "HEX", "#RGB", "#RRGGBB",
    "mount", ...highlights.filter(term => term !== "on" && term !== "off")]);
  for (const term of plainTerms) terms.delete(term);
  ui.localize(() => {
    const text = ui.t(copy);
    const sentences = text.split(/(?<=[.!?])(?=\s)|(?<=[。！？])(?=[^”’」』）])/u);
    const content = document.createDocumentFragment();
    for (const sentence of sentences) {
      const line = element("span", "guide-topic-sentence");
      let cursor = 0;
      for (const match of sentence.matchAll(/(?:--|#)?[A-Za-z_$][\w$-]*/g)) {
        if (!terms.has(match[0])) continue;
        const term = element("code", "guide-topic-term");
        term.textContent = match[0];
        line.append(sentence.slice(cursor, match.index), term);
        cursor = match.index + match[0].length;
      }
      line.append(sentence.slice(cursor));
      content.append(line);
    }
    paragraph.replaceChildren(content);
  });
  return paragraph;
}

export function plainCodeBlock(code: string, highlights?: readonly string[]): HTMLPreElement {
  const pre = element("pre"), content = element("code");
  if (highlights) renderExampleCode(content, code, highlights);
  else content.textContent = code;
  pre.append(content);
  return pre;
}

export type ExampleCode = string | ((t: Site["t"]) => string);

export function codeBlock(ui: Site, code: ExampleCode, highlights?: readonly string[]): HTMLElement {
  const block = element("div", "site-code-block");
  const pre = plainCodeBlock(typeof code === "string" ? code : "", highlights);
  const content = pre.querySelector("code")!;
  if (typeof code === "function" || code.includes('"$gridLanguage"')) {
    ui.localize(() => {
      const example = typeof code === "function" ? code(copy => ui.t(copy)) : code;
      renderExampleCode(content, example.replaceAll('"$gridLanguage"', JSON.stringify(ui.t(gridCodes))), highlights);
    });
  }
  const button = element("button", "site-code-copy");
  const status = element("output", "site-code-status");
  const label: Copy = ["Copy code", "코드 복사", "复制代码", "コードをコピー"];
  const svgNamespace = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(svgNamespace, "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("focusable", "false");
  const outline = document.createElementNS(svgNamespace, "path");
  icon.append(outline);
  button.append(icon);
  let state: "ready" | "copied" | "unavailable" = "ready";
  let timer: number | undefined;
  const update = () => {
    const copied = state === "copied";
    outline.setAttribute("d", copied ? "m5 12 4 4L19 6" :
      "M9 9h11a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1V9ZM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1");
    button.title = ui.t(copied ? copiedLabel : label);
    status.dataset.state = state;
    status.textContent = copied ? ui.t(copiedLabel) : state === "unavailable" ? ui.t(copyUnavailable) : "";
  };
  button.type = "button";
  ui.localize(() => {button.setAttribute("aria-label", ui.t(label)); update();});
  button.addEventListener("click", async () => {
    state = await copyText(content.textContent ?? "") ? "copied" : "unavailable";
    update();
    window.clearTimeout(timer);
    if (state === "copied") timer = window.setTimeout(() => {state = "ready"; update();}, 1800);
  });
  pre.tabIndex = 0;
  block.append(button, status, pre);
  return block;
}

export function renderExampleCode(code: HTMLElement, example: string, highlights: readonly string[] = []): void {
  const keywords = new Set(["columns", "bind", "text", "width", ...highlights]);
  const tokens = /(<!--[^\n]*?-->|\/\*[^\n]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b([A-Za-z_$][\w$]*)\b/g;
  const content = document.createDocumentFragment();
  let cursor = 0;
  for (const match of example.matchAll(tokens)) {
    const [, comment, quoted, identifier] = match;
    const style = comment ? "example-comment"
      : identifier && /^(?:HGridX|HGridXStore)\w*$/.test(identifier) ? "example-class"
      : keywords.has(identifier ?? quoted?.slice(1, -1)) ? "example-column" : null;
    if (!style) continue;
    content.append(example.slice(cursor, match.index));
    const span = element("span", style);
    span.textContent = match[0];
    content.append(span);
    cursor = match.index + match[0].length;
  }
  content.append(example.slice(cursor));
  code.replaceChildren(content);
}
