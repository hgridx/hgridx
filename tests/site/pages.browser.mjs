import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile, writeFile, mkdir, mkdtemp, rm, symlink} from "node:fs/promises";
import {extname, join, resolve, sep} from "node:path";
import {chromium} from "playwright";
import {build} from "vite";
import {configureBrowser} from "../hgrid/browser-regression-runner.mjs";

const siteRoot = resolve(process.env.HGRID_SITE_DIST ?? "dist-site");
const libraryRoot = resolve("dist");
const project = "/hgridx/";
async function verifyShowcase(browser, base) {
  const context = await browser.newContext({locale: "en-US", viewport: {width: 1536, height: 730}, reducedMotion: "reduce"});
  const page = await context.newPage();
  try {
    await page.clock.install();
    await page.goto(base);
    const card = page.locator(".showcase");
    const grid = card.locator(".showcase__grid");
    const guide = card.locator(".grid-guide");
    const total = grid.locator(".hgx-widget__summary-total strong");
    const at = (feature, phase) => card.and(page.locator('[data-feature="' + feature + '"][data-phase="' + phase + '"]')).waitFor();
    await at(0, 0);
    assert.equal(await total.textContent(), "100,000");
    assert.equal(await card.locator("a").count(), 0);
    assert.ok(await grid.evaluate(node => node.getBoundingClientRect().height >= 410));
    assert.equal(await grid.locator(".hgx__header-cell").count(), 6);
    assert.equal(await card.locator("button[aria-pressed]").count(), 3);
    assert.ok(await grid.evaluate(node => node.inert && node.getBoundingClientRect().bottom <= innerHeight));
    await page.clock.runFor(5500);
    await at(0, 2);
    const cells = await grid.locator(".hgx__data-row .hgx__cell").count();
    assert.equal(await guide.locator(".grid-guide__label").textContent(), "Guide");
    assert.equal(await guide.locator("strong").textContent(), cells.toLocaleString("en"));
    assert.equal(await grid.locator(".hgx__data-row").last().getAttribute("data-row-index"), "99999");

    await page.clock.runFor(5600);
    await at(1, 2);
    assert.equal(await total.textContent(), "50,000");
    const dates = await grid.locator('.hgx__data-row .hgx__cell[data-column-index="1"]').allTextContents();
    assert.deepEqual(dates, dates.slice().sort().reverse());
    await page.clock.runFor(2200);
    await at(2, 0);
    const selected = grid.locator('[aria-selected="true"].hgx__cell');
    assert.equal(await selected.count(), 2);
    await page.clock.runFor(2200);
    await at(2, 1);
    assert.equal(await selected.count(), 6);
    const sum = await grid.locator(".hgx-widget__selection-summary").textContent();
    assert.match(sum, /sum/i);
    await page.clock.runFor(2200);
    await at(2, 2);
    await grid.locator(".hgx__toast").waitFor();
    await guide.waitFor();
    await page.clock.runFor(2200);
    await at(0, 0);
    assert.equal(await selected.count(), 0);

    await page.locator("#showcase-playback").click();
    await page.locator("#showcase-feature-1").click();
    await page.clock.runFor(2400);
    await at(1, 0);
    await languageSelect(page).selectOption("ko");
    assert.equal(await guide.locator(".grid-guide__label").textContent(), "설명");
    assert.equal(await grid.locator(".hgx__header-cell").first().textContent(), "주문번호");
    await languageSelect(page).selectOption("en");
    const library = await page.locator(".hero-library").boundingBox();
    const scrollTab = await page.locator("#showcase-feature-0").boundingBox();
    assert.ok(Math.abs(library.y + library.height / 2 - scrollTab.y - scrollTab.height / 2) <= 2);
    const store = page.locator(".hero-copy .hero-store");
    assert.match(await store.textContent(), /Connect your JSON array to HGridXStore/);
    assert.equal(await store.evaluate(node => node.nextElementSibling.className), "hero-actions");
    assert.equal(await page.getByRole("link", {name: "See every feature in action"}).count(), 0);
    await page.locator(".site-bar nav").getByRole("link", {name: "Feature tour"}).click();
    await page.waitForURL(base + "tour/");
    assert.equal(await page.locator("nav [aria-current]").textContent(), "Feature tour");
    await page.locator("#home-preview-step-1").click();
    await page.locator(".home-preview--scroll").waitFor();
    assert.equal(await page.locator(".home-preview__progress").getAttribute("value"), "2");
    assert.match(await page.locator(".home-preview__caption").textContent(), /Load 10,000 sample orders/);
    assert.match(await page.locator(".home-preview .grid-guide").textContent(), /Check Total rows below/);
    assert.equal(await page.locator("#home-preview-playback").count(), 0);
    await page.clock.runFor(4000);
    assert.match(await page.locator(".home-preview .grid-guide").textContent(), /Check Total rows below/);
    await page.locator(".home-preview").evaluate(scene => {
      const panel = scene.querySelector(".home-preview__panel");
      const top = parseFloat(getComputedStyle(panel).top);
      const distance = (scene.offsetHeight - Math.max(panel.offsetHeight, innerHeight - top)) / (Number(scene.dataset.scrollStops) - 1);
      window.scrollBy(0, distance);
    });
    await page.waitForFunction(() => document.querySelector(".home-preview .grid-guide")?.textContent.includes("last row"));
    const panel = page.locator(".home-preview__panel");
    const tourMenu = page.locator(".home-preview__steps");
    const tourGuide = page.locator(".home-preview .grid-guide");
    const panelHeight = () => panel.evaluate(node => node.offsetHeight);
    for (const height of [730, 650]) {
      await page.setViewportSize({width: 1536, height});
      await page.locator("#home-preview-group-0").click();
      const before = await panelHeight();
      await page.locator("#home-preview-group-5").click();
      assert.equal(await panelHeight(), before);
      const footerHeight = await page.locator(".site-footer").evaluate(footer => footer.offsetHeight);
      assert.equal(before, height - 32 - footerHeight);
      assert.ok(await page.locator("#home-preview-step-19").isVisible());
      const box = await tourGuide.boundingBox();
      assert.ok(box && box.y >= 0 && box.y + box.height <= height);
    }
    assert.ok(await tourMenu.evaluate(menu => menu.scrollHeight > menu.clientHeight &&
      getComputedStyle(menu).overflowY === "auto"));
    await page.locator("#home-preview-step-19").click();
    assert.equal(await page.locator("#home-preview-step-19").getAttribute("aria-pressed"), "true");
  } finally {
    await context.close();
  }
}

const routes = ["", "tour/", "demo/", "demo/editing/", "demo/large-data/", "getting-started/", "guide/", "enterprise/"];
const mime = {".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain; charset=utf-8"};
const tutorialAssets = new Map();
async function buildTutorial(html, script) {
  const results = resolve("test-results");
  await mkdir(results, {recursive: true});
  const directory = await mkdtemp(join(results, "site-tutorial-"));
  try {
    await mkdir(join(directory, "src"));
    await mkdir(join(directory, "node_modules", "@hgridx"), {recursive: true});
    await symlink(resolve("."), join(directory, "node_modules", "@hgridx", "core"), "junction");
    await writeFile(join(directory, "index.html"), html);
    await writeFile(join(directory, "src", "main.js"), script);
    const result = await build({configFile: false, root: directory, base: "./", logLevel: "error", build: {write: false}});
    for (const file of result.output) tutorialAssets.set(file.fileName, file.type === "chunk" ? file.code : file.source);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
}
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://127.0.0.1").pathname;
    if (path.startsWith("/__tutorial/")) {
      const name = path.slice("/__tutorial/".length) || "index.html";
      const file = tutorialAssets.get(name);
      if (file === undefined) res.writeHead(404).end();
      else res.writeHead(200, {"Content-Type": mime[extname(name)]}).end(file);
      return;
    }
    const fromLibrary = path.startsWith("/__dist/");
    const relative = fromLibrary ? path.slice("/__dist/".length) : path.startsWith(project) ? path.slice(project.length) : path.slice(1);
    const root = fromLibrary ? libraryRoot : siteRoot;
    const file = resolve(root, relative + (path.endsWith("/") ? "index.html" : ""));
    if (!file.startsWith(root + sep)) throw Error("Outside fixture directory");
    res.writeHead(200, {"Content-Type": mime[extname(file)] ?? "application/octet-stream"}).end(await readFile(file));
  } catch {
    if (!res.headersSent) res.writeHead(404);
    res.end();
  }
});

const configuration = configureBrowser();
const {engine, channel} = configuration;
const isChromium = engine === "chromium";
let browser;
const metrics = [];
const rowCount = Number(process.env.HGRID_SITE_EXPECT_ROWS ?? 100_000);
const errors = [];
const resizeObserverWarnings = [];
function observe(page) {
  page.on("pageerror", error => {
    if (engine === "webkit" && error.message === "ResizeObserver loop completed with undelivered notifications.") {
      // WebKit reports deferred ResizeObserver delivery as a page error.
      resizeObserverWarnings.push({url: page.url(), message: error.message});
    } else {
      errors.push(error.message);
    }
  });
  page.on("response", response => {if (response.status() >= 400) errors.push(response.status() + " " + response.url());});
}
const dataCell = (page, row, col) => page.locator(`.hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${col}"]`);
const viewport = page => page.locator("#grid .hgx__viewport");
const status = (page, pattern) => page.waitForFunction(value => document.querySelector("#demo-status")?.textContent.includes(value), pattern);
const lang = (page, code) => page.waitForFunction(value => document.documentElement.lang === value, code);
const languageSelect = page => page.locator("#site-language");
async function assertExampleLanguage(scope, locale) {
  const language = locale === "zh-Hans" ? "zh" : locale;
  const snippets = (await scope.locator("pre code").allTextContents())
    .filter(code => /new HGridX(?:Widget|PagingWidget|InfiniteWidget)?\(/.test(code));
  assert.ok(snippets.length > 0);
  for (const code of snippets) {
    assert.doesNotMatch(code, /\$gridLanguage/);
    const languages = [...code.matchAll(/\blanguage:\s*"([^"]+)"/g)].map(match => match[1]);
    assert.ok(languages.length > 0, code);
    assert.ok(languages.every(value => value === language), code);
  }
}
const nextFrame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const waitGrid = page => page.locator(".hgx__cell").first().waitFor();
const widgetFilter = page => page.locator("#grid .hgx-widget__top .hgx-widget__filter");
const widgetTotal = page => page.locator("#grid .hgx-widget__bottom .hgx-widget__summary-total");

async function csvFilename(page) {
  await page.locator("#grid .hgx-widget__csv").click();
  const confirm = page.locator("#grid .hgx-widget__csv-download");
  // WebKit can move focus outside the popup on mouse down, dismissing it before click.
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    engine === "webkit" ? confirm.press("Enter") : confirm.click()
  ]);
  return download.suggestedFilename();
}

async function verifyWidget(page) {
  assert.equal(await widgetFilter(page).getAttribute("aria-expanded"), "false");
  await widgetTotal(page).waitFor();
}

async function heap(session) {
  await session.send("HeapProfiler.collectGarbage");
  return (await session.send("Runtime.getHeapUsage")).usedSize;
}

async function profile(page, root, path, name, shouldScroll) {
  await page.goto("about:blank");
  const session = isChromium ? await page.context().newCDPSession(page) : undefined;
  try {
    const before = session ? await heap(session) : undefined;
    await page.goto(root + path);
    await waitGrid(page);
    await nextFrame(page);
    const durationMs = await page.evaluate(() => performance.getEntriesByName("hgridx-site-mount").at(-1).duration);
    const readyMs = await page.evaluate(() => performance.now());
    const usedBytes = session ? await heap(session) - before : undefined;
    const initialCells = await page.locator(".hgx__cell").count();
    let scrollMs;
    if (shouldScroll) {
      const start = await page.evaluate(() => performance.now());
      await viewport(page).evaluate(node => {node.scrollTop = node.scrollHeight;});
      await page.locator(`.hgx__data-row[data-row-index="${rowCount - 1}"]`).waitFor();
      scrollMs = await page.evaluate(start => performance.now() - start, start);
    }
    metrics.push({name, durationMs, readyMs, ...(usedBytes === undefined ? {} : {usedBytes}), initialCells,
      ...(scrollMs === undefined ? {} : {scrollMs})});
  } finally {
    await session?.detach();
  }
}

async function exerciseLarge(page, base) {
  await profile(page, base, "demo/large-data/", "large", true);
  await status(page, "Loaded rows " + rowCount.toLocaleString("en"));
  await verifyWidget(page);
  const waitForRenderedCellCount = () => page.waitForFunction(() => {
    const count = document.querySelectorAll("#grid .hgx__data-row > .hgx__cell").length;
    return count > 0 && document.querySelector("#demo-rendered-cells")?.textContent ===
      "Rendered cells " + count.toLocaleString("en");
  });
  await waitForRenderedCellCount();
  assert.equal(await page.locator("#column-virtualization").isChecked(), true);
  const grouped = () => page.locator(".hgx__header-row").count();
  assert.equal(await grouped(), 2);
  const fixed = await page.locator(".hgx__cell--fixed").last().boundingBox();
  assert.equal(await page.locator("#find-returns, #loading-mode, #reset-sample").count(), 0);
  await viewport(page).evaluate(node => {node.scrollLeft = 1_200;});
  await nextFrame(page);
  assert.equal(Math.round((await page.locator(".hgx__cell--fixed").last().boundingBox()).x), Math.round(fixed.x));
  await waitForRenderedCellCount();
  const virtualized = await page.locator(".hgx__cell").count();
  const virtualizedStatus = await page.locator("#demo-rendered-cells").textContent();
  await page.locator("#column-virtualization").uncheck();
  await waitForRenderedCellCount();
  assert.notEqual(await page.locator("#demo-rendered-cells").textContent(), virtualizedStatus);
  assert.equal(await grouped(), 2);
  assert.ok(await page.locator(".hgx__cell").count() > virtualized);
  assert.ok(await page.locator(".hgx__cell--fixed").count() > 0);
  await page.locator("#column-virtualization").check();
  await waitForRenderedCellCount();
  assert.ok(await viewport(page).evaluate(node => node.scrollLeft > 0));
  await languageSelect(page).selectOption("ja");
  await status(page, "読み込み行 " + rowCount.toLocaleString("ja"));
  await languageSelect(page).selectOption("en");
  await page.goto(base + "guide/");
  await page.locator("#guide-heading-overview").waitFor();
  await page.goto(base + "demo/large-data/");
  await status(page, "Loaded rows " + rowCount.toLocaleString("en"));
}

