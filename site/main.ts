import "./style.css";
import {gridCodes, initialLanguage, languageNames, languages, saveLanguage, type Language} from "./i18n.js";
import {contactEmail, demoTitle, element, Site, source, sourceRoot, titles, type Page} from "./ui.js";
import {mountSearch} from "./guide-search.js";

const page = document.body.dataset.page as Page;
const ui = new Site(page, initialLanguage());
const header = document.querySelector<HTMLElement>("#top")!;
const main = document.querySelector<HTMLElement>("#main")!;
main.tabIndex = -1;
const skip = ui.text(element("a", "site-skip-link"), ["Skip to main content", "본문으로 건너뛰기", "跳到正文", "本文へ移動"]);
skip.href = "#main";
skip.addEventListener("click", event => {
  event.preventDefault();
  main.focus({preventScroll: true});
  main.scrollIntoView();
});
header.before(skip);
header.className = "site-bar";
const bar = element("div", "container");
const brand = ui.link(["HGridX","HGridX","HGridX","HGridX"], "home", "", "brand");
if (page === "home") brand.setAttribute("aria-current", "page");
const nav = element("nav");
ui.localize(() => {
  document.title = page === "home" ? "HGridX" : ui.t(titles[page]) + " | HGridX";
  nav.setAttribute("aria-label", ui.t(["Main menu","주 메뉴","主菜单","メインメニュー"]));
});
for (const tab of ["tour", "basic", "start", "guide"] as const) {
  const link = ui.link(tab === "basic" ? demoTitle : titles[tab], tab);
  if (tab === page || (tab === "basic" && (page === "editing" || page === "large"))) {
    link.setAttribute("aria-current", tab === page ? "page" : "true");
  }
  nav.append(link);
}
nav.append(ui.link(["API", "API", "API", "API"], "guide", "#api"));
const select = element("select");
select.id = "site-language";
languages.forEach((language, index) => {
  const option = new Option(languageNames[index], language);
  option.lang = gridCodes[index];
  select.add(option);
});
select.value = ui.language;
ui.localize(() => select.setAttribute("aria-label", ui.t(["Language","언어","语言","言語"])));
select.addEventListener("change", () => {
  const language = select.value as Language;
  saveLanguage(language);
  ui.changeLanguage(language);
});
const tools = element("div", "site-bar-tools");
tools.append(mountSearch(ui), select);
bar.append(brand, nav, tools);
header.append(bar);

const footer = element("footer", "site-footer");
const footerBody = element("div", "container");
const footerLinks = element("nav", "site-footer__links");
ui.localize(() => footerLinks.setAttribute("aria-label", ui.t(["Footer links", "하단 링크", "页脚链接", "フッターリンク"])));
const product = element("strong");
product.textContent = "HGridX";
const contact = element("a", "site-footer__contact");
contact.href = `mailto:${contactEmail}`;
const contactLabel = ui.text(element("span", "site-footer__contact-label"), ["Contact", "문의", "联系我们", "お問い合わせ"]);
const contactAddress = element("span", "site-footer__contact-address");
contactAddress.textContent = contactEmail;
contact.append(contactLabel, " ", contactAddress);
const footerIdentity = element("div", "site-footer__identity");
footerIdentity.append(product, contact);
footerLinks.append(
  ui.link(["npm Package", "npm 패키지", "npm 软件包", "npm パッケージ"], new URL("https://www.npmjs.com/package/@hgridx/core")),
  ui.link(["GitHub", "GitHub", "GitHub", "GitHub"], new URL(sourceRoot)),
  ui.link(["MIT License", "MIT 라이선스", "MIT 许可证", "MIT ライセンス"], new URL(source("LICENSE"))),
  ui.link(["Explore Enterprise", "기업용으로 확장하기", "了解企业版扩展", "エンタープライズ拡張を見る"], "enterprise", "", "site-footer__enterprise"),
);
footerBody.append(footerIdentity, footerLinks);
footer.append(footerBody);
main.after(footer);
if (page === "tour") {
  const updateFooterHeight = () => main.style.setProperty("--tour-footer-height", `${footer.offsetHeight}px`);
  updateFooterHeight();
  new ResizeObserver(updateFooterHeight).observe(footer);
}
ui.changeLanguage(ui.language);

async function mountPage(): Promise<void> {
  if (page === "home") {
    const {mountHome} = await import("./home.js");
    mountHome(ui, main);
  } else if (page === "tour") {
    const {mountHomePreview} = await import("./home-preview.js");
    mountHomePreview(ui, main);
  } else if (page === "start" || page === "guide") {
    const {mountReading} = await import("./reading.js");
    mountReading(ui, main, page);
  } else if (page === "enterprise") {
    const {mountEnterprise} = await import("./enterprise.js");
    mountEnterprise(ui, main);
  } else {
    const {mountDemo} = await import("./demos.js");
    mountDemo(ui, main, page);
  }
  if (page !== "guide" && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
void mountPage();

