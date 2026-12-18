import assert from "node:assert/strict";
import {test} from "node:test";
import {summaryEntries, validateSummary} from "../../src/widgets/summary.js";
import {HGridXWidget, HGridXPagingWidget, HGridXInfiniteWidget, HGridXStore,
  type HGridXWidgetOptions, type HGridXPagingWidgetOptions, type HGridXRemotePagingWidgetOptions,
  type HGridXInfiniteWidgetOptions} from "../../src/index.js";

function summarize(values: unknown[], items = validateSummary(undefined), digits = 2) {
  return summaryEntries({getSelectedCells: () => values.map((_value, row) => [row, 0]), getColumnBind: () => "a"},
    {getValue: row => values[row]}, items, () => 120, digits).entries.map(({label, value}) => `${label} ${value}`).join(" / ");
}
test("Widget summaries count every logical cell but only aggregate finite numbers", () => {
  assert.equal(summarize([0, -2, 16, "100", true, "2026-11-17", null, undefined, NaN, Infinity]), "Total 120 / Count 10 / SUM 14 / AVG 4.67");
  assert.equal(summarize([3]), "Total 120 / Count 1 / SUM 3 / AVG 3");
  assert.equal(summarize([]), "Total 120 / Count 0 / SUM — / AVG —");
  assert.equal(summarize(["1", false]), "Total 120 / Count 2 / SUM — / AVG —");
  assert.equal(summarize([Number.MAX_VALUE, Number.MAX_VALUE]), "Total 120 / Count 2 / SUM — / AVG —");
  assert.equal(summarize([1.23456], ["sum", "avg"], 4), "SUM 1.2346 / AVG 1.23");
  assert.equal(summarize([1.7], ["avg"], 0), "AVG 2");
  assert.equal(summarize([-1234.567, -1234.567], ["sum", "avg"], 3), "SUM -2,469.134 / AVG -1,234.57");
});
test("Total-only avoids selection allocation and count-only avoids reading values", () => {
  assert.deepEqual(summaryEntries({getSelectedCells: () => assert.fail("selection queried"), getColumnBind: () => assert.fail()},
    {getValue: () => assert.fail()}, ["total"], () => 7, 2), {entries: [{label: "Total", value: "7"}], selectionCount: 0});
  assert.deepEqual(summaryEntries({getSelectedCells: () => [[1, 4]], getColumnBind: () => assert.fail()},
    {getValue: () => assert.fail()}, ["count"], () => assert.fail(), 2), {entries: [{label: "Count", value: "1"}], selectionCount: 1});
});
test("summary options reject invalid initial input and preserve explicit order", () => {
  const items = ["avg", "total"] as const;
  assert.deepEqual(validateSummary(items), items);
  assert.notEqual(validateSummary(items), items);
  assert.deepEqual(validateSummary(false), []); assert.deepEqual(validateSummary([]), []);
  for (const value of [-1, 21, NaN, Infinity, 2.1, null]) assert.throws(() => validateSummary(undefined, value as number), RangeError);
  for (const value of [["SUM"], true, "total", [null], ["total", "total"]]) assert.throws(() => validateSummary(value as never), TypeError);
});
test("paging validates sizes and edit declarations without invoking dynamic editType", () => {
  for (const value of [0, -1, 1.1, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => new HGridXPagingWidget([], [], {pageSize: value}), RangeError);
    assert.throws(() => new HGridXPagingWidget([], [], {pageSizeOptions: [value]}), RangeError);
  }
  for (const editType of ["text", "checkbox", {type: "number"}, () => {assert.fail("must not evaluate"); return null;}]) {
    assert.throws(() => new HGridXPagingWidget([{bind: "a", editType}], [{a: 1}]), /read-only/);
  }
  const rows = Object.freeze([Object.freeze({a: 1})]);
  const widget = new HGridXPagingWidget([{bind: "a", displayType: "checkbox"}], rows);
  assert.equal(widget.grid.getColumnCount(), 1);
  assert.equal(rows[0].a, 1);
});