try {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({
    headless: true, ...(isChromium ? {args: ["--enable-precise-memory-info"]} : {})
  });
  const context = await browser.newContext({locale: "en-US", viewport: {width: 1360, height: 920}});
  const page = await context.newPage();
  observe(page);
  const base = origin + project;
  if (process.env.HGRID_SITE_PROFILE_ONLY === "1") {
    await profile(page, base, "demo/large-data/", "large", true);
    await status(page, "Loaded rows " + rowCount.toLocaleString("en"));
  } else {
    for (const root of [origin + "/", base]) {
      const index = await fetch(root + "llms.txt");
      assert.equal(index.status, 200);
      const links = [...(await index.text()).matchAll(/\]\((\.\/[^)]+)\)/g)].map(match => match[1]);
      assert.ok(links.includes("./llms-full.txt"));
      for (const link of links) {
        assert.equal((await fetch(new URL(link, root))).status, 200, link);
      }
      const full = await fetch(root + "llms-full.txt");
      assert.match(full.headers.get("content-type"), /^text\/plain/);
      const documents = await full.text();
      assert.doesNotMatch(documents, /\]\(<?(?![a-z][a-z0-9+.-]*:|#)[^\s>)]+/i);
      assert.match(documents, /# HGridX 제품 범위/);
      assert.match(documents, /## HGridXStore/);
      assert.match(documents, /## 독립 실행 예제/);
      const demoBounds = [];
      for (const path of routes) {
        assert.equal((await page.goto(root + path)).status(), 200);
        await page.locator("main h1").waitFor();
        assert.match(await page.title(), /HGridX$/);
        assert.equal(await page.locator(".site-bar .brand").textContent(), "HGridX");
        assert.deepEqual(await page.locator(".site-bar nav a").allTextContents(), ["Feature tour", "Try the demo", "Getting started", "Usage guide", "API"]);
        assert.equal(await page.locator(".site-bar nav a").last().getAttribute("href"), root + "guide/#api");
        assert.equal(await page.locator(".site-bar [aria-current]").count(), path === "enterprise/" ? 0 : 1);
        assert.ok(await languageSelect(page).isVisible());
        assert.deepEqual(await languageSelect(page).locator("option").evaluateAll(options => options.map(option => option.lang)), ["en", "ko", "zh", "ja"]);
        await page.keyboard.press("Tab");
        if (engine === "webkit") {
          assert.equal(await page.evaluate(() => document.activeElement.id), "site-search");
          await page.locator(".site-skip-link").focus();
        } else {
          assert.equal(await page.evaluate(() => document.activeElement.className), "site-skip-link");
        }
        await page.keyboard.press("Enter");
        assert.equal(await page.evaluate(() => document.activeElement.id), "main");
        const footer = page.locator("footer.site-footer");
        assert.ok(await footer.evaluate(node => node.getBoundingClientRect().bottom >= innerHeight - 1), path);
        assert.equal(await footer.locator("strong").textContent(), "HGridX");
        assert.equal(await footer.getByRole("link", {name: "Contact hgridx@gmail.com"}).getAttribute("href"), "mailto:hgridx@gmail.com");
        const footerNav = footer.getByRole("navigation", {name: "Footer links"});
        assert.equal(await footerNav.getByRole("link", {name: "GitHub", exact: true}).getAttribute("href"), "https://github.com/hgridx/hgridx");
        assert.equal(await footerNav.getByRole("link", {name: "Getting started", exact: true}).count(), 0);
        assert.equal(await footerNav.getByRole("link", {name: "Usage guide", exact: true}).count(), 0);
        assert.match(await footerNav.getByRole("link", {name: "MIT License", exact: true}).getAttribute("href"),
          /^https:\/\/github\.com\/hgridx\/hgridx\/blob\/.+\/LICENSE$/);
        assert.equal(await footerNav.getByRole("link", {name: "Explore Enterprise", exact: true}).getAttribute("href"), root + "enterprise/");
        const hasSubnav = path.startsWith("demo/") || path === "guide/";
        assert.equal(await page.locator(".demo-nav").count(), hasSubnav ? 1 : 0);
        if (path.startsWith("demo/")) {
          await page.getByRole("heading", {name: "Order grid", level: 2}).waitFor();
          demoBounds.push(await page.locator(".demo-panel").evaluate(panel => {
            const bounds = panel.getBoundingClientRect();
            const grid = panel.querySelector(".grid-host").getBoundingClientRect();
            return {height: Math.round(bounds.height), gridTop: Math.round(grid.top - bounds.top)};
          }));
        }
        assert.equal(await page.locator(".hero").count(), path === "" ? 1 : 0);
        assert.equal(await page.locator(".showcase").count(), path === "" ? 1 : 0);
        assert.equal(await page.locator(".home-preview").count(), path === "tour/" ? 1 : 0);
      }
      for (const bounds of demoBounds) assert.deepEqual(bounds, demoBounds[0]);
    }

    await profile(page, base, "demo/", "basic", false);
    const demoSource = await page.locator("details.example .links a").first().getAttribute("href");
    assert.match(demoSource, /^https:\/\/github\.com\/hgridx\/hgridx\/blob\/.+\/site\/demos\.ts$/);
    await verifyWidget(page);
    assert.equal(await widgetTotal(page).locator("strong").textContent(), "10,000");
    assert.equal(await page.locator("#grid .hgx__header-cell").count(), 12);
    for (const column of [0, 1, 3, 11]) {
      assert.equal(await dataCell(page, 0, column).textContent(), await dataCell(page, 1, column).textContent());
    }
    const basicProductColor = row => dataCell(page, row, 4).evaluate(cell => getComputedStyle(cell).color);
    assert.equal(await basicProductColor(3), "rgb(180, 35, 24)");
    assert.notEqual(await basicProductColor(0), await basicProductColor(3));
    assert.equal(await dataCell(page, 3, 6).evaluate(cell => getComputedStyle(cell).textAlign), "right");
    assert.equal(await page.locator("#shipment-filter").count(), 0);
    assert.equal(await page.locator("#reset-sample").count(), 0);
    assert.equal(await page.locator("#demo details").count(), 0);
    assert.equal(await page.locator("details.example").count(), 1);
    const taskSteps = page.locator(".demo-task-steps li span");
    assert.deepEqual(await taskSteps.allTextContents(), [
      "Open filters → Delivery status column menu → Filter → Clear all → Select In transit → Apply",
      "Unit price column menu → Sort descending",
    ]);
    await widgetFilter(page).click();
    assert.equal(await widgetFilter(page).getAttribute("aria-expanded"), "true");
    await widgetFilter(page).click();
    assert.equal(await widgetFilter(page).getAttribute("aria-expanded"), "false");
    await widgetFilter(page).click();
    await page.locator('#grid .hgx__header-option[data-column-index="2"]').click();
    await page.locator('#grid .hgx__option-menu [data-action="filter"]').click();
    const shipmentPopup = page.locator("#grid .hgx__filter-popup");
    assert.equal(await shipmentPopup.getByRole("checkbox", {name: "In transit", exact: true}).count(), 1);
    await shipmentPopup.getByRole("button", {name: "Clear all"}).click();
    await shipmentPopup.locator('input[data-value="transit"]').check();
    await shipmentPopup.locator(".hgx__filter-popup-apply").click();
    await page.waitForFunction(() => document.querySelector(".hgx-widget__summary-total strong")?.textContent === "5,000");
    const price = dataCell(page, 0, 7);
    await page.locator('#grid .hgx__header-option[data-column-index="7"]').click();
    await page.locator('[data-action="sort-desc"]').click();
    await nextFrame(page);
    assert.equal(await price.textContent(), "9,500");
    assert.equal(await price.evaluate(cell => getComputedStyle(cell).textAlign), "right");
    assert.equal(await csvFilename(page), "orders.csv");
    await page.waitForFunction(() => document.querySelector(".hgx-widget__summary-total strong")?.textContent === "5,000");
    assert.equal(await dataCell(page, 0, 2).textContent(), "In transit");
    assert.ok(await viewport(page).evaluate(node => {
      node.scrollLeft = node.scrollWidth;
      return node.scrollLeft > 0;
    }));
    await nextFrame(page);
    const tracked = dataCell(page, 0, 9);
    await tracked.click();
    await page.keyboard.press("Shift+ArrowDown");
    const focus = await page.locator("#grid .hgx").evaluate(root => ({
      active: document.activeElement === root,
      outline: getComputedStyle(root).outlineStyle,
      focusVisible: root.matches(":focus-visible")
    }));
    assert.equal(focus.active, true);
    assert.equal(focus.outline, "none");
    if (isChromium) assert.equal(focus.focusVisible, true);
    for (const row of [0, 1]) assert.match(await dataCell(page, row, 9).getAttribute("class"), /\bhgx__cell--selected\b/);
    if (isChromium) await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.keyboard.press("Control+c");
    if (isChromium) {
      const trackingNumbers = (await tracked.textContent()) + "\n" + (await dataCell(page, 1, 9).textContent());
      await page.waitForFunction(async expected => (await navigator.clipboard.readText()).trim().replaceAll("\r\n", "\n") === expected, trackingNumbers);
    }
    await languageSelect(page).selectOption("ko");
    await lang(page, "ko");
    await assertExampleLanguage(page, "ko");
    assert.deepEqual(await taskSteps.allTextContents(), [
      "필터 열기 → 배송 상태 열 메뉴 → 필터 → 전체 선택 해제 → 배송 중 선택 → 적용",
      "단가 열 메뉴 → 내림차순 정렬",
    ]);
    assert.equal(await widgetTotal(page).locator("strong").textContent(), "5,000");
    assert.equal(await dataCell(page, 0, 2).textContent(), "배송 중");
    assert.equal(await tracked.getAttribute("aria-selected"), "true");
    await page.locator('#grid .hgx__header-option[data-column-index="2"]').click();
    await page.locator('#grid .hgx__option-menu [data-action="filter"]').click();
    assert.equal(await shipmentPopup.getByRole("checkbox", {name: "배송 중", exact: true}).isChecked(), true);
    await shipmentPopup.locator(".hgx__filter-popup-close").click();
    assert.equal(await page.locator(".hgx__cell--fixed").first().textContent(), await dataCell(page, 0, 0).textContent());
    await page.reload();
    await lang(page, "ko");
    await verifyWidget(page);
    assert.equal(await widgetTotal(page).locator("strong").textContent(), "10,000");
    assert.equal(await viewport(page).evaluate(node => node.scrollLeft + node.scrollTop), 0);
    const editingLink = page.locator(".demo-nav").getByRole("link", {name: "업무용 편집", exact: true});
    await editingLink.waitFor({state: "visible"});
    await Promise.all([page.waitForURL("**/demo/editing/"), editingLink.click()]);
    await lang(page, "ko");
    assert.equal(await csvFilename(page), "edited-orders.csv");
    await verifyWidget(page);
    assert.equal(await page.locator("#demo-status").count(), 0);
    assert.equal(await widgetTotal(page).locator("strong").textContent(), "100");
    assert.equal(await dataCell(page, 0, 0).evaluate(cell => cell.getBoundingClientRect().width), 36);
    assert.equal(await dataCell(page, 0, 1).textContent(), await dataCell(page, 1, 1).textContent());
    assert.equal(await dataCell(page, 0, 7).textContent(), "Mina");
    assert.equal(await dataCell(page, 0, 7).textContent(), await dataCell(page, 1, 7).textContent());
    assert.equal(await dataCell(page, 0, 3).evaluate(cell => cell.getBoundingClientRect().width), 72);
    assert.equal(await dataCell(page, 5, 4).textContent(), "1,000");
    for (const row of [0, 1]) {
      assert.equal(await dataCell(page, row, 0).evaluate(cell => getComputedStyle(cell).backgroundColor), "rgb(241, 245, 249)");
      assert.equal(await dataCell(page, row, 2).evaluate(cell => getComputedStyle(cell).backgroundColor), "rgb(233, 237, 242)");
      assert.equal(await dataCell(page, row, 3).evaluate(cell => getComputedStyle(cell).backgroundColor), "rgb(255, 255, 255)");
    }
    for (const column of [3, 4]) {
      assert.equal(await dataCell(page, 0, column).evaluate(cell => getComputedStyle(cell).textAlign), "right");
    }
    assert.equal(await dataCell(page, 4, 2).evaluate(cell => getComputedStyle(cell).color), "rgb(180, 35, 24)");
    assert.deepEqual(await page.locator("#grid .hgx-widget__top-left button").evaluateAll(buttons => buttons.map(button => button.id)),
      ["add-new-row", "add-row", "mark-delete"]);
    assert.equal(await page.locator("#add-new-row").textContent(), "신규 주문 추가");
    assert.equal(await page.locator("#add-row").textContent(), "선택한 주문에 상품 추가");
    assert.deepEqual(await page.locator("#grid .hgx-widget__bottom button[id]").evaluateAll(buttons => buttons.map(button => button.id)),
      ["reset-sample", "save-orders"]);
    assert.equal(await page.locator("#reset-sample").textContent(), "초기화");
    assert.equal(await page.locator("#grid .hgx-widget__bottom #save-orders").textContent(), "저장");
    await page.locator("#add-row").click();
    await page.getByText("기존 주문에 추가할 행을 먼저 선택하세요.", {exact: true}).waitFor();
    assert.equal(await widgetTotal(page).locator("strong").textContent(), "100");
    const firstOrder = await dataCell(page, 0, 1).textContent();
    await page.locator("#add-new-row").click();
    await page.getByText("신규 주문번호가 생성되었습니다.", {exact: true}).waitFor();
    await dataCell(page, 0, 0).locator('svg[data-row-status="C"]').waitFor();
    assert.equal(await dataCell(page, 0, 2).evaluate(cell => cell.style.backgroundColor), "rgb(255, 255, 255)");
    assert.equal(await dataCell(page, 0, 1).evaluate(cell => getComputedStyle(cell).backgroundColor), "rgb(233, 237, 242)");
    assert.match(await dataCell(page, 0, 1).textContent(), /^ORD-/);
    assert.notEqual(await dataCell(page, 0, 1).textContent(), firstOrder);
    for (const col of [2, 3, 4, 5, 6, 7]) assert.equal(await dataCell(page, 0, col).textContent(), "");
    const input = page.locator("#grid .hgx__editor input");
    await dataCell(page, 0, 1).dblclick();
    assert.equal(await input.count(), 0);
    const stepper = page.locator("#grid .quantity-stepper");
    await dataCell(page, 0, 3).dblclick();
    await stepper.getByRole("button", {name: "수량 줄이기"}).click();
    assert.equal(await stepper.locator("output").textContent(), "0");
    for (let i = 0; i < 6; i++) await stepper.press("ArrowUp");
    await stepper.press("Enter");
    for (const [col, value] of [[4, "1234"], [6, "TRK-TEST"]]) {
      await dataCell(page, 0, col).dblclick();
      await input.fill(value);
      await input.press("Enter");
    }
    const selectEditor = page.locator("#grid .hgx__editor select");
    for (const [col, value] of [[2, "lamp"], [5, "delivered"], [7, "Mina"]]) {
      await dataCell(page, 0, col).dblclick();
      await selectEditor.selectOption(value);
      await selectEditor.press("Enter");
    }
    assert.equal(await dataCell(page, 0, 2).textContent(), "책상 조명");
    assert.equal(await dataCell(page, 0, 3).textContent(), "6");
    assert.equal(await dataCell(page, 0, 4).textContent(), "1,234");
    assert.equal(await dataCell(page, 0, 6).textContent(), "TRK-TEST");
    assert.equal(await dataCell(page, 0, 7).textContent(), "Mina");
    await dataCell(page, 0, 6).dblclick();
    await input.fill("INVALID");
    await input.press("Enter");
    await page.getByText("송장번호는 TRK-로 시작해야 합니다.", {exact: true}).waitFor();
    await input.press("Escape");
    assert.equal(await dataCell(page, 0, 6).textContent(), "TRK-TEST");
    await dataCell(page, 2, 3).click();
    const selectedOrder = await dataCell(page, 2, 1).textContent();
    await page.locator("#add-row").click();
    await dataCell(page, 3, 0).locator('svg[data-row-status="C"]').waitFor();
    await page.getByText("기존 주문번호에 상품을 추가했습니다.", {exact: true}).waitFor();
    assert.equal(await dataCell(page, 3, 1).textContent(), selectedOrder);
    await page.locator("#reset-sample").click();
    await dataCell(page, 3, 3).dblclick();
    assert.equal(await stepper.locator("output").textContent(), "4");
    await stepper.getByRole("button", {name: "수량 늘리기"}).click();
    await stepper.press("Enter");
    await dataCell(page, 3, 0).locator('svg[data-row-status="U"]').waitFor();
    assert.equal(await dataCell(page, 3, 2).evaluate(cell => getComputedStyle(cell).color), "rgb(180, 35, 24)");
    await languageSelect(page).selectOption("zh-Hans");
    await lang(page, "zh-Hans");
    await assertExampleLanguage(page, "zh-Hans");
    assert.equal(await dataCell(page, 3, 3).textContent(), "5");
    assert.equal(await dataCell(page, 3, 3).getAttribute("aria-selected"), "true");
    await page.locator("#mark-delete").click();
    await page.locator('svg[data-row-status="D"]').waitFor();
    assert.equal(await dataCell(page, 3, 4).evaluate(cell => getComputedStyle(cell).backgroundColor), "rgb(233, 237, 242)");
    await dataCell(page, 3, 3).dblclick();
    assert.equal(await stepper.count(), 0);
    await page.locator("#mark-delete").click();
    await page.locator('svg[data-row-status="U"]').waitFor();
    assert.equal(await dataCell(page, 3, 4).evaluate(cell => getComputedStyle(cell).backgroundColor), "rgb(255, 255, 255)");
    await dataCell(page, 0, 3).click();
    await page.locator("#add-new-row").click();
    await page.locator("#save-orders").click();
    await page.getByText("请填写必填项商品名。", {exact: true}).waitFor();
    assert.equal(await dataCell(page, 1, 2).getAttribute("aria-selected"), "true");
    await page.keyboard.press("Enter");
    await selectEditor.selectOption("lamp");
    await selectEditor.press("Enter");
    await page.locator("#save-orders").click();
    assert.equal(await dataCell(page, 1, 3).getAttribute("aria-selected"), "true");
    await page.keyboard.press("Enter");
    await stepper.press("ArrowUp");
    await stepper.press("Enter");
    await dataCell(page, 1, 4).dblclick();
    await input.fill("0");
    await input.press("Enter");
    await dataCell(page, 1, 5).dblclick();
    await selectEditor.selectOption("preparing");
    await selectEditor.press("Enter");
    const deletedId = await dataCell(page, 2, 1).textContent();
    await dataCell(page, 2, 1).click();
    await page.locator("#mark-delete").click();
    await page.locator("#save-orders").click();
    assert.equal(await page.locator("svg[data-row-status]").count(), 0);
    assert.equal(await dataCell(page, 2, 3).textContent(), "5");
    await page.locator("#grid .hgx__viewport").evaluate(viewport => { viewport.scrollTop = viewport.scrollHeight; });
    assert.equal(await dataCell(page, 99, 2).textContent(), "台灯");
    await page.locator("#grid .hgx__viewport").evaluate(viewport => { viewport.scrollTop = 0; });
    assert.notEqual(await dataCell(page, 2, 1).textContent(), deletedId);
    await dataCell(page, 2, 3).dblclick();
    await stepper.press("ArrowDown");
    await stepper.press("Enter");
    await dataCell(page, 2, 0).locator('svg[data-row-status="U"]').waitFor();
    await page.locator("#reset-sample").click();
    assert.equal(await page.locator("svg[data-row-status]").count(), 0);
    assert.equal(await dataCell(page, 2, 3).textContent(), "5");
    await page.reload();
    await lang(page, "zh-Hans");
    await waitGrid(page);
    assert.equal(await dataCell(page, 0, 3).textContent(), "1");
    for (const [column, value] of [[8, "Incheon"], [9, "Hana Express"], [10, "2026-07-15"], [11, "Call on arrival"]]) {
      await dataCell(page, 0, column).dblclick();
      const editor = column === 9 ? selectEditor : input;
      if (column === 9) await editor.selectOption(value);
      else await editor.fill(value);
      await editor.press("Enter");
      assert.equal(await dataCell(page, 0, column).textContent(), value);
    }
    await dataCell(page, 0, 0).locator('svg[data-row-status="U"]').waitFor();

    await page.goto(base + "getting-started/");
    await lang(page, "zh-Hans");
    await waitGrid(page);
    const preview = page.locator("#tutorial-grid .hgx__data-row");
    assert.equal(await preview.count(), 5);
    assert.equal(await preview.first().locator(".hgx__cell").count(), 5);
    await languageSelect(page).selectOption("ja");
    assert.ok(await page.getByText("追跡番号", {exact: true}).isVisible());
    await languageSelect(page).selectOption("zh-Hans");
    const start = page.locator(".reading");
    assert.equal(await start.locator("pre code").first().textContent(), "npm install @hgridx/core");
    assert.equal(await start.locator(".site-code-copy").count(), 3);
    const starterLinks = start.locator(".start-example-links > a");
    assert.equal(await starterLinks.count(), 4);
    assert.ok(await starterLinks.evaluateAll(links => links.every(link => {
      const style = getComputedStyle(link);
      return style.textDecorationLine === "none" && style.borderTopStyle === "solid" &&
        link.offsetHeight >= 32 && link.offsetHeight < 44;
    })));
    const tutorialViewport = page.locator("#tutorial-grid .hgx__viewport");
    const previewHeading = page.locator("#tutorial-grid").locator("xpath=preceding-sibling::h2[1]");
    const tutorialGridBox = await tutorialViewport.boundingBox();
    assert.equal(tutorialGridBox.x, (await previewHeading.boundingBox()).x);
    for (const code of await start.locator(".first-grid-example .site-code-block").all()) {
      const starterCodeBox = await code.boundingBox();
      assert.equal(tutorialGridBox.x, starterCodeBox.x);
      assert.equal(tutorialGridBox.width, starterCodeBox.width);
    }
    assert.ok(await tutorialViewport.evaluate(node => node.classList.contains("hgx__viewport--chain-scroll")));
    if (await page.evaluate(() => CSS.supports("overscroll-behavior", "auto"))) {
      assert.equal(await tutorialViewport.evaluate(node => getComputedStyle(node).overscrollBehaviorY), "auto");
    }
    await tutorialViewport.hover();
    const pageScrollBeforeWheel = await page.evaluate(() => window.scrollY);
    assert.ok(pageScrollBeforeWheel > 0);
    await page.mouse.wheel(0, -120);
    await page.waitForFunction(before => window.scrollY < before, pageScrollBeforeWheel);
    const componentSummaries = [
      ["en", "HGridX (grid) · HGridXStore (data) · HGridXWidget family"],
      ["ko", "HGridX(그리드) · HGridXStore(데이터) · HGridXWidget 계열"],
      ["zh-Hans", "HGridX（表格） · HGridXStore（数据） · HGridXWidget 系列"],
      ["ja", "HGridX（グリッド） · HGridXStore（データ） · HGridXWidget 系列"]
    ];
    for (const [language, summary] of componentSummaries) {
      await languageSelect(page).selectOption(language);
      await lang(page, language);
      assert.ok((await start.locator(".start-component-summary").textContent()).startsWith(summary));
      await assertExampleLanguage(start, language);
    }
    await languageSelect(page).selectOption("zh-Hans");
    await lang(page, "zh-Hans");
    const starterFiles = await start.locator(".first-grid-file pre code").allTextContents();
    await page.keyboard.press("Control+k");
    const startSearch = page.locator(".site-search-dialog input");
    await startSearch.waitFor();
    await startSearch.press("Escape");
    await page.waitForFunction(() => document.activeElement.id === "site-search");
    assert.equal(await start.getByRole("link", {name: "Vue 与 React 集成", exact: true}).getAttribute("href"), base + "guide/#frameworks");
    await start.getByRole("link", {name: "配置表格", exact: true}).click();
    await page.waitForURL(base + "guide/#setup");
    await page.locator("#guide-heading-setup").waitFor();
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto(base + "guide/");
    await page.locator("#guide-heading-overview").waitFor();
    await lang(page, "zh-Hans");
    assert.deepEqual(await page.locator(".first-grid-file pre code").allTextContents(), starterFiles);
    await languageSelect(page).selectOption("ko");
    const guideTabs = page.locator('.demo-nav a');
    const guidePanel = page.locator('.guide-section:visible');
    assert.deepEqual(await guideTabs.allTextContents(), [
      "개요", "그리드 구성", "열·셀 표시", "테마", "데이터 조회", "선택·이벤트", "편집·저장·이벤트", "대용량 스크롤", "위젯", "Vue·React 연결", "문제 해결", "API 레퍼런스"
    ]);
    assert.equal(await guideTabs.first().getAttribute("aria-current"), "location");
    assert.equal(await guidePanel.locator("h2").textContent(), "개요");
    assert.match(await guidePanel.textContent(), /프레임워크에 독립적인 TypeScript 라이브러리.*JavaScript에서도 사용할 수 있습니다.*가상 스크롤.*자동화 테스트/s);
    assert.doesNotMatch(await guidePanel.textContent(), /Codex|Claude/);
    const overviewWidth = (await guidePanel.boundingBox()).width;
    const apiTab = page.locator(".demo-nav").getByRole("link", {name: "API 레퍼런스", exact: true});
    const example = guidePanel.locator(".guide-overview-example");
    await guidePanel.getByRole("heading", {name: "HGridX의 주요 구성 요소"}).waitFor();
    for (const [language, summary] of componentSummaries) {
      await languageSelect(page).selectOption(language);
      await lang(page, language);
      assert.equal(await guidePanel.getByText(summary, {exact: false}).count(), 1);
      assert.deepEqual(await guidePanel.locator(".guide-overview-parts tbody th").allTextContents(),
        ["HGridX", "HGridXStore", "HGridXWidget", "HGridXPagingWidget", "HGridXInfiniteWidget"]);
      const relationships = guidePanel.locator(".guide-component-relationships li");
      assert.match(await relationships.nth(2).textContent(), /HGridXPagingWidget/);
      assert.match(await relationships.nth(3).textContent(), /HGridXInfiniteWidget/);
    }
    await languageSelect(page).selectOption("ko");
    await lang(page, "ko");
    const htmlExample = example.locator('[data-file="index.html"]');
    const jsExample = example.locator('[data-file="src/main.js"]');
    assert.match(await jsExample.locator("pre code").textContent(), /\/\/ 앱에서 읽어 온 JSON 행/);
    const codeCopyButton = jsExample.getByRole("button", {name: "코드 복사", exact: true});
    assert.equal(await codeCopyButton.textContent(), "");
    assert.ok(await codeCopyButton.locator('svg[aria-hidden="true"]').isVisible());
    const copyIcon = await codeCopyButton.locator("path").getAttribute("d");
    await codeCopyButton.click();
    await example.locator('.site-code-status[data-state="copied"]').waitFor({state: "attached"});
    assert.equal(await codeCopyButton.getAttribute("title"), "복사했습니다");
    assert.notEqual(await codeCopyButton.locator("path").getAttribute("d"), copyIcon);
    const overviewCode = await jsExample.locator("pre code").textContent();
    if (isChromium) await page.waitForFunction(async expected => (await navigator.clipboard.readText()).replaceAll("\r\n", "\n") === expected, overviewCode);
    const overviewHtml = await htmlExample.locator("pre code").textContent();
    await htmlExample.getByRole("button", {name: "코드 복사", exact: true}).click();
    await htmlExample.locator('.site-code-status[data-state="copied"]').waitFor({state: "attached"});
    if (isChromium) await page.waitForFunction(async expected => (await navigator.clipboard.readText()).replaceAll("\r\n", "\n") === expected, overviewHtml);
    await buildTutorial(overviewHtml, overviewCode);
    const apiConsumer = await context.newPage();
    observe(apiConsumer);
    await apiConsumer.goto(origin + "/__tutorial/");
    await apiConsumer.getByRole("gridcell", {name: "Mug", exact: true}).waitFor();
    await apiConsumer.getByRole("gridcell", {name: "2", exact: true}).waitFor();
    await apiConsumer.close();
    const adjacentLinks = guidePanel.locator(".guide-page-navigation a");
    assert.deepEqual(await adjacentLinks.allTextContents(), ["그리드 구성"]);
    await adjacentLinks.first().click();
    await page.waitForURL(base + "guide/#setup");
    await page.locator("#guide-heading-setup").waitFor();
    assert.deepEqual(await adjacentLinks.allTextContents(), ["개요", "열·셀 표시"]);
    await apiTab.click();
    await page.waitForURL(base + "guide/#api");
    const apiTable = name => guidePanel.getByRole("table", {name, exact: true});
    const gridTable = apiTable("그리드 생성과 메서드");
    const mountRow = gridTable.getByRole("row").filter({has: page.getByRole("rowheader", {name: "mount", exact: true})});
    await mountRow.getByText("grid.mount(container);", {exact: true}).waitFor();
    assert.equal((await guidePanel.boundingBox()).width, overviewWidth);
    assert.deepEqual(await adjacentLinks.allTextContents(), ["문제 해결"]);
    await apiTable("HGridXColumn").getByRole("rowheader", {name: "bind", exact: true}).waitFor();
    assert.equal(await gridTable.locator(":scope > thead").getByRole("columnheader").count(), 2);
    const nestedFieldTable = gridTable.getByRole("table", {name: "HGridXMessageKey", exact: true});
    assert.equal(await nestedFieldTable.getByRole("columnheader").count(), 2);
    const headerContentEntry = gridTable.getByRole("rowheader", {name: "getHeaderContentElement", exact: true});
    await headerContentEntry.waitFor();
    const apiOwners = ["HGridX", "HGridXStore", "Widget"];
    assert.deepEqual(await guidePanel.locator(".guide-api-owner > h3").allTextContents(), apiOwners);
    assert.deepEqual(await guidePanel.locator(".guide-api-owner-branch > summary").allTextContents(), apiOwners);
    await apiTable("Grid 이벤트").getByRole("rowheader", {name: /cellClick/}).waitFor();
    await apiTable("Store 이벤트").getByRole("rowheader", {name: /beforeValueChange/}).waitFor();
    await page.goto(base + "guide/#api-events-valuechange");
    await page.locator(".guide-api-owner-branch[open]").getByRole("link", {name: "valueChange", exact: true}).waitFor();
    await page.goto(base + "guide/#api");
    await apiTable("Paging Widget").getByRole("rowheader", {name: "pageChange", exact: true}).waitFor();
    await page.locator(".site-skip-link").focus();
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => document.activeElement.id), "main");
    await page.waitForURL(base + "guide/#api");
    const gridSection = page.locator(".guide-api-section").filter({has: page.locator("#api-grid")});
    const gridGroup = gridSection.locator(":scope > details");
    await gridGroup.locator(":scope > summary").filter({hasText: "그리드 생성과 메서드 상세 보기"}).click();
    assert.equal(await gridGroup.getAttribute("open"), null);
    assert.equal(await gridSection.getByRole("heading", {name: "그리드 생성과 메서드", exact: true}).isVisible(), true);
    const apiFilter = guidePanel.getByRole("searchbox", {name: "API 이름 필터"});
    await apiFilter.fill("mount");
    await gridTable.waitFor();
    await apiFilter.fill("");
    assert.equal(await gridGroup.getAttribute("open"), null);
    await page.evaluate(() => {location.hash = "#api-grid";});
    await gridTable.waitFor();
    await apiFilter.fill("LOAD DATA");
    const loadRow = page.locator("#api-hgridxstore-loaddata");
    await loadRow.waitFor();
    assert.equal(await guidePanel.locator(".guide-api-table tbody tr:visible").count(), 1);
    assert.equal(await guidePanel.locator(".guide-api-outline").getByRole("link", {name: "loadData", exact: true}).isVisible(), true);
    assert.equal(await guidePanel.locator(".guide-api-outline").getByRole("link", {name: "appendData", exact: true}).count(), 0);
    await loadRow.getByRole("button", {name: "API 링크 복사 loadData"}).click();
    const loadLink = base + "guide/#api-hgridxstore-loaddata";
    await loadRow.getByRole("button", {name: "API 링크 복사 loadData"}).getByText("✓", {exact: true}).waitFor();
    if (isChromium) await page.waitForFunction(async url => (await navigator.clipboard.readText()) === url, loadLink);
    await apiFilter.fill("missing-api-name");
    await guidePanel.getByText("일치하는 API 이름이 없습니다.", {exact: true}).waitFor();
    assert.equal(await guidePanel.locator(".guide-api-table tbody tr:visible").count(), 0);
    await page.goto(loadLink);
    await loadRow.waitFor();
    assert.equal(await loadRow.evaluate(row => document.activeElement === row), true);
    const anchorClearance = await loadRow.evaluate(row => row.getBoundingClientRect().top - document.querySelector(".demo-nav").getBoundingClientRect().bottom);
    assert.ok(anchorClearance >= -1 && anchorClearance <= 35);
    const visibleIds = await guidePanel.locator("[id]").evaluateAll(nodes => nodes.map(node => node.id));
    assert.equal(new Set(visibleIds).size, visibleIds.length);
    const storeBranch = guidePanel.locator(".guide-api-owner-branch").filter({
      has: page.locator('summary a[href$="#api-owner-store"]')
    });
    const storeLink = storeBranch.locator(":scope > summary").getByRole("link", {name: "HGridXStore", exact: true});
    await storeLink.click();
    await page.waitForURL(base + "guide/#api-owner-store");
    await page.reload();
    await storeBranch.locator('a[href$="#api-store"]').click();
    await page.waitForURL(base + "guide/#api-store");
    const storeSection = guidePanel.locator(".guide-api-section").filter({has: page.locator("#api-store")});
    await storeSection.getByRole("table", {name: "Store 생성과 메서드", exact: true}).waitFor();
    const storeReference = storeSection.locator(".guide-api-table");
    const storeConstructor = storeReference.getByRole("row").filter({
      has: page.getByRole("rowheader", {name: "new HGridXStore", exact: true})
    });
    await storeConstructor.getByText(/JSON 행으로 Store를 만듭니다/).waitFor();
    assert.equal(await apiTab.getAttribute("aria-current"), "location");
    await languageSelect(page).selectOption("en");
    await storeReference.getByRole("columnheader", {name: "Name", exact: true}).waitFor();
    await storeConstructor.getByText(/Creates a store from JSON rows/).waitFor();
    await guidePanel.locator('.guide-page-navigation a[rel="prev"]').click();
    await page.waitForURL(base + "guide/#troubleshooting");
    await page.locator("#guide-heading-troubleshooting").waitFor();
    assert.equal(await guidePanel.locator(".guide-troubleshooting").count(), 8);
    assert.deepEqual(await adjacentLinks.allTextContents(), ["Vue and React integration", "API reference"]);
    await adjacentLinks.first().click();
    await page.locator("#guide-heading-frameworks").waitFor();
    assert.deepEqual(await guidePanel.locator(".guide-topic > h3").allTextContents(), ["Vue 3", "React"]);
    for (const [sample, extension] of [["vue-composition", "vue"], ["react", "jsx"]]) {
      const section = guidePanel.locator("#framework-" + sample);
      const files = section.locator("[data-sample-file]");
      assert.equal(await files.count(), 4);
      const code = section.locator(`[data-sample-file="HGridXComponent.${extension}"]`);
      const snippet = await code.locator("pre code").textContent();
      const app = section.locator(`[data-sample-file="App.${extension}"] pre code`);
      assert.match(await app.textContent(), /from "@hgridx\/core"/);
      assert.match(snippet, /@hgridx\/core\/style\.css/);
      assert.match(snippet, /Mountable/);
      const paging = await section.locator(`[data-sample-file="AppPaging.${extension}"] pre code`).textContent();
      assert.match(paging, /new HGridXPagingWidget/);
      assert.match(paging, /widget\.grid\.on\("cellClick"/);
      assert.match(paging, /widget\.on\("pageChange"/);
      assert.equal(await code.getByRole("button", {name: "Copy code", exact: true}).isVisible(), true);
    }
    assert.equal(await guidePanel.getByRole("grid").count(), 0);
    await assertExampleLanguage(guidePanel, "en");
    await languageSelect(page).selectOption("ja");
    await lang(page, "ja");
    await assertExampleLanguage(guidePanel, "ja");
    await languageSelect(page).selectOption("en");
    await guideTabs.first().click();
    await guidePanel.getByRole("heading", {name: "HGridX essentials"}).waitFor();
    assert.match(await jsExample.locator("pre code").textContent(), /\/\/ Put the rows loaded by the application/);
    await languageSelect(page).selectOption("ko");
    await guidePanel.locator('.guide-page-navigation a[rel="next"]').click();
    await page.waitForURL(base + "guide/#setup");
    await page.locator("#guide-heading-setup").waitFor();
    assert.equal(await guidePanel.locator("h2").textContent(), "그리드 구성");
    const steps = guidePanel.locator(".guide-setup-step");
    const createPreview = steps.nth(1).locator(".guide-setup-preview");
    const setupPreview = createPreview.locator(".guide-setup-host");
    assert.equal(await createPreview.getAttribute("open"), "");
    assert.match(await steps.nth(1).locator(":scope > .guide-topic-copy").textContent(), /rowHeight와 headerHeight는 픽셀 단위/);
    assert.equal(await steps.nth(1).locator(".guide-topic-sentence").count(), 3);
    assert.match(await steps.first().locator("pre").textContent(), /height: 320px/);
    const createSource = steps.nth(1).locator(":scope > .guide-preview-source--example");
    const createCode = createSource.locator("pre");
    assert.equal(await createCode.isVisible(), true);
    assert.match(await createCode.textContent(), /grid\.mount\(host\)/);
    await assertExampleLanguage(guidePanel, "ko");
    assert.match(await createCode.textContent(), /\{bind: "orderId", text: "Order no\.", width: 140\}/);
    assert.match(await createCode.textContent(), /theme: \{preset: "blue"/);
    assert.doesNotMatch(await createCode.textContent(), /\{"(?:bind|preset)"/);
    assert.deepEqual(await guidePanel.locator(".guide-callout--warning strong").allTextContents(), ["주의", "주의"]);
    assert.match(await steps.first().locator(".guide-callout").textContent(), /height: 100%/);
    await setupPreview.getByRole("gridcell", {name: "Travel mug"}).waitFor();
    await createSource.getByText("예제 코드 닫기", {exact: true}).click();
    assert.equal(await createCode.isVisible(), false);
    assert.equal(await setupPreview.isVisible(), true);
    await createSource.getByText("예제 코드 보기", {exact: true}).click();
    await createCode.waitFor();
    assert.equal(await setupPreview.evaluate(host => host.offsetHeight), 136);
    const createCodeBox = await createCode.boundingBox();
    assert.ok((await setupPreview.boundingBox()).y > createCodeBox.y + createCodeBox.height);
    const sampleCell = setupPreview.getByRole("gridcell", {name: "Travel mug"});
    const sampleHeight = (await sampleCell.boundingBox()).height;
    await createPreview.getByRole("button", {name: "행·헤더 높이 키우기"}).click();
    assert.ok((await sampleCell.boundingBox()).height > sampleHeight);
    await createPreview.getByRole("button", {name: "기존 높이로 복원"}).click();
    assert.equal((await sampleCell.boundingBox()).height, sampleHeight);

    assert.match(await steps.nth(2).locator(":scope > .guide-preview-source--example pre").textContent(), /grid\.setTheme/);
    assert.equal(await steps.nth(2).getByRole("link", {name: "테마 가이드"}).getAttribute("href"), base + "guide/#theme");
    await page.goto(base + "guide/#theme");
    const themePreview = guidePanel.locator("#theme-presets .theme-guide-preview");
    const gridRoot = themePreview.getByRole("grid");
    await gridRoot.waitFor();
    assert.equal(await themePreview.locator(".theme-guide-host").evaluate(node => getComputedStyle(node).borderRadius), "0px");
    const themeExample = guidePanel.locator("#theme-presets > .guide-preview-source--example");
    const themeSource = themePreview.locator(".guide-preview-source:not(.guide-preview-source--example)");
    const themeCode = themeSource.locator("pre code").first();
    assert.equal(await themeCode.isVisible(), false);
    assert.ok((await themeExample.boundingBox()).y < (await gridRoot.boundingBox()).y);
    assert.ok((await gridRoot.boundingBox()).y < (await themeSource.boundingBox()).y);
    const themeTab = guideTabs.filter({hasText: /^테마$/});
    assert.equal(await themeTab.getAttribute("aria-current"), "location");
    assert.equal(await guidePanel.locator(".guide-topic > h3").count(), 10);
    await gridRoot.evaluate(grid => {grid.dataset.previewInstance = "mounted";});
    const headerColor = (preview = themePreview) => preview.getByRole("columnheader").first().evaluate(async cell => {
      getComputedStyle(cell).backgroundColor;
      await Promise.allSettled(cell.getAnimations().map(animation => animation.finished));
      return getComputedStyle(cell).backgroundColor;
    });
    const blueHeader = await headerColor();

    await themePreview.getByRole("button", {name: "teal #0F766E"}).click();
    assert.notEqual(await headerColor(), blueHeader);
    await themeSource.locator("summary").click();
    assert.match(await themeCode.textContent(), /setTheme\(\{preset: "teal"\}\)/);
    assert.equal(await gridRoot.getAttribute("data-preview-instance"), "mounted");
    assert.equal(await themePreview.getByRole("textbox", {name: "기본색 (HEX)"}).count(), 0);
    const colorPreview = guidePanel.locator("#theme-primary-color .theme-guide-preview");
    const colorSource = colorPreview.locator(".guide-preview-source:not(.guide-preview-source--example)");
    const colorCode = colorSource.locator("pre code").first();
    await colorSource.locator("summary").click();
    const hex = colorPreview.getByRole("textbox", {name: "기본색 (HEX)"});
    await hex.fill("#a32");
    assert.match(await colorCode.textContent(), /setTheme\(\{primaryColor: "#AA3322"\}\)/);
    assert.match(await themeCode.textContent(), /setTheme\(\{preset: "teal"\}\)/);
    await colorSource.getByRole("button", {name: "코드 복사"}).first().click();
    await colorSource.locator('.site-code-status[data-state="copied"]').waitFor({state: "attached"});
    if (isChromium) await page.waitForFunction(async () => (await navigator.clipboard.readText()).includes('primaryColor: "#AA3322"'));
    const customHeader = await headerColor(colorPreview);
    await hex.fill("#zz");
    await colorPreview.getByRole("status").filter({hasText: "#RRGGBB"}).waitFor();
    assert.equal(await hex.getAttribute("aria-invalid"), "true");
    assert.equal(await headerColor(colorPreview), customHeader);
    assert.match(await colorCode.textContent(), /primaryColor: "#AA3322"/);
    await guideTabs.filter({hasText: /^열·셀 표시$/}).click();
    await page.waitForFunction(() => document.querySelectorAll("#theme .hgx").length === 0);
    await themeTab.click();
    await gridRoot.waitFor();
    assert.equal(await gridRoot.getAttribute("data-preview-instance"), null);
    assert.equal(await page.locator("#theme .hgx").count(), 9);
    for (const [language, name] of [["en", "Theme"], ["zh-Hans", "主题"], ["ja", "テーマ"], ["ko", "테마"]]) {
      await languageSelect(page).selectOption(language);
      await lang(page, language);
      assert.equal(await page.locator("#guide-heading-theme").textContent(), name);
      await assertExampleLanguage(guidePanel, language);
    }
    await page.setViewportSize({width: 390, height: 844});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.setViewportSize({width: 1440, height: 900});
    for (const [query, target] of [["setTheme", "example-theme"], ["preset", "theme-presets"]]) {
      await page.locator("#site-search").click();
      await page.locator(".site-search-input").fill(query);
      await page.locator(`.site-search-results a[href$="#${target}"]`).waitFor();
      await page.locator(".site-search-input").press("Escape");
    }
    await guideTabs.filter({hasText: /^열·셀 표시$/}).click();
    const computedPreview = guidePanel.locator("#example-columns .guide-setup-preview");
    const actionBar = computedPreview.locator(".guide-preview-controls");
    const showTotal = actionBar.getByRole("button", {name: "수량 × 단가 표시", exact: true});
    const restoreColumns = actionBar.getByRole("button", {name: "기존 열 구성 복원", exact: true});
    const actionLabel = await actionBar.getByText("동작 :", {exact: true}).boundingBox();
    const mainAction = await showTotal.boundingBox();
    const resetAction = await restoreColumns.boundingBox();
    const bar = await actionBar.boundingBox();
    const grid = await computedPreview.getByRole("grid").boundingBox();
    assert.ok(actionLabel.x + actionLabel.width < mainAction.x);
    assert.ok(mainAction.x + mainAction.width < resetAction.x);
    assert.ok(bar.x + bar.width - (resetAction.x + resetAction.width) < 12);
    assert.ok(mainAction.height <= 30 && bar.y + bar.height < grid.y);
    await page.setViewportSize({width: 390, height: 844});
    assert.ok(await actionBar.evaluate(node => node.scrollWidth === node.clientWidth));
    await page.setViewportSize({width: 1440, height: 900});
    const columnsViewport = computedPreview.locator(".hgx__viewport");
    assert.ok(await columnsViewport.evaluate(node => node.scrollWidth > node.clientWidth));
    const orderHeader = computedPreview.locator('.hgx__header-cell[data-column-start="0"]').last();
    const orderCell = computedPreview.locator('.hgx__data-row .hgx__cell[data-column-index="0"]').first();
    const deliveryNote = computedPreview.locator('.hgx__data-row .hgx__cell[data-column-index="9"]').first();
    const headerBefore = await orderHeader.boundingBox();
    const orderBefore = await orderCell.boundingBox();
    const noteBefore = await deliveryNote.boundingBox();
    await actionBar.getByRole("button", {name: "주문 번호 고정 후 오른쪽으로 이동", exact: true}).click();
    assert.ok(await columnsViewport.evaluate(node => node.scrollLeft > 0));
    assert.ok(Math.abs((await orderHeader.boundingBox()).x - headerBefore.x) <= 1);
    assert.ok(Math.abs((await orderCell.boundingBox()).x - orderBefore.x) <= 1);
    assert.ok((await deliveryNote.boundingBox()).x < noteBefore.x);
    await restoreColumns.click();
    assert.equal(await columnsViewport.evaluate(node => node.scrollLeft), 0);
    await showTotal.click();
    const totals = computedPreview.locator('.hgx__data-row .hgx__cell[data-column-index="3"]');
    const visibleTotals = await totals.allTextContents();
    assert.ok(new Set(visibleTotals).size > 1);
    await computedPreview.locator('.hgx__header-option[data-column-index="3"]').click();
    await computedPreview.locator('.hgx__option-menu [data-action="filter"]').click();
    const firstValue = computedPreview.locator(".hgx__filter-popup-list label").first();
    const selectedTotal = Number(await firstValue.textContent()).toFixed(2);
    const matching = visibleTotals.filter(label => Number(label.replaceAll(",", "")).toFixed(2) === selectedTotal);
    assert.ok(matching.length > 0 && matching.length < visibleTotals.length);
    await computedPreview.getByRole("button", {name: "전체 선택 해제", exact: true}).click();
    await firstValue.locator("input").check();
    await computedPreview.locator(".hgx__filter-popup-apply").click();
    await page.waitForFunction(count => document.querySelectorAll('#example-columns .hgx__data-row').length === count, matching.length);
    assert.deepEqual(await totals.allTextContents(), matching);

    const checkboxPreview = guidePanel.locator("#example-headercheckbox .guide-setup-preview");
    const checkboxTopic = guidePanel.locator("#example-headercheckbox");
    assert.equal(await checkboxTopic.locator(".guide-topic-copy .guide-topic-term").getByText("headerRender", {exact: true}).count(), 1);
    const checkboxExplanation = checkboxTopic.locator(".guide-topic-copy").last();
    const explanationLines = checkboxExplanation.locator(".guide-topic-sentence");
    assert.equal(await explanationLines.count(), 2);
    assert.ok((await explanationLines.last().boundingBox()).y > (await explanationLines.first().boundingBox()).y);
    assert.ok((await checkboxExplanation.boundingBox()).width >= (await checkboxPreview.boundingBox()).width);
    assert.equal(await checkboxPreview.locator(".guide-setup-host").evaluate(node => getComputedStyle(node).borderRadius), "0px");
    const headerCheckbox = checkboxPreview.getByRole("checkbox", {name: "예제 행 모두 선택", exact: true});
    const bodyCheckboxes = checkboxPreview.locator('.hgx__data-row input[type="checkbox"]');
    await headerCheckbox.check();
    const checkboxActions = checkboxPreview.locator(".guide-preview-controls");
    for (const [locale, label, button] of [
      ["en", "Actions:", "Resize the checkbox column"],
      ["zh-Hans", "操作：", "调整复选框列宽"],
      ["ja", "操作：", "チェックボックス列の幅を変更"],
      ["ko", "동작 :", "체크박스 열 너비 바꾸기"]
    ]) {
      await languageSelect(page).selectOption(locale);
      assert.equal(await checkboxActions.locator(".guide-preview-controls-label").textContent(), label);
      assert.equal(await checkboxActions.getByRole("button", {name: button, exact: true}).count(), 1);
    }
    assert.equal(await headerCheckbox.isChecked(), true);
    const sourceToggle = checkboxTopic.getByText("예제 코드 보기", {exact: true});
    const checkboxSource = sourceToggle.locator("..");
    const buttonSourceToggle = checkboxPreview.getByText("동작 코드 보기", {exact: true});
    const buttonSource = buttonSourceToggle.locator("..");
    const checkboxGridBox = await checkboxPreview.getByRole("grid").boundingBox();
    const exampleToggleBox = await sourceToggle.boundingBox();
    const interactionToggleBox = await buttonSourceToggle.boundingBox();
    assert.ok(exampleToggleBox.y + exampleToggleBox.height < checkboxGridBox.y);
    assert.ok(interactionToggleBox.y > checkboxGridBox.y + checkboxGridBox.height);
    assert.ok(Math.abs((await checkboxSource.boundingBox()).x - (await checkboxPreview.boundingBox()).x) < 2);
    assert.ok(Math.abs(interactionToggleBox.x + interactionToggleBox.width - (checkboxGridBox.x + checkboxGridBox.width)) < 2);
    assert.equal(await checkboxSource.locator("pre").first().isVisible(), false);
    assert.equal(await buttonSource.locator("pre").isVisible(), false);
    await sourceToggle.click();
    await checkboxSource.locator("pre").waitFor();
    assert.equal(await buttonSource.locator("pre").isVisible(), false);
    await sourceToggle.click();
    await buttonSourceToggle.click();
    const resizeCode = await buttonSource.locator("pre code").textContent();
    assert.match(resizeCode, /\/\/ 체크박스 열 너비 바꾸기/);
    assert.match(resizeCode, /grid\.setColumnWidth/);
    assert.doesNotMatch(resizeCode, /action\(|getHeaderContentElement/);
    assert.equal(await checkboxSource.locator("pre").isVisible(), false);
    await buttonSourceToggle.click();
    assert.equal(await buttonSource.locator("pre").isVisible(), false);
    assert.equal(await headerCheckbox.isChecked(), true);
    await bodyCheckboxes.first().locator("..").locator("input:checked").waitFor();
    assert.deepEqual(await bodyCheckboxes.evaluateAll(inputs => inputs.map(input => input.checked)), Array(5).fill(true));
    await checkboxPreview.getByRole("button", {name: "체크박스 열 너비 바꾸기", exact: true}).click();
    assert.equal(await headerCheckbox.isChecked(), true);
    await headerCheckbox.uncheck();
    await bodyCheckboxes.first().locator("..").locator("input:not(:checked)").waitFor();
    assert.deepEqual(await bodyCheckboxes.evaluateAll(inputs => inputs.map(input => input.checked)), Array(5).fill(false));

    await page.getByRole("link", {name: "편집·저장·이벤트", exact: true}).click();
    await page.waitForURL(base + "guide/#editing");
    await checkboxPreview.getByRole("grid", {includeHidden: true}).waitFor({state: "detached"});
    await page.locator("#guide-heading-editing").waitFor();
    assert.equal(await guidePanel.locator("h2").textContent(), "편집·저장·이벤트");
    await page.reload();
    await page.locator("#guide-heading-editing").waitFor();
    await page.goto(base + "guide/#selection");
    await page.locator("#guide-heading-events").waitFor();
    await page.goto(base + "guide/#filter");
    await page.locator("#guide-heading-data").waitFor();
    const outline = guidePanel.locator(".guide-topic-outline");
    const topicLinks = outline.getByRole("link");
    assert.deepEqual(await topicLinks.allTextContents(),
      await guidePanel.locator(".guide-body > .guide-topic > h3").allTextContents());
    assert.equal(await outline.locator("summary").isVisible(), false);
    assert.ok(await guidePanel.locator(".guide-aside").evaluate(aside => getComputedStyle(aside).position === "sticky" &&
      aside.getBoundingClientRect().left > aside.parentElement.querySelector(".guide-body").getBoundingClientRect().right));
    await page.locator("#example-change").evaluate(section => section.scrollIntoView());
    await outline.locator('a[aria-current="location"][href="#example-change"]').waitFor();
    await topicLinks.filter({hasText: "표시 행과 원본 값 조회"}).click();
    await page.waitForURL(base + "guide/#example-read");
    assert.deepEqual(await guidePanel.locator(".guide-callout--tip strong").allTextContents(), ["팁", "팁"]);
    assert.equal(await page.locator("#example-read .guide-callout--warning").count(), 2);
    assert.doesNotMatch(await page.locator("#example-change > p").allTextContents().then(parts => parts.join(" ")), /getSourceIndex/);
    const covered = await guidePanel.locator("pre:has(code)").evaluateAll(blocks => blocks.every(pre =>
      pre.parentElement.querySelectorAll(".site-code-copy").length === 1));
    assert.equal(covered, true);
    await page.setViewportSize({width: 1199, height: 900});
    await guidePanel.locator(".guide-topic-outline:not([open]) > summary").waitFor();
    await outline.locator("summary").click();
    assert.equal(await topicLinks.first().isVisible(), true);
    await page.setViewportSize({width: 1440, height: 900});
    for (const id of ["setup", "columns", "data", "events", "editing", "large-data", "widgets", "frameworks", "troubleshooting"]) {
      await page.goto(base + "guide/#" + id);
      const summaryLinks = page.locator("#" + id + " .guide-topic-outline").getByRole("link");
      await summaryLinks.first().waitFor();
      assert.deepEqual(await summaryLinks.allTextContents(), await guidePanel.locator(".guide-body > section[id] > h3").allTextContents(), id);
    }
    await page.goto(base + "guide/#widgets");
    const widgetPreview = guidePanel.locator("#example-widget .guide-setup-preview");
    const selectQuantity = widgetPreview.getByRole("button", {name: "수량 집계 보기", exact: true});
    await widgetPreview.getByRole("button", {name: "상단 슬롯 추가", exact: true}).click();
    await widgetPreview.getByRole("button", {name: "상단 슬롯 삭제", exact: true}).waitFor();
    await selectQuantity.click();
    const selectedQuantity = widgetPreview.locator(".hgx__cell--selected");
    await selectedQuantity.nth(2).waitFor();
    assert.deepEqual(await selectedQuantity.evaluateAll(cells => cells.map(cell =>
      Number(cell.closest(".hgx__data-row")?.dataset.rowIndex))), [0, 1, 2]);
    assert.equal(await selectedQuantity.evaluateAll(cells => new Set(cells.map(cell => cell.dataset.columnIndex)).size), 1);
    await page.goto(base + "guide/#data");
    await page.locator("#guide-heading-data").waitFor();

    const localized = [
      ["en", "On this page", "Caution", "Troubleshooting", "Search a topic or API", "No results found."],
      ["zh-Hans", "本页内容", "注意", "问题排查", "搜索主题或 API", "没有搜索结果。"],
      ["ja", "このページの内容", "注意", "トラブルシューティング", "トピックまたは API を検索", "検索結果がありません。"],
      ["ko", "이 페이지의 주제", "주의", "문제 해결", "주제 또는 API 검색", "검색 결과가 없습니다."]
    ];
    await page.setViewportSize({width: 1280, height: 900});
    for (const [locale, tocTitle, caution, troubleshootingTitle, placeholder, noMatches] of localized) {
      await languageSelect(page).selectOption(locale);
      const menu = await guideTabs.evaluateAll(links => links.map(link => ({top: link.offsetTop, right: link.getBoundingClientRect().right})));
      assert.equal(menu.length, 12);
      assert.equal(new Set(menu.map(link => link.top)).size, 1, `Guide menu wraps in ${locale}`);
      assert.ok(menu.every(link => link.right <= 1280), `Guide menu overflows in ${locale}`);
      assert.equal(await outline.locator(".guide-outline-title").textContent(), tocTitle);
      assert.equal(await page.locator("#example-read .guide-callout strong").first().textContent(), caution);
      assert.equal(await page.locator("#guide-heading-troubleshooting").textContent(), troubleshootingTitle);
      await page.locator("#site-search").click();
      const searchInput = page.getByRole("combobox", {name: placeholder});
      await searchInput.fill("zzzz-no-match");
      await page.getByText(noMatches, {exact: true}).waitFor();
      await searchInput.press("Escape");
      await page.waitForFunction(() => document.activeElement.id === "site-search");
    }
    await page.setViewportSize({width: 1440, height: 900});
    await page.keyboard.press("Control+k");
    const searchInput = page.getByRole("combobox", {name: "주제 또는 API 검색"});
    await searchInput.fill("실제 높이");
    await page.getByRole("option").filter({hasText: "컨테이너 준비"}).first().waitFor();
    await searchInput.fill("컨테이너 높이가 없거나");
    const heightResult = page.locator('.site-search-results a[href$="#troubleshoot-height"]');
    await heightResult.waitFor();
    assert.equal(await heightResult.locator("small").textContent(), "문제 해결");
    await searchInput.fill("정렬");
    const sortResults = page.locator(".site-search-results [role=option]");
    assert.ok(await sortResults.count() > 0);
    assert.equal(await page.locator('.site-search-results a[href$="#overview"]').count(), 0);
    await searchInput.press("Escape");
    await page.goto(base);
    await page.keyboard.press("/");
    await searchInput.fill("LoAd DaTa");
    const searchResults = page.locator(".site-search-results").getByRole("option");
    assert.equal(await searchResults.first().locator("strong").textContent(), "loadData");
    const firstResult = await searchInput.getAttribute("aria-activedescendant");
    await searchInput.press("ArrowDown");
    assert.notEqual(await searchInput.getAttribute("aria-activedescendant"), firstResult);
    await searchInput.press("ArrowUp");
    await searchInput.press("Enter");
    await page.waitForURL(loadLink);
    await page.locator("#api-hgridxstore-loaddata").waitFor();
    const storeGroup = page.locator(".guide-api-section").filter({has: page.locator("#api-store")}).locator(":scope > details");
    await storeGroup.locator(":scope > summary").click();
    assert.equal(await storeGroup.getAttribute("open"), null);
    await page.keyboard.press("Control+k");
    await searchInput.fill("loadData");
    await page.locator('.site-search-results a[href$="#api-hgridxstore-loaddata"]').click();
    await page.locator("#api-hgridxstore-loaddata").waitFor();
    assert.ok(await storeGroup.getAttribute("open") !== null);
    await page.keyboard.press("Control+k");
    await searchInput.fill("off");
    await page.locator('.site-search-results a[href$="#api-hgridxstore-off"]').click();
    await page.locator("#api-hgridxstore-off").waitFor();
    assert.equal(await page.locator("#api-hgridxstore-subscribe, #api-events-hgridxstorechangeevent").count(), 0);
    for (const id of ["api-widgets", "api-widget-options", "api-paging-widget", "api-infinite-widget"]) {
      await page.evaluate(hash => {location.hash = hash;}, id);
      const heading = page.locator("#" + id);
      await heading.waitFor();
      const section = heading.locator("..");
      assert.equal(await section.locator(":scope > details").getAttribute("open"), "");
      assert.equal(await section.locator(".guide-api-table").isVisible(), true);
    }
    for (const [query, hash] of [
      ["filterButton", "api-widget-options-filterbutton"], ["csvFilename", "api-widget-options-csvfilename"],
      ["pageSize", "api-paging-widget-pagesize"], ["loadMore", "api-infinite-widget-loadmore"],
      ["visibleStartRow", "api-hgridx-hgridxviewportinfo"], ["addedData", "api-hgridxstore-hgridxstoreupdateddata"],
      ["header-background-color", "api-hgridxthemeoptions-hgridxthemecolors"]
    ]) {
      await page.locator("#site-search").click();
      await searchInput.fill(query);
      await page.locator(`.site-search-results a[href$="#${hash}"]`).click();
      await page.locator("#" + hash).waitFor();
    }
    for (const [locale, title, phrase] of [
      ["en", "Paging Widget", "positive safe integer"],
      ["ko", "Paging Widget", "양의 안전한 정수"],
      ["zh-Hans", "分页组件", "正安全整数"],
      ["ja", "ページングウィジェット", "正の安全な整数"]
    ]) {
      await languageSelect(page).selectOption(locale);
      await page.evaluate(() => {location.hash = "api-paging-widget-pagesize";});
      await page.locator("#api-paging-widget-pagesize").getByText(phrase, {exact: false}).waitFor();
      assert.equal(await page.locator("#api-paging-widget").textContent(), title);
    }
    await languageSelect(page).selectOption("ko");
    await page.setViewportSize({width: 390, height: 844});
    for (const id of [
      "api-widgets", "api-widget-options", "api-paging-widget", "api-infinite-widget",
      "api-hgridxstore-hgridxstorerowtype", "api-hgridxthemeoptions-hgridxthemecolors", "api-hgridx-hgridxmessagekey"
    ]) {
      await page.evaluate(hash => {location.hash = hash;}, id);
      await page.locator("#" + id).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, id);
    }
    assert.equal(await page.locator("#api-hgridx-hgridxmessagekey .guide-api-fields tbody tr").count() >= 90, true);
    await page.setViewportSize({width: 1360, height: 920});
    await guideTabs.first().click();
    await page.waitForURL(base + "guide/#overview");
    await page.locator("#guide-heading-overview").waitFor();
    await languageSelect(page).selectOption("en");
    await exerciseLarge(page, base);

    for (const [locale, expected, firstLine, contactLabel] of [
      ["en-US", "en", "As much as memory allows,", "Contact"],
      ["ko-KR", "ko", "메모리가 허락하는 만큼,", "문의"],
      ["zh-CN", "zh-Hans", "内存允许多少，", "联系我们"],
      ["ja-JP", "ja", "メモリが許すかぎり、", "お問い合わせ"],
      ["fr-FR", "en", "As much as memory allows,", "Contact"]
    ]) {
      const auto = await browser.newContext({locale});
      const example = await auto.newPage();
      observe(example);
      await example.goto(base);
      await lang(example, expected);
      assert.equal(await languageSelect(example).inputValue(), expected);
      assert.equal(await example.locator(".site-footer__contact-label").textContent(), contactLabel);
      const headline = example.locator(".hero h1");
      const lines = (await headline.textContent()).split("\n");
      assert.equal(lines.length, 2);
      assert.equal(lines[0], firstLine);
      assert.ok(lines[1].includes("HGridX"));
      assert.equal(await headline.evaluate(node => getComputedStyle(node).whiteSpace), "pre-line");
      await auto.close();
    }
    const ordered = await browser.newContext({locale: "fr-FR"});
    await ordered.addInitScript(() => Object.defineProperty(navigator, "languages", {value: ["fr-FR", "ja-JP", "ko-KR"]}));
    const preferred = await ordered.newPage();
    observe(preferred);
    await preferred.goto(base + "guide/");
    await lang(preferred, "ja");
    await preferred.locator("#guide-heading-overview").waitFor();
    await ordered.close();
    const mobile = await browser.newContext({
      locale: "ko-KR", viewport: {width: 390, height: 844}, hasTouch: true,
      ...(engine === "firefox" ? {} : {isMobile: true})
    });
    await mobile.addInitScript(() => Object.defineProperty(navigator, "languages", {value: []}));
    const compact = await mobile.newPage();
    observe(compact);
    await compact.goto(base);
    await lang(compact, "ko");
    await compact.locator(".showcase__grid").waitFor();
    assert.ok(await compact.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await compact.getByRole("link", {name: "기업용으로 확장하기"}).click();
    await compact.waitForURL(base + "enterprise/");
    await compact.getByRole("heading", {name: "HGridX Enterprise"}).waitFor();
    await compact.getByRole("heading", {name: "메모리 효율을 높이는 대용량 데이터 형식"}).waitFor();
    const enterpriseEmail = compact.locator(".enterprise-contact a");
    assert.match(await enterpriseEmail.textContent(), /^hgridx@/);
    assert.equal(await enterpriseEmail.getAttribute("href"), "mailto:" + await enterpriseEmail.textContent());
    assert.ok(await compact.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await compact.goto(base + "tour/");
    await compact.locator(".home-preview__active-title").waitFor();
    assert.ok(await compact.locator(".home-preview__grid .hgx__header-cell").first()
      .evaluate(cell => cell.getBoundingClientRect().bottom <= innerHeight));
    assert.ok(await compact.locator(".home-preview__steps").evaluate(menu => {
      const visible = [...menu.querySelectorAll("button")].filter(button => button.getClientRects().length);
      const middle = button => {const box = button.getBoundingClientRect(); return box.top + box.height / 2;};
      return menu.scrollWidth > menu.clientWidth && visible.every(button => Math.abs(middle(button) - middle(visible[0])) <= 1);
    }));
    await compact.locator("#home-preview-step-1").press("Enter");
    assert.equal(await compact.locator("#home-preview-step-1").getAttribute("aria-pressed"), "true");
    await compact.locator(".site-bar nav").getByRole("link", {name: "API", exact: true}).click();
    await compact.waitForURL(base + "guide/#api");
    assert.ok(await compact.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await compact.locator("#guide-heading-api").waitFor();
    const oneRow = nav => nav.evaluate(node => new Set([...node.querySelectorAll("a")].map(a => a.offsetTop)).size === 1);
    assert.ok(await oneRow(compact.locator(".demo-nav")));
    assert.ok(await compact.locator(".demo-nav").evaluate(nav => {
      const active = nav.querySelector("[aria-current]");
      return nav.scrollWidth > nav.clientWidth && active.getBoundingClientRect().right <= nav.getBoundingClientRect().right + 1;
    }));
    const mobileReference = compact.locator('table[aria-labelledby="api-grid"]');
    await mobileReference.getByRole("rowheader", {name: "new HGridX", exact: true}).waitFor();
    const apiContainers = compact.locator(".guide-api-table-container");
    assert.equal(await apiContainers.count(), 13);
    for (const [locale, nameHeader, toggle] of [["en", "Name", "Grid creation and methods details"], ["zh-Hans", "名称", "表格创建与方法 详情"],
      ["ja", "名前", "グリッドの作成とメソッド の詳細"], ["ko", "이름", "그리드 생성과 메서드 상세 보기"]]) {
      await languageSelect(compact).selectOption(locale);
      await mobileReference.getByRole("columnheader", {name: nameHeader, exact: true}).waitFor({state: "attached"});
      await compact.getByText(toggle, {exact: true}).waitFor();
      const sections = await apiContainers.evaluateAll(containers => containers.map(container => {
        const heading = container.closest(".guide-api-section").querySelector("h4");
        const [name, details] = container.querySelector("tbody tr").cells;
        const nameBounds = name.getBoundingClientRect();
        const detailsBounds = details.getBoundingClientRect();
        return {id: heading.id, fits: container.clientWidth > 0 && container.scrollWidth <= container.clientWidth,
          stacked: nameBounds.height > 0 && detailsBounds.height > 0 && detailsBounds.top >= nameBounds.bottom - 1};
      }));
      assert.deepEqual(sections.filter(section => !section.fits || !section.stacked), [], `API section layout in ${locale}`);
      const clipped = await compact.evaluate(() => {
        return [...document.querySelectorAll(".guide-api-table tbody :is(th, td)")]
          .filter(cell => cell.scrollHeight > cell.clientHeight || cell.scrollWidth > cell.clientWidth)
          .map(cell => cell.textContent);
      });
      assert.deepEqual(clipped, [], `clipped API reference cells in ${locale}`);
    }
    assert.ok(await compact.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await compact.locator(".demo-nav").getByRole("link", {name: "그리드 구성", exact: true}).click();
    const compactOutline = compact.locator("#setup .guide-topic-outline");
    assert.equal(await compactOutline.getAttribute("open"), null);
    await compactOutline.locator("summary").click();
    assert.equal(await compactOutline.getByRole("link").count(), 8);
    await compactOutline.locator("summary").click();
    const mobileSetup = compact.locator(".guide-setup-step").nth(1);
    const mobileSource = mobileSetup.locator(":scope > .guide-preview-source--example pre");
    assert.ok(await mobileSource.evaluate(pre =>
      getComputedStyle(pre).whiteSpace === "pre" && pre.scrollWidth > pre.clientWidth));
    const mobileHost = mobileSetup.locator(".guide-setup-host");
    await mobileHost.waitFor();
    const mobileCode = await mobileSource.boundingBox();
    const mobilePreview = await mobileHost.boundingBox();
    assert.ok(mobilePreview.y > mobileCode.y + mobileCode.height);
    assert.ok(await compact.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await compact.goto(base + "tour/");
    await compact.locator("#home-preview-step-1").click();
    assert.equal(await compact.locator("#home-preview-step-1").getAttribute("aria-pressed"), "true");
    assert.equal(await compact.locator(".home-preview__active-title").textContent(), "데이터 로드");
    assert.equal(await compact.locator(".home-preview--scroll").count(), 0);
    await compact.locator("#home-preview-group-4").click();
    await compact.locator("#home-preview-next").click();
    assert.equal(await compact.locator(".home-preview__grid .hgx-widget__filter").getAttribute("aria-expanded"), "true");
    await compact.locator("#home-preview-previous").click();
    assert.equal(await compact.locator(".home-preview__grid .hgx-widget__filter").getAttribute("aria-expanded"), "false");
    assert.ok(await compact.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await compact.locator(".site-bar nav").getByRole("link", {name: "데모 체험", exact: true}).click();
    await compact.waitForURL(base + "demo/");
    await waitGrid(compact);
    assert.ok(await oneRow(compact.locator(".demo-nav")));
    assert.ok(await compact.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await mobile.close();

    await verifyShowcase(browser, base);
    await page.goto(base + "tour/");
    await lang(page, "en");
    const previewGrid = page.locator(".home-preview__grid");
    await previewGrid.getByText("No data available", {exact: true}).waitFor();
    const previewPanel = page.locator(".home-preview__panel");
    const tallHeight = await previewGrid.evaluate(grid => grid.offsetHeight);
    const tourFooter = page.locator("footer.site-footer");
    const footerHeight = await tourFooter.evaluate(footer => {
      const {top, bottom, height} = footer.getBoundingClientRect();
      return {top, bottom, height, viewportHeight: innerHeight};
    });
    assert.ok(footerHeight.top >= 0 && footerHeight.bottom <= footerHeight.viewportHeight + 1);
    const viewportGap = await previewPanel.evaluate(panel => innerHeight - panel.offsetHeight);
    assert.ok(viewportGap >= footerHeight.height && viewportGap <= footerHeight.height + 40);
    await page.setViewportSize({width: 1360, height: 540});
    await page.locator(".home-preview--scroll").waitFor({state: "detached"});
    const shortHeight = await previewGrid.evaluate(grid => grid.offsetHeight);
    assert.ok(shortHeight >= 384 && tallHeight > shortHeight);
    await page.setViewportSize({width: 1360, height: 920});
    await page.locator(".home-preview--scroll").waitFor();
    assert.equal(await previewGrid.evaluate(grid => getComputedStyle(grid).borderRadius), "0px");
    assert.equal(await page.locator(".home-preview__panel").evaluate(panel => panel.getBoundingClientRect().width),
      await page.locator(".home-preview").evaluate(scene => scene.getBoundingClientRect().width));
    await page.waitForFunction(() => {
      const viewport = document.querySelector(".home-preview .hgx__viewport");
      return viewport.scrollWidth > viewport.clientWidth;
    });
    const step = index => page.locator("#home-preview-step-" + index);
    const group = index => page.locator("#home-preview-group-" + index);
    const previewTotal = previewGrid.locator(".hgx-widget__summary-total strong");
    const previewHeader = index => previewGrid.locator(`.hgx__header-cell[data-column-start="${index}"]`);
    const headerX = async index => (await previewHeader(index).boundingBox()).x;
    const orderNumberX = await headerX(0);
    const orderedX = await headerX(1);
    const shipmentX = await headerX(2);
    assert.equal(await group(0).getAttribute("aria-expanded"), "true");
    assert.deepEqual(await page.locator(".home-preview__group-button").allTextContents(), [
      "Load data", "Customize the look", "Work with columns", "Format cells",
      "Explore data", "Edit data", "Use the data"
    ]);
    assert.equal(await step(2).isVisible(), false);
    assert.equal(await page.getByRole("button", {name: "Scroll through 10,000 rows", exact: true}).count(), 0);
    await page.locator(".home-preview").evaluate(scene => {
      const panel = scene.querySelector(".home-preview__panel");
      const top = parseFloat(getComputedStyle(panel).top);
      const distance = (scene.offsetHeight - Math.max(panel.offsetHeight, innerHeight - top)) / (Number(scene.dataset.scrollStops) - 1);
      window.scrollTo(0, scrollY + scene.getBoundingClientRect().top - top + distance);
    });
    await page.waitForFunction(() => document.querySelector("#home-preview-step-1").getAttribute("aria-pressed") === "true");
    await page.waitForFunction(() => document.querySelector(".home-preview .hgx-widget__summary-total strong")?.textContent === "10,000");
    const visibleRows = await previewGrid.locator(".hgx__data-row").count();
    assert.ok(visibleRows > 0 && visibleRows < 100);
    assert.equal(await previewGrid.locator(".hgx__header-cell").count(), 8);
    assert.equal(await previewHeader(3).textContent(), "Product");
    assert.equal(await previewHeader(4).textContent(), "Quantity");
    assert.equal(await previewHeader(5).textContent(), "Region");
    const columnWidth = async index => (await previewHeader(index).boundingBox()).width;
    assert.ok(await columnWidth(1) > await columnWidth(4));
    assert.ok(await columnWidth(3) > await columnWidth(4));
    assert.equal(await previewHeader(2).textContent(), "Delivery status");
    const shipmentWidth = await columnWidth(2);
    const productWidth = await columnWidth(3);
    const advance = page.locator("#home-preview-next");
    await group(2).click();
    const pinnedOptions = previewGrid.locator(".hgx__option-menu");
    const pinFilter = previewGrid.locator(".hgx-widget__filter");
    assert.equal(await pinFilter.getAttribute("aria-expanded"), "false");
    assert.equal(await previewGrid.locator(".hgx__header-cell--fixed").count(), 1);
    await advance.click();
    assert.equal(await pinFilter.getAttribute("aria-expanded"), "true");
    await advance.click();
    await pinnedOptions.locator('[data-action="column-fix"].home-preview__option-cue').waitFor();
    await advance.click();
    await page.waitForFunction(() => {
      const viewport = document.querySelector(".home-preview .hgx__viewport");
      return viewport.scrollLeft > 0 && viewport.scrollLeft >= viewport.scrollWidth - viewport.clientWidth - 1;
    });
    assert.equal(await page.locator(".home-preview__active-title").textContent(), "Pin columns");
    assert.equal(await headerX(0), orderNumberX);
    assert.equal(await headerX(1), orderedX);
    assert.ok(await headerX(2) < shipmentX);
    assert.equal(await previewGrid.locator(".hgx__header-cell--fixed").count(), 2);
    assert.equal(await previewTotal.textContent(), "10,000");
    await advance.click();
    await pinnedOptions.locator('[data-action="column-release"].home-preview__option-cue').waitFor();
    await advance.click();
    await pinnedOptions.waitFor({state: "hidden"});
    assert.equal(await previewGrid.locator(".hgx__header-cell--fixed").count(), 1);
    assert.equal(await headerX(0), orderNumberX);
    assert.ok(await headerX(1) < orderedX);
    assert.equal(await step(1).isVisible(), false);
    await step(6).click();
    await previewHeader(2).and(previewGrid.locator(".home-preview__option-cue")).waitFor();
    await previewGrid.locator(".home-preview__pointer").waitFor();
    await page.locator("#home-preview-next").click();
    assert.equal(await previewHeader(1).textContent(), "Delivery status");
    assert.equal(await columnWidth(1), shipmentWidth);
    await step(7).click();
    await previewHeader(3).and(previewGrid.locator(".home-preview__option-cue")).waitFor();
    await previewGrid.locator(".home-preview__pointer--resize").waitFor();
    assert.equal(await columnWidth(3), productWidth);
    await page.locator("#home-preview-next").click();
    assert.ok(await columnWidth(3) > productWidth);
    assert.equal(await page.getByRole("button", {name: "Hide and show columns", exact: true}).count(), 0);
    await group(3).click();
    assert.equal(await columnWidth(3), productWidth);
    const amount = previewGrid.locator('.hgx__data-row[data-row-index="0"] [data-column-index="7"]');
    const shipment = previewGrid.locator('.hgx__data-row[data-row-index="0"] [data-column-index="1"]');
    assert.equal(await amount.textContent(), "1250000");
    await page.locator("#home-preview-next").click();
    assert.equal(await amount.textContent(), "1,250,000");
    await step(9).click();
    const channel = previewGrid.locator('.hgx__data-row[data-row-index="1"] [data-column-index="6"]');
    assert.equal(await previewHeader(6).textContent(), "Order channel");
    assert.equal(await channel.textContent(), "online");
    await advance.click();
    assert.equal(await channel.textContent(), "Online");
    await page.locator("#home-preview-previous").click();
    assert.equal(await channel.textContent(), "online");
    await advance.click();
    await step(10).click();
    assert.equal(await previewHeader(6).textContent(), "Tracking no.");
    assert.equal(await shipment.textContent(), "In transit");
    assert.equal(await shipment.locator(".shipment").count(), 0);
    await page.locator("#home-preview-next").click();
    assert.equal(await shipment.locator(".shipment[data-in-transit]").textContent(), "In transit");
    await step(11).click();
    const productStyle = row => previewGrid.locator(`.hgx__data-row[data-row-index="${row}"] [data-column-index="3"]`)
      .evaluate(cell => {
        const {color, backgroundColor} = getComputedStyle(cell);
        return {color, backgroundColor};
      });
    const regularStyles = await Promise.all([0, 3, 4].map(productStyle));
    const quantity = previewGrid.locator('.hgx__data-row[data-row-index="3"] [data-column-index="4"]');
    assert.equal(await quantity.textContent(), "4");
    assert.equal(await quantity.evaluate(cell => getComputedStyle(cell).textAlign), "right");
    await advance.click();
    for (const row of [3, 4]) {
      assert.deepEqual(await productStyle(row), {color: "rgb(180, 35, 24)", backgroundColor: "rgb(254, 228, 226)"});
    }
    assert.deepEqual(await productStyle(0), regularStyles[0]);
    await group(4).click();
    assert.deepEqual(await Promise.all([0, 3, 4].map(productStyle)), regularStyles);
    assert.equal(await page.locator(".home-preview__active-title").textContent(), "Apply a filter");
    const emphasis = page.locator(".home-preview .grid-guide strong");
    assert.equal(await emphasis.textContent(), "Open filters");
    const previewFilter = previewGrid.locator(".hgx-widget__filter");
    assert.equal(await previewFilter.locator(".hgx-widget__filter-label").evaluate(label => getComputedStyle(label).textDecorationLine), "underline");
    const previewOptions = previewGrid.locator(".hgx__option-menu");
    const previewPopup = previewGrid.locator(".hgx__filter-popup");
    const phaseProgress = page.locator(".home-preview__option-controls");
    const wheelStep = await page.locator(".home-preview").evaluate(scene => {
      const panel = scene.querySelector(".home-preview__panel");
      return (scene.offsetHeight - Math.max(panel.offsetHeight, innerHeight - parseFloat(getComputedStyle(panel).top))) / (Number(scene.dataset.scrollStops) - 1);
    });
    await page.locator(".home-preview__sidebar h1").hover();
    async function scrollPhase(count, phase, backwards = false) {
      await page.locator(backwards ? "#home-preview-previous" : "#home-preview-next").click();
      await phaseProgress.getByText(`${phase} / ${count}`, {exact: true}).waitFor();
    }
    assert.equal(await previewFilter.getAttribute("aria-expanded"), "false");
    assert.notEqual(await previewFilter.evaluate(button => getComputedStyle(button).backgroundColor), "rgba(0, 0, 0, 0)");
    await scrollPhase(6, 2);
    assert.equal(await previewFilter.getAttribute("aria-expanded"), "true");
    assert.equal(await previewFilter.evaluate(button => getComputedStyle(button).backgroundColor), "rgba(0, 0, 0, 0)");
    await scrollPhase(6, 3);
    await previewOptions.getByText("Delivery status", {exact: true}).waitFor();
    await scrollPhase(6, 4);
    assert.equal(await emphasis.textContent(), "In transit");
    await previewPopup.getByText("In transit", {exact: true}).waitFor();
    assert.equal(await previewTotal.textContent(), "10,000");
    await scrollPhase(6, 5);
    await page.waitForFunction(() => {
      const checked = [...document.querySelectorAll(".home-preview .hgx__filter-popup-list input:checked")];
      return checked.length === 1 && checked[0].dataset.value === "transit";
    });
    await scrollPhase(6, 6);
    await page.waitForFunction(() => document.querySelector(".home-preview .hgx-widget__summary-total strong")?.textContent === "5,000");
    await previewPopup.waitFor({state: "hidden"});
    await page.waitForFunction(() => document.querySelector(".home-preview .hgx-widget__filter").getAttribute("aria-expanded") === "false");
    await scrollPhase(6, 5, true);
    await previewPopup.getByText("In transit", {exact: true}).waitFor();
    await page.waitForFunction(() => document.querySelector(".home-preview .hgx-widget__summary-total strong")?.textContent === "10,000");
    await step(13).click();
    await page.locator(".home-preview__sidebar h1").hover();
    await scrollPhase(4, 2);
    await scrollPhase(4, 3);
    await previewOptions.getByText("Ordered at", {exact: true}).waitFor();
    await previewOptions.locator('[data-action="sort-desc"].home-preview__option-cue').waitFor();
    await scrollPhase(4, 4);
    assert.equal(await previewFilter.getAttribute("aria-expanded"), "true");
    await previewOptions.waitFor({state: "hidden"});
    const dates = await previewGrid.locator('.hgx__cell[data-column-index="2"]').allTextContents();
    assert.ok(dates.length > 1 && dates.length < 100);
    assert.deepEqual(dates, dates.toSorted().reverse());
    await group(1).click();
    const themeHeader = previewHeader(0);
    const headerStyle = () => themeHeader.evaluate(async header => {
      getComputedStyle(header).backgroundColor;
      await Promise.all(header.getAnimations().map(animation => animation.finished));
      const {backgroundColor, fontFamily, fontWeight} = getComputedStyle(header);
      return {backgroundColor, fontFamily, fontWeight};
    });
    const blueTheme = await headerStyle();
    await page.locator("#home-preview-next").click();
    const slateTheme = await headerStyle();
    assert.notEqual(slateTheme.backgroundColor, blueTheme.backgroundColor);
    const palette = new Set([blueTheme.backgroundColor, slateTheme.backgroundColor]);
    for (let phase = 2; phase < 4; phase++) {
      await page.locator("#home-preview-next").click();
      palette.add((await headerStyle()).backgroundColor);
    }
    assert.equal(palette.size, 4);
    assert.equal(await emphasis.textContent(), "#A65312");
    await step(3).click();
    const arialTheme = await headerStyle();
    assert.match(arialTheme.fontFamily, /Arial/);
    assert.equal(arialTheme.backgroundColor, slateTheme.backgroundColor);
    await page.locator("#home-preview-next").click();
    const serifTheme = await headerStyle();
    assert.match(serifTheme.fontFamily, /Georgia/);
    assert.equal(serifTheme.fontWeight, "700");
    assert.equal(serifTheme.backgroundColor, slateTheme.backgroundColor);
    await page.locator("#home-preview-next").click();
    assert.match((await headerStyle()).fontFamily, /Consolas/);
    assert.equal(await page.locator("#home-preview-next").isDisabled(), true);
    await step(4).click();
    const previewToast = previewGrid.locator(".hgx__toast");
    await previewToast.waitFor();
    assert.equal(await previewToast.textContent(), "Filter applied.");
    assert.equal(await previewToast.getAttribute("data-position"), "top-center");
    await advance.click();
    assert.equal(await previewToast.textContent(), "Filter applied.");
    assert.equal(await previewToast.getAttribute("data-position"), "bottom-right");
    await advance.click();
    assert.equal(await previewToast.textContent(), "Order review complete.");
    assert.equal(await emphasis.textContent(), "custom message");
    assert.equal(await advance.isDisabled(), true);
    await group(5).click();
    await previewToast.waitFor({state: "hidden"});
    assert.equal((await headerStyle()).fontFamily, blueTheme.fontFamily);
    const nextEdit = page.locator("#home-preview-next");
    const editor = previewGrid.locator(".hgx__editor");
    const editCell = column => previewGrid.locator(`.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="${column}"]`);
    const editingGuide = page.locator(".home-preview .grid-guide");
    async function assertEditVisible(column, ...editors) {
      const guideBox = await editingGuide.boundingBox();
      assert.ok(guideBox);
      for (const target of [editCell(column), ...editors]) {
        const box = await target.boundingBox();
        assert.ok(box);
        assert.ok(guideBox.x + guideBox.width <= box.x || box.x + box.width <= guideBox.x ||
          guideBox.y + guideBox.height <= box.y || box.y + box.height <= guideBox.y,
        "The guide overlaps " + target);
      }
    }
    assert.equal(await editCell(4).textContent(), "2");
    await nextEdit.click();
    assert.equal(await editor.locator("input").inputValue(), "5");
    await assertEditVisible(4, editor);
    await nextEdit.click();
    assert.equal(await editCell(4).textContent(), "5");
    await step(15).click();
    await nextEdit.click();
    assert.equal(await editor.locator("select").inputValue(), "delivered");
    await assertEditVisible(1, editor);
    await nextEdit.click();
    assert.equal(await editCell(1).locator(".shipment").textContent(), "Delivered");
    await step(16).click();
    await nextEdit.click();
    assert.equal(await editor.locator("input").inputValue(), "Reception");
    await assertEditVisible(5, editor);
    await nextEdit.click();
    assert.equal(await editCell(5).textContent(), "Front door");
    await step(17).click();
    assert.equal(await editCell(6).evaluate(cell => getComputedStyle(cell).textAlign), "center");
    await nextEdit.click();
    assert.equal(await editCell(6).locator("input").isChecked(), true);
    await assertEditVisible(6);
    await nextEdit.click();
    assert.equal(await editCell(6).locator("input").isChecked(), false);
    await step(18).click();
    await nextEdit.click();
    await editor.locator('button[aria-pressed="true"][value="2026-06-18"]').waitFor();
    await assertEditVisible(7, editor, editor.locator(".home-preview__calendar"));
    await nextEdit.click();
    assert.equal(await editCell(7).textContent(), "2026-06-18");
    await step(19).click();
    await nextEdit.click();
    assert.equal(await editor.locator("output").textContent(), "3");
    await assertEditVisible(4, editor);
    await nextEdit.click();
    assert.equal(await editCell(4).textContent(), "3");
    await group(6).click();
    const selected = previewGrid.locator('.hgx__cell[aria-selected="true"]');
    const nextSelection = page.locator("#home-preview-next");
    const selectedRows = () => selected.evaluateAll(cells => [...new Set(cells.map(cell => Number(cell.parentElement.dataset.rowIndex)))]);
    await previewGrid.locator(".home-preview__pointer").waitFor();
    const selectedColumns = () => selected.evaluateAll(cells => [...new Set(cells.map(cell => Number(cell.dataset.columnIndex)))].sort());
    assert.equal(await selected.count(), 4);
    assert.deepEqual(await selectedColumns(), [3, 4]);
    assert.deepEqual(await selectedRows(), [0, 1]);
    await nextSelection.click();
    assert.deepEqual(await selectedRows(), [0, 1, 3]);
    assert.equal(await previewGrid.locator(".home-preview__pointer-key").textContent(), "Ctrl");
    await nextSelection.click();
    assert.deepEqual(await selectedRows(), [0, 1, 3, 5]);
    await nextSelection.click();
    assert.deepEqual(await selectedRows(), [0, 1, 3, 5, 6, 7]);
    assert.equal(await selected.count(), 17);
    assert.deepEqual(await selectedColumns(), [2, 3, 4, 5]);
    assert.equal(await previewGrid.locator(".home-preview__pointer-key").textContent(), "Shift");
    await page.locator("#home-preview-previous").click();
    assert.deepEqual(await selectedRows(), [0, 1, 3, 5]);
    await nextSelection.click();
    await nextSelection.click();
    assert.equal(await emphasis.textContent(), "Ctrl + C");
    await previewToast.waitFor();
    assert.equal(await previewToast.textContent(), "Copied to clipboard.");
    assert.equal(await previewToast.getAttribute("data-position"), "top-center");
    assert.deepEqual(await selectedRows(), [0, 1, 3, 5, 6, 7]);
    assert.equal(await page.locator("#home-preview-copy").count(), 0);
    await step(21).click();
    const selectionSummary = previewGrid.locator(".hgx-widget__selection-summary");
    const sum = selectionSummary.locator(".hgx-widget__summary-item").filter({hasText: "SUM"}).locator("strong");
    await advance.click();
    await sum.waitFor();
    const firstSum = await sum.textContent();
    await advance.click();
    await page.waitForFunction(previous => {
      const items = document.querySelectorAll(".home-preview__grid .hgx-widget__selection-summary .hgx-widget__summary-item");
      return [...items].some(item => item.textContent.startsWith("SUM ") && item.querySelector("strong").textContent !== previous);
    }, firstSum);
    const previewCsv = previewGrid.locator(".hgx-widget__csv");
    await previewCsv.waitFor();
    assert.equal(await previewCsv.and(previewGrid.locator(".home-preview__option-cue")).count(), 0);
    const invitation = page.locator("#home-preview-invitation");
    assert.equal(await invitation.isVisible(), false);
    await step(22).click();
    await previewToast.waitFor({state: "hidden"});
    await previewCsv.and(previewGrid.locator(".home-preview__option-cue")).waitFor();
    assert.equal(await invitation.isVisible(), false);
    assert.equal(await page.locator("#home-preview-next").isVisible(), false);
    await page.locator(".home-preview__sidebar h1").hover();
    await page.mouse.wheel(0, wheelStep);
    await invitation.waitFor();
    assert.equal(await page.locator(".home-preview__active-title").textContent(), "Preview complete");
    assert.equal(await page.locator(".home-preview__caption strong").textContent(), "interactive demo");
    assert.equal(await page.locator(".home-preview__demo-link--highlighted").getAttribute("aria-describedby"), "home-preview-invitation");
    assert.equal(await page.locator(".home-preview__group-button[aria-expanded=true]").count(), 0);
    assert.equal(await previewCsv.and(previewGrid.locator(".home-preview__option-cue")).count(), 0);
    assert.equal(await page.locator("#home-preview-csv").count(), 0);
    await group(0).click();
    await page.waitForFunction(() => document.querySelector(".home-preview .hgx-widget__summary-total strong")?.textContent === "0");
    assert.equal(await previewTotal.textContent(), "0");
    await page.goto(base);
    await page.getByRole("heading", {name: "Why I built HGridX", exact: true}).waitFor();
    assert.ok(await page.getByText(/As a data engineer/).isVisible());
    const reason = page.locator(".home-reason");
    assert.equal((await reason.locator("p").first().boundingBox()).width, Math.min(880, (await reason.boundingBox()).width));
    await page.getByRole("link", {name: "Build your first grid"}).click();
    await page.waitForURL(base + "getting-started/");
    await page.locator("#tutorial-grid .hgx").waitFor();
    await page.goto(base);
    await page.locator(".site-bar nav").getByRole("link", {name: "Try the demo", exact: true}).click();
    await page.waitForURL(base + "demo/");
    await page.locator(".demo-nav").getByRole("link", {name: "Large data"}).click();
    await page.waitForURL(base + "demo/large-data/");
    await page.locator(".demo-nav").getByRole("link", {name: "Order editing"}).click();
    await page.waitForURL(base + "demo/editing/");
    await page.locator(".demo-nav").getByRole("link", {name: "Basic demo"}).click();
    await page.waitForURL(base + "demo/");
    assert.equal(await page.locator(".hero").count(), 0);
    await page.locator(".brand").click();
    await page.waitForURL(base);
    await page.locator(".hero h1").waitFor();
  }
  assert.deepEqual(errors, []);
  const report = {engine, channel, browser: browser.version(), rowCount, viewport: {width: 1360, height: 920}, metrics, resizeObserverWarnings};
  await mkdir("test-results", {recursive: true});
  const reportSuffix = isChromium ? "" : "-" + engine;
  await writeFile("test-results/site-" + rowCount + reportSuffix + ".json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  configuration.restore();
  try { await browser?.close(); }
  finally { server.close(); }
}
