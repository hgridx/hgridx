import {
  downloadCsv, HGridXStore, HGridX, HGridXInfiniteWidget, HGridXPagingWidget, HGridXWidget,
  type HGridXColumn, type HGridXOptions, type HGridXWidgetHandle, type HGridXWidgetOptions
} from "../src/index.js";
import {apiIdentifiers} from "./api-reference.js";
import {customSortMessage, emptyOrdersMessage, infiniteScrollChainingNotice, orderToast, setupColumns, setupOptions, setupOrder, topics} from "./guide-content.js";
import {guideInteractionCode} from "./guide-interaction-code.js";
import {entriesForScenario, type GuideScenario} from "./guide-scenarios.js";
import {gridCodes, languages, translate, type Copy, type Language} from "./i18n.js";
import {columns as orderColumns, keepOrderColumnLabels, orderColumnLabel, orderRows, shipmentOptions, values, type Order} from "./orders.js";
import previewSourceFile from "./guide-preview.ts?raw";
import {codeBlock, element, type Site} from "./ui.js";

const orderGroup: Copy = ["Order", "주문", "订单", "注文"];
const deliveryGroup: Copy = ["Delivery", "배송", "配送", "配送"];
const totalLabel: Copy = ["Total", "합계", "合计", "合計"];
const gridLanguage = (language: Language) => gridCodes[languages.indexOf(language)];
const deliveryOptions = (language: Language) => {
  const t = translate(language);
  return shipmentOptions.map(code => ({code, label: t(values[code])}));
};
type MountedPreview = {dispose: () => void; localize: () => void};
const previewSources = new Map(Array.from(
  previewSourceFile.replace(/\r\n?/g, "\n").matchAll(/^ {4}case "([a-z]+)":(?: \{)?\n([\s\S]*?)^ {6}break;$/gm),
  ([, scenario, code]) => [scenario, code.replace(/^ {6}/gm, "").trimEnd()] as const
));
const localizedCopy = /\[\s*"(?:\\.|[^"\\])*"(?:\s*,\s*"(?:\\.|[^"\\])*"){3}\s*\]/.source;
// Each multiline action closes at the same indentation as its declaration.
const previewActions = new RegExp(
  `^([ ]*)(?:const \\w+ = )?action\\((${localizedCopy}), \\(\\) => (.*\\{\\n[\\s\\S]*?^\\1\\}[^\\n]*|[^\\n]*)\\);$`, "gm"
);

export function guidePreviewDetails(ui: Site, previewLabel?: Copy): HTMLDetailsElement {
  const preview = element("details");
  preview.className = "guide-setup-preview";
  preview.open = true;
  preview.append(ui.text(element("summary"), previewLabel ?? ["Preview", "미리보기", "预览", "プレビュー"]));
  return preview;
}

export function guidePreview(ui: Site, scenario: GuideScenario, previewLabel?: Copy) {
  const preview = guidePreviewDetails(ui, previewLabel);
  const body = element("div", "guide-preview-body");
  preview.append(body, previewSource(ui, scenario));

  const controlLabels = new Map<HTMLElement, Copy>();
  const labelControl = (control: HTMLElement, copy: Copy) => {
    controlLabels.set(control, copy);
    control.textContent = ui.t(copy);
  };
  let mounted: MountedPreview | undefined;
  let renderedLanguage = ui.language;
  ui.localize(() => {
    if (renderedLanguage === ui.language) return;
    renderedLanguage = ui.language;
    for (const [control, copy] of controlLabels) control.textContent = ui.t(copy);
    mounted?.localize();
  });

  const dispose = () => {
    mounted?.dispose();
    mounted = undefined;
    controlLabels.clear();
    body.replaceChildren();
  };
  const sync = () => {
    if (preview.open && !preview.closest("[hidden]")) {
      mounted ??= mountExample(ui, body, scenario, labelControl);
    } else {
      dispose();
    }
  };
  preview.addEventListener("toggle", sync);
  return {element: preview, sync, dispose};
}

export function guideSourceDetails(ui: Site, content: readonly HTMLElement[], initiallyOpen = false): HTMLDetailsElement {
  const details = element("details", "guide-preview-source guide-preview-source--example");
  details.open = initiallyOpen;
  const summary = element("summary");
  const updateLabel = () => {
    summary.textContent = ui.t(initiallyOpen && details.open
      ? ["Close example code", "예제 코드 닫기", "收起示例代码", "サンプルコードを閉じる"]
      : ["View example code", "예제 코드 보기", "查看示例代码", "サンプルコードを見る"]);
  };
  ui.localize(updateLabel);
  if (initiallyOpen) details.addEventListener("toggle", updateLabel);
  const body = element("div");
  body.append(...content);
  details.append(summary, body);
  return details;
}

function previewSource(ui: Site, scenario: GuideScenario): HTMLDetailsElement {
  const details = element("details", "guide-preview-source");
  const body = element("div");
  details.append(ui.text(element("summary"), ["View interaction code", "동작 코드 보기", "查看交互代码", "操作コードを見る"]), body);
  const source = previewSources.get(scenario) ?? "";
  const actions = Array.from(source.matchAll(previewActions), ([, , copy, callback]) => {
    const body = callback.replace(/, "reset"$/, "");
    const code = body.startsWith("{")
      ? body.slice(1, -1).replace(/^ {2}/gm, "").trim()
      : body + ";";
    return {label: JSON.parse(copy) as Copy, code};
  });
  if (!actions.length) {
    body.append(ui.text(element("p"), ["Button source unavailable.", "이 미리보기의 버튼 소스를 찾을 수 없습니다.", "无法显示此预览的按钮源码。", "このプレビューのボタンソースを表示できません。"]));
    return details;
  }

  const names = entriesForScenario(scenario).flatMap(([name]) => apiIdentifiers(name));
  const highlights = topics.flatMap(topic => [topic, ...(topic.additionalExamples ?? [])])
    .find(example => example.scenario === scenario)?.highlights ?? [];

  const translatedText = new RegExp(`\\bui\\.t\\((${localizedCopy})\\)`, "g");
  body.append(codeBlock(ui, t => actions.map(({label, code}, index) => {
    const example = guideInteractionCode[scenario]?.[index] ?? code;
    const localizedCode = typeof example === "function" ? example(t) :
      example.replace(translatedText, (_, copy: string) => JSON.stringify(t(JSON.parse(copy) as Copy)));
    return `// ${t(label)}\n${localizedCode}`;
  }).join("\n\n"), [...names, ...highlights]));
  return details;
}