test("Widget option keys follow the constructor mode and distinguish Grid options", t => {
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {configurable: true, value: {}});
  t.after(() => {
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else Reflect.deleteProperty(globalThis, "document");
  });
  const store = new HGridXStore<object>();
  const pagingLoader = async () => ({rows: [], total: 0});
  const infiniteLoader = async () => ({rows: [], done: true});
  const make = {
    basic: (options: HGridXWidgetOptions<object>) => new HGridXWidget([], store, options),
    local: (options: HGridXPagingWidgetOptions<object>) => new HGridXPagingWidget([], [], options),
    remote: (options: HGridXRemotePagingWidgetOptions<object>) => new HGridXPagingWidget([], {...options, loader: pagingLoader}),
    infinite: (options: HGridXInfiniteWidgetOptions<object>) => new HGridXInfiniteWidget([], {...options, loader: infiniteLoader})
  };
  store.createDisplayReader = () => assert.fail("invalid options reached the Grid");
  for (const constructor of Object.values(make)) {
    for (const [options, message] of [
      [{headerHeight: 80}, "headerHeight is a Grid option; pass it in gridOptions."],
      [{titel: "Orders"}, "Unknown Widget option: titel."],
      [{title: "Orders"}, "Unknown Widget option: title."],
      [{buttons: []}, "Unknown Widget option: buttons."],
      [{gridOptions: {title: "Orders"}}, "Unknown Grid option: title."],
      [{gridOptions: {footer: false}}, "footer is a Widget option; pass it outside gridOptions."],
      [{gridOptions: {headerHieght: 80}}, "Unknown Grid option: headerHieght."],
      [{gridOptions: null}, "Invalid gridOptions."],
      [{gridOptions: []}, "Invalid gridOptions."],
      [{gridOptions: 3}, "Invalid gridOptions."]
    ] as const) {
      assert.throws(() => constructor(options as never), {name: "TypeError", message});
    }
  }
  assert.throws(() => make.basic({pageSize: 1} as never), /pageSize is not supported by HGridXWidget\./);
  assert.throws(() => make.local({loader: pagingLoader} as never), /loader is not supported by HGridXPagingWidget\./);
  assert.throws(() => make.remote({threshold: 1} as never), /threshold is not supported by HGridXPagingWidget\./);
  assert.throws(() => make.infinite({pageSize: 1} as never), /pageSize is not supported by HGridXInfiniteWidget\./);
  assert.throws(() => new HGridXWidget([], store, null as never), /Invalid Widget options\./);

  assert.throws(() => Reflect.construct(HGridXInfiniteWidget, [[]]),
    {name: "TypeError", message: "Infinite Widget requires a loader."});
  assert.throws(() => new HGridXPagingWidget([], undefined as never),
    {name: "TypeError", message: "Remote paging requires a loader."});
  for (const options of [null, 1, []] as const) {
    assert.throws(() => new HGridXInfiniteWidget([], options as never), /Invalid Widget options\./);
  }
  assert.throws(() => new HGridXPagingWidget([], null as never), /Invalid Widget options\./);

  const common = {
    gridOptions: {headerHeight: 80, ...{title: undefined}}, summary: ["total"] as const,
    filterButton: true, csvButton: true, csvFilename: "orders.csv", fractionDigits: 3, slots: {},
    toolbar: false, footer: false, titel: undefined
  };
  const basic = new HGridXWidget([], new HGridXStore(), common);
  const paging = {...common, page: 1, pageSize: 5, pageSizeOptions: [5, 10]};
  const widgets = [basic, make.local(paging), make.remote({...paging, loader: pagingLoader}),
    make.infinite({...common, loader: infiniteLoader, initialCursor: 0, limit: 3, threshold: 0})];
  for (const widget of widgets) {
    assert.equal(widget.grid.getInitialOptions().headerHeight, 80);
    widget.destroy();
  }
});

test("hidden Widget areas retain option value validation", () => {
  const create = (options: HGridXWidgetOptions<object>) => new HGridXWidget([], new HGridXStore<object>(), options);
  for (const key of ["toolbar", "footer"]) {
    assert.throws(() => create({[key]: "no"} as HGridXWidgetOptions<object>), {name: "TypeError", message: `Invalid ${key}.`});
  }
  assert.throws(() => create({footer: false, summary: ["unknown"] as never}), /Invalid Widget summary\./);
  assert.throws(() => create({footer: false, fractionDigits: -1}), RangeError);
});
