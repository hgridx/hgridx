import {HGRIDX_THEME_PRESETS, HGridXStore, HGridXWidget, type HGridX, type HGridXThemeOptions, type HGridXThemePreset} from "../src/index.js";
import {basicCodeIntro, basicTaskSteps, csvFilenames, demoCode, demoCodeHighlights, editingCodeIntro, editingTaskSteps, largeCodeIntro, task} from "./demo-copy.js";
import {gridCodes, languages, type Copy} from "./i18n.js";
import {columns, keepOrderColumnLabels, orderAt, orderRows, orderUpdateFields, type Order} from "./orders.js";
import {codeBlock, element, guideLabel, observeDemoNavHeight, revealCurrentTab, Site, source, sourceLabel, titles} from "./ui.js";

type Demo = "basic" | "editing" | "large";

const BASIC_COUNT = 10_000;
const EDIT_COUNT = 100;
const requiredOrderFields = ["product", "quantity", "price", "shipment"] as const;
const configuredRows = Number(import.meta.env.VITE_SITE_LARGE_ROWS);
const LARGE_COUNT = Number.isSafeInteger(configuredRows) && configuredRows > 0 && configuredRows <= 1_000_000
  ? configuredRows : 100_000;

const codeTitle: Copy = ["View example code","이 예제 코드 보기","查看示例代码","サンプルコードを見る"];
export function mountDemo(ui: Site, main: HTMLElement, kind: Demo): void {
  const layout = element("div", "container page-content"), nav = element("nav", "demo-nav");
  ui.localize(() => nav.setAttribute("aria-label", ui.t(["Demo menu","데모 메뉴","演示菜单","デモメニュー"])));
  for (const name of ["basic", "editing", "large"] as const) {
    const link = ui.link(titles[name], name);
    if (name === kind) link.setAttribute("aria-current", "page");
    nav.append(link);
  }
  const panel = element("section", "demo-panel");
  panel.id = "demo";
  const introduction = element("div", "demo-introduction");
  const heading = ui.text(element("h1"), titles[kind]);
  const controls = element("div", kind === "editing" ? "demo-row-actions" : "toolbar controls");
  const appearance = element("div", "toolbar controls");
  const titleRow = element("div", "demo-title-row");
  titleRow.append(heading, appearance);
  introduction.append(titleRow);
  introduction.append(ui.text(element("p", "demo-task"), task[kind]));
  if (kind === "basic") introduction.append(ui.text(element("p"), [
    "Product names turn red when the quantity is 4 or more, demonstrating conditional cell styling.",
    "수량이 4개 이상인 상품명은 조건부 셀 스타일 예시로 빨간색으로 표시합니다.",
    "数量达到 4 件时，商品名称以红色显示，用于演示条件单元格样式。",
    "数量が 4 以上の商品名は、セルの条件付きスタイルの例として赤色で表示します。"
  ]));
  if (kind !== "large") {
    const steps = element("ul", "demo-task-steps");
    for (const {label, path} of kind === "basic" ? basicTaskSteps : editingTaskSteps) {
      const step = element("li");
      step.append(ui.text(element("strong"), label), " ", ui.text(element("span"), path));
      steps.append(step);
    }
    introduction.append(steps);
  }
  const summary = element("output", "status"), note = element("p", "status");
  summary.id = "demo-status";
  const renderedCells = element("span", "status");
  renderedCells.id = "demo-rendered-cells";
  note.id = "demo-note";
  note.hidden = true;
  note.setAttribute("role", "status");
  const host = element("div", "grid-host");
  host.id = "grid";
  const gridHeading = ui.text(element("h2", "visually-hidden"), ["Order grid", "주문 그리드", "订单表格", "注文グリッド"]);
  if (kind === "large") {
    controls.classList.add("demo-large-controls");
    introduction.append(controls);
  } else if (kind === "editing") {
    introduction.append(note);
  }
  panel.append(introduction, gridHeading, host);
  const code = element("details", "example"), codeLinks = element("div", "links");
  const guide = kind === "basic" ? "filter" : kind === "large" ? "columns" : "editing";
  codeLinks.append(ui.link(sourceLabel, new URL(source("site/demos.ts"))), ui.link(guideLabel, "guide", "#" + guide));
  code.append(ui.text(element("summary"), codeTitle));
  code.append(ui.text(element("p"), kind === "basic" ? basicCodeIntro : kind === "editing" ? editingCodeIntro : largeCodeIntro));
  code.append(codeBlock(ui, demoCode[kind], demoCodeHighlights[kind]), codeLinks);
  layout.append(nav, panel, code);
  main.append(layout);
  const navHeight = observeDemoNavHeight(nav, layout);
  ui.localize(() => revealCurrentTab(nav));

  let grid: HGridX<Order> | null = null;
  let updateColumnLabels: ReturnType<typeof keepOrderColumnLabels> | undefined;
  let store: HGridXStore<Order> | null = null;
  let widget: HGridXWidget<Order> | null = null;
  let virtual = true;
  let rowLoadFrame = 0;
  let pendingRowCount = 0;
  let renderedBody: HTMLElement | null = null;
  let renderedBodyObserver: MutationObserver | undefined;
  let baseline: Order[] | null = null;
  let savedOrders: Map<number, Order> | undefined;
  const orderNumberSort = new Intl.Collator(undefined, {numeric: true});
  const editingFooter = element("div", "demo-row-actions");
  let saveButton: HTMLButtonElement | undefined;
  let nextId = EDIT_COUNT + 1;
  const firstNewOrderNumber = Number(String(orderAt(EDIT_COUNT - 1).orderId).slice(4)) + 1;
  let nextOrderNumber = firstNewOrderNumber;
  let statusFrame = 0;
  let notice: Copy | null = null;
  const language = () => gridCodes[languages.indexOf(ui.language)];
  const number = (value: number) => new Intl.NumberFormat(ui.language).format(value);
  const initialRows = () => baseline ??= orderRows(BASIC_COUNT);
  const fullRows = () => baseline ??= orderRows(LARGE_COUNT, 0, true);

  function updateStatus(): void {
    if (kind === "basic") return;
    if (kind === "large") {
      const rowCount = baseline?.length ?? 0;
      const colCount = grid?.getColumnCount() ?? 0;
      const requested = number(pendingRowCount);
      const totals = pendingRowCount ? ui.t([
        `Preparing ${requested} rows…`, `${requested}행 준비 중…`, `正在准备 ${requested} 行…`, `${requested} 行を準備中…`
      ]) : ui.t(["Loaded rows","전체 로드 행","已加载行数","読み込み行"]) + " " + number(rowCount) + " · " +
        ui.t(["Columns","열","列数","列"]) + " " + number(colCount);
      if (summary.textContent !== totals) summary.textContent = totals;
      // Data rows share the same rendered column window.
      const firstRow = renderedBody?.firstElementChild;
      const count = renderedBody && firstRow?.classList.contains("hgx__data-row")
        ? renderedBody.childElementCount * firstRow.childElementCount : 0;
      const countText = ui.t([
        "Rendered cells", "렌더링 중인 셀", "已渲染单元格", "描画中のセル"
      ]) + " " + number(count);
      renderedCells.hidden = pendingRowCount > 0;
      if (renderedCells.textContent !== countText) renderedCells.textContent = countText;
      return;
    }
    note.hidden = notice === null;
    note.textContent = notice ? ui.t(notice) : "";
  }

  function refreshStatus(): void {
    if (statusFrame) return;
    statusFrame = requestAnimationFrame(() => {statusFrame = 0; updateStatus();});
  }

  function disposeView(keepStore = false): void {
    renderedBodyObserver?.disconnect();
    renderedBody = null;
    widget?.destroy();
    widget = grid = null;
    updateColumnLabels = undefined;
    if (!keepStore) {store?.dispose(); store = null;}
  }

  function syncRowStatus(row: number): void {
    if (!store || store.getRowType(row) === "C" || store.getValue(row, "rowStatus") === "D") return;
    const orderStore = store;
    const changed = orderUpdateFields.some(field => orderStore.getValue(row, field) !== orderStore.getOriginalValue(row, field));
    orderStore.setValue(row, "rowStatus", changed ? "U" : "");
  }

  function canColumnChanged(bind: string, value: unknown): boolean {
    if (bind !== "tracking" || typeof value === "string" && value.startsWith("TRK-")) return true;
    grid?.showToastMessage(ui.t(["Tracking numbers must start with TRK-.","송장번호는 TRK-로 시작해야 합니다.",
      "运单号必须以 TRK- 开头。","追跡番号は TRK- で始めてください。"]));
    return false;
  }

  function mountView(keepStore = false): void {
    const viewport = keepStore ? grid?.getViewportInfo()?.visibleStartRow : undefined;
    const scroll = keepStore ? host.querySelector(".hgx__viewport")?.scrollLeft : undefined;
    const filterOpened = keepStore && grid?.isHeaderOptionOpen();
    disposeView(keepStore);
    const definitions = columns(kind, ui.language);
    const gridOptions = {language: language(), columnVirtualScroll: kind === "large" && virtual, theme: selectedAppearance()};
    performance.mark("hgridx-site-mount-start");
    if (!store) {
      if (kind === "editing" && !savedOrders) {
        savedOrders = new Map(orderRows(EDIT_COUNT, 0, true).map(row => [row.itemId, row]));
      }
      const rows = kind === "large" ? fullRows() : kind === "editing"
        ? Array.from(savedOrders!.values(), row => ({...row, rowStatus: ""})) : initialRows();
      store = new HGridXStore(rows, {itemId: "number", quantity: "number", price: "number", owner: "string"});
      if (kind === "editing") {
        store.on("beforeValueChange", (_store, {bind, newValue}) => canColumnChanged(bind, newValue));
        store.on("valueChange", (_store, {row, bind}) => {
          if (orderUpdateFields.includes(bind)) syncRowStatus(row);
        });
      }
    }
    widget = new HGridXWidget(definitions, store, {
      gridOptions, csvFilename: csvFilenames[kind],
      slots: kind === "editing" ? {topLeft: controls, bottomRight: editingFooter} : undefined
    });
    grid = widget.grid;
    updateColumnLabels = keepOrderColumnLabels(grid);
    widget.mount(host);
    if (kind === "large") {
      renderedBody = host.querySelector(".hgx__body");
      if (renderedBody) {
        renderedBodyObserver ??= new MutationObserver(refreshStatus);
        renderedBodyObserver.observe(renderedBody, {childList: true});
      }
    }
    if (filterOpened) widget.setFilterOpen(true);
    if (viewport !== undefined) grid.ensureCellVisible(viewport, 0);
    if (scroll !== undefined) grid.setHorizontalScrollPosition(scroll);
    performance.measure("hgridx-site-mount", "hgridx-site-mount-start");
    updateStatus();
  }

  function loadLargeRows(count: number): void {
    cancelAnimationFrame(rowLoadFrame);
    disposeView();
    baseline = null;
    pendingRowCount = count;
    host.setAttribute("aria-busy", "true");
    updateStatus();

    const rows: Order[] = [];
    const fillBatch = () => {
      const end = Math.min(rows.length + 5_000, count);
      for (let index = rows.length; index < end; index++) rows.push(orderAt(index, true));
      if (rows.length < count) {
        rowLoadFrame = requestAnimationFrame(fillBatch);
        return;
      }
      rowLoadFrame = 0;
      pendingRowCount = 0;
      baseline = rows;
      mountView();
      host.removeAttribute("aria-busy");
    };
    rowLoadFrame = requestAnimationFrame(fillBatch);
  }

  function resetDemo(): void {
    notice = null;
    if (kind === "editing") {
      nextId = EDIT_COUNT + 1;
      nextOrderNumber = firstNewOrderNumber;
      for (const {itemId, orderId} of savedOrders!.values()) {
        nextId = Math.max(nextId, itemId + 1);
        nextOrderNumber = Math.max(nextOrderNumber, Number(String(orderId).slice(4)) + 1);
      }
    }
    mountView();
  }

  if (kind === "editing") {
    const selectedRows = () => [...new Set(grid?.getSelectedCells().map(([row]) => row))];
    const finishEditing = () => !grid?.isEditing() || grid.commitEdit();
    const addRow = (newOrder: boolean) => {
      if (!grid || !store || !finishEditing()) return;
      const selected = selectedRows();
      const active = store.getRowPosition();
      const anchor = selected.includes(active) ? active : selected[0];
      const currentRow = anchor === undefined ? null : store.getRowData(anchor);
      if (!newOrder && !currentRow?.orderId) {
        grid.showToastMessage(ui.t(["Select an order row first.","기존 주문에 추가할 행을 먼저 선택하세요.",
          "请先选择要添加商品的订单行。","商品を追加する注文の行を先に選択してください。"]));
        return;
      }
      const filterOpened = grid.isHeaderOptionOpen();
      grid.resetHeaderOption();
      if (filterOpened) widget?.setFilterOpen(true);
      const insertion = currentRow ? store.getData().findIndex(row => row.itemId === currentRow.itemId) + 1 : 0;
      const itemId = nextId++;
      const orderId = newOrder ? "ORD-" + nextOrderNumber++ : currentRow!.orderId;
      const row = store.batch(current => {
        const index = current.insertRow(insertion);
        current.setValue(index, "itemId", itemId);
        current.setValue(index, "orderId", orderId);
        current.setValue(index, "rowStatus", "C");
        return index;
      });
      grid.selectCell(row, 2);
      grid.ensureCellVisible(row, 2);
      notice = null;
      refreshStatus();
      grid.showToastMessage(ui.t(newOrder
        ? ["A new order number was created.","신규 주문번호가 생성되었습니다.","已生成新订单号。","新しい注文番号を発行しました。"]
        : ["Item added to the existing order.","기존 주문번호에 상품을 추가했습니다.","已将商品添加到现有订单。","既存の注文に商品を追加しました。"]));
    };
    controls.append(
      ui.button(["Add new order","신규 주문 추가","新增订单","新規注文を追加"], "add-new-row", () => addRow(true)),
      ui.button(["Add item to selected order","선택한 주문에 상품 추가","向所选订单添加商品","選択した注文に商品を追加"], "add-row", () => addRow(false))
    );
    controls.append(ui.button(["Toggle deletion mark","삭제 예약·취소","切换删除标记","削除予定の切り替え"], "mark-delete", () => {
      if (!store || !finishEditing()) return;
      const indices = selectedRows();
      notice = indices.length ? null : ["Select a row first.","먼저 행을 선택하세요.","请先选择一行。","先に行を選択してください。"];
      store.batch(current => {
        const undo = indices.every(row => current.getValue(row, "rowStatus") === "D");
        for (const row of indices.sort((a, b) => b - a)) {
          const status = current.getValue(row, "rowStatus");
          if (undo) {
            current.setValue(row, "rowStatus", "");
            syncRowStatus(row);
          } else if (status === "C") current.deleteRow(row);
          else if (status !== "D") current.setValue(row, "rowStatus", "D");
        }
      });
      refreshStatus();
    }));
    saveButton = ui.button(["Save","저장","保存","保存"], "save-orders", () => {
      if (!store || !grid || !finishEditing()) return;
      const rowsToSave = store.getData(true).filter(row => row.rowStatus !== "D");
      for (const row of rowsToSave) {
        const missing = requiredOrderFields.find(bind => {
          const value = row[bind];
          return value == null || (typeof value === "string" && value.trim() === "");
        });
        if (!missing) continue;

        let rowIndex = store.getData().indexOf(row);
        if (rowIndex < 0) {
          const filtersOpened = grid.isHeaderOptionOpen();
          grid.resetHeaderOption();
          if (filtersOpened) widget?.setFilterOpen(true);
          rowIndex = store.getData().indexOf(row);
        }
        let colIndex = 0;
        while (colIndex < grid.getColumnCount() && grid.getColumnBind(colIndex) !== missing) colIndex++;
        const column = grid.getColumnDefinition(colIndex);
        if (column?.width === 0) {
          const width = columns("editing", ui.language).find(definition => definition.bind === missing)?.width ?? 120;
          grid.setColumnWidth(colIndex, width);
        }
        grid.ensureCellVisible(rowIndex, colIndex);
        grid.selectCell(rowIndex, colIndex);
        host.querySelector<HTMLElement>('[role="grid"]')?.focus({preventScroll: true});
        const label = column?.text ?? missing;
        grid.showToastMessage(ui.t([
          `Fill in the required ${label} field.`,
          `필수 항목인 ${label} 값을 입력해 주세요.`,
          `请填写必填项${label}。`,
          `必須項目「${label}」を入力してください。`
        ]));
        return;
      }
      savedOrders = new Map(rowsToSave
        .sort((a, b) => orderNumberSort.compare(String(a.orderId), String(b.orderId)) || a.itemId - b.itemId)
        .map(row => [row.itemId, {...row, rowStatus: ""}]));
      notice = null;
      mountView();
      saveButton?.focus({preventScroll: true});
      grid?.showToastMessage(ui.t(["Changes saved on this page.","현재 화면에 변경 사항을 저장했습니다.","更改已保存在当前页面。","現在のページに変更を保存しました。"]));
    });
    saveButton.className = "demo-save action primary";
    editingFooter.append(ui.button(["Reset","초기화","重置","リセット"], "reset-sample", resetDemo), saveButton);
  } else if (kind === "large") {
    const virtualLabel = element("label"), toggle = element("input");
    toggle.type = "checkbox";
    toggle.id = "column-virtualization";
    toggle.checked = virtual;
    toggle.addEventListener("change", () => {
      virtual = toggle.checked;
      if (!pendingRowCount) mountView(true);
    });
    virtualLabel.append(toggle, ui.text(element("span"), ["Column virtualization","열 가상화","列虚拟化","列の仮想化"]));
    const sizes = element("div", "demo-row-counts");
    sizes.setAttribute("role", "radiogroup");
    const sizesLabel = ui.text(element("span"), ["Row count:", "행 수:", "行数：", "行数："]);
    sizesLabel.id = "demo-row-count-label";
    sizes.setAttribute("aria-labelledby", sizesLabel.id);
    sizes.append(sizesLabel);
    const counts = [...new Set([LARGE_COUNT, 100_000, 300_000, 500_000])].sort((a, b) => a - b);
    for (const count of counts) {
      const label = element("label"), radio = element("input"), caption = element("span");
      radio.type = "radio";
      radio.name = "demo-row-count";
      radio.value = String(count);
      radio.checked = count === LARGE_COUNT;
      radio.addEventListener("change", () => {if (radio.checked) loadLargeRows(count);});
      ui.localize(() => {caption.textContent = number(count);});
      label.append(radio, caption);
      sizes.append(label);
    }
    const metrics = element("div", "demo-large-metrics");
    const virtualization = element("div", "demo-virtualization-metrics");
    virtualization.append(virtualLabel, renderedCells);
    metrics.append(summary, virtualization);
    controls.append(sizes, metrics);
  }
  const themeLabel = element("label"), fontLabel = element("label");
  const theme = element("select"), font = element("select");
  theme.id = "demo-theme";
  font.id = "demo-font";
  const themeNames: Record<Exclude<HGridXThemePreset, "blue">, Copy> = {
    teal: ["Teal","틸","青绿色","ティール"],
    indigo: ["Indigo","인디고","靛蓝色","インディゴ"],
    violet: ["Violet","바이올렛","紫色","バイオレット"],
    slate: ["Slate","슬레이트","石板灰","スレート"]
  };
  const defaultTheme = new Option("", "");
  theme.add(defaultTheme);
  ui.localize(() => {defaultTheme.text = ui.t(["Default (Blue)","기본(블루)","默认（蓝色）","標準（ブルー）"]);});
  for (const preset of Object.keys(HGRIDX_THEME_PRESETS) as HGridXThemePreset[]) {
    if (preset === "blue") continue;
    const option = new Option("", preset);
    theme.add(option);
    ui.localize(() => {option.text = ui.t(themeNames[preset]);});
  }
  const defaultFont = new Option("", "");
  font.add(defaultFont);
  ui.localize(() => {defaultFont.text = ui.t(["System default","시스템 기본","系统默认","システム標準"]);});
  font.add(new Option("Arial", "Arial, sans-serif"));
  font.add(new Option("Georgia", "Georgia, serif"));
  font.add(new Option("Consolas", "Consolas, monospace"));
  const selectedAppearance = (): HGridXThemeOptions => ({
    preset: theme.value ? theme.value as HGridXThemePreset : undefined,
    fontFamily: font.value || undefined
  });
  const applyAppearance = () => grid?.setTheme(selectedAppearance());
  theme.addEventListener("change", applyAppearance);
  font.addEventListener("change", applyAppearance);
  themeLabel.append(ui.text(element("span"), ["Color theme","색상 테마","配色主题","カラーテーマ"]), theme);
  fontLabel.append(ui.text(element("span"), ["Font","폰트","字体","フォント"]), font);
  appearance.append(themeLabel, fontLabel);
  mountView();
  let renderedLanguage = ui.language;
  ui.localize(() => {
    if (grid && renderedLanguage !== ui.language) {
      renderedLanguage = ui.language;
      grid.setLanguage(language());
      const definitions = columns(kind, ui.language);
      const localized = new Map(definitions.map(column => [column.bind, column]));
      for (let index = 0; index < grid.getColumnCount(); index++) {
        const column = localized.get(grid.getColumnDefinition(index)?.bind);
        if (column) grid.updateColumnDefinition(index, {text: column.text, comboOptions: column.comboOptions, editType: column.editType});
      }
      updateColumnLabels?.(definitions);
    }
    updateStatus();
  });

  const dispose = () => {
    navHeight.disconnect();
    cancelAnimationFrame(statusFrame);
    cancelAnimationFrame(rowLoadFrame);
    disposeView();
    baseline = null;
    savedOrders = undefined;
  };
  window.addEventListener("pagehide", event => {if (!event.persisted) dispose();});
  if (import.meta.hot) import.meta.hot.dispose(dispose);
}