function mountExample(ui: Site, body: HTMLElement, scenario: GuideScenario,
  labelControl: (control: HTMLElement, copy: Copy) => void): MountedPreview {
  const controls = element("div", "guide-preview-controls");
  const actionLabel = element("span", "guide-preview-controls-label");
  labelControl(actionLabel, ["Actions:", "동작 :", "操作：", "操作："]);
  controls.append(actionLabel);
  const host = element("div", "guide-setup-host");
  const output = element("output", "guide-preview-output");
  output.hidden = true;
  body.append(controls, host, output);

  const show = (value: unknown) => {
    output.textContent = typeof value === "string" ? value : JSON.stringify(value, null, 2);
    output.hidden = false;
  };
  const action = (label: Copy, run: () => unknown, kind: "run" | "reset" = "run") => {
    const button = element("button");
    button.type = "button";
    button.dataset.kind = kind;
    labelControl(button, label);
    button.addEventListener("click", () => run());
    controls.append(button);
    return button;
  };
  if (scenario === "widget" || scenario === "paging" || scenario === "remotepaging" || scenario === "custompagination" || scenario === "infinite") {
    host.classList.add("guide-setup-host--widget");
    const preview = mountWidgetExample(ui, host, scenario, action, show, labelControl);
    if (controls.childElementCount === 1) controls.remove();
    return preview;
  }

  const setup = scenario === "create";
  const wide = scenario === "virtual" || scenario === "scroll" || scenario === "navigation";
  const grouped = scenario === "columns";
  if (setup) host.classList.add("guide-setup-host--single-row");
  const orders = setup ? [{...setupOrder, itemId: 1}] : orderRows(wide ? 1_000 : scenario === "chaining" ? 16 : 5, 0, wide);
  if (scenario === "headercheckbox") orders.forEach(order => { order.checked = 0; });
  if (scenario === "edit") orders.forEach(order => { order.delivered = String(order.delivered ?? "").slice(0, 10); });
  const createStore = () => new HGridXStore<Order>(orders, {quantity: "number", price: "number"});
  let store = createStore();
  const sampleColumns: (HGridXColumn<Order> & {bind: string})[] = [
    {bind: "orderId", width: 125},
    {bind: "product", width: scenario === "render" ? 220 : 155},
    {bind: "quantity", width: 105},
    {bind: "price", width: 115}
  ];
  if (scenario === "reorder") sampleColumns[0].noDrag = true;
  if (scenario === "headercheckbox") {
    sampleColumns.unshift({bind: "checked", width: 80, align: "center", displayType: "checkbox"});
  } else if (grouped) {
    sampleColumns.push(
      {bind: "shipment", width: 180},
      {bind: "tracking", width: 230},
      {bind: "carrier", width: 140},
      {bind: "region", width: 140},
      {bind: "delivered", width: 180},
      {bind: "deliveryNote", width: 180}
    );
  } else if (scenario === "format") {
    sampleColumns.push({bind: "shipment", width: 150});
  } else if (scenario === "edit") {
    sampleColumns[1].editType = "text";
    sampleColumns[2].editType = ({row}) => row === 0 ? {type: "number", min: 0, max: 100} : null;
    sampleColumns.push({bind: "delivered", width: 145, editType: "date"});
  } else if (scenario === "save") {
    sampleColumns[2].editType = {type: "number", min: 0, max: 100};
  }
  const definitions = (language: Language): HGridXColumn<Order>[] => {
    if (wide) return orderColumns("large", language);
    const t = translate(language);
    return (setup ? setupColumns : sampleColumns).map((column, index) => {
      const {bind} = column;
      const label = bind === "checked" ? t(["Selected", "선택", "已选", "選択"])
        : orderColumnLabel(bind, language);
      return {...column, text: grouped ? [index === 0 ? "ID" : t(index < 4 ? orderGroup : deliveryGroup), label] : label};
    });
  };
  const options: HGridXOptions = {
    ...(setup ? setupOptions : {rowHeight: 28, headerHeight: wide || grouped ? [28, 32] : 32}),
    language: gridLanguage(ui.language),
    columnDraggable: grouped || scenario === "reorder",
    overscanRows: wide ? 3 : 10,
    columnVirtualScroll: wide,
    allowScrollChaining: true
  };
  let grid = new HGridX(definitions(ui.language), store, options);
  let updateLabels = keepOrderColumnLabels(grid);
  let released = false;
  if (scenario !== "headercheckbox") grid.mount(host);
  const remount = (overrides: HGridXOptions) => {
    if (!released) grid.destroy();
    grid = new HGridX(definitions(ui.language), store, {...options, ...overrides, language: gridLanguage(ui.language)});
    updateLabels = keepOrderColumnLabels(grid);
    grid.mount(host);
  };
  const localize = (language: Language) => {
    if (released) return;
    grid.setLanguage(gridLanguage(language));
    const localized = definitions(language);
    const t = translate(language);
    updateLabels(grouped ? [...localized, {text: [t(orderGroup), t(totalLabel)]}] : localized);
    if (wide) {
      const byBind = new Map(localized.map(column => [column.bind, column.comboOptions]));
      for (let index = 0; index < grid.getColumnCount(); index++) {
        const comboOptions = byBind.get(grid.getColumnBind(index));
        if (comboOptions) grid.updateColumnDefinition(index, {comboOptions});
      }
    } else if (scenario === "format" && grid.getColumnDefinition(4)?.comboOptions) {
      grid.updateColumnDefinition(4, {comboOptions: deliveryOptions(language)});
    } else if (scenario === "render") {
      grid.redrawBody();
    }
  };
  switch (scenario) {
    case "create":
      action(["Increase row and header height", "행·헤더 높이 키우기", "增大行高和表头高度", "行と見出しを高くする"], () => remount({rowHeight: 44, headerHeight: 48}));
      action(["Restore original heights", "기존 높이로 복원", "恢复原来的高度", "元の高さに戻す"], () => remount({}), "reset");
      break;
    case "messages":
      action(["Switch grid to English", "그리드를 영어로 전환", "切换表格为英语", "グリッドを英語に切り替え"], () => {
        localize("en");
        grid.openHeaderOption();
      });
      action(["Switch grid to Korean", "그리드를 한국어로 전환", "切换表格为韩语", "グリッドを韓国語に切り替え"], () => {
        localize("ko");
        grid.openHeaderOption();
      });
      action(["Restore site language", "사이트 언어로 복원", "恢复为网站语言", "サイトの言語に戻す"], () => {
        localize(ui.language);
        grid.closeHeaderOption();
      }, "reset");
      break;
    case "messagetext":
      action(["Change the sorting message", "정렬 알림 문구 바꾸기", "修改排序提示", "並べ替えの通知を変更"], () => {
        if (store.getRowCount() === 0) store.loadData(orders);
        grid.setLocaleMessages(grid.getLanguage(), {sortAscApplied: ui.t(customSortMessage)});
        grid.openHeaderOption();
      });
      action(["Show a custom empty message", "빈 그리드 문구 보기", "查看自定义空表格提示", "空のグリッドの文言を表示"], () => {
        grid.setNoDataMessage(ui.t(emptyOrdersMessage));
        store.loadData([]);
      });
      action(["Restore default messages and rows", "기본 문구와 주문 복원", "恢复默认消息和订单", "既定の文言と注文に戻す"], () => {
        store.loadData(orders);
        remount({});
      }, "reset");
      break;
    case "toast":
      action(["Show notification", "토스트 띄우기", "显示通知", "通知を表示"], () => grid.showToastMessage(ui.t(orderToast)));
      action(["Show at bottom right", "오른쪽 아래에 띄우기", "在右下角显示", "右下に表示"], () => {
        grid.setToastPosition("bottom-right");
        grid.showToastMessage(ui.t(orderToast));
      });
      action(["Show for one second", "1초 동안 띄우기", "显示 1 秒", "1 秒間表示"], () => grid.showToastMessage(ui.t(orderToast), 1000));
      action(["Restore default toast", "기본 토스트 설정 복원", "恢复默认通知设置", "通知の既定設定に戻す"], () => remount({}), "reset");
      break;
    case "release": {
      const destroy = action(["Remove the grid and release its data", "그리드와 데이터 저장소 정리", "移除表格并释放数据", "グリッドとデータを解放"], () => {
        released = true;
        grid.destroy();
        store.dispose();
        destroy.disabled = true;
        restore.disabled = false;
        host.hidden = true;
        show(ui.t(["Grid and data store released.", "그리드와 Store를 정리했습니다.", "已释放表格和 Store。", "グリッドと Store を解放しました。"]));
      });
      const restore = action(["Restore grid", "그리드 복원", "恢复表格", "グリッドを復元"], () => {
        store = createStore();
        host.hidden = false;
        remount({});
        released = false;
        destroy.disabled = false;
        restore.disabled = true;
        output.hidden = true;
      }, "reset");
      restore.disabled = true;
      break;
    }
    case "columns": {
      action(["Show quantity × unit price", "수량 × 단가 표시", "显示数量 × 单价", "数量 × 単価を表示"], () => {
        const priceCol = grid.getColumnIndex("price");
        if (priceCol < 0) return;
        grid.updateColumnDefinition(priceCol, {
          text: [ui.t(orderGroup), ui.t(totalLabel)],
          bind: ({store, row}) => Number(store.getValue(row, "quantity")) * Number(store.getValue(row, "price")),
          displayType: {type: "numberFormat", format: "#,##0.00"}
        });
        grid.ensureColumnVisible(priceCol);
      });
      action(["Pin the order number and scroll right", "주문 번호 고정 후 오른쪽으로 이동", "固定订单号并向右滚动", "注文番号を固定して右に移動"], () => {
        const orderCol = grid.getColumnIndex("orderId");
        if (orderCol >= 0) grid.updateColumnDefinition(orderCol, {fixed: true});
        grid.ensureColumnVisible(grid.getColumnCount() - 1);
      });
      action(["Restore original columns", "기존 열 구성 복원", "恢复原来的列设置", "元の列設定に戻す"], () => { grid.resetColumnDefinitions(); grid.setHorizontalScrollPosition(0); }, "reset");
      break;
    }
    case "reorder":
      action(["Restore column order", "처음 열 순서로 복원", "恢复初始列顺序", "元の列順に戻す"], () => grid.resetColumnDefinitions(), "reset");
      break;
    case "columnhide": {
      const productIndex = grid.getColumnIndex("product");
      let productWidth = grid.getColumnDefinition(productIndex)?.width ?? 155;
      const hide = action(["Hide product column", "상품명 열 숨기기", "隐藏商品名称列", "商品名列を非表示"], () => {
        productWidth = grid.getColumnDefinition(productIndex)?.width ?? productWidth;
        grid.setColumnWidth(productIndex, 0);
        hide.disabled = true;
        restore.disabled = false;
      });
      const restore = action(["Show product column", "상품명 열 다시 표시", "重新显示商品名称列", "商品名列を再表示"], () => {
        grid.setColumnWidth(productIndex, productWidth);
        hide.disabled = false;
        restore.disabled = true;
      }, "reset");
      restore.disabled = true;
      grid.on("columnResize", ({col, oldWidth, newWidth}) => {
        if (col !== productIndex) return;
        if (newWidth > 0) productWidth = newWidth;
        else if (oldWidth > 0) productWidth = oldWidth;
        hide.disabled = newWidth === 0;
        restore.disabled = newWidth > 0;
      });
      break;
    }
    case "format":
      action(["Format and align the unit price", "단가에 숫자 형식과 정렬 적용", "设置单价格式和对齐", "単価の表示形式と揃え方を設定"], () => grid.updateColumnDefinition(3, {
        align: "right", headerAlign: "center", displayType: {type: "numberFormat", format: "#,##0.00"}
      }));
      action(["Show delivery labels", "배송 상태 이름 표시", "显示配送状态名称", "配送状況の表示名を表示"], () => {
        grid.updateColumnDefinition(4, {
          displayType: "combo",
          comboOptions: deliveryOptions(ui.language)
        });
        grid.ensureColumnVisible(4);
      });
      action(["Restore raw display", "기존 표시 방식 복원", "恢复原来的显示", "元の表示に戻す"], () => grid.resetColumnDefinitions(), "reset");
      break;
    case "headercheckbox": {
      grid.on("headerRender", () => {
        const content = grid.getHeaderContentElement(grid.getColumnIndex("checked"));
        if (!content) return;
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.setAttribute("aria-label", ui.t(["Select all example rows", "예제 행 모두 선택", "选择所有示例行", "例の行をすべて選択"]));
        checkbox.checked = store.getData().every(order => order.checked === 1);
        checkbox.addEventListener("change", () => {
          for (let row = 0; row < store.getRowCount(); row++) {
            store.setValue(row, "checked", Number(checkbox.checked));
          }
        });
        content.replaceChildren(checkbox);
      });
      grid.mount(host);
      action(["Resize the checkbox column", "체크박스 열 너비 바꾸기", "调整复选框列宽", "チェックボックス列の幅を変更"], () => {
        const col = grid.getColumnIndex("checked");
        grid.setColumnWidth(col, grid.getColumnDefinition(col)?.width === 80 ? 120 : 80);
      });
      break;
    }
    case "style":
      action(["Highlight quantities below 3", "수량 3 미만 강조", "突出数量小于 3 的单元格", "数量が 3 未満のセルを強調"], () => grid.updateColumnDefinition(2, {
        color: ({store, row}) => Number(store.getValue(row, "quantity")) < 3 ? "crimson" : null,
        backgroundColor: ({row}) => row % 2 === 0 ? "#f0f5ff" : "#fff7ed"
      }));
      action(["Restore default styles", "기본 스타일 복원", "恢复默认样式", "既定のスタイルに戻す"], () => grid.resetColumnDefinitions(), "reset");
      break;
    case "render":
      action(["Show stock badges", "재고 상태 배지 표시", "显示库存状态徽标", "在庫状況バッジを表示"], () => grid.updateColumnDefinition(1, {
        cellRenderCallback({cellElement, value, store, row}) {
          const label = document.createElement("span");
          label.textContent = String(value ?? "");
          const lowStock = Number(store.getValue(row, "quantity")) < 3;
          const badge = document.createElement("span");
          badge.textContent = lowStock
            ? ui.t(["Low stock", "재고 부족", "库存不足", "在庫少"])
            : ui.t(["In stock", "재고 있음", "有库存", "在庫あり"]);
          Object.assign(badge.style, {
            display: "inline-block", marginInlineStart: "0.5em", padding: "0 0.45em",
            borderRadius: "999px", fontSize: "0.8em", fontWeight: "600",
            color: lowStock ? "#92400e" : "#166534",
            backgroundColor: lowStock ? "#fef3c7" : "#dcfce7"
          });
          cellElement.replaceChildren(label, badge);
        }
      }));
      action(["Restore default rendering", "기본 렌더링 복원", "恢复默认渲染", "既定の描画に戻す"], () => grid.resetColumnDefinitions(), "reset");
      break;
    case "load":
      action(["Replace the list with two orders", "목록을 새 주문 2건으로 교체", "用两笔新订单替换列表", "新しい注文 2 件に差し替え"], () => {
        store.loadData(orderRows(2, 8));
        show({rows: store.getRowCount()});
      });
      action(["Append two orders to the list", "현재 목록에 주문 2건 추가", "向当前列表追加两笔订单", "現在の一覧に注文 2 件を追加"], () => {
        store.appendData(orderRows(2, store.getTotalRowCount() + 20));
        show({rows: store.getRowCount()});
      });
      action(["Restore original orders", "처음 주문 목록 복원", "恢复原始订单列表", "元の注文一覧に戻す"], () => {
        store.loadData(orders);
        show({rows: store.getRowCount()});
      }, "reset");
      break;
    case "change":
      action(["Add a bottle order with quantity 2", "수량 2인 보틀 주문 추가", "新增数量为 2 的水瓶订单", "数量 2 のボトル注文を追加"], () => store.batch(s => {
        const row = s.addRow();
        s.setValue(row, "product", "Insulated bottle");
        s.setValue(row, "quantity", 2);
      }));
      action(["Delete the first order", "첫 주문 삭제", "删除第一笔订单", "最初の注文を削除"], () => store.deleteRow(0));
      action(["Discard changes", "변경 취소", "放弃修改", "変更を取り消す"], () => store.reset(), "reset");
      break;
    case "read":
      store.setValue(0, "quantity", Number(store.getValue(0, "quantity")) + 1);
      action(["Inspect the first displayed row", "첫 표시 행과 원본 위치 보기", "查看第一显示行及原始位置", "先頭の表示行と元の位置を見る"], () => show({row: store.getRowData(0), sourceIndex: store.getSourceIndex(0)}));
      action(["Sort and inspect the first row", "수량순 정렬 후 첫 행 조회", "按数量排序后查看第一行", "数量順に並べ替えて先頭行を見る"], () => {
        store.setSort([{bind: "quantity", direction: "desc"}]);
        show({row: store.getRowData(0), sourceIndex: store.getSourceIndex(0)});
      });
      action(["Compare quantities before and after editing", "수정 전후 수량 비교", "比较修改前后的数量", "変更前後の数量を比較"], () => {
        const row = store.getData().findIndex(order => order.itemId === orders[0].itemId);
        show({original: store.getOriginalValue(row, "quantity"), current: store.getValue(row, "quantity")});
      });
      action(["Restore initial view", "초기 표시 상태 복원", "恢复初始显示", "初期表示に戻す"], () => {
        grid.resetHeaderOption();
        grid.clearSelection();
        output.textContent = "";
        output.hidden = true;
      }, "reset");
      break;
    case "filter":
      action(["Open header filters", "헤더 필터 열기", "打开表头筛选", "見出しの絞り込みを開く"], () => grid.openHeaderOption());
      action(["Sort by highest quantity", "수량이 많은 순으로 정렬", "按数量从高到低排序", "数量の多い順に並べ替え"], () => store.setSort([{bind: "quantity", direction: "desc"}]));
      action(["Show quantities of 3 or more", "수량 3 이상만 보기", "只显示数量至少为 3 的订单", "数量 3 以上だけを表示"], () => store.filterData(row => Number(row.quantity) >= 3));
      action(["Clear sorting and filtering", "정렬·필터 해제", "清除排序和筛选", "並べ替えと絞り込みを解除"], () => grid.resetHeaderOption(), "reset");
      break;
    case "csv": {
      grid.updateColumnDefinition(3, {displayType: {type: "numberFormat", format: "#,##0.00"}});
      const csv = () => grid.exportCsv({values: "display", bom: false});
      action(["Preview CSV with stored values", "저장값으로 CSV 보기", "预览包含存储值的 CSV", "保存値で CSV をプレビュー"], () => show(grid.exportCsv({bom: false})));
      action(["Preview CSV with displayed values", "표시값으로 CSV 보기", "预览包含显示值的 CSV", "表示値で CSV をプレビュー"], () => show(csv()));
      action(["Download CSV with displayed values", "표시값 CSV 다운로드", "下载包含显示值的 CSV", "表示値の CSV をダウンロード"], () => downloadCsv(csv(), "orders.csv"));
      break;
    }
    case "selection": {
      const showSelection = (cells: readonly (readonly [number, number])[]) => {
        const rows = new Map<number, string[]>();
        for (const cell of cells) {
          const [row] = cell;
          const coordinates = rows.get(row) ?? [];
          coordinates.push(JSON.stringify(cell));
          rows.set(row, coordinates);
        }
        show(`[${Array.from(rows.values(), row => row.join(", ")).join(",\n ")}]`);
      };
      action(["Select an order range to copy", "복사할 주문 범위 선택", "选择要复制的订单范围", "コピーする注文範囲を選択"], () => {
        grid.selectRange(0, 0, 1, 2);
        host.querySelector<HTMLElement>('[role="grid"]')?.focus({preventScroll: true});
        showSelection(grid.getSelectedCells());
      });
      action(["Clear selection", "선택 해제", "清除选区", "選択を解除"], () => grid.clearSelection(), "reset");
      grid.on("cellSelectionChange", ({selectedCells}) => showSelection(selectedCells));
      break;
    }
    case "events": {
      let stop: (() => void) | undefined;
      action(["Start logging events", "이벤트 기록 시작", "开始记录事件", "イベントの記録を開始"], () => {
        if (stop) return;
        const recent: string[] = [];
        const events = ["cellClick", "cellDblClick", "headerClick", "headerDblClick"] as const;
        const unsubscribe = events.map(type => grid.on(type, event => {
          const {row, col, value} = event;
          recent.unshift(JSON.stringify({type, row, col, ...("text" in event ? {text: event.text} : {value})}));
          if (recent.length > 6) recent.pop();
          show(recent.join("\n"));
        }));
        stop = () => unsubscribe.forEach(remove => remove());
        show(ui.t(["Click or double-click a cell or a column heading.", "셀이나 열 제목을 클릭하거나 더블 클릭해 보세요.", "点击或双击单元格或列标题。", "セルまたは列見出しをクリック、もしくはダブルクリックします。"]));
      });
      action(["Stop logging events", "이벤트 기록 중지", "停止记录事件", "イベントの記録を停止"], () => {
        stop?.();
        stop = undefined;
        show(ui.t(["Click logging stopped.", "클릭 이벤트 구독이 해제되었습니다.", "已停止记录点击。", "クリックの購読を解除しました。"]));
      }, "reset");
      break;
    }
    case "edit": {
      const hint = element("p", "guide-preview-hint");
      hint.textContent = ui.t(["Press Enter to commit or Esc to cancel.", "Enter로 반영하거나 Esc로 취소하세요.", "按 Enter 提交，或按 Esc 取消。", "Enter で確定し、Esc で取り消します。"]);
      controls.after(hint);
      action(["Edit quantity", "수량 편집", "编辑数量", "数量を編集"], () => grid.startEdit(0, grid.getColumnIndex("quantity")));
      action(["Edit product name", "상품명 편집", "编辑商品名称", "商品名を編集"], () => grid.startEdit(0, grid.getColumnIndex("product")));
      action(["Edit delivery date", "배송완료일 편집", "编辑送达日期", "配達完了日を編集"], () => grid.startEdit(0, grid.getColumnIndex("delivered")));
      action(["Try editing the read-only second order", "읽기 전용인 두 번째 주문 편집 시도", "尝试编辑只读的第二笔订单", "読み取り専用の 2 件目を編集してみる"], () => {
        if (!grid.startEdit(1, grid.getColumnIndex("quantity"))) show(ui.t(["The second quantity is read-only.", "두 번째 주문의 수량은 읽기 전용입니다.", "第二笔订单的数量为只读。", "2 件目の数量は読み取り専用です。"]));
      });
      action(["Restore original values", "처음 값으로 복원", "恢复初始值", "元の値に戻す"], () => {
        grid.cancelEdit();
        store.reset();
        output.textContent = "";
        output.hidden = true;
      }, "reset");
      grid.on("editEnd", ({bind, reason, changed, oldValue, newValue}) => show({bind, reason, changed, oldValue, newValue}));
      break;
    }
    case "storeevents": {
      let entries: unknown[] = [];
      store.on("beforeValueChange", (_, {bind, oldValue, newValue}) => {
        if (bind !== "quantity") return;
        const allowed = Number(newValue) >= 0;
        entries = [{event: "beforeValueChange", oldValue, newValue, allowed}];
        show(entries);
        return allowed;
      });
      store.on("valueChange", (_, {bind, oldValue, newValue}) => {
        if (bind !== "quantity") return;
        entries.push({event: "valueChange", oldValue, newValue});
        show(entries);
      });
      action(["Increase quantity", "수량 늘리기", "增加数量", "数量を増やす"], () => store.setValue(0, "quantity", Number(store.getValue(0, "quantity")) + 1));
      action(["Try a negative quantity", "음수 수량 입력 시도", "尝试输入负数数量", "負の数量を入力してみる"], () => store.setValue(0, "quantity", -1));
      action(["Restore original values", "처음 값으로 복원", "恢复初始值", "元の値に戻す"], () => {
        store.reset();
        entries = [];
        output.textContent = "";
        output.hidden = true;
      }, "reset");
      break;
    }
    case "save": {
      const visibleFields = ({orderId, product, quantity, price}: Order) => ({
        orderId: orderId ?? null,
        product: product ?? null,
        quantity: quantity ?? null,
        price: price ?? null
      });
      const showChanges = () => {
        const {addedData, updatedData, deletedData} = store.getUpdatedDataObject();
        show({
          addedData: addedData.map(visibleFields),
          updatedData: updatedData.map(visibleFields),
          deletedData: deletedData.map(visibleFields)
        });
      };
      action(["Increase the first order quantity", "첫 주문 수량 늘리기", "增加第一笔订单的数量", "最初の注文の数量を増やす"], () => {
        store.setValue(0, "quantity", Number(store.getValue(0, "quantity")) + 1);
        showChanges();
      });
      action(["Add a sample order", "예제 주문 추가", "新增一笔示例订单", "サンプル注文を追加"], () => {
        const row = store.addRow();
        store.setValue(row, "product", "Insulated bottle");
        store.setValue(row, "quantity", 2);
        grid.ensureCellVisible(row, 2);
        showChanges();
      });
      action(["Delete the second order", "두 번째 주문 삭제", "删除第二笔订单", "2 件目の注文を削除"], () => {
        store.deleteRow(1);
        showChanges();
      });
      action(["Discard changes", "변경 취소", "放弃修改", "変更を取り消す"], () => {
        grid.cancelEdit();
        store.reset();
        showChanges();
      }, "reset");
      grid.on("editEnd", ({changed}) => { if (changed) showChanges(); });
      showChanges();
      break;
    }
    case "virtual": {
      let overscanRows = options.overscanRows ?? 3;
      let columnVirtualScroll = options.columnVirtualScroll === true;
      const status = element("p", "guide-preview-status");
      status.setAttribute("role", "status");
      const virtualizationStatus = element("span");
      const overscanStatus = element("code");
      status.append(virtualizationStatus, overscanStatus);
      controls.after(status);
      const updateStatus = () => {
        virtualizationStatus.dataset.enabled = String(columnVirtualScroll);
        labelControl(virtualizationStatus, columnVirtualScroll
          ? ["Column virtualization on", "열 가상화 켜짐", "列虚拟化已开启", "列仮想化オン"]
          : ["Column virtualization off", "열 가상화 꺼짐", "列虚拟化已关闭", "列仮想化オフ"]);
        overscanStatus.textContent = `overscanRows: ${overscanRows}`;
      };
      const count = () => show({overscanRows, columnVirtualScroll, rows: store.getRowCount(),
        renderedCells: host.querySelectorAll(".hgx__data-row .hgx__cell").length});
      const update = () => { remount({columnVirtualScroll, overscanRows}); count(); updateStatus(); };
      action(["Toggle column virtualization", "열 가상화 켜기·끄기", "切换列虚拟化", "列仮想化を切り替え"], () => {
        columnVirtualScroll = !columnVirtualScroll;
        update();
      });
      action(["Compare 3 and 10 extra rows", "여유 행 3개와 10개 비교", "比较 3 行与 10 行缓冲", "余裕行 3 行と 10 行を比較"], () => { overscanRows = overscanRows === 3 ? 10 : 3; update(); });
      updateStatus();
      count();
      break;
    }
    case "chaining": {
      let allowScrollChaining = options.allowScrollChaining === true;
      const status = element("p", "guide-preview-status");
      status.setAttribute("role", "status");
      const chainingStatus = element("span");
      status.append(chainingStatus);
      controls.after(status);
      const updateStatus = () => {
        chainingStatus.dataset.enabled = String(allowScrollChaining);
        labelControl(chainingStatus, allowScrollChaining
          ? ["Scroll chaining on", "스크롤 체이닝 켜짐", "滚动链已开启", "スクロール連鎖オン"]
          : ["Scroll chaining off", "스크롤 체이닝 꺼짐", "滚动链已关闭", "スクロール連鎖オフ"]);
      };
      action(["Toggle scroll chaining", "스크롤 체이닝 켜기·끄기", "切换滚动链", "スクロール連鎖を切り替え"], () => {
        allowScrollChaining = !allowScrollChaining;
        remount({allowScrollChaining});
        updateStatus();
      });
      updateStatus();
      break;
    }
    case "scroll":
      action(["Read visible rows", "현재 보이는 행 범위 읽기", "读取当前可见行范围", "現在の表示行範囲を取得"], () => show(grid.getViewportInfo()));
      grid.on("viewportChange", ({viewport}) => show(viewport));
      show(grid.getViewportInfo());
      break;
    case "navigation":
      action(["Show the cell at row 251, column 13", "251행·13열 셀 보기", "查看第 251 行第 13 列的单元格", "251 行目・13 列目のセルを表示"], () => grid.ensureCellVisible(250, 12));
      action(["Show the last column", "마지막 열 보기", "查看最后一列", "最後の列を表示"], () => grid.ensureColumnVisible(grid.getColumnCount() - 1));
      action(["Return to the first row and column", "첫 행과 첫 열로 돌아가기", "返回第一行和第一列", "先頭行と最初の列へ戻る"], () => {
        grid.ensureCellVisible(0, 0);
        grid.setHorizontalScrollPosition(0);
      }, "reset");
      break;
  }
  return {dispose: () => {
    if (released) return;
    grid.destroy();
    store.dispose();
  }, localize: () => localize(ui.language)};
}

