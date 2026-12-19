import type {GuideScenario} from "./guide-scenarios.js";
import {customSortMessage, emptyOrdersMessage, orderToast} from "./guide-content.js";
import {shipmentOptions, values} from "./orders.js";
import type {ExampleCode} from "./ui.js";

const recreateWidget = `widget.destroy();
widget = new HGridXWidget(columns, store, {...options, gridOptions: {...options.gridOptions, language: "$gridLanguage"}});
widget.mount(host);`;

// Replace callbacks that contain preview UI plumbing with equivalent API examples.
// Each array follows the order of the corresponding preview buttons.
export const guideInteractionCode: Partial<Record<GuideScenario, readonly ExampleCode[]>> = {
  create: [
    `const tallerOptions = {...grid.getInitialOptions(), language: "$gridLanguage", rowHeight: 44, headerHeight: 48};
grid.destroy();
grid = new HGridX(columns, store, tallerOptions);
grid.mount(container);`,
    `const originalHeights = {...grid.getInitialOptions(), language: "$gridLanguage", rowHeight: 28, headerHeight: 36};
grid.destroy();
grid = new HGridX(columns, store, originalHeights);
grid.mount(container);`
  ],
  messages: [
    `grid.setLanguage("en");
grid.openHeaderOption();`,
    `grid.setLanguage("ko");
grid.openHeaderOption();`,
    t => `grid.setLanguage(${JSON.stringify(t(["en", "ko", "zh", "ja"]))});
grid.closeHeaderOption();`
  ],
  messagetext: [
    t => `if (store.getRowCount() === 0) store.loadData(orders);
grid.setLocaleMessages(grid.getLanguage(), {
  sortAscApplied: ${JSON.stringify(t(customSortMessage))}
});
grid.openHeaderOption();`,
    t => `grid.setNoDataMessage(${JSON.stringify(t(emptyOrdersMessage))});
store.loadData([]);`,
    `store.loadData(orders);
const options = {...grid.getInitialOptions(), language: "$gridLanguage"};
grid.destroy();
grid = new HGridX(columns, store, options);
grid.mount(host);`
  ],
  toast: [
    t => `grid.showToastMessage(${JSON.stringify(t(orderToast))});`,
    t => `grid.setToastPosition("bottom-right");
grid.showToastMessage(${JSON.stringify(t(orderToast))});`,
    t => `grid.showToastMessage(${JSON.stringify(t(orderToast))}, 1000);`,
    `const options = {...grid.getInitialOptions(), language: "$gridLanguage"};
grid.destroy();
grid = new HGridX(columns, store, options);
grid.mount(host);`
  ],
  release: [
    `grid.destroy();
store.dispose();`,
    `store = new HGridXStore(originalRows);
grid = new HGridX(columns, store, {...options, language: "$gridLanguage"});
grid.mount(container);`
  ],
  columns: [
    t => `const priceCol = grid.getColumnIndex("price");
if (priceCol >= 0) {
  grid.updateColumnDefinition(priceCol, {
    text: [${JSON.stringify(t(["Order", "주문", "订单", "注文"]))}, ${JSON.stringify(t(["Total", "합계", "合计", "合計"]))}],
    bind: ({store, row}) => Number(store.getValue(row, "quantity")) * Number(store.getValue(row, "price")),
    displayType: {type: "numberFormat", format: "#,##0.00"}
  });
  grid.ensureColumnVisible(priceCol);
}`,
    `const orderCol = grid.getColumnIndex("orderId");
if (orderCol >= 0) grid.updateColumnDefinition(orderCol, {fixed: true});
grid.ensureColumnVisible(grid.getColumnCount() - 1);`,
    `grid.resetColumnDefinitions();
grid.setHorizontalScrollPosition(0);`
  ],
  columnhide: [
    `const productIndex = grid.getColumnIndex("product");
const productWidth = grid.getColumnDefinition(productIndex)?.width ?? 155;
grid.setColumnWidth(productIndex, 0);`,
    "grid.setColumnWidth(productIndex, productWidth);"
  ],
  format: [
    `grid.updateColumnDefinition(grid.getColumnIndex("price"), {
  align: "right",
  headerAlign: "center",
  displayType: {type: "numberFormat", format: "#,##0.00"}
});`,
    t => `const shipmentCol = grid.getColumnIndex("shipment");
grid.updateColumnDefinition(shipmentCol, {
  displayType: "combo",
  comboOptions: [
    ${shipmentOptions.map(code => `{code: ${JSON.stringify(code)}, label: ${JSON.stringify(t(values[code]))}}`).join(",\n    ")}
  ]
});
grid.ensureColumnVisible(shipmentCol);`,
    "grid.resetColumnDefinitions();"
  ],
  load: [
    `store.loadData([
  {orderId: "A-101", product: "Bottle", quantity: 2, price: 1200},
  {orderId: "A-102", product: "Mug", quantity: 1, price: 900}
]);
console.log(store.getRowCount());`,
    `store.appendData([
  {orderId: "A-103", product: "Notebook", quantity: 3, price: 600},
  {orderId: "A-104", product: "Pouch", quantity: 1, price: 800}
]);
console.log(store.getRowCount());`,
    `store.loadData(originalRows);
console.log(store.getRowCount());`
  ],
  read: [
    "console.log(store.getRowData(0), store.getSourceIndex(0));",
    `store.setSort([{bind: "quantity", direction: "desc"}]);
console.log(store.getRowData(0), store.getSourceIndex(0));`,
    `const row = store.getData().findIndex(order => order.itemId === editedItemId);
if (row >= 0) {
  console.log(store.getOriginalValue(row, "quantity"), store.getValue(row, "quantity"));
}`,
    `grid.resetHeaderOption();
grid.clearSelection();`
  ],
  csv: [
    "console.log(grid.exportCsv({bom: false}));",
    'console.log(grid.exportCsv({values: "display", bom: false}));',
    'downloadCsv(grid.exportCsv({values: "display", bom: false}), "orders.csv");'
  ],
  selection: [
    `grid.selectRange(0, 0, 1, 2);
console.log(grid.getSelectedCells());`,
    "grid.clearSelection();"
  ],
  events: [
    `const events = ["cellClick", "cellDblClick", "headerClick", "headerDblClick"];
const unsubscribe = events.map(type => grid.on(type, event => {
  const {row, col, value} = event;
  console.log(type, row, col, "text" in event ? event.text : value);
}));`,
    "unsubscribe.forEach(remove => remove());"
  ],
  edit: [
    'grid.startEdit(0, grid.getColumnIndex("quantity"));',
    'grid.startEdit(0, grid.getColumnIndex("product"));',
    'grid.startEdit(0, grid.getColumnIndex("delivered"));',
    'console.log(grid.startEdit(1, grid.getColumnIndex("quantity")));',
    `grid.cancelEdit();
store.reset();`
  ],
  storeevents: [
    'store.setValue(0, "quantity", Number(store.getValue(0, "quantity")) + 1);',
    'store.setValue(0, "quantity", -1);',
    'store.reset();'
  ],
  save: [
    `store.setValue(0, "quantity", Number(store.getValue(0, "quantity")) + 1);
console.log(store.getUpdatedDataObject());`,
    `const row = store.addRow();
store.setValue(row, "product", "Insulated bottle");
store.setValue(row, "quantity", 2);
grid.ensureCellVisible(row, grid.getColumnIndex("quantity"));
console.log(store.getUpdatedDataObject());`,
    `store.deleteRow(1);
console.log(store.getUpdatedDataObject());`,
    `grid.cancelEdit();
store.reset();
console.log(store.getUpdatedDataObject());`
  ],
  virtual: [
    `const currentOptions = grid.getInitialOptions();
const columnVirtualScroll = !currentOptions.columnVirtualScroll;
grid.destroy();
grid = new HGridX(columns, store, {...currentOptions, language: "$gridLanguage", columnVirtualScroll});
grid.mount(container);`,
    `const optionsBeforeChange = grid.getInitialOptions();
const overscanRows = optionsBeforeChange.overscanRows === 3 ? 10 : 3;
grid.destroy();
grid = new HGridX(columns, store, {...optionsBeforeChange, language: "$gridLanguage", overscanRows});
grid.mount(container);`
  ],
  chaining: [
    `const options = grid.getInitialOptions();
const allowScrollChaining = !options.allowScrollChaining;
grid.destroy();
grid = new HGridX(columns, store, {...options, language: "$gridLanguage", allowScrollChaining});
grid.mount(host);`
  ],
  scroll: [
    "console.log(grid.getViewportInfo());"
  ],
  widget: [
    `options.csvButton = options.csvButton === false;
${recreateWidget}`,
    `options.filterButton = options.filterButton === false;
${recreateWidget}`,
    `const showSum = Array.isArray(options.summary) && !options.summary.includes("sum");
options.summary = showSum ? ["total", "count", "sum", "avg"] : ["total", "count", "avg"];
${recreateWidget}
const quantityCol = widget.grid.getColumnIndex("quantity");
widget.grid.selectRange(0, 2, quantityCol, quantityCol);`,
    t => `const toolbar = document.createElement("div");
const title = document.createElement("strong");
title.textContent = ${JSON.stringify(t(["Orders", "주문", "订单", "注文"]))};
const select = document.createElement("button");
select.type = "button";
select.textContent = ${JSON.stringify(t(["Show quantity summary", "수량 집계 보기", "查看数量汇总", "数量の集計を見る"]))};
select.addEventListener("click", () => {
  const quantityCol = widget.grid.getColumnIndex("quantity");
  widget.grid.selectRange(0, 2, quantityCol, quantityCol);
});
toolbar.append(title, " ", select);
options.slots = {...options.slots, topLeft: options.slots?.topLeft ? undefined : toolbar};
${recreateWidget}`,
    t => `const status = document.createElement("span");
status.textContent = ${JSON.stringify(t(["Order queue", "주문 목록", "订单列表", "注文一覧"]))};
options.slots = {...options.slots, bottomRight: options.slots?.bottomRight ? undefined : status};
${recreateWidget}`,
    `delete options.csvButton;
delete options.filterButton;
delete options.summary;
delete options.slots;
store.reset();
${recreateWidget}`
  ],
  custompagination: [
    `{
  const {page, pageSize} = widget.getState();
  widget.destroy();
  widget = createPaging({pagination}, page, pageSize);
  widget.mount(host);
}`,
    `{
  const {page, pageSize} = widget.getState();
  widget.destroy();
  widget = createPaging(undefined, page, pageSize);
  widget.mount(host);
}`
  ],
  infinite: [
    `const rowCount = widget.grid.getViewportInfo()?.viewRowCount ?? 0;
if (rowCount) widget.grid.ensureCellVisible(rowCount - 1, 0);`,
    `count.data = "0";
widget.reset();`
  ],
  remotepaging: [
    "paging.setPage(3);",
    "paging.setPageSize(10);",
    `matching = matching === orders ? orders.filter(({itemId}) => itemId % 2 === 0) : orders;
paging.reset();`
  ]
};