function mountWidgetExample(
  ui: Site,
  host: HTMLElement,
  scenario: Extract<GuideScenario, "widget" | "paging" | "remotepaging" | "custompagination" | "infinite">,
  action: (label: Copy, run: () => unknown, kind?: "reset") => HTMLButtonElement,
  show: (value: unknown) => void,
  labelControl: (control: HTMLElement, copy: Copy) => void
): MountedPreview {
  const definitions = () => {
    const available = orderColumns("basic", ui.language);
    const primary = available.filter(({bind}) =>
      bind === "orderId" || bind === "product" || bind === "quantity" || bind === "price");
    if (scenario === "infinite") return primary;
    return primary.concat(available.filter(({bind}) =>
      bind === "ordered" || bind === "shipment" || bind === "carrier" || bind === "tracking" || bind === "region"));
  };
  const columns = definitions();
  const gridOptions = {language: gridLanguage(ui.language), allowScrollChaining: true};
  let widget: HGridXWidgetHandle<Order>;
  let store: HGridXStore<Order> | undefined;
  let updateLabels: ReturnType<typeof keepOrderColumnLabels>;
  switch (scenario) {
    case "widget": {
      const source = new HGridXStore(orderRows(12), {quantity: "number", price: "number"});
      store = source;
      const options: HGridXWidgetOptions<Order> = {gridOptions};
      let showSum = true;
      widget = new HGridXWidget(columns, source, options);
      const applyOptions = () => {
        widget.destroy();
        const localizedColumns = definitions();
        widget = new HGridXWidget(localizedColumns, source, {...options, gridOptions: {...gridOptions, language: gridLanguage(ui.language)}});
        widget.mount(host);
        updateLabels = keepOrderColumnLabels(widget.grid);
        updateActionLabels();
      };
      const status = element("span");
      labelControl(status, ["Order queue", "주문 목록", "订单列表", "注文一覧"]);
      const toolbar = element("div", "guide-widget-toolbar");
      const title = element("strong");
      labelControl(title, ["Orders", "주문", "订单", "注文"]);
      const quantityCol = columns.findIndex(({bind}) => bind === "quantity");
      const selectQuantity = () => widget.grid.selectRange(0, 2, quantityCol, quantityCol);
      const select = element("button");
      select.type = "button";
      labelControl(select, ["Show quantity summary", "수량 집계 보기", "查看数量汇总", "数量の集計を見る"]);
      select.addEventListener("click", selectQuantity);
      toolbar.append(title, select);
      const csvAction = action(["Show or hide toolbar CSV button", "상단 CSV 버튼 표시·숨기기", "显示或隐藏顶部 CSV 按钮", "上部 CSV ボタンの表示・非表示"], () => {
        options.csvButton = options.csvButton === false;
        applyOptions();
      });
      const filterAction = action(["Show or hide toolbar filter button", "상단 필터 버튼 표시·숨기기", "显示或隐藏顶部筛选按钮", "上部の絞り込みボタンの表示・非表示"], () => {
        options.filterButton = options.filterButton === false;
        applyOptions();
      });
      const sumAction = action(["Show or hide footer SUM", "하단 SUM 표시·숨기기", "显示或隐藏底部 SUM", "下部の SUM の表示・非表示"], () => {
        showSum = !showSum;
        options.summary = showSum ? ["total", "count", "sum", "avg"] : ["total", "count", "avg"];
        applyOptions();
        selectQuantity();
      });
      const topSlotAction = action(["Add or remove top slot", "상단 슬롯 추가·삭제", "添加或移除顶部插槽", "上部スロットの追加・削除"], () => {
        options.slots = {...options.slots, topLeft: options.slots?.topLeft ? undefined : toolbar};
        applyOptions();
      });
      const bottomSlotAction = action(["Add or remove bottom slot", "하단 슬롯 추가·삭제", "添加或移除底部插槽", "下部スロットの追加・削除"], () => {
        options.slots = {...options.slots, bottomRight: options.slots?.bottomRight ? undefined : status};
        applyOptions();
      });
      action(["Reset widget", "초기화", "重置", "初期化"], () => {
        delete options.csvButton;
        delete options.filterButton;
        delete options.summary;
        delete options.slots;
        showSum = true;
        source.reset();
        applyOptions();
      }, "reset");
      const updateActionLabels = () => {
        labelControl(csvAction, options.csvButton === false
          ? ["Show toolbar CSV button", "상단 CSV 버튼 표시하기", "显示顶部 CSV 按钮", "上部の CSV ボタンを表示"]
          : ["Hide toolbar CSV button", "상단 CSV 버튼 숨기기", "隐藏顶部 CSV 按钮", "上部の CSV ボタンを非表示"]);
        labelControl(filterAction, options.filterButton === false
          ? ["Show toolbar filter button", "상단 필터 버튼 표시하기", "显示顶部筛选按钮", "上部の絞り込みボタンを表示"]
          : ["Hide toolbar filter button", "상단 필터 버튼 숨기기", "隐藏顶部筛选按钮", "上部の絞り込みボタンを非表示"]);
        labelControl(sumAction, showSum
          ? ["Hide footer SUM", "하단 SUM 표시 숨기기", "隐藏底部 SUM", "下部の SUM を非表示"]
          : ["Show footer SUM", "하단 SUM 표시하기", "显示底部 SUM", "下部の SUM を表示"]);
        labelControl(topSlotAction, options.slots?.topLeft
          ? ["Remove top slot", "상단 슬롯 삭제", "移除顶部插槽", "上部スロットを削除"]
          : ["Add top slot", "상단 슬롯 추가", "添加顶部插槽", "上部スロットを追加"]);
        labelControl(bottomSlotAction, options.slots?.bottomRight
          ? ["Remove bottom slot", "하단 슬롯 삭제", "移除底部插槽", "下部スロットを削除"]
          : ["Add bottom slot", "하단 슬롯 추가", "添加底部插槽", "下部スロットを追加"]);
      };
      updateActionLabels();
      break;
    }
    case "paging": {
      const orders = orderRows(36);
      const paging = new HGridXPagingWidget(columns, orders, {gridOptions, page: 2, pageSize: 5, pageSizeOptions: [5, 10, 20]});
      action(["Go to page 1", "1페이지로 이동", "跳至第 1 页", "1 ページ目に移動"], () => paging.setPage(1));
      action(["Show 10 orders per page", "페이지당 주문 10건 표시", "每页显示 10 笔订单", "1 ページに注文を 10 件表示"], () => paging.setPageSize(10));
      widget = paging;
      break;
    }
    case "remotepaging": {
      const orders = orderRows(36);
      const evenOrders = orders.filter(({itemId}) => itemId % 2 === 0);
      let matching = orders;
      const paging = new HGridXPagingWidget<Order>(columns, {
        gridOptions, page: 2, pageSize: 5, pageSizeOptions: [5, 10, 20],
        loader: async ({page, pageSize, signal}) => {
          signal.throwIfAborted();
          const start = (page - 1) * pageSize;
          const total = matching.length;
          const rows = matching.slice(start, start + pageSize);
          show({loader: {page, pageSize}, result: {rowCount: rows.length, total}});
          return {rows, total};
        }
      });
      action(["Request page 3", "3페이지 요청", "请求第 3 页", "3 ページ目をリクエスト"], () => paging.setPage(3));
      action(["Request 10 orders per page", "페이지당 주문 10건 요청", "请求每页 10 笔订单", "1 ページに注文 10 件をリクエスト"], () => paging.setPageSize(10));
      action(["Toggle even item numbers", "짝수 상품 번호 조건 켜기·끄기", "切换偶数商品编号筛选", "偶数の商品番号で絞り込みを切り替える"], () => {
        matching = matching === orders ? evenOrders : orders;
        return paging.reset();
      });
      widget = paging;
      break;
    }
    case "custompagination": {
      const orders = orderRows(36);
      const pagination = element("div", "guide-custom-pagination");
      const previous = document.createElement("button");
      const next = document.createElement("button");
      const status = document.createElement("output");
      previous.type = next.type = "button";
      pagination.append(previous, status, next);
      const createPaging = (slots: {pagination: HTMLElement} | undefined, page = 1, pageSize = 5) => {
        const instance = new HGridXPagingWidget(definitions(), orders, {
          gridOptions: {...gridOptions, language: gridLanguage(ui.language)},
          page, pageSize, pageSizeOptions: [5, 10, 20], slots
        });
        if (slots) {
          const updateMessages = () => {
            previous.textContent = "← " + instance.grid.getMessage("previous");
            next.textContent = instance.grid.getMessage("next") + " →";
          };
          updateMessages();
          instance.grid.onMessagesChanged(updateMessages);
          previous.onclick = () => instance.setPage(instance.getState().page - 1);
          next.onclick = () => instance.setPage(instance.getState().page + 1);
          instance.on("pageChange", ({page, pageSize, total}) => {
            const last = Math.ceil((total ?? 0) / pageSize);
            status.textContent = last ? page + " / " + last : "0 / 0";
            previous.disabled = page <= 1;
            next.disabled = page >= last;
          });
        }
        return instance;
      };
      let paging = createPaging({pagination});
      let custom = true;
      widget = paging;
      const switchDesign = (useCustom: boolean) => {
        if (custom === useCustom) return;
        const {page, pageSize} = paging.getState();
        paging.destroy();
        paging = createPaging(useCustom ? {pagination} : undefined, page, pageSize);
        widget = paging;
        paging.mount(host);
        updateLabels = keepOrderColumnLabels(paging.grid);
        custom = useCustom;
        updateButtons();
      };
      const customAction = action(["Show custom design", "사용자 디자인 표시", "显示自定义设计", "カスタムデザインを表示"], () => switchDesign(true));
      const defaultAction = action(["Show default design", "기본 디자인 표시", "显示默认设计", "標準デザインを表示"], () => switchDesign(false));
      const updateButtons = () => {
        customAction.setAttribute("aria-pressed", String(custom));
        defaultAction.setAttribute("aria-pressed", String(!custom));
      };
      updateButtons();
      break;
    }
    case "infinite": {
      const orders = orderRows(60);
      const scrollNotice = element("span");
      labelControl(scrollNotice, infiniteScrollChainingNotice);
      const status = element("output");
      status.style.paddingInlineEnd = "10px";
      const label = element("span");
      const count = document.createTextNode("0");
      labelControl(label, ["Rows loaded", "불러온 행", "已加载行数", "読み込み済みの行"]);
      status.append(label, " ", count);
      const infinite = new HGridXInfiniteWidget<Order, number>(columns, {
        gridOptions: {...gridOptions, allowScrollChaining: false},
        initialCursor: 0, limit: 20, threshold: 2,
        summary: ["total", "count", "sum", "avg"], slots: {topLeft: scrollNotice, bottomRight: status},
        loader: async ({cursor = 0, limit}) => {
          const rows = orders.slice(cursor, cursor + limit);
          const nextCursor = cursor + rows.length;
          return {rows, nextCursor, done: nextCursor >= orders.length, total: orders.length};
        }
      });
      infinite.on("load", ({loaded}) => {count.data = String(loaded);});
      action(["Go to the last loaded row", "불러온 행 끝으로 이동", "跳到已加载行的末尾", "読み込み済みの最終行へ移動"], () => {
        const rowCount = infinite.grid.getViewportInfo()?.viewRowCount ?? 0;
        if (rowCount) infinite.grid.ensureCellVisible(rowCount - 1, 0);
      });
      action(["Reset", "초기화", "重置", "リセット"], () => {
        count.data = "0";
        infinite.reset();
      }, "reset");
      widget = infinite;
      break;
    }
  }
  const dispose = () => { widget.destroy(); store?.dispose(); };
  try {
    widget.mount(host);
  } catch (error) {
    dispose();
    throw error;
  }
  updateLabels = keepOrderColumnLabels(widget.grid);
  return {dispose, localize: () => {
    widget.grid.setLanguage(gridLanguage(ui.language));
    updateLabels(definitions());
  }};
}
