import assert from "node:assert/strict";
import test, {afterEach, beforeEach} from "node:test";
import {HGridXStore} from "../../src/HGridXStore.js";
import {HGridX, type HGridXOptions} from "../../src/HGridX.js";
import {HGridXWidget} from "../../src/widgets/HGridXWidget.js";

test("Widget labels use localized Grid messages and keep caller overrides", () => {
  const grid = new HGridXWidget([], new HGridXStore()).grid;
  for (const [language, total, count] of [
    ["ko", "전체 행", "선택 셀"], ["en", "Total rows", "Selected"],
    ["zh", "总行数", "已选单元格"], ["ja", "総行数", "選択セル"]
  ]) {
    grid.setLanguage(language);
    assert.deepEqual(["total", "count", "sum", "avg"].map(key => grid.getMessage(key)), [total, count, "SUM", "AVG"]);
  }
  grid.setLocaleMessages("ja", {total: "Custom total"});
  assert.equal(grid.getMessage("total"), "Custom total");
});

test("current theme and enabled state are independent of initial options", t => {
  t.after(installDragTestDom());
  const grid = new HGridX([], new HGridXStore(), {theme: {preset: "blue", primaryColor: "#0af", fontFamily: " Georgia "}});
  assert.deepEqual(grid.getTheme(), {preset: "blue", primaryColor: "#00AAFF", fontFamily: "Georgia"});
  assert.ok(Object.isFrozen(grid.getTheme()));
  assert.notEqual(grid.getTheme(), grid.getTheme());
  assert.equal(grid.isEnabled(), true);
  grid.setEnabled(false);
  assert.equal(grid.isEnabled(), false);
  grid.setTheme({preset: "teal", headerFontWeight: 700});
  assert.throws(() => grid.setTheme({primaryColor: "invalid"}), TypeError);
  assert.deepEqual(grid.getTheme(), {preset: "teal", headerFontWeight: 700});
  assert.equal(grid.getInitialOptions().theme?.primaryColor, "#0af");
  grid.setTheme();
  assert.deepEqual(grid.getTheme(), {});
  grid.setEnabled(true);
  assert.equal(grid.isEnabled(), true);
  grid.destroy();
  assert.equal(grid.isEnabled(), false);
  assert.deepEqual(grid.getTheme(), {});
});

test("selection ranges stay compact and clearing emits a single empty selection", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 100_000}, () => ({a: 1})));
  const grid = new HGridX([{bind: "a"}, {bind: "a", width: 0}, {bind: "a"}, {bind: "a", noSelect: true}], store);
  const host = new TestElement("div");
  try {
    grid.mount(host as unknown as HTMLElement);
    grid.selectRange(0, 2, 0, 2);
    assert.deepEqual(grid.getActiveCell(), {row: 2, col: 2});
    assert.ok(Object.isFrozen(grid.getActiveCell()));
    assert.deepEqual(grid.getSelectedRanges(), [
      {startRow: 0, endRow: 2, startCol: 0, endCol: 0}, {startRow: 0, endRow: 2, startCol: 2, endCol: 2}
    ]);
    const enumerate = grid.getSelectedCells;
    grid.getSelectedCells = () => assert.fail("range API must not enumerate cells");
    host.children[0].fire("keydown", {key: "a", ctrlKey: true, preventDefault() {}});
    const ranges = grid.getSelectedRanges();
    assert.deepEqual(ranges, [
      {startRow: 0, endRow: 99_999, startCol: 0, endCol: 0}, {startRow: 0, endRow: 99_999, startCol: 2, endCol: 2}
    ]);
    assert.ok(Object.isFrozen(ranges) && ranges.every(Object.isFrozen));
    const events: unknown[] = [];
    grid.on("cellSelectionChange", ({row, col, element, selectedCells}) => events.push([row, col, element, selectedCells]));
    grid.clearSelection();
    grid.clearSelection();
    grid.getSelectedCells = enumerate;
    assert.deepEqual([grid.getActiveCell(), grid.getSelectedRanges(), grid.getSelectedCells()], [null, [], []]);
    assert.deepEqual(events, [[2, 2, null, []]]);
    assert.equal(store.getRowPosition(), 2);
    assert.equal(host.querySelectorAll(".hgx__cell--selected").length, 0);
  } finally { grid.destroy(); restore(); }
});

test("display value reads use CSV formatting and support hidden columns before mount", () => {
  const store = new HGridXStore([{code: 1, date: "2026-12-09", checked: true}, {code: "1", date: "", checked: false, later: "later"}]);
  const grid = new HGridX([
    {bind: "code", displayType: "combo", comboOptions: [{code: 1, label: "Numeric"}, {code: "1", label: "String"}]},
    {bind: "date", displayType: {type: "date", format: "yyyy-MM-dd"}},
    {bind: "checked", displayType: "checkbox"}, {bind: "later", width: 0}, {bind: () => "computed"}
  ], store);
  assert.equal(grid.getColumnIndex("later"), 3);
  assert.equal(grid.getColumnIndex("missing"), -1);
  assert.equal(grid.getDisplayValue(2, 0), null);
  assert.equal(grid.getDisplayValue(0, 1.5), null);
  assert.equal(grid.getDisplayValue(1, 3), "later");
  assert.equal(grid.getDisplayValue(0, 3), "");
  const csv = grid.exportCsv({values: "display", header: false, bom: false, lineEnding: "\n"});
  assert.deepEqual(csv.trimEnd().split("\n").map(line => line.split(",")), [0, 1].map(row =>
    [0, 1, 2, 4].map(col => grid.getDisplayValue(row, col))));
  assert.deepEqual([grid.getDisplayValue(0, 0), grid.getDisplayValue(1, 0), grid.getDisplayValue(1, 2)], ["Numeric", "String", "false"]);
  store.filterData(row => row.code === "1");
  assert.equal(grid.getDisplayValue(0, 0), "String");
});

test("column layout JSON round-trip uses original index, validates entries and normalizes the fixed prefix", () => {
  const restore = installDragTestDom();
  const columns = [{bind: "a", width: 80}, {bind: "b", width: 120}, {bind: "c", width: 90}, {bind: "d", width: 70}];
  const make = () => new HGridX(columns, new HGridXStore([{a: 1, b: 2, c: 3, d: 4}]));
  const grid = make(), restored = make();
  try {
    const host = new TestElement("div");
    grid.mount(host as unknown as HTMLElement);
    const resizes: unknown[] = [];
    grid.on("columnResize", ({col, oldWidth, newWidth}) => resizes.push([col, oldWidth, newWidth]));
    grid.applyColumnState([
      {index: 2, bind: "c", width: 0, fixed: false}, {index: 1, bind: "b", width: 110, fixed: true},
      {index: 2, bind: "c", width: 500, fixed: true}, {index: 0, bind: "wrong", width: 50, fixed: true},
      {index: 3, bind: "d", width: -1, fixed: false}
    ]);
    advanceTestFrame();
    assert.deepEqual(resizes, [[0, 90, 0], [1, 120, 110]]);
    const state = grid.getColumnState();
    assert.ok(Object.isFrozen(state) && state.every(Object.isFrozen));
    assert.deepEqual(state.map(({index, fixed}) => [index, fixed]), [[2, true], [1, true], [0, false], [3, false]]);
    restored.applyColumnState(JSON.parse(JSON.stringify(state)));
    assert.deepEqual(restored.getColumnState(), state);
    assert.equal(restored.getColumnIndex("c"), 0);
    restored.applyColumnState([{index: 3, bind: "d", width: 100, fixed: false}]);
    assert.deepEqual(restored.getColumnState().map(({index, fixed}) => [index, fixed]),
      [[3, false], [2, false], [1, false], [0, false]]);
    restored.resetColumnDefinitions();
    assert.equal(restored.getColumnIndex("c"), 2);
  } finally { grid.destroy(); restored.destroy(); restore(); }
});

test("Header filter state round-trips typed combo keys, applies once and preserves an external filter when cleared", () => {
  const restore = installDragTestDom();
  const rows = [{status: 1, name: "a"}, {status: "1", name: "b"}, {status: 1, name: "c"}];
  const columns = [
    {bind: "status", displayType: "combo" as const, comboOptions: [{code: 1, label: "One"}, {code: "1", label: "Text one"}]},
    {bind: "name"}
  ];
  const store = new HGridXStore(rows), otherStore = new HGridXStore(rows);
  const grid = new HGridX(columns, store), restored = new HGridX(columns, otherStore);
  try {
    let passes = 0;
    store.subscribe((_store, event) => {if (event.type === "viewChanged") passes++;});
    const evaluated: number[] = [];
    grid.on("filterRow", ({rowIndex}) => {evaluated.push(rowIndex);});
    grid.setFilterState([{index: 0, bind: "status", values: ["number:1"]}, {index: 1, bind: "name", text: " a ; c "}]);
    const state = grid.getFilterState();
    assert.deepEqual(state, [{index: 0, bind: "status", values: ["number:1"]}, {index: 1, bind: "name", text: " a ; c "}]);
    assert.deepEqual(evaluated, [0, 2]);
    assert.equal(passes, 1);
    assert.ok(Object.isFrozen(state) && state.every(Object.isFrozen) && Object.isFrozen(state[0].values));
    restored.closeHeaderOption();
    restored.setFilterState(JSON.parse(JSON.stringify(state)));
    assert.equal(restored.isHeaderOptionOpen(), false);
    assert.deepEqual([...otherStore].map(row => row?.name), ["a", "c"]);
    restored.setFilterState([{index: 0, bind: "wrong", values: ["number:1"]}]);
    assert.equal(otherStore.getRowCount(), 3);
    store.filterData(row => row.name === "b");
    grid.setFilterState([]);
    assert.deepEqual(grid.getFilterState(), []);
    assert.deepEqual([...store].map(row => row?.name), ["b"]);
  } finally { grid.destroy(); restored.destroy(); restore(); }
});

test("a reentrant filter clear supersedes the in-progress Header filter", () => {
  const store = new HGridXStore([{name: "a"}, {name: "b"}]);
  const grid = new HGridX([{bind: "name"}], store);
  const off = grid.on("filterRow", () => {grid.setFilterState([]);});
  grid.setFilterState([{index: 0, bind: "name", text: "a"}]);
  off();
  assert.equal(store.getRowCount(), 2);
  assert.deepEqual(grid.getFilterState(), []);
  const stop = store.subscribe((_store, event) => {
    if (event.type === "viewChanged") {stop(); grid.setFilterState([]);}
  });
  grid.setFilterState([{index: 0, bind: "name", text: "a"}]);
  assert.equal(store.getRowCount(), 2);
  assert.deepEqual(grid.getFilterState(), []);
});

test("column layout restoration refreshes an owned computed Header filter in the new display position", () => {
  const store = new HGridXStore([{name: "a"}, {name: "b"}]);
  const grid = new HGridX([{bind: ({row, col}) => row === col ? "keep" : "drop"}, {bind: "name"}], store);
  grid.setFilterState([{index: 0, bind: null, text: "keep"}]);
  assert.deepEqual([...store].map(row => row?.name), ["a"]);
  const [computed, name] = grid.getColumnState();
  grid.applyColumnState([name, computed]);
  assert.deepEqual([...store].map(row => row?.name), ["b"]);
  assert.deepEqual(grid.getFilterState(), [{index: 0, bind: null, text: "keep"}]);
});

test("initial Grid options preserve supplied values, frozen independently of setters and input", t => {
  t.after(installDragTestDom());
  const factory = () => {throw new Error("must not create an editor");};
  const options = {
    theme: {preset: "teal" as "teal" | "violet"}, headerHeight: [26, 32], rowHeight: 0, toastDurationMs: undefined,
    messages: {en: {noData: "Initial"}}, editors: {example: factory}
  };
  const grid = new HGridX([], new HGridXStore(), options);
  const initial = grid.getInitialOptions();
  options.headerHeight[0] = 55;
  options.messages.en.noData = "Changed";
  options.theme.preset = "violet";
  grid.setTheme({preset: "slate"});
  grid.setLocaleMessages("en", {noData: "Updated"});
  grid.destroy();
  assert.equal(grid.getInitialOptions(), initial);
  assert.deepEqual(initial, {theme: {preset: "teal"}, headerHeight: [26, 32], rowHeight: 0, toastDurationMs: undefined,
    messages: {en: {noData: "Initial"}}, editors: {example: factory}});
  assert.ok(!Object.hasOwn(initial, "language"));
  for (const value of [initial, initial.theme, initial.headerHeight, initial.messages, initial.messages?.en, initial.editors]) {
    assert.ok(Object.isFrozen(value));
  }
  assert.equal(initial.editors?.example, factory);
  assert.equal(Object.isFrozen(factory), false);
  const empty = new HGridX([], new HGridXStore());
  assert.deepEqual(empty.getInitialOptions(), {});
  assert.ok(Object.isFrozen(empty.getInitialOptions()));
  empty.destroy();
});

test("Grid rejects malformed option bags and defined unknown keys before reading the Store", () => {
  const store = new HGridXStore();
  const read = store.createDisplayReader;
  store.createDisplayReader = () => assert.fail("invalid options reached the Store");
  for (const key of ["headerHieght", "selectionBackground", "title", "constructor"]) {
    assert.throws(() => new HGridX([], store, {[key]: true} as HGridXOptions),
      {name: "TypeError", message: `Unknown Grid option: ${key}.`});
  }
  for (const options of [null, [], 1, () => ({})]) {
    assert.throws(() => new HGridX([], store, options as HGridXOptions), {name: "TypeError", message: "Invalid Grid options."});
  }
  store.createDisplayReader = read;
  const options: Required<HGridXOptions> = {
    rowHeight: 28, headerHeight: [30], overscanRows: 3, editors: {}, theme: {}, noDataMessage: "Empty",
    language: "en", messages: {}, defaultCellWidth: 100, showFixedHeaderIndicator: false, columnDraggable: true,
    columnVirtualScroll: false, allowScrollChaining: true, filterSeparator: ";", toastDurationMs: 100,
    toastPosition: "top-center", selectionBackgroundColor: "blue", selectionTextColor: "white"
  };
  const grid = new HGridX([], store, {...options, ...{typo: undefined}});
  assert.equal(grid.getInitialOptions().rowHeight, 28);
});

test("Widget with hidden areas mounts only its Grid and leaves the supplied slots detached", () => {
  const restore = installDragTestDom();
  const host = new TestElement("div");
  const top = new TestElement("span"), bottom = new TestElement("span");
  const widget = new HGridXWidget([{bind: "value"}], new HGridXStore([{value: 1}]), {
    toolbar: false, footer: false, summary: ["count"],
    slots: {topLeft: top as unknown as HTMLElement, bottomRight: bottom as unknown as HTMLElement}
  });
  const on = widget.grid.on.bind(widget.grid);
  widget.grid.on = (name, handler) => {
    assert.notEqual(name, "cellSelectionChange");
    return on(name, handler);
  };
  widget.grid.getSelectedCells = () => assert.fail("hidden summary queried the selection");
  try {
    widget.mount(host as unknown as HTMLElement);
    widget.grid.selectCell(0, 0);
    advanceTestFrame();
    assert.deepEqual(host.children[0].children.map(child => child.className), ["hgx-widget__body"]);
    assert.equal(top.parent, null);
    assert.equal(bottom.parent, null);
  } finally {
    widget.destroy();
    restore();
  }
  assert.equal(host.children.length, 0);
});

// DOM tests use an explicit frame clock. Store changes remain observable before
// the frame; tests advance it only when they assert scheduled DOM updates.
const testFrames = new Map<number, FrameRequestCallback>();
let nextTestFrame = 0;
let originalRequest: typeof requestAnimationFrame, originalCancel: typeof cancelAnimationFrame;
beforeEach(() => {
  originalRequest = globalThis.requestAnimationFrame; originalCancel = globalThis.cancelAnimationFrame;
  testFrames.clear(); nextTestFrame = 0;
  Object.assign(globalThis, {
    requestAnimationFrame: (callback: FrameRequestCallback) => { testFrames.set(++nextTestFrame, callback); return nextTestFrame; },
    cancelAnimationFrame: (id: number) => { testFrames.delete(id); }
  });
});
afterEach(() => {
  testFrames.clear();
  Object.assign(globalThis, {requestAnimationFrame: originalRequest, cancelAnimationFrame: originalCancel});
});
function advanceTestFrame(): void {
  const callbacks = [...testFrames.entries()];
  for (const [id, callback] of callbacks) {
    if (!testFrames.delete(id)) continue;
    callback(16);
  }
}

class TestElement {
  readonly children: TestElement[] = [];
  readonly style: Record<string, string> = {};
  readonly dataset: Record<string, string> = {};
  parent: TestElement | null = null;
  get parentElement(): TestElement | null { return this.parent; }
  clientHeight = 160;
  clientWidth = 300;
  clientLeft = 0;
  rectLeft = 0;
  rectTop = 0;
  rectWidth: number | undefined;
  rectHeight: number | undefined;
  scrollTop = 0;
  scrollLeft = 0;
  draggable = false;
  readonly listeners = new Map<string, Set<() => void>>();
  private ownTextContent = "";
  addEventListener(name: string, listener: () => void): void {
    if (!this.listeners.has(name)) this.listeners.set(name, new Set());
    this.listeners.get(name)!.add(listener);
  }
  removeEventListener(name: string, listener: () => void): void {
    this.listeners.get(name)?.delete(listener);
  }
  fire(name: string, event?: unknown): void {
    const current = (event ?? {}) as Record<string, unknown>;
    current.target ??= this;
    current.type ??= name;
    let stopped = false;
    const stop = current.stopPropagation as (() => void) | undefined;
    current.stopPropagation = () => { stopped = true; stop?.(); };
    const path: TestElement[] = [];
    let element: TestElement | null = this;
    while (element) { path.push(element); element = element.parent; }
    const bubbles = ["click", "dblclick", "pointerdown", "pointerover", "pointerout", "keydown",
      "dragstart", "dragend", "dragover", "dragleave", "drop"].includes(name);
    for (const element of path) {
      for (const listener of element.listeners.get(name) ?? []) {
        (listener as (event?: unknown) => void)(current);
      }
      if (!bubbles || stopped) break;
    }
  }
  className = "";
  readonly classList = {
    add: (...tokens: string[]): void => {
      const classes = new Set(this.className.split(/\s+/).filter(Boolean));
      tokens.forEach(token => classes.add(token));
      this.className = [...classes].join(" ");
    },
    remove: (...tokens: string[]): void => {
      const removed = new Set(tokens);
      this.className = this.className.split(/\s+/).filter(token => token && !removed.has(token)).join(" ");
    },
    contains: (token: string): boolean => this.className.split(/\s+/).includes(token),
    toggle: (token: string, force?: boolean): boolean => {
      const enabled = force ?? !this.classList.contains(token);
      if (enabled) this.classList.add(token); else this.classList.remove(token);
      return enabled;
    }
  };
  attributes: Record<string, string> = {};
  get id(): string { return this.attributes.id ?? ""; }
  set id(value: string) { this.setAttribute("id", value); }

  get textContent(): string {
    return this.ownTextContent + this.children.map(child => child.textContent).join("");
  }

  set textContent(value: string) {
    this.ownTextContent = value;
  }

  constructor(readonly tagName: string) {
    Object.defineProperty(this.style, "setProperty", {
      value: (name: string, value: string) => { this.style[name] = value; }
    });
  }

  append(...children: TestElement[]): void {
    for (const child of children) {
      child.remove();
      child.parent = this;
      this.children.push(child);
    }
  }

  insertBefore(child: TestElement, reference: TestElement | null): TestElement {
    if (reference === null) {this.append(child);return child;}
    if (child === reference) return child;
    if (reference.parent !== this) throw new Error("Reference child is not in this parent");
    child.remove();
    this.children.splice(this.children.indexOf(reference), 0, child);
    child.parent = this;
    return child;
  }

  remove(): void {
    if (!this.parent) return;
    const index = this.parent.children.indexOf(this);
    if (index >= 0) this.parent.children.splice(index, 1);
    this.parent = null;
  }

  contains(target: unknown): boolean {
    return target === this || this.children.some(child => child.contains(target));
  }

  querySelector<T extends Element = Element>(_selector: string): T | null {
    return this.querySelectorAll<T>(_selector)[0] ?? null;
  }

  querySelectorAll<T extends Element = Element>(selector: string): NodeListOf<T> {
    const matchesOne = (element: TestElement, value: string): boolean => {
      const className = value.match(/^\.([\w-]+)$/)?.[1];
      if (className !== undefined) return element.classList.contains(className);
      const action = value.match(/^\[data-action="([^"]+)"\]$/)?.[1];
      if (action !== undefined) return element.dataset.action === action;
      if (value === "button[data-action]") {
        return element.tagName.toLowerCase() === "button" && element.dataset.action !== undefined;
      }
      if (value === "button") return element.tagName.toLowerCase() === "button";
      if (value === "label") return element.tagName.toLowerCase() === "label";
      return false;
    };
    const matches = (element: TestElement): boolean => selector.split(",").some(value => matchesOne(element, value.trim()));
    const descendants: TestElement[] = [];
    const visit = (element: TestElement): void => {
      for (const child of element.children) {
        if (matches(child)) descendants.push(child);
        visit(child);
      }
    };
    visit(this);
    return descendants as unknown as NodeListOf<T>;
  }

  replaceChildren(...children: TestElement[]): void {
    this.children.forEach(child => { child.parent = null; });
    this.children.splice(0, this.children.length, ...children);
    children.forEach(child => { child.parent = this; });
  }

  setAttribute(name: string, value: string): void {
    this.attributes[name] = value;
    if (name === "style") {
      for (const property of Object.keys(this.style)) delete this.style[property];
      for (const declaration of value.split(";")) {
        const separator = declaration.indexOf(":");
        if (separator >= 0) this.style[declaration.slice(0, separator).trim()] = declaration.slice(separator + 1).trim();
      }
    }
  }

  getAttribute(name: string): string | null {
    return this.attributes[name] ?? null;
  }

  removeAttribute(name: string): void { delete this.attributes[name]; }

  getBoundingClientRect(): DOMRect {
    const width = this.rectWidth;
    const height = this.rectHeight;
    return {
      left: this.rectLeft,
      top: this.rectTop,
      right: this.rectLeft + (width ?? 0),
      bottom: this.rectTop + (height ?? 0),
      width,
      height
    } as DOMRect;
  }
}

function getGridRoot(wrapper: TestElement): TestElement { return wrapper.children[0]; }
function getScrollContainer(wrapper: TestElement): TestElement { return getGridRoot(wrapper).children[0]; }
function getContent(wrapper: TestElement): TestElement { return getScrollContainer(wrapper).children[0]; }

function mountHeaderFilterGrid(filterSeparator = ";") {
  const store = new HGridXStore([
    {name: "Ada", team: "Platform"},
    {name: "Grace", team: "Platform"},
    {name: "Ada", team: "Research"}
  ]);
  const grid = new HGridX([{bind: "name"}, {bind: "team"}], store, {filterSeparator});
  const wrapper = new TestElement("div");
  grid.mount(wrapper as unknown as HTMLElement);
  grid.openHeaderOption();
  const inputs = () => getContent(wrapper).children[0].children.at(-1)!.children
    .map(cell => cell.children[0] as TestElement & {value: string});
  const enter = (input: TestElement, overrides = {}) => input.fire("keydown", {
    key: "Enter", stopPropagation() {}, preventDefault() {}, ...overrides
  });
  return {grid, store, wrapper, inputs, enter};
}

test("header text filters commit on Enter or blur, combine columns with AND and tokens with OR", () => {
  const restore = installDragTestDom();
  const {grid, store, inputs, enter} = mountHeaderFilterGrid();
  try {
    const [name, team] = inputs();
    let notifications = 0;
    const unsubscribe = store.subscribe(() => { notifications++; });
    name.value = " Ada ; Grace ; ";
    name.fire("input");
    assert.equal(notifications, 0);
    assert.equal(store.getRowCount(), 3);
    enter(name);
    assert.equal(notifications, 1);
    name.fire("blur");
    enter(name);
    assert.equal(notifications, 1);
    team.value = "Research";
    team.fire("input");
    assert.equal(store.getRowCount(), 3);
    team.fire("blur");
    assert.equal(store.getRowCount(), 1);
    assert.equal(store.getValue(0, "team"), "Research");
    name.value = "Grace";
    name.fire("input");
    enter(name);
    assert.equal(store.getRowCount(), 0);
    name.value = "";
    name.fire("input");
    enter(name);
    assert.equal(store.getRowCount(), 1, "clearing one column retains the other condition");
    team.value = " ; ";
    team.fire("input");
    team.fire("blur");
    assert.equal(store.getRowCount(), 3);
    assert.equal(store.isFiltered(), false);
    unsubscribe();
  } finally { grid.destroy(); restore(); }
});

test("disabled Grid events ignore text filter drafts and commits, then resume normally", () => {
  const restore = installDragTestDom();
  const {grid, store, inputs, enter} = mountHeaderFilterGrid();
  try {
    store.loadData(Array.from({length: 100}, (_, index) => ({name: `Person ${index}`, team: "Platform"})));
    let filters = 0, selections = 0, headers = 0;
    grid.on("filterRow", () => { filters++; });
    grid.on("cellSelectionChange", () => { selections++; });
    grid.on("headerRender", () => { headers++; });
    grid.setEnabled(false);
    const [name] = inputs();
    name.value = "1";
    name.fire("input");
    enter(name);
    name.fire("blur");
    assert.equal(store.getRowCount(), 100);
    assert.equal(filters, 0);
    grid.selectCell(2, 0);
    assert.equal(store.getRowPosition(), 2, "explicit API mutations remain available");
    assert.equal(selections, 0);
    grid.redrawAll();
    assert.equal(headers, 0);
    grid.setEnabled(true);
    assert.equal(headers, 1);
    const [enabledName] = inputs();
    assert.equal(enabledName.value, "", "disabled drafts were not recorded");
    enabledName.value = "1";
    enabledName.fire("input");
    enter(enabledName);
    assert.equal(store.getRowCount(), 19);
    assert.equal(filters, 19);
    enabledName.fire("blur");
    assert.equal(filters, 19);
  } finally { grid.destroy(); restore(); }
});

test("disabling events during a callback stops remaining handlers and error dispatch", () => {
  const restore = installDragTestDom();
  const grid = new HGridX([{bind: "id"}], new HGridXStore([{id: 0}, {id: 1}]));
  try {
    grid.mount(new TestElement("div") as unknown as HTMLElement);
    let remaining = 0, errors = 0;
    const disable = () => { grid.setEnabled(false); throw new Error("disabled in handler"); };
    grid.on("cellSelectionChange", disable);
    grid.on("cellSelectionChange", () => { remaining++; });
    grid.on("error", () => { errors++; });
    grid.selectCell(0, 0);
    assert.equal(remaining, 0);
    assert.equal(errors, 0);
    grid.off("cellSelectionChange", disable);
    grid.setEnabled(true);
    grid.selectCell(1, 0);
    assert.equal(remaining, 1);
  } finally { grid.destroy(); restore(); }
});

test("event disable cancels pending selection, resize and header reorder without committing", () => {
  const restore = installDragTestDom();
  const documentEvents = new TestElement("document");
  Object.assign(document, {
    addEventListener: documentEvents.addEventListener.bind(documentEvents),
    removeEventListener: documentEvents.removeEventListener.bind(documentEvents)
  });
  const grid = new HGridX([{bind: "a", text: "A", width: 100}, {bind: "b", text: "B", width: 100}],
    new HGridXStore([{a: 1, b: 2}]), {columnDraggable: true});
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper);
    Object.assign(root, {focus() {}});
    const noPointers = () => {
      for (const type of ["pointermove", "pointerup", "pointercancel"]) assert.equal(documentEvents.listeners.get(type)?.size ?? 0, 0);
    };
    getContent(wrapper).children[2].children[0].children[0].fire("pointerdown", {button: 0, clientX: 0, clientY: 0});
    grid.setEnabled(false);
    noPointers();
    documentEvents.fire("pointermove", {clientX: 50, clientY: 0});
    assert.deepEqual(grid.getSelectedCells(), []);
    grid.setEnabled(true);
    let head = getContent(wrapper).children[0];
    const handle = head.children[0].children[0].children.find(child => child.className === "hgx__column-resizer")!;
    handle.fire("pointerdown", {button: 2, clientX: 10, preventDefault() {}});
    documentEvents.fire("pointermove", {clientX: 60});
    documentEvents.fire("pointerup", {type: "pointerup"});
    assert.equal(grid.getColumnDefinition(0)?.width, 100);
    handle.fire("pointerdown", {button: 0, clientX: 10, preventDefault() {}});
    documentEvents.fire("pointermove", {clientX: 60});
    grid.setEnabled(false);
    noPointers();
    documentEvents.fire("pointerup", {type: "pointerup"});
    assert.equal(grid.getColumnDefinition(0)?.width, 100);
    grid.setEnabled(true);
    head = getContent(wrapper).children[0];
    const [a, b] = head.children[0].children;
    setDragRect(a, 0, 100); setDragRect(b, 100, 100);
    a.fire("dragstart", createDragEvent().event);
    b.fire("dragover", createDragEvent(null, 190).event);
    grid.setEnabled(false);
    b.fire("drop", createDragEvent(null, 190).event);
    assert.deepEqual([grid.getColumnBind(0), grid.getColumnBind(1)], ["a", "b"]);
    assertDragShading(head);
    let prevented = false;
    a.fire("dragstart", {preventDefault() { prevented = true; }});
    assert.equal(prevented, true);
  } finally { grid.destroy(); restore(); }
});

test("header text filters reapply retained text after load without duplicate Enter or blur commits", () => {
  const restore = installDragTestDom();
  const {grid, store, inputs, enter} = mountHeaderFilterGrid();
  try {
    const rows = Array.from({length: 100}, (_, index) => ({name: `Person ${index}`, team: "Platform"}));
    store.loadData(rows);
    const [name] = inputs();
    name.value = "1";
    name.fire("input");
    let callbacks = 0;
    grid.on("filterRow", () => { callbacks++; });
    enter(name);
    assert.equal(store.getRowCount(), 19);
    assert.equal(callbacks, 19);
    for (const commit of [() => enter(name), () => name.fire("blur")]) {
      store.loadData(rows.map(row => ({...row})));
      assert.equal(store.getRowCount(), 100, "load itself does not automatically reapply the filter");
      assert.equal(name.value, "1");
      assert.equal(inputs()[0], name);
      const before: number = callbacks;
      commit();
      assert.equal(store.getRowCount(), 19);
      assert.equal(callbacks, before + 19);
      enter(name);
      name.fire("blur");
      assert.equal(callbacks, before + 19, "repeat commits on the same data stay deduplicated");
    }
    store.loadData([]);
    enter(name);
    assert.equal(store.getRowCount(), 0);
    store.loadData(rows);
    enter(name);
    assert.equal(store.getRowCount(), 19);
  } finally { grid.destroy(); restore(); }
});

test("header text filters reapply after an external Store filter change", () => {
  const restore = installDragTestDom();
  const {grid, store, inputs, enter} = mountHeaderFilterGrid();
  try {
    const [name] = inputs();
    name.value = "Grace";
    name.fire("input");
    enter(name);
    assert.equal(store.getRowCount(), 1);

    store.resetFilter();
    assert.equal(store.getRowCount(), 3);
    enter(name);
    assert.equal(store.getRowCount(), 1);

    store.filterData(row => row.team === "Platform");
    assert.equal(store.getRowCount(), 2);
    enter(name);
    assert.equal(store.getRowCount(), 1);
  } finally { grid.destroy(); restore(); }
});

test("store event batching after load resets filter cache and selection accessibility", () => {
  const restore = installDragTestDom();
  const {grid, store, wrapper, inputs, enter} = mountHeaderFilterGrid();
  try {
    const rows = Array.from({length: 20}, (_, index) => ({name: `Person ${index}`, team: "Platform"}));
    const replacement = [{name: "Fresh", team: "Platform"}];
    store.loadData(rows);
    const [name] = inputs();
    name.value = "1";
    enter(name);
    assert.equal(store.getRowCount(), 11);
    grid.selectCell(0, 0);
    const root = getGridRoot(wrapper);
    assert.ok(root.getAttribute("aria-activedescendant"));
    store.suspendEvents();
    store.loadData(replacement);
    store.resumeEvents();
    assert.equal(store.getRowCount(), 1);
    assert.equal((grid as unknown as {appliedHeaderFilterSignature: string | null}).appliedHeaderFilterSignature, null);
    advanceTestFrame();
    assert.equal(root.getAttribute("aria-rowcount"), "1");
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    assert.deepEqual(grid.getSelectedCells(), []);
    assert.equal(inputs()[0].value, "1");
    enter(inputs()[0]);
    assert.equal(store.getRowCount(), 0);
  } finally { grid.destroy(); restore(); }
});

test("header text filters ignore composition Enter and other keys, then commit the finished value", () => {
  const restore = installDragTestDom();
  const {grid, store, inputs, enter} = mountHeaderFilterGrid("|");
  try {
    const [name] = inputs();
    name.value = "Grace|Nobody";
    name.fire("input");
    name.fire("compositionstart");
    enter(name);
    assert.equal(store.getRowCount(), 3);
    name.fire("compositionend");
    enter(name, {isComposing: true});
    enter(name, {keyCode: 229});
    enter(name, {key: "a"});
    assert.equal(store.getRowCount(), 3);
    enter(name);
    assert.equal(store.getRowCount(), 1);
    assert.equal(store.getValue(0, "name"), "Grace");
  } finally { grid.destroy(); restore(); }
});

test("header text drafts survive redraw and close while reset clears conditions and destroy prevents commits", () => {
  const restore = installDragTestDom();
  const {grid, store, wrapper, inputs, enter} = mountHeaderFilterGrid();
  try {
    let [name] = inputs();
    name.value = "Grace";
    name.fire("input");
    grid.closeHeaderOption();
    assert.equal(store.getRowCount(), 3);
    grid.openHeaderOption();
    [name] = inputs();
    assert.equal(name.value, "Grace");
    name.fire("blur");
    assert.equal(store.getRowCount(), 1);
    grid.redrawAll();
    [name] = inputs();
    let notifications = 0;
    const unsubscribe = store.subscribe(() => { notifications++; });
    name.fire("blur");
    assert.equal(notifications, 0);
    grid.resetColumnDefinitions();
    assert.equal(store.getRowCount(), 3);
    [name] = inputs();
    assert.equal(name.value, "", "column reset clears the UI draft under B1");
    enter(name);
    assert.equal(store.getRowCount(), 3, "Enter after reset does not resurrect the cleared text");
    grid.resetHeaderOption();
    grid.openHeaderOption();
    [name] = inputs();
    assert.equal(name.value, "");
    assert.equal(store.getRowCount(), 3);
    grid.destroy();
    name.value = "Grace";
    enter(name);
    name.fire("blur");
    assert.equal(store.getRowCount(), 3);
    assert.equal(wrapper.children.length, 0);
    unsubscribe();
  } finally { grid.destroy(); restore(); }
});

type DragTestColumn = {
  text: string | readonly string[];
  bind: string;
  width?: number;
  fixed?: boolean;
  noDrag?: boolean;
};

function installDragTestDom(): () => void {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  const previousNode = globalThis.Node;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    Node: TestElement,
    document: {createElement: (tag: string) => new TestElement(tag)}
  });
  return () => {
    Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});
    if (previousNode === undefined) Reflect.deleteProperty(globalThis, "Node");
    else Object.assign(globalThis, {Node: previousNode});
  };
}

function mountDragGrid(columns: DragTestColumn[]) {
  const row = Object.fromEntries(columns.map(column => [column.bind, column.bind]));
  const store = new HGridXStore([row]);
  const grid = new HGridX(columns, store, {columnDraggable: true, overscanRows: 0});
  const wrapper = new TestElement("div");
  grid.mount(wrapper as unknown as HTMLElement);
  const table = getContent(wrapper);
  for (const row of table.children[0].children) for (const cell of row.children) setDragRect(cell, 0, 100);
  return {
    grid,
    store,
    wrapper,
    root: getGridRoot(wrapper),
    table,
    head: table.children[0],
    body: table.children[2]
  };
}

function getFirstRowHeader(head: TestElement, text: string): TestElement {
  const cell = head.children[0].children.find(candidate => candidate.textContent === text);
  if (!cell) throw new Error(`Missing first-row header ${text}`);
  if (cell.rectWidth === undefined) setDragRect(cell, 0, 100);
  return cell;
}

function getHeaderCell(head: TestElement, rowIndex: number, text: string): TestElement {
  const cell = head.children[rowIndex]?.children.find(candidate => candidate.textContent === text);
  if (!cell) throw new Error(`Missing header cell ${text} in row ${rowIndex}`);
  return cell;
}

function setDragRect(cell: TestElement, left: number, width: number): void {
  cell.rectLeft = left;
  cell.rectWidth = width;
  cell.rectTop = 0;
  cell.rectHeight = 32;
}

function createDragEvent(relatedTarget: unknown = null, clientX = 0) {
  let defaultPrevented = false;
  return {
    event: {
      relatedTarget,
      clientX,
      dataTransfer: {setData: (_type: string, _value: string) => undefined},
      preventDefault: () => {defaultPrevented = true;}
    },
    defaultPrevented: () => defaultPrevented
  };
}

function assertDragShading(head: TestElement, left?: TestElement, right?: TestElement): void {
  const cells = head.children.flatMap(row => row.children);
  assert.deepEqual(cells.filter(cell => cell.classList.contains("hgx__header-cell--drop-right")), left ? [left] : []);
  assert.deepEqual(cells.filter(cell => cell.classList.contains("hgx__header-cell--drop-left")), right ? [right] : []);
}

test("HGridX renders flat Store rows, redraws from public notifications, and unsubscribes on destroy", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    document: {createElement: (tagName: string) => new TestElement(tagName)}
  });

  try {
    const original = [{name: "Ada", score: 10}, {name: "Grace", score: 20}];
    const store = new HGridXStore(original, {name: "string", score: "number"});
    const grid = new HGridX([
      {bind: "name", width: 140},
      {text: "Score", bind: "score", align: "right", headerAlign: "center"},
      {text: "Hidden", bind: "name", width: 0}
    ], store, {defaultCellWidth: 96});
    const wrapper = new TestElement("div");

    grid.mount(wrapper as unknown as HTMLElement);
    assert.equal(grid.getColumnCount(), 3);
    assert.equal(grid.getColumnBind(1), "score");
    assert.equal(grid.getColumnBind(99), "");
    assert.equal(grid.getColumnDefinition(-1), null);
    assert.equal(grid.getColumnDefinition(0)?.width, 140);
    grid.setColumnWidth(1, -20);
    assert.equal(grid.getColumnDefinition(1)?.width, 0);
    assert.equal(grid.getColumnDefinition(1)?.bind, "score");
    grid.updateColumnDefinition(1, {text: "Updated", width: 200});
    assert.equal(grid.getColumnDefinition(1)?.text, "Updated");
    assert.equal(grid.getColumnDefinition(1)?.width, 200);
    grid.updateColumnDefinition(1, {width: 240});
    assert.equal(grid.getColumnDefinition(1)?.text, "Updated");
    assert.equal(grid.getColumnDefinition(1)?.width, 240);
    grid.resetColumnDefinitions();
    assert.equal(grid.getColumnDefinition(1)?.text, "Score");
    assert.equal(grid.getColumnDefinition(1)?.width, undefined);
    const root = getScrollContainer(wrapper);
    const table = root.children[0];
    const head = table.children[0];
    const body = table.children[2];
    assert.deepEqual(head.children[0].children.map(cell => cell.textContent), ["name", "Score"]);
    assert.equal(head.children[0].children[0].style.width, "140px");
    assert.equal(head.children[0].children[0].style.textAlign ?? "", "");
    assert.equal(head.children[0].children[1].style.textAlign, "center");
    assert.equal(body.children[0].children[1].style.textAlign, "right");
    assert.deepEqual(body.children.map(row => row.children.map(cell => cell.textContent)), [
      ["Ada", "10"], ["Grace", "20"]
    ]);

    store.setValue(0, "name", "<b>Ada</b>");
    advanceTestFrame();
    assert.equal(body.children[0].children[0].textContent, "<b>Ada</b>");
    assert.equal(body.children[0].children[0].children.length, 0);

    store.addRow();
    advanceTestFrame();
    assert.equal(body.children.length, 3);
    store.loadData([]);
    advanceTestFrame();
    assert.equal(body.children.length, 1);
    assert.equal(body.children[0].children[0].textContent, "No data available");
    assert.equal(body.children[0].children[0].style.width, "300px");

    grid.setNoDataMessage("Nothing here");
    assert.equal(body.children[0].children[0].textContent, "Nothing here");
    const newRow = store.addRow();
    assert.equal(store.setValue(newRow, "name", "New person"), true);
    assert.equal(store.setValue(newRow, "score", 0), true);
    advanceTestFrame();
    assert.deepEqual(body.children[0].children.map(cell => cell.textContent), ["New person", "0"]);
    grid.destroy();
    assert.equal(wrapper.children.length, 0);
    store.loadData([{name: "After destroy", score: 0}]);
    assert.equal(wrapper.children.length, 0);
    assert.equal(store.getRowCount(), 1);
  } finally {
    Object.assign(globalThis, {
      HTMLElement: previousHTMLElement,
      document: previousDocument
    });
  }
});

test("resize guide stays aligned in the unscrolled overlay after horizontal scrolling", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    document: {createElement: (tagName: string) => new TestElement(tagName)}
  });

  try {
    const grid = new HGridX([{bind: "a", width: 200}, {bind: "b", width: 200}], new HGridXStore([{a: 1, b: 2}]));
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);

    const root = getGridRoot(wrapper);
    const scrollContainer = getScrollContainer(wrapper);
    const guide = root.children[1];
    root.rectLeft = 100;
    root.clientLeft = 2;
    scrollContainer.scrollLeft = 260;
    (grid as unknown as {updateResizeGuide(clientX: number): void}).updateResizeGuide(500);

    assert.equal(root.children[0], scrollContainer);
    assert.equal(root.children[1], guide);
    assert.equal(guide.style.left, "396px");
    assert.equal(root.rectLeft + root.clientLeft + Number.parseFloat(guide.style.left) + 2, 500);
    grid.destroy();
  } finally {
    Object.assign(globalThis, {
      HTMLElement: previousHTMLElement,
      document: previousDocument
    });
  }
});

test("filter popup is owned by the Grid overlay, uses click coordinates, clamps to the overlay, and leaves with Grid teardown", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  const body = new TestElement("body");
  Object.assign(globalThis, {document: {
    body,
    createElement: (tagName: string) => {
      const element = new TestElement(tagName);
      if (tagName === "div") {
        element.rectWidth = 160;
        element.rectHeight = 228;
      }
      return element;
    },
    createTextNode: (text: string) => Object.assign(new TestElement("#text"), {textContent: text})
  }});
  Object.assign(globalThis, {HTMLElement: TestElement});

  try {
    const grid = new HGridX([{bind: "a"}], new HGridXStore([]));
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const gridRoot = getGridRoot(wrapper);
    const overlay = gridRoot.children[2];
    overlay.rectLeft = 100;
    overlay.rectTop = 40;
    overlay.clientWidth = 600;
    overlay.clientHeight = 400;
    const openFilterPopup = (grid as unknown as {
      openFilterPopup(columnIndex: number, event?: MouseEvent): void;
    }).openFilterPopup;

    openFilterPopup.call(grid, 0, {clientX: 211, clientY: 88, detail: 1} as MouseEvent);
    const popup = overlay.children[0];
    assert.ok(popup);
    assert.equal(popup.parent, overlay);
    assert.equal(gridRoot.contains(popup), true);
    assert.equal(body.contains(popup), false);
    assert.equal(popup.style.left, "111px");
    assert.equal(popup.style.top, "48px");

    openFilterPopup.call(grid, 0, {clientX: 790, clientY: 590, detail: 1} as MouseEvent);
    assert.equal(popup.style.left, "440px");
    assert.equal(popup.style.top, "172px");

    openFilterPopup.call(grid, 0, {clientX: -20, clientY: -15, detail: 1} as MouseEvent);
    assert.equal(popup.style.left, "0px");
    assert.equal(popup.style.top, "0px");

    grid.destroy();
    assert.equal(wrapper.children.length, 0);
    assert.equal(wrapper.contains(popup), false);
  } finally {
    Object.assign(globalThis, {
      HTMLElement: previousHTMLElement,
      document: previousDocument
    });
  }
});

test("filter popup falls back to the option opener position without a mouse click", () => {
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    document: {createElement: (tagName: string) => new TestElement(tagName)}
  });

  try {
    const grid = new HGridX([{bind: "a"}], new HGridXStore([]));
    const popup = new TestElement("div");
    popup.rectWidth = 160;
    popup.rectHeight = 228;
    const optionMenu = new TestElement("div");
    optionMenu.rectLeft = 180;
    optionMenu.rectTop = 40;
    optionMenu.rectWidth = 120;
    optionMenu.rectHeight = 100;
    const overlay = new TestElement("div");
    overlay.rectLeft = 100;
    overlay.rectTop = 40;
    overlay.clientWidth = 600;
    overlay.clientHeight = 400;
    Object.assign(grid as unknown as Record<string, unknown>, {
      filterPopup: popup,
      optionMenu,
      optionColumnIndex: 0,
      optionMenuMousePosition: {left: 211, top: 64},
      dimmedOverlay: overlay
    });
    const openFilterPopup = (grid as unknown as {
      openFilterPopup(columnIndex: number, event?: MouseEvent): void;
    }).openFilterPopup;

    openFilterPopup.call(grid, 0, {clientX: 500, clientY: 300, detail: 0} as MouseEvent);
    assert.equal(popup.style.left, "111px");
    assert.equal(popup.style.top, "24px");

    Object.assign(grid as unknown as Record<string, unknown>, {
      optionColumnIndex: 0,
      optionMenuMousePosition: null
    });
    openFilterPopup.call(grid, 0, {clientX: 500, clientY: 300, detail: 0} as MouseEvent);
    assert.equal(popup.style.left, "80px");
    assert.equal(popup.style.top, "0px");
    optionMenu.style.display = "flex";
    openFilterPopup.call(grid, 0, {clientX: 500, clientY: 300, detail: 1} as MouseEvent);
    assert.equal(popup.style.left, "80px", "visible option menu takes priority over the Filter button click");
    assert.equal(popup.style.top, "0px");
  } finally {
    Object.assign(globalThis, {document: previousDocument});
  }
});

test("callback snapshots protect selection tuples and Header metadata without freezing live references", () => {
  const restore = installDragTestDom();
  const rows = [{id: 0}, {id: 1}];
  const grid = new HGridX([{bind: "id", text: "ID"}], new HGridXStore(rows));
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const errors: unknown[] = [], selections: Record<string, unknown>[] = [];
    grid.on("error", event => { assert.equal(Object.isFrozen(event), true); errors.push(event.source); });
    grid.on("cellSelectionChange", event => { (event.selectedCells as unknown as number[][]).push([999, 999]); });
    grid.on("cellSelectionChange", event => { (event.selectedCells as unknown as number[][])[0][0] = 999; });
    grid.on("cellSelectionChange", event => { (event as {row: number}).row = 999; });
    grid.on("cellSelectionChange", event => { selections.push(event); });
    grid.selectCell(0, 0);
    assert.deepEqual(selections[0].selectedCells, [[0, 0]]);
    assert.equal(selections[0].row, 0);
    assert.deepEqual(errors, ["cellSelectionChange", "cellSelectionChange", "cellSelectionChange"]);
    assert.equal(Object.isFrozen(selections[0]), true);
    assert.equal(Object.isFrozen(selections[0].selectedCells), true);
    assert.equal(Object.isFrozen((selections[0].selectedCells as unknown as number[][])[0]), true);
    assert.equal(Object.isFrozen(grid), false);
    grid.selectCell(1, 0);
    assert.deepEqual(selections[0].selectedCells, [[0, 0]], "retained snapshot survives later selections");
    assert.deepEqual(selections[1].selectedCells, [[1, 0]]);
    let headers: Array<{col: number; element: unknown}> = [];
    grid.on("headerRender", event => { (event.headerCells as unknown as unknown[]).push({col: 999}); });
    grid.on("headerRender", event => { (event.headerCells as unknown as Array<{col: number}>)[0].col = 999; });
    grid.on("headerRender", event => { headers = event.headerCells as unknown as typeof headers; });
    grid.redrawAll();
    assert.equal(headers.length, 1); assert.equal(headers[0].col, 0);
    assert.equal(Object.isFrozen(headers), true); assert.equal(Object.isFrozen(headers[0]), true);
    assert.equal(Object.isFrozen(headers[0].element), false);
    const filterRows: unknown[] = [];
    grid.on("filterRow", event => { (event as {rowIndex: number}).rowIndex = 999; });
    grid.on("filterRow", event => { filterRows.push(event.rowIndex); assert.equal(event.rowData, rows[1]); return false; });
    const input = getContent(wrapper).children[0].children.at(-1)!.children[0].children[0] as TestElement & {value: string};
    input.value = "1"; input.fire("input"); input.fire("blur");
    assert.deepEqual(filterRows, [1]);
    assert.equal(Object.isFrozen(rows[1]), false);
    assert.equal(errors.filter(source => source === "headerRender").length, 2);
    assert.equal(errors.filter(source => source === "filterRow").length, 1);
  } finally { grid.destroy(); restore(); }
});

test("headerRender fires when the Header filter row is closed", () => {
  const restore = installDragTestDom();
  const grid = new HGridX([{bind: "id", text: "ID"}], new HGridXStore([{id: 1}]));
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    let headerCells: unknown[] = [];
    grid.on("headerRender", event => { headerCells = event.headerCells as unknown as unknown[]; });
    grid.closeHeaderOption();
    assert.equal(getContent(wrapper).children[0].children.at(-1)?.className, "hgx__header-row");
    assert.equal(headerCells.length, 1);
  } finally { grid.destroy(); restore(); }
});

test("destroy during initial Header creation prevents mount observers from being installed", () => {
  const restore = installDragTestDom();
  const previousObserver = globalThis.ResizeObserver;
  const observers: Array<{observed: boolean}> = [];
  class FakeResizeObserver {
    private readonly record = {observed: false};
    constructor(_callback: ResizeObserverCallback) { observers.push(this.record); }
    observe(): void { this.record.observed = true; }
    disconnect(): void { this.record.observed = false; }
  }
  Object.assign(globalThis, {ResizeObserver: FakeResizeObserver});
  try {
    const grid = new HGridX([{bind: "id", text: "ID"}], new HGridXStore([{id: 1}]));
    const wrapper = new TestElement("div");
    grid.on("headerRender", () => grid.destroy());
    grid.mount(wrapper as unknown as HTMLElement);
    assert.equal(observers.length, 0);
    assert.equal(wrapper.children.length, 0);
  } finally {
    Object.assign(globalThis, {ResizeObserver: previousObserver});
    restore();
  }
});

test("Header and Body delegate cell events once across redraw and removed cells stop dispatching", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore([{id: 0}, {id: 1}]);
  const grid = new HGridX([{bind: "id", text: ["Group", "ID"]}], store);
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    Object.assign(getGridRoot(wrapper), {focus() {}});
    const head = getContent(wrapper).children[0], body = getContent(wrapper).children[2];
    const counts = () => [head.listeners.get("click")?.size, head.listeners.get("dblclick")?.size,
      ...["pointerdown", "pointerover", "click", "dblclick"].map(type => body.listeners.get(type)?.size)];
    assert.deepEqual(counts(), [1, 1, 1, 1, 1, 1]);
    const checkCells = () => {
      for (const row of head.children) for (const cell of row.children.filter(cell => cell.classList.contains("hgx__header-cell"))) {
        assert.equal(cell.listeners.get("click")?.size ?? 0, 0);
        assert.equal(cell.listeners.get("dblclick")?.size ?? 0, 0);
      }
      for (const row of body.children) for (const cell of row.children) {
        for (const type of ["pointerdown", "pointerover", "pointerenter", "click", "dblclick"]) assert.equal(cell.listeners.get(type)?.size ?? 0, 0);
      }
    };
    checkCells();
    const received: Record<string, unknown>[] = [];
    for (const type of ["cellClick", "cellDblClick", "headerClick", "headerDblClick"] as const) grid.on(type, event => { received.push(event); });
    const cell = body.children[0].children[0];
    const span = new TestElement("span");
    cell.append(span);
    span.fire("click");
    span.fire("dblclick");
    assert.equal(received.length, 2);
    assert.equal(received[0].element, cell);
    assert.equal(received[0].value, 0);
    const header = head.children[0].children[0];
    const label = Object.assign(new TestElement("span"), {textContent: "extra"});
    header.append(label);
    label.fire("click");
    label.fire("dblclick");
    assert.equal(received.length, 4);
    assert.equal(received[2].element, header);
    assert.equal(received[2].text, "Group");
    assert.equal(received[2].row, 0);
    grid.redrawAll();
    store.loadData([{id: 42}]);
    assert.deepEqual(counts(), [1, 1, 1, 1, 1, 1]);
    checkCells();
    span.fire("click");
    label.fire("click");
    assert.equal(received.length, 4);
    body.children[0].children[0].fire("click");
    assert.equal(received.length, 5);
    assert.equal(received[4].value, 42);
    grid.setEnabled(false);
    body.children[0].children[0].fire("dblclick");
    assert.equal(received.length, 5);
    grid.destroy();
    assert.deepEqual(counts(), [0, 0, 0, 0, 0, 0]);
  } finally { grid.destroy(); restore(); }
});

test("cell IDs are unique per Grid and active descendant follows the rendered cell lifecycle", () => {
  const restore = installDragTestDom();
  const rows = Array.from({length: 100}, (_, id) => ({id}));
  const store = new HGridXStore(rows);
  const first = new HGridX([{bind: "id"}], store, {overscanRows: 0});
  const second = new HGridX([{bind: "id"}], store, {overscanRows: 0});
  const a = new TestElement("div"), b = new TestElement("div");
  try {
    first.mount(a as unknown as HTMLElement);
    second.mount(b as unknown as HTMLElement);
    const root = getGridRoot(b);
    const id = (wrapper: TestElement, row = 0) => (getContent(wrapper).children[2].children[row].children[0] as unknown as {id: string}).id;
    assert.equal(id(a), ""); assert.equal(id(b), "");
    first.selectCell(0, 0); second.selectCell(0, 0);
    assert.notEqual(id(a), id(b));
    const initial = id(b);
    assert.equal(root.getAttribute("aria-activedescendant"), initial);
    second.redrawAll();
    assert.equal(id(b), initial);
    second.selectCell(50, 0);
    assert.equal(root.getAttribute("aria-activedescendant"), null, "offscreen API selection must not reference absent DOM");
    second.ensureCellVisible(50, 0);
    const active = root.getAttribute("aria-activedescendant");
    assert.ok(active);
    second.ensureCellVisible(0, 0);
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    assert.deepEqual(second.getSelectedCells(), [[50, 0]]);
    second.ensureCellVisible(50, 0);
    assert.equal(root.getAttribute("aria-activedescendant"), active);
    b.clientHeight = 0;
    second.redrawBody();
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    b.clientHeight = 160;
    second.redrawBody();
    assert.equal(root.getAttribute("aria-activedescendant"), active);
    store.loadData(rows);
    advanceTestFrame();
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    assert.equal(id(b), "");
    second.selectCell(0, 0);
    assert.equal(id(b), initial);
    second.destroy();
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    first.selectCell(0, 0);
    assert.equal(getGridRoot(a).getAttribute("aria-activedescendant"), id(a));
  } finally { first.destroy(); second.destroy(); restore(); }
});

test("Ctrl/Cmd+A selects the current view, excludes columns and exits on explicit selection", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore([{id: 0}, {id: 1}, {id: 2}]);
  const grid = new HGridX([{bind: "id", noSelect: true}, {bind: "id"}, {bind: "id", width: 0}, {bind: "id"}], store);
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper);
    Object.assign(root, {focus() {}});
    const key = (key: string, modifier: "ctrlKey" | "metaKey" = "ctrlKey") => {
      let prevented = false;
      root.fire("keydown", {target: root, key, [modifier]: true, preventDefault() { prevented = true; }});
      return prevented;
    };
    const events: Record<string, unknown>[] = [];
    grid.on("cellSelectionChange", event => { events.push(event); });
    assert.equal(key("a"), true);
    assert.deepEqual(grid.getSelectedCells(), [[0, 1], [0, 3], [1, 1], [1, 3], [2, 1], [2, 3]]);
    assert.equal(events.length, 1);
    assert.deepEqual(events[0].selectedCells, grid.getSelectedCells());
    assert.equal(store.getRowPosition(), 0);
    const cells = getContent(wrapper).children[2].children.flatMap(row => row.children);
    assert.equal(cells.filter(cell => cell.classList.contains("hgx__cell--selected")).length, 6);
    store.filterData(row => row.id < 2);
    assert.equal(grid.getSelectedCells().length, 4);
    grid.setColumnWidth(3, 0);
    assert.deepEqual(grid.getSelectedCells(), [[0, 1], [1, 1]]);
    grid.setColumnWidth(3, 80);
    assert.equal(grid.getSelectedCells().length, 4);
    key("A", "metaKey");
    root.fire("keydown", {target: root, key: "ArrowDown", preventDefault() {}});
    assert.deepEqual(grid.getSelectedCells(), [[1, 1]]);
    key("a");
    getContent(wrapper).children[2].children[0].children[2].fire("click", {ctrlKey: true});
    assert.deepEqual(grid.getSelectedCells(), [[0, 3]], "Ctrl click exits all-selection before normal toggling");
    key("a");
    grid.selectCell(1, 1);
    assert.deepEqual(grid.getSelectedCells(), [[1, 1]]);
    key("a");
    store.loadData([]);
    assert.equal(key("a"), true);
    assert.deepEqual(grid.getSelectedCells(), []);
    store.loadData([{id: 4}]);
    assert.deepEqual(grid.getSelectedCells(), []);
    key("a");
    grid.updateColumnDefinition(1, {noSelect: true});
    assert.deepEqual(grid.getSelectedCells(), [[0, 3]]);
    grid.updateColumnDefinition(3, {noSelect: true});
    key("a");
    assert.deepEqual(grid.getSelectedCells(), []);
  } finally { grid.destroy(); restore(); }
});

for (const modifier of ["ctrlKey", "metaKey"]) test(`all-selection to ${modifier} click refreshes selection DOM and keeps later toggles incremental`, () => {
  const restore = installDragTestDom();
  const grid = new HGridX([{bind: "a"}, {bind: "b"}], new HGridXStore(
    Array.from({length: 5}, (_, row) => ({a: row, b: row + 10}))));
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper);
    Object.assign(root, {focus() {}});
    root.fire("keydown", {target: root, key: "a", [modifier]: true, preventDefault() {}});
    const table = getContent(wrapper), head = table.children[0], body = table.children[2];
    const cells = body.children.flatMap(row => row.children);
    assert.equal(cells.filter(cell => cell.classList.contains("hgx__cell--selected")).length, 10);
    const clicked = body.children[2].children[1];
    clicked.fire("click", {[modifier]: true});
    assert.deepEqual(grid.getSelectedCells(), [[2, 1]]);
    for (const cell of cells) {
      assert.equal(cell.classList.contains("hgx__cell--selected"), cell === clicked);
      assert.equal(cell.getAttribute("aria-selected"), cell === clicked ? "true" : "false");
    }
    assert.deepEqual(head.children[0].children.map(cell => cell.classList.contains("hgx__header-cell--selected")), [false, true]);
    const internal = grid as any;
    const update = internal.updateRenderedCellSelection.bind(grid);
    let updates = 0;
    internal.updateRenderedCellSelection = (...args: any[]) => { updates++; return update(...args); };
    body.children[3].children[0].fire("click", {[modifier]: true});
    assert.deepEqual(grid.getSelectedCells(), [[2, 1], [3, 0]]);
    assert.equal(updates, 1, "ordinary modifier clicks still refresh only the changed cell");
  } finally { grid.destroy(); restore(); }
});

test("all-selection stays compact during selection and redraw without snapshot consumers", () => {
  const restore = installDragTestDom();
  const grid = new HGridX(Array.from({length: 10}, () => ({bind: "id"})),
    new HGridXStore(Array.from({length: 100000}, (_, id) => ({id}))));
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper);
    const original = grid.getSelectedCells.bind(grid);
    Object.assign(grid, {getSelectedCells() { throw new Error("unexpected coordinate expansion"); }});
    root.fire("keydown", {target: root, key: "a", ctrlKey: true, preventDefault() {}});
    grid.redrawAll();
    const internal = grid as unknown as {allSelected: boolean; selectedCells: Set<string>};
    assert.equal(internal.allSelected, true);
    assert.equal(internal.selectedCells.size, 0);
    assert.ok(getContent(wrapper).children[2].children[0].children.every(cell => cell.classList.contains("hgx__cell--selected")));
    Object.assign(grid, {getSelectedCells: original});
  } finally { grid.destroy(); restore(); }
});

test("Ctrl and Cmd arrows navigate boundaries and Shift extends from the original anchor", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 10}, (_, id) => ({id})));
  const grid = new HGridX(Array.from({length: 7}, (_, index) => ({bind: "id", width: [2, 6].includes(index) ? 0 : 100,
    noSelect: [0, 4].includes(index)})), store);
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper);
    const events: Record<string, unknown>[] = [];
    grid.on("cellSelectionChange", event => { events.push(event); });
    for (const modifier of ["ctrlKey", "metaKey"]) {
      for (const scenario of [
        {key: "ArrowUp", row: 0, col: 3, count: 4},
        {key: "ArrowDown", row: 9, col: 3, count: 7},
        {key: "ArrowLeft", row: 3, col: 1, count: 2},
        {key: "ArrowRight", row: 3, col: 5, count: 2}
      ]) {
        for (const shiftKey of [false, true]) {
          grid.selectCell(3, 3);
          events.length = 0;
          let prevented = false;
          const event = {target: root, key: scenario.key, [modifier]: true, shiftKey, preventDefault() { prevented = true; }};
          root.fire("keydown", event);
          assert.equal(prevented, true);
          assert.equal(store.getRowPosition(), scenario.row);
          assert.equal(events.length, 1);
          assert.equal(events[0].row, scenario.row);
          assert.equal(events[0].col, scenario.col);
          assert.equal(events[0].originalEvent, event);
          assert.equal(grid.getSelectedCells().length, shiftKey ? scenario.count : 1);
          assert.ok(grid.getSelectedCells().every(([, col]) => [1, 3, 5].includes(col)));
          if (!shiftKey) assert.deepEqual(grid.getSelectedCells(), [[scenario.row, scenario.col]]);
        }
      }
    }
    grid.selectCell(3, 3);
    root.fire("keydown", {target: root, key: "ArrowDown", preventDefault() {}});
    assert.deepEqual(grid.getSelectedCells(), [[4, 3]], "ordinary arrows still move one cell");
    store.loadData([]);
    root.fire("keydown", {target: root, key: "ArrowDown", ctrlKey: true, preventDefault() {}});
    assert.deepEqual(grid.getSelectedCells(), []);
  } finally { grid.destroy(); restore(); }
});

test("selection commands synchronize Store position and notify once after DOM updates", () => {
  const restore = installDragTestDom();
  const documentEvents = new TestElement("document");
  Object.assign(document, {
    addEventListener: documentEvents.addEventListener.bind(documentEvents),
    removeEventListener: documentEvents.removeEventListener.bind(documentEvents)
  });
  const store = new HGridXStore([{id: 0}, {id: 1}, {id: 2}]);
  const grid = new HGridX([{bind: "id"}, {bind: "id"}], store);
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper);
    Object.assign(root, {focus() {}});
    const events: Array<{row: unknown; col: unknown; count: number; originalEvent: unknown}> = [];
    grid.on("cellSelectionChange", event => {
      assert.equal(store.getRowPosition(), event.row);
      assert.deepEqual(event.selectedCells, grid.getSelectedCells());
      const active = getContent(wrapper).children[2].children.flatMap(row => row.children)
        .filter(cell => cell.classList.contains("hgx__cell--active"));
      assert.equal(active.length, 1);
      assert.equal(Number(active[0].parentElement!.dataset.rowIndex), event.row);
      assert.equal(Number(active[0].dataset.columnIndex), event.col);
      events.push({row: event.row, col: event.col, count: grid.getSelectedCells().length, originalEvent: event.originalEvent});
    });
    grid.selectCell(0, 0);
    assert.equal(events.length, 1);
    assert.equal(events[0].originalEvent, undefined);
    const key = {target: root, key: "ArrowDown", preventDefault() {}};
    root.fire("keydown", key);
    assert.equal(events.length, 2);
    assert.equal(events[1].row, 1);
    assert.equal(events[1].originalEvent, key);
    grid.selectRange(0, 2, 0, 1);
    assert.equal(events.length, 3);
    assert.equal(events[2].count, 6);
    assert.equal(store.getRowPosition(), 2);
    const cell = (row: number, col: number) => getContent(wrapper).children[2].children[row].children[col];
    cell(0, 0).fire("pointerdown", {button: 0, clientX: 0, clientY: 0});
    documentEvents.fire("pointercancel");
    documentEvents.fire("pointermove", {clientX: 10, clientY: 0});
    assert.equal(events.length, 3, "pointercancel must end the pending selection");
    cell(1, 0).fire("click", {});
    assert.equal(events.length, 4);
    cell(2, 1).fire("click", {shiftKey: true});
    assert.equal(events.length, 5);
    cell(0, 1).fire("click", {ctrlKey: true});
    assert.equal(events.length, 6);
    cell(0, 0).fire("pointerdown", {button: 0, clientX: 0, clientY: 0});
    documentEvents.fire("pointermove", {clientX: 10, clientY: 0});
    assert.equal(events.length, 7);
    const nested = new TestElement("span");
    cell(0, 0).append(nested);
    nested.fire("pointerover", {buttons: 1, relatedTarget: cell(0, 0)});
    assert.equal(events.length, 7, "moving within the same cell must not repeat range selection");
    const drag = {buttons: 1};
    cell(2, 1).fire("pointerover", drag);
    assert.equal(events.length, 8);
    assert.equal(events[7].count, 6);
    assert.equal(events[7].originalEvent, drag);
    assert.equal(store.getRowPosition(), 2);
    documentEvents.fire("pointerup");
    grid.selectCell(-1, 999);
    assert.equal(events.length, 8);
    grid.setEnabled(false);
    grid.selectCell(1, 1);
    assert.equal(store.getRowPosition(), 1);
    assert.equal(events.length, 8);
  } finally { grid.destroy(); restore(); }
});

test("noSelect excludes pointer, API, ranges and keyboard targets and reconciles option changes", () => {
  const restore = installDragTestDom();
  const columns = [
    {bind: "id", noSelect: true}, {bind: "id"}, {bind: "id", noSelect: true},
    {bind: "id", width: 0}, {bind: "id"}, {bind: "id", noSelect: true}
  ];
  const store = new HGridXStore([{id: 0}, {id: 1}]);
  const grid = new HGridX(columns, store);
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper);
    Object.assign(root, {focus() {}});
    grid.selectCell(0, 1);
    grid.selectCell(1, 2);
    assert.deepEqual(grid.getSelectedCells(), [[0, 1]]);
    grid.selectRange(0, 1, 1, 4);
    assert.deepEqual(grid.getSelectedCells(), [[0, 1], [0, 4], [1, 1], [1, 4]]);
    grid.selectRange(0, 1, 0, 5);
    assert.equal(grid.getSelectedCells().length, 4, "invalid endpoints preserve existing selection");
    grid.selectCell(0, 1);
    const key = (key: string, shiftKey = false) => root.fire("keydown", {target: root, key, shiftKey, preventDefault() {}});
    key("ArrowRight");
    assert.deepEqual(grid.getSelectedCells(), [[0, 4]]);
    key("Home");
    assert.deepEqual(grid.getSelectedCells(), [[0, 1]]);
    key("End", true);
    assert.deepEqual(grid.getSelectedCells(), [[0, 1], [0, 4]]);
    let selections = 0, clicks = 0;
    grid.on("cellSelectionChange", () => { selections++; });
    grid.on("cellClick", () => { clicks++; });
    const excluded = getContent(wrapper).children[2].children[1].children[2];
    excluded.fire("pointerdown", {button: 0});
    excluded.fire("click", {ctrlKey: true});
    excluded.fire("click", {shiftKey: true});
    assert.equal(selections, 0);
    assert.equal(clicks, 2, "noSelect does not suppress cellClick");
    assert.equal(store.getRowPosition(), 0);
    assert.deepEqual(grid.getSelectedCells(), [[0, 1], [0, 4]]);
    grid.updateColumnDefinition(4, {noSelect: true});
    assert.deepEqual(grid.getSelectedCells(), [[0, 1]]);
    key("ArrowRight");
    assert.deepEqual(grid.getSelectedCells(), [[0, 1]]);
    grid.updateColumnDefinition(1, {noSelect: true});
    key("ArrowDown");
    grid.selectRange(0, 1, 0, 5);
    assert.deepEqual(grid.getSelectedCells(), []);
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    grid.updateColumnDefinition(1, {noSelect: false});
    grid.selectCell(0, 1);
    assert.deepEqual(grid.getSelectedCells(), [[0, 1]]);
  } finally { grid.destroy(); restore(); }
});

test("selection rejects invalid endpoints and reconciles selection, active cell and anchor after shrinking views", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 6}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id"}, {bind: "id", width: 0}, {bind: "id"}], store);
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper);
    grid.selectCell(1, 2);
    for (const [row, col] of [[-1, 999], [NaN, 0], [Infinity, 0], [0.5, 0], [6, 0], [0, -1], [0, 3], [0, 1]]) {
      grid.selectCell(row, col);
      grid.selectRange(0, row, 0, col);
      assert.deepEqual(grid.getSelectedCells(), [[1, 2]]);
    }
    grid.selectRange(5, 0, 2, 0);
    assert.equal(grid.getSelectedCells().length, 12, "reversed ranges skip hidden columns");
    store.filterData(row => row.id < 2);
    assert.deepEqual(grid.getSelectedCells(), [[0, 0], [0, 2], [1, 0], [1, 2]]);
    root.fire("keydown", {target: root, key: "ArrowRight", shiftKey: true, preventDefault() {}});
    assert.deepEqual(grid.getSelectedCells(), [[0, 0], [0, 2]], "invalid anchor recovers to first surviving selection");
    grid.selectRange(0, 1, 0, 2);
    store.deleteRow(1);
    assert.deepEqual(grid.getSelectedCells(), [[0, 0], [0, 2]]);
    root.fire("keydown", {target: root, key: "ArrowLeft", preventDefault() {}});
    assert.deepEqual(grid.getSelectedCells(), [[0, 0]], "invalid active cell recovers to last surviving selection");
    grid.setColumnWidth(0, 0);
    assert.deepEqual(grid.getSelectedCells(), []);
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    grid.selectCell(0, 2);
    store.filterData(() => false);
    assert.deepEqual(grid.getSelectedCells(), []);
    advanceTestFrame();
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    root.fire("keydown", {target: root, key: "ArrowDown", preventDefault() {}});
    grid.selectCell(0, 2);
    assert.deepEqual(grid.getSelectedCells(), []);
    store.loadData([{id: 10}]);
    grid.selectCell(0, 2);
    store.loadData([]);
    assert.deepEqual(grid.getSelectedCells(), []);
    advanceTestFrame();
    assert.equal(root.getAttribute("aria-activedescendant"), null);
  } finally { grid.destroy(); restore(); }
});

test("selection reconciliation skips viewport/value work and never enumerates range cells", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 1000}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id"}, {bind: "id"}], store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    grid.selectRange(999, 0, 1, 0);
    const internal = grid as any;
    let reconciles = 0;
    const original = internal.selectedCells.reconcile.bind(internal.selectedCells);
    internal.selectedCells.reconcile = (...args: unknown[]) => { reconciles++; return original(...args); };
    grid.getSelectedCells = () => { throw new Error("Reconciliation must not enumerate cells"); };
    internal.selectedCells.getSelectedCells = grid.getSelectedCells;
    const viewport = getScrollContainer(wrapper);
    viewport.scrollTop = 240; viewport.fire("scroll"); advanceTestFrame();
    internal.onResize(); advanceTestFrame();
    store.setValue(10, "id", 1001); advanceTestFrame();
    assert.equal(reconciles, 0, "scroll, resize and value refresh only read the valid selection");
    assert.equal(getContent(wrapper).children[2].children[0].children[0].getAttribute("aria-selected"), "true");
    grid.redrawBody();
    assert.equal(reconciles, 1, "explicit Body redraw keeps its reconciliation boundary");
    store.setSort([{bind: "id", direction: "desc"}]);
    assert.ok(reconciles > 1, "same-count view changes still reconcile synchronously");
    assert.equal(internal.selectedCells.count, 2000);
    store.filterData(row => row.id < 2);
    assert.equal(internal.selectedCells.count, 4);
    assert.deepEqual(internal.selectionAnchor, {row: 0, col: 0});
    assert.deepEqual(internal.activeCell, {row: 0, col: 0});
    grid.setColumnWidth(0, 0);
    assert.equal(internal.selectedCells.count, 2);
    assert.deepEqual(internal.activeCell, {row: 1, col: 1});
    assert.deepEqual(internal.selectionAnchor, {row: 0, col: 1});
    grid.updateColumnDefinition(1, {noSelect: true});
    assert.equal(internal.selectedCells.count, 0);
    assert.equal(internal.activeCell, null);
    assert.equal(internal.selectionAnchor, null);
    assert.equal(getGridRoot(wrapper).getAttribute("aria-activedescendant"), null);
    store.loadData([{id: 7}, {id: 8}]); advanceTestFrame();
    assert.equal(internal.activeCell, null, "empty selection does not create an active cell after reload");
  } finally { grid.destroy(); restore(); }
});

test("pure scroll skips alignment while redraw, resize and value refresh retain it", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 300}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const internal = grid as any, viewport = getScrollContainer(wrapper);
    const alignment = internal.pixelAlignment;
    let requests = 0;
    internal.pixelAlignment = {request() { requests++; }, dispose() { alignment?.dispose(); }};
    viewport.scrollTop = 2400; viewport.fire("scroll"); advanceTestFrame();
    assert.equal(requests, 0);
    assert.equal(internal.renderedScrollTop, 2400);
    assert.equal(internal.retainedScrollTop, 2400);
    grid.redrawBody(); assert.equal(requests, 1);
    grid.redrawAll(); assert.equal(requests, 2);
    internal.onResize(); advanceTestFrame(); assert.equal(requests, 3);
    store.setValue(100, "id", 999); advanceTestFrame(); assert.equal(requests, 4);
  } finally { grid.destroy(); restore(); }
});

test("Body rendering shares one row selection lookup and one result per visible cell", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 300}, (_, id) => ({id})));
  const grid = new HGridX(Array.from({length: 12}, (_, index) => ({bind: "id", width: index === 1 ? 0 : 80, noSelect: index === 3})), store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper); Object.assign(root, {focus() {}});
    grid.selectRange(0, 299, 0, 11);
    const model = (grid as any).selectedCells;
    let rows = 0, queries = 0;
    const original = model.getRowSelector.bind(model);
    model.getRowSelector = (row: number) => {
      rows++;
      const selected = original(row);
      return (col: number) => { queries++; return selected(col); };
    };
    model.contains = () => { throw new Error("Body should reuse the row lookup"); };
    const viewport = getScrollContainer(wrapper);
    viewport.scrollTop = 2400; viewport.fire("scroll"); advanceTestFrame();
    const body = getContent(wrapper).children[2];
    assert.equal(rows, body.children.length);
    assert.equal(queries, body.children.reduce((count, row) => count + row.children.length, 0));
    for (const row of body.children) for (const cell of row.children) {
      const selected = cell.dataset.columnIndex !== "3";
      assert.equal(cell.classList.contains("hgx__cell--selected"), selected);
      assert.equal(cell.getAttribute("aria-selected"), String(selected));
    }
    root.fire("keydown", {target: root, key: "a", ctrlKey: true, preventDefault() {}});
    rows = queries = 0;
    viewport.scrollTop = 4800; viewport.fire("scroll"); advanceTestFrame();
    assert.equal(rows, 0, "allSelected keeps its coordinate-validity path");
    assert.equal(queries, 0);
    for (const row of body.children) for (const cell of row.children) {
      assert.equal(cell.getAttribute("aria-selected"), String(cell.dataset.columnIndex !== "3"));
    }
  } finally { grid.destroy(); restore(); }
});

test("row lookup observes a selection changed by a cell style callback during rendering", () => {
  const restore = installDragTestDom();
  let armed = false;
  const store = new HGridXStore([{id: 0}, {id: 1}, {id: 2}]);
  const grid: HGridX<{id: number}> = new HGridX([
    {bind: "id", color: ({row}) => { if (armed && row === 0) { armed = false; grid.selectCell(0, 2); } return "red"; }},
    {bind: "id"}, {bind: "id"}
  ], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    grid.selectRange(0, 2, 0, 2);
    armed = true; grid.redrawBody();
    assert.deepEqual(grid.getSelectedCells(), [[0, 2]]);
    const body = getContent(wrapper).children[2];
    for (const row of body.children) for (const cell of row.children) {
      const selected = cell.parentElement?.dataset.rowIndex === "0" && cell.dataset.columnIndex === "2";
      assert.equal(cell.classList.contains("hgx__cell--selected"), selected);
      assert.equal(cell.getAttribute("aria-selected"), String(selected));
    }
  } finally { grid.destroy(); restore(); }
});

test("Grid keyboard commands leave input controls and editable content to native handling", () => {
  const restore = installDragTestDom();
  const grid = new HGridX([{bind: "a"}, {bind: "b"}], new HGridXStore([{a: "A", b: "B"}]));
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    grid.selectCell(0, 1);
    let copies = 0;
    Object.assign(grid, {copySelectedCells: async () => { copies++; }});
    const root = getGridRoot(wrapper);
    const editableChild = Object.assign(new TestElement("span"), {isContentEditable: true});
    const button = new TestElement("button");
    const buttonChild = new TestElement("span");
    button.append(buttonChild);
    for (const target of [new TestElement("input"), new TestElement("textarea"), new TestElement("select"), button, buttonChild, editableChild]) {
      for (const key of ["ArrowLeft", "Home", "End", "PageDown", "Tab", "c"]) {
        let prevented = false;
        root.fire("keydown", {target, key, ctrlKey: key === "c", preventDefault() { prevented = true; }});
        assert.equal(prevented, false, `${target.tagName}: ${key}`);
        assert.deepEqual(grid.getSelectedCells(), [[0, 1]]);
      }
    }
    assert.equal(copies, 0);
    let prevented = false;
    root.fire("keydown", {target: root, key: "ArrowLeft", preventDefault() { prevented = true; }});
    assert.equal(prevented, true);
    assert.deepEqual(grid.getSelectedCells(), [[0, 0]]);
    root.fire("keydown", {target: root, key: "c", metaKey: true, preventDefault() {}});
    assert.equal(copies, 1);
  } finally {
    grid.destroy();
    restore();
  }
});

test("destroy suppresses completion toast from an in-flight clipboard copy", async () => {
  const restore = installDragTestDom();
  const previousNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  let resolveCopy!: () => void;
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {clipboard: {writeText: () => new Promise<void>(resolve => { resolveCopy = resolve; })}}
  });
  try {
    const grid = new HGridX([{bind: "value"}], new HGridXStore([{value: "copied"}]));
    const internal = grid as unknown as {copySelectedCells(): Promise<void>};
    const wrapper = new TestElement("div");
    const toasts: string[] = [];
    grid.mount(wrapper as unknown as HTMLElement);
    grid.setToastMessageHandler(message => { toasts.push(message.key); });
    grid.selectCell(0, 0);
    const copying = internal.copySelectedCells();
    grid.destroy();
    resolveCopy();
    await copying;
    assert.deepEqual(toasts, []);
  } finally {
    if (previousNavigatorDescriptor) Object.defineProperty(globalThis, "navigator", previousNavigatorDescriptor);
    else Reflect.deleteProperty(globalThis, "navigator");
    restore();
  }
});

test("filter popup creates DOM in pages while searches and drafts cover all distinct values", () => {
  const restore = installDragTestDom();
  Object.assign(document, {createTextNode: (text: string) => Object.assign(new TestElement("#text"), {textContent: text})});
  const store = new HGridXStore(Array.from({length: 1000}, (_, index) => ({value: `item-${String(index).padStart(4, "0")}`})));
  const grid = new HGridX([{bind: "value"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const open = () => {
      (grid as unknown as {openFilterPopup(col: number): void}).openFilterPopup(0);
      return getGridRoot(wrapper).children[2].children.find(child => child.className === "hgx__filter-popup")!;
    };
    let popup = open();
    const labels = () => popup.children[3].children.filter(child => child.tagName === "label");
    const search = (value: string) => {
      const input = popup.children[1].children[0] as TestElement & {value: string};
      input.value = value; input.fire("input");
    };
    const checkbox = () => labels()[0].children[0] as TestElement & {checked: boolean};
    assert.equal(labels().length, 20);
    const more = popup.children[3].children.find(child => child.className === "hgx__filter-popup-more")!;
    more.fire("click"); assert.equal(labels().length, 40);
    search("item-099"); assert.equal(labels().length, 10);
    search("item-0999"); assert.equal(labels().length, 1);
    checkbox().checked = false; checkbox().fire("change");
    search(""); assert.equal(labels().length, 20);
    search("ITEM-0999"); assert.equal(checkbox().checked, false);
    popup.children[2].children[0].fire("click"); assert.equal(checkbox().checked, true);
    popup.children[2].children[1].fire("click"); assert.equal(checkbox().checked, false);
    search("item-0500"); assert.equal(checkbox().checked, false, "Clear all also clears values with no DOM");
    checkbox().checked = true; checkbox().fire("change");
    popup.children[4].children[0].fire("click");
    assert.equal(store.getRowCount(), 1); assert.equal(store.getValue(0, "value"), "item-0500");
    popup = open(); assert.equal(labels().length, 20);
    search("item-0500"); assert.equal(checkbox().checked, true);
    checkbox().checked = false; checkbox().fire("change");
    popup.children[0].children[1].fire("click");
    popup = open(); search("item-0500"); assert.equal(checkbox().checked, true, "close discards pending edits");
    search("missing-value"); assert.equal(labels().length, 0);
    search("item-0"); assert.equal(labels().length, 20);
    const currentMore = popup.children[3].children.find(child => child.className === "hgx__filter-popup-more")!;
    currentMore.fire("click"); assert.equal(labels().length, 40, "More also pages search results");
  } finally { grid.destroy(); restore(); }
});

test("filter popup respects page boundaries for empty and small distinct lists", () => {
  const restore = installDragTestDom();
  Object.assign(document, {createTextNode: (text: string) => Object.assign(new TestElement("#text"), {textContent: text})});
  try {
    for (const count of [0, 1, 20, 21, 40]) {
      const grid = new HGridX([{bind: "id"}], new HGridXStore(Array.from({length: count}, (_, id) => ({id}))));
      try {
        const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
        (grid as unknown as {openFilterPopup(col: number): void}).openFilterPopup(0);
        const popup = getGridRoot(wrapper).children[2].children.find(child => child.className === "hgx__filter-popup")!;
        const list = popup.children[3];
        assert.equal(list.children.filter(child => child.tagName === "label").length, Math.min(20, count));
        const more = list.children.find(child => child.className === "hgx__filter-popup-more");
        assert.equal(more?.style.display ?? "none", count > 20 ? "block" : "none");
        if (count > 20) {
          more!.fire("click");
          assert.equal(list.children.filter(child => child.tagName === "label").length, count);
          assert.equal(more!.style.display, "none");
        }
      } finally { grid.destroy(); }
    }
  } finally { restore(); }
});

test("checkbox filters combine value membership with filterRow callbacks and isolate errors", () => {
  const restore = installDragTestDom();
  Object.assign(document, {createTextNode: (text: string) => Object.assign(new TestElement("#text"), {textContent: text})});
  const store = new HGridXStore([{id: 0}, {id: 1}, {id: 2}, {id: 3}]);
  const grid = new HGridX([{bind: "id"}], store);
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const internal = grid as unknown as {openFilterPopup(col: number): void};
    const open = () => {
      internal.openFilterPopup(0);
      return getGridRoot(wrapper).children[2].children.find(child => child.className === "hgx__filter-popup")!;
    };
    let calls = 0;
    const rejectAll = () => { calls++; return false; };
    grid.on("filterRow", rejectAll);
    let popup = open();
    popup.children[4].children[0].fire("click");
    assert.equal(store.getRowCount(), 0);
    assert.equal(calls, 4);
    grid.off("filterRow", rejectAll);
    store.resetFilter();
    const checkedRows: number[] = [], acceptedRows: number[] = [], errors: unknown[] = [];
    const throwing = () => { throw new Error("filter callback failure"); };
    const includeOne = (event: Record<string, unknown>) => {
      checkedRows.push(event.rowIndex as number);
      assert.equal(event.grid, grid);
      assert.equal(event.type, "filterRow");
      return (event.rowData as {id: number}).id === 1;
    };
    const accepted = (event: Record<string, unknown>) => { acceptedRows.push(event.rowIndex as number); };
    grid.on("filterRow", throwing);
    grid.on("filterRow", includeOne);
    grid.on("filterRow", accepted);
    grid.on("error", event => { errors.push(event.source); });
    popup = open();
    for (const label of popup.children[3].children.filter(child => child.tagName === "label")) {
      const checkbox = label.children[0] as TestElement & {checked: boolean};
      if (Number(checkbox.dataset.value) >= 2) { checkbox.checked = false; checkbox.fire("change"); }
    }
    popup.children[4].children[0].fire("click");
    assert.equal(store.getRowCount(), 1);
    assert.equal(store.getValue(0, "id"), 1);
    assert.deepEqual(checkedRows, [0, 1]);
    assert.deepEqual(acceptedRows, [1]);
    assert.deepEqual(errors, ["filterRow", "filterRow"]);
    store.resetFilter();
    popup = open();
    const apply = popup.children[4].children[0];
    grid.setEnabled(false);
    apply.fire("click");
    assert.equal(store.getRowCount(), 4);
    assert.equal(checkedRows.length, 2);
    grid.setEnabled(true);
    popup = open();
    popup.children[2].children[1].fire("click");
    popup.children[4].children[0].fire("click");
    assert.equal(store.getRowCount(), 4, "empty selection retains the existing reset-filter policy");
    assert.equal(checkedRows.length, 2);
  } finally { grid.destroy(); restore(); }
});

test("checkbox filters group equal labels and apply all underlying typed values", () => {
  const restore = installDragTestDom();
  Object.assign(document, {createTextNode: (text: string) => Object.assign(new TestElement("#text"), {textContent: text})});
  const store = new HGridXStore([{value: 1}, {value: "1"}, {value: 2}]);
  const grid = new HGridX([{bind: "value"}], store);
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    (grid as unknown as {openFilterPopup(col: number): void}).openFilterPopup(0);
    const popup = getGridRoot(wrapper).children[2].children.find(child => child.className === "hgx__filter-popup")!;
    const labels = popup.children[3].children.filter(child => child.tagName === "label");
    assert.equal(labels.length, 2);
    const first = labels[0].children[0] as TestElement & {checked: boolean};
    first.checked = false;
    first.fire("change");
    popup.children[4].children[0].fire("click");
    assert.deepEqual(store.getData().map(row => row.value), [2], "unchecking a label removes both typed values");
    (grid as unknown as {openFilterPopup(col: number): void}).openFilterPopup(0);
    const reopened = getGridRoot(wrapper).children[2].children.find(child => child.className === "hgx__filter-popup")!;
    const items = reopened.children[3].children.filter(child => child.tagName === "label");
    (items[0].children[0] as TestElement & {checked: boolean}).checked = true;
    items[0].children[0].fire("change");
    (items[1].children[0] as TestElement & {checked: boolean}).checked = false;
    items[1].children[0].fire("change"); reopened.children[4].children[0].fire("click");
    assert.deepEqual(store.getData().map(row => row.value), [1, "1"]);
  } finally { grid.destroy(); restore(); }
});

test("filter popup resize releases document listeners on end, cancel, close, reopen and destroy", () => {
  const restore = installDragTestDom();
  const documentEvents = new TestElement("document");
  Object.assign(document, {
    createTextNode: (text: string) => Object.assign(new TestElement("#text"), {textContent: text}),
    addEventListener: documentEvents.addEventListener.bind(documentEvents),
    removeEventListener: documentEvents.removeEventListener.bind(documentEvents)
  });
  try {
    for (const ending of ["pointerup", "pointercancel", "lostpointercapture", "dragstart", "close", "reopen", "destroy", "disable"]) {
      const grid = new HGridX([{bind: "name"}], new HGridXStore([{name: "Ada"}]));
      const wrapper = new TestElement("div");
      const internal = grid as unknown as {openFilterPopup(col: number): void; closeFilterPopup(): void};
      const count = (name: string) => documentEvents.listeners.get(name)?.size ?? 0;
      try {
        grid.mount(wrapper as unknown as HTMLElement);
        internal.openFilterPopup(0);
        const popup = getGridRoot(wrapper).children[2].children.find(child => child.className === "hgx__filter-popup")!;
        popup.rectWidth = 240;
        popup.rectHeight = 260;
        const handle = popup.children.at(-1)!;
        let captured = false, prevented = 0;
        Object.assign(handle, {
          setPointerCapture: () => { captured = true; },
          hasPointerCapture: () => captured,
          releasePointerCapture: () => { captured = false; handle.fire("lostpointercapture"); }
        });
        const begin = () => handle.fire("pointerdown", {clientX: 10, clientY: 20, pointerId: 1,
          preventDefault: () => { prevented++; }});
        begin();
        begin(); // A restarted resize must replace its previous listeners.
        assert.equal(prevented, 2);
        assert.equal(captured, true);
        assert.equal(count("pointermove"), 1);
        assert.equal(count("pointerup"), 1);
        documentEvents.fire("pointermove", {clientX: 40, clientY: 60});
        assert.equal(popup.style.width, "270px");
        assert.equal(popup.style.height, "300px");
        documentEvents.fire("pointermove", {clientX: -1000, clientY: -1000});
        assert.equal(popup.style.width, "120px");
        assert.equal(popup.style.height, "144px", "resize minimum fits the current overlay");
        if (ending === "close") internal.closeFilterPopup();
        else if (ending === "reopen") internal.openFilterPopup(0);
        else if (ending === "destroy") { grid.destroy(); grid.destroy(); }
        else if (ending === "disable") grid.setEnabled(false);
        else if (ending === "lostpointercapture") handle.fire(ending);
        else documentEvents.fire(ending);
        assert.equal(captured, false);
        assert.equal(handle.listeners.get("lostpointercapture")?.size, 0);
        for (const name of ["pointermove", "pointerup", "pointercancel", "dragstart"]) assert.equal(count(name), 0, `${ending}: ${name}`);
        const previous = {...popup.style};
        assert.doesNotThrow(() => documentEvents.fire("pointermove", {clientX: 90, clientY: 90}));
        documentEvents.fire("pointerup");
        assert.deepEqual(popup.style, previous);
      } finally {
        grid.destroy();
      }
    }
  } finally {
    restore();
  }
});

test("filter popup separates controls, keeps checkbox edits as a draft until Apply, and discards draft on close", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    document: {
      createElement: (tagName: string) => new TestElement(tagName),
      createTextNode: (text: string) => Object.assign(new TestElement("#text"), {textContent: text})
    }
  });

  try {
    const rows = Array.from({length: 45}, (_, index) => ({value: `item-${String(index).padStart(2, "0")}`}));
    const store = new HGridXStore(rows, {value: "string"});
    const grid = new HGridX([{bind: "value"}], store);
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const overlay = getGridRoot(wrapper).children[2];
    overlay.clientWidth = 600;
    overlay.clientHeight = 400;
    const openFilterPopup = (grid as unknown as {
      openFilterPopup(columnIndex: number, event?: MouseEvent): void;
    }).openFilterPopup;

    const openPopup = (): TestElement => {
      openFilterPopup.call(grid, 0, {clientX: 120, clientY: 80, detail: 1} as MouseEvent);
      const popup = overlay.children.find(child => child.className === "hgx__filter-popup");
      assert.ok(popup);
      return popup;
    };
    const popup = openPopup();
    assert.deepEqual(popup.children.map(child => child.className), [
      "hgx__filter-popup-header",
      "hgx__filter-popup-search-row",
      "hgx__filter-popup-controls",
      "hgx__filter-popup-list",
      "hgx__filter-popup-footer",
      "hgx__filter-popup-resizer"
    ]);

    const [header, searchRow, controls, list, footer] = popup.children;
    assert.equal(header.children[0].children[0].textContent, "Filter");
    assert.equal(header.children[0].children[1].textContent, "›");
    assert.ok(header.children[0].children[2].textContent);
    const closeButton = header.children[1];
    assert.equal(closeButton.textContent, "×");
    assert.equal(closeButton.getAttribute("aria-label"), "Close filter values popup");
    const search = searchRow.children[0];
    assert.equal((search as unknown as {type: string}).type, "search");
    assert.equal((search as unknown as {placeholder: string}).placeholder, "Search values");
    assert.deepEqual(controls.children.map(button => button.textContent), ["Select all", "Clear all"]);
    assert.equal(list.className, "hgx__filter-popup-list");
    assert.equal(footer.children[0].textContent, "Apply");

    const currentList = (): TestElement => {
      const current = popup.children.find(child => child.className === "hgx__filter-popup-list");
      assert.ok(current);
      return current;
    };
    const labels = (): TestElement[] => currentList().children.filter(child => child.tagName.toLowerCase() === "label");
    const checkboxFor = (value: string): TestElement => {
      const label = labels().find(item => item.children[0]?.dataset.value === value);
      assert.ok(label, `missing filter value ${value}`);
      return label.children[0];
    };
    const checkboxState = (checkbox: TestElement): boolean =>
      (checkbox as unknown as {checked: boolean}).checked;
    const setCheckbox = (checkbox: TestElement, checked: boolean): void => {
      (checkbox as unknown as {checked: boolean}).checked = checked;
      checkbox.fire("change");
    };

    assert.equal(labels().length, 20);
    assert.equal(labels().filter(label => label.style.display === "block").length, 20);
    const moreButton = list.children.find(child => child.textContent === "More");
    assert.ok(moreButton);
    moreButton.fire("click");
    assert.equal(labels().filter(label => label.style.display === "block").length, 40);

    setCheckbox(checkboxFor("item-00"), false);
    assert.equal(store.isFiltered(), false);
    assert.equal(store.getRowCount(), 45);

    (search as unknown as {value: string}).value = "item-3";
    search.fire("input");
    assert.deepEqual(
      labels().filter(label => label.style.display === "block").map(label => label.textContent),
      Array.from({length: 10}, (_, index) => `item-${30 + index}`)
    );

    footer.children[0].fire("click");
    assert.equal(popup.style.display, "none");
    assert.equal(overlay.style.display, "none");
    assert.equal(store.isFiltered(), true);
    assert.equal(store.getRowCount(), 44);

    openPopup();
    const secondValue = checkboxFor("item-01");
    assert.equal(checkboxState(secondValue), true);
    setCheckbox(secondValue, false);
    assert.equal(store.getRowCount(), 44);
    popup.children[0].children[1].fire("click");
    assert.equal(popup.style.display, "none");
    assert.equal(overlay.style.display, "none");
    assert.equal(store.getRowCount(), 44);

    openPopup();
    assert.equal(checkboxState(checkboxFor("item-01")), true);
    grid.destroy();
  } finally {
    Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});
  }
});

test("option menu is owned by the Grid overlay, uses overlay-local coordinates, and is removed on destroy", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  const body = new TestElement("body");
  const documentListeners = new Map<string, Set<(event: KeyboardEvent | MouseEvent) => void>>();
  const document = {
    body,
    createElement: (tagName: string) => {
      const element = new TestElement(tagName);
      if (tagName === "div") {
        element.rectWidth = 180;
        element.rectHeight = 200;
      }
      return element;
    },
    addEventListener: (name: string, listener: (event: KeyboardEvent | MouseEvent) => void) => {
      if (!documentListeners.has(name)) documentListeners.set(name, new Set());
      documentListeners.get(name)!.add(listener);
    },
    removeEventListener: (name: string, listener: (event: KeyboardEvent | MouseEvent) => void) => {
      documentListeners.get(name)?.delete(listener);
    },
    fire: (name: string, event: KeyboardEvent | MouseEvent) => {
      for (const listener of documentListeners.get(name) ?? []) listener(event);
    }
  };
  Object.assign(globalThis, {HTMLElement: TestElement, document});

  try {
    const grid = new HGridX([{bind: "a"}], new HGridXStore([{a: "value"}]));
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const gridRoot = getGridRoot(wrapper);
    const overlay = gridRoot.children[2];
    overlay.rectLeft = 100;
    overlay.rectTop = 40;
    overlay.rectWidth = 600;
    overlay.rectHeight = 400;
    const wrapperSize = [wrapper.clientWidth, wrapper.clientHeight];
    const assertWrapperSizeUnchanged = (): void => {
      assert.deepEqual([wrapper.clientWidth, wrapper.clientHeight], wrapperSize);
    };
    const anchor = new TestElement("button");
    anchor.rectLeft = 211;
    anchor.rectTop = 88;
    anchor.rectWidth = 24;
    anchor.rectHeight = 20;

    (grid as unknown as {openOptionMenu(columnIndex: number, anchor: HTMLElement, event?: MouseEvent): void})
      .openOptionMenu(0, anchor as unknown as HTMLElement, {clientX: 220, clientY: 90, detail: 1} as MouseEvent);

    const menu = overlay.children[0];
    assert.ok(menu);
    assert.equal(menu.className, "hgx__option-menu");
    assert.equal(menu.parent, overlay);
    assert.equal(gridRoot.contains(menu), true);
    assert.equal(body.contains(menu), false);
    assert.equal(menu.getBoundingClientRect().width, 180);
    assert.equal(overlay.getBoundingClientRect().width, 600);
    assert.equal(menu.style.left, "120px");
    assert.equal(menu.style.top, "50px");
    assert.equal(menu.style.display, "flex");
    assertWrapperSizeUnchanged();
    assert.ok((documentListeners.get("keydown")?.size ?? 0) > 0);

    const closeButton = menu.children[0];
    assert.equal(closeButton.tagName, "button");
    assert.equal(closeButton.textContent, "×");
    assert.equal((closeButton as unknown as {type: string}).type, "button");
    assert.equal(closeButton.getAttribute("aria-label"), "Close header options menu");
    const menuItems = menu.children[1];
    assert.equal(menu.children.length, 3);
    assert.equal(menuItems.className, "hgx__option-menu-items");
    assert.equal(menuItems.parent, menu);
    assert.equal(closeButton.parent, menu);
    const menuGroups = menuItems.children.filter(child => child.className === "hgx__option-menu-group");
    const separators = menuItems.children.filter(child => child.attributes.role === "separator");
    assert.equal(menuGroups.length, 4);
    assert.deepEqual(menuGroups.map(group => group.children.map(item => item.dataset.action)), [
      ["sort-asc", "sort-desc", "sort-clear"],
      ["filter", "filter-clear"],
      ["column-fix", "column-release", "column-init-fix"],
      ["column-default", "column-default-all"]
    ]);
    assert.equal(separators.length, 3);
    assert.ok(separators.every(separator => separator.attributes.role === "separator"));

    const actionButtons = menu.querySelectorAll<HTMLButtonElement>("button[data-action]");
    assert.equal(actionButtons.length, 10);
    assert.equal(Array.from(actionButtons).includes(closeButton as unknown as HTMLButtonElement), false);
    assert.equal(closeButton.getAttribute("aria-pressed"), null);
    const sortAscending = menu.querySelector<HTMLButtonElement>('[data-action="sort-asc"]');
    assert.ok(sortAscending);
    assert.equal(sortAscending.getAttribute("aria-pressed"), "false");
    grid.setToastMessageHandler(() => false);
    (sortAscending as unknown as TestElement).fire("click");
    assert.equal(menu.style.display, "none");
    assert.equal(overlay.style.display, "none");
    assert.equal(gridRoot.querySelector<HTMLButtonElement>(".hgx__header-option")?.textContent, "↑⋮");

    (grid as unknown as {openOptionMenu(columnIndex: number, anchor: HTMLElement, event?: MouseEvent): void})
      .openOptionMenu(0, anchor as unknown as HTMLElement, {clientX: 220, clientY: 90, detail: 1} as MouseEvent);
    assert.equal(menu.querySelector<HTMLButtonElement>('[data-action="sort-asc"]')?.getAttribute("aria-pressed"), "true");
    assert.equal(menu.querySelector<HTMLButtonElement>('[data-action="sort-desc"]')?.getAttribute("aria-pressed"), "false");
    (menu.querySelector<HTMLButtonElement>('[data-action="sort-desc"]') as unknown as TestElement).fire("click");
    assert.equal(gridRoot.querySelector<HTMLButtonElement>(".hgx__header-option")?.textContent, "↓⋮");

    closeButton.fire("click");
    assert.equal(menu.style.display, "none");
    assert.equal(overlay.style.display, "none");
    assertWrapperSizeUnchanged();

    (grid as unknown as {openOptionMenu(columnIndex: number, anchor: HTMLElement, event?: MouseEvent): void})
      .openOptionMenu(0, anchor as unknown as HTMLElement, {clientX: 790, clientY: 590, detail: 1} as MouseEvent);
    assert.equal(menu.style.left, "404px");
    assert.equal(menu.style.top, "192px");
    assert.equal(Number.parseFloat(menu.style.top) + menu.rectHeight!, overlay.rectHeight - 8);
    assertWrapperSizeUnchanged();

    (grid as unknown as {openOptionMenu(columnIndex: number, anchor: HTMLElement, event?: MouseEvent): void})
      .openOptionMenu(0, anchor as unknown as HTMLElement, {clientX: 220, clientY: 40, detail: 1} as MouseEvent);
    assert.equal(menu.style.top, "8px");
    assertWrapperSizeUnchanged();
    closeButton.fire("click");
    assert.equal(menu.style.display, "none");
    assert.equal(overlay.style.display, "none");

    (grid as unknown as {openOptionMenu(columnIndex: number, anchor: HTMLElement, event?: MouseEvent): void})
      .openOptionMenu(0, anchor as unknown as HTMLElement, {clientX: 220, clientY: 340, detail: 1} as MouseEvent);
    assert.equal(menu.style.top, "100px");
    assert.equal(menu.style.height, "");
    assertWrapperSizeUnchanged();

    overlay.rectHeight = 180;
    (grid as unknown as {openOptionMenu(columnIndex: number, anchor: HTMLElement, event?: MouseEvent): void})
      .openOptionMenu(0, anchor as unknown as HTMLElement, {clientX: 220, clientY: 160, detail: 1} as MouseEvent);
    assert.equal(menu.style.top, "8px");
    assert.equal(menu.style.height, "112px");
    assert.equal(menuItems.parent, menu);
    assert.equal(menuItems.contains(closeButton), false);
    assert.equal(closeButton.parent, menu);
    assertWrapperSizeUnchanged();
    closeButton.fire("click");
    assert.equal(menu.style.display, "none");
    assert.equal(overlay.style.display, "none");
    assertWrapperSizeUnchanged();

    overlay.rectHeight = 40;
    (grid as unknown as {openOptionMenu(columnIndex: number, anchor: HTMLElement, event?: MouseEvent): void})
      .openOptionMenu(0, anchor as unknown as HTMLElement, {clientX: 220, clientY: 60, detail: 1} as MouseEvent);
    const shortMenuTop = Number.parseFloat(menu.style.top);
    const shortMenuHeight = Number.parseFloat(menu.style.height);
    assert.equal(menu.style.top, "6px");
    assert.equal(menu.style.height, "28px");
    assert.ok(shortMenuHeight <= overlay.rectHeight);
    assert.ok(shortMenuTop >= 0);
    assert.ok(shortMenuTop + shortMenuHeight <= overlay.rectHeight);
    assert.equal(shortMenuTop, 6);
    assert.equal(overlay.rectHeight - shortMenuTop - shortMenuHeight, 6);
    assert.equal(menuItems.contains(closeButton), false);
    assert.equal(closeButton.parent, menu);
    assertWrapperSizeUnchanged();
    closeButton.fire("click");
    assert.equal(menu.style.display, "none");
    assert.equal(overlay.style.display, "none");
    assertWrapperSizeUnchanged();

    overlay.rectHeight = 28;
    (grid as unknown as {openOptionMenu(columnIndex: number, anchor: HTMLElement, event?: MouseEvent): void})
      .openOptionMenu(0, anchor as unknown as HTMLElement, {clientX: 220, clientY: 54, detail: 1} as MouseEvent);
    assert.equal(menu.style.top, "0px");
    assert.equal(menu.style.height, "28px");
    assert.ok(Number.parseFloat(menu.style.height) <= overlay.rectHeight);
    assert.ok(Number.parseFloat(menu.style.top) >= 0);
    assert.ok(Number.parseFloat(menu.style.top) + Number.parseFloat(menu.style.height) <= overlay.rectHeight);
    assert.equal(menuItems.contains(closeButton), false);
    assert.equal(closeButton.parent, menu);
    assertWrapperSizeUnchanged();
    closeButton.fire("click");
    assert.equal(menu.style.display, "none");
    assert.equal(overlay.style.display, "none");
    assertWrapperSizeUnchanged();

    overlay.rectHeight = 400;
    document.fire("keydown", {key: "Escape"} as KeyboardEvent);
    assert.equal(menu.style.display, "none");
    assert.equal(overlay.style.display, "none");

    (grid as unknown as {openOptionMenu(columnIndex: number, anchor: HTMLElement): void})
      .openOptionMenu(0, anchor as unknown as HTMLElement);
    assert.equal(menu.style.display, "flex");
    assert.equal(menu.style.left, "111px");
    assert.equal(menu.style.top, "68px");
    assertWrapperSizeUnchanged();
    grid.destroy();
    assert.equal(wrapper.children.length, 0);
    assert.equal(wrapper.contains(menu), false);
    assert.equal(body.contains(menu), false);
    assert.equal(menu.parent, null);
    assert.equal(documentListeners.get("click")?.size ?? 0, 0);
    assert.equal(documentListeners.get("keydown")?.size ?? 0, 0);
  } finally {
    Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});
  }
});

test("clicking outside a filter popup closes both popup and dimmed overlay", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    document: {createElement: (tagName: string) => new TestElement(tagName)}
  });

  try {
    const grid = new HGridX([{bind: "a"}], new HGridXStore([{a: "value"}]));
    const optionMenu = new TestElement("div");
    optionMenu.style.display = "none";
    const popup = new TestElement("div");
    popup.style.display = "block";
    const popupChild = new TestElement("button");
    popup.append(popupChild);
    const overlay = new TestElement("div");
    overlay.style.display = "block";
    Object.assign(grid as unknown as Record<string, unknown>, {
      optionMenu,
      filterPopup: popup,
      dimmedOverlay: overlay
    });
    const closeOptionMenu = (grid as unknown as {
      closeOptionMenu(event?: Event): void;
    }).closeOptionMenu;

    closeOptionMenu.call(grid, {type: "click", target: popupChild} as unknown as Event);
    assert.equal(popup.style.display, "block");
    assert.equal(overlay.style.display, "block");

    closeOptionMenu.call(grid, {type: "click", target: overlay} as unknown as Event);
    assert.equal(popup.style.display, "none");
    assert.equal(overlay.style.display, "none");
    grid.destroy();
  } finally {
    Object.assign(globalThis, {
      HTMLElement: previousHTMLElement,
      document: previousDocument
    });
  }
});

test("API and pointer resize callbacks batch original and final widths and cancel on disable or destroy", () => {
  const restore = installDragTestDom();
  Object.assign(document, {removeEventListener() {}});
  const previousRequest = globalThis.requestAnimationFrame, previousCancel = globalThis.cancelAnimationFrame;
  const frames = new Map<number, FrameRequestCallback>(); let next = 0;
  Object.assign(globalThis, {requestAnimationFrame: (callback: FrameRequestCallback) => { frames.set(++next, callback); return next; },
    cancelAnimationFrame: (id: number) => { frames.delete(id); }});
  const grid = new HGridX([{bind: "a"}, {bind: "b", width: 100}], new HGridXStore([{a: 1, b: 2}]));
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    (grid as unknown as {pixelAlignment: {dispose(): void}}).pixelAlignment.dispose();
    const events: Record<string, unknown>[] = [];
    grid.on("columnResize", event => {
      assert.equal(grid.getColumnDefinition(event.col as number)?.width, event.newWidth);
      events.push(event);
    });
    const flush = () => { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(16)); };
    grid.setColumnWidth(0, 150); grid.setColumnWidth(0, 180); grid.setColumnWidth(1, -10);
    assert.equal(events.length, 0);
    assert.equal(frames.size, 1);
    assert.equal(getContent(wrapper).style.width, "180px");
    flush();
    assert.deepEqual(events.map(({col, oldWidth, newWidth}) => ({col, oldWidth, newWidth})), [
      {col: 0, oldWidth: 80, newWidth: 180}, {col: 1, oldWidth: 100, newWidth: 0}
    ]);
    events.length = 0;
    grid.setColumnWidth(-1, 10); grid.setColumnWidth(0, NaN); grid.setColumnWidth(0.5, 20);
    assert.equal(frames.size, 0);
    grid.setColumnWidth(0, 180); flush();
    assert.equal(events.length, 1);
    assert.equal(events[0].oldWidth, 180);
    events.length = 0;
    const internal = grid as unknown as {
      activeResize: {columnIndex: number; startX: number; guideStartX: number; startWidth: number; pendingWidth: number; reopen: boolean} | null;
      onResizeEnd(event: PointerEvent): void;
      moveColumnRange(range: {start: number; count: number}, boundary: number): void;
    };
    internal.activeResize = {columnIndex: 0, startX: 0, guideStartX: 180, startWidth: 180, pendingWidth: 200, reopen: false};
    internal.onResizeEnd({type: "pointerup"} as PointerEvent);
    assert.equal(events.length, 0); flush();
    assert.equal(events.length, 1); assert.equal(events[0].newWidth, 200);
    events.length = 0;
    grid.setColumnWidth(0, 220);
    internal.moveColumnRange({start: 0, count: 1}, 2);
    flush();
    assert.equal(events[0].col, 1); assert.equal(events[0].newWidth, 220);
    events.length = 0;
    grid.setColumnWidth(1, 240); grid.setEnabled(false);
    assert.equal(frames.size, 0);
    grid.setColumnWidth(1, 250); assert.equal(frames.size, 0);
    grid.setEnabled(true); flush(); assert.equal(events.length, 0);
    grid.setColumnWidth(1, 260);
    const late = [...frames.values()][0];
    grid.destroy(); assert.equal(frames.size, 0);
    late(16); assert.equal(events.length, 0);
  } finally {
    grid.destroy(); restore(); Object.assign(globalThis, {requestAnimationFrame: previousRequest, cancelAnimationFrame: previousCancel});
  }
});

test("pointer resize previews only the guide and applies width on pointerup", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    document: {
      createElement: (tagName: string) => new TestElement(tagName),
      removeEventListener: () => {}
    }
  });

  try {
    const grid = new HGridX([{bind: "a", width: 100}], new HGridXStore([{a: 1}]));
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const guide = getGridRoot(wrapper).children[1];
    const table = getContent(wrapper);
    const header = table.children[0].children[0].children[0];
    const bodyCell = table.children[2].children[0].children[0];
    const resize = grid as unknown as {
      activeResize: {columnIndex: number; startX: number; guideStartX: number; startWidth: number; pendingWidth: number; reopen: boolean} | null;
      onResizeMove(event: PointerEvent): void;
      onResizeEnd(event?: PointerEvent): void;
    };

    resize.activeResize = {columnIndex: 0, startX: 200, guideStartX: 100, startWidth: 100, pendingWidth: 100, reopen: false};
    guide.style.display = "block";
    resize.onResizeMove({clientX: 140} as PointerEvent);
    assert.equal(grid.getColumnDefinition(0)?.width, 100);
    assert.equal(header.style.width, "100px");
    assert.equal(bodyCell.style.width, "100px");
    assert.equal(guide.style.left, "38px");

    resize.onResizeEnd({type: "pointerup"} as PointerEvent);
    assert.equal(grid.getColumnDefinition(0)?.width, 40);
    assert.equal(getContent(wrapper).children[0].children[0].children[0].style.width, "40px");
    assert.equal(getContent(wrapper).children[2].children[0].children[0].style.width, "40px");
    assert.equal(guide.style.display, "none");

    resize.activeResize = {columnIndex: 0, startX: 200, guideStartX: 40, startWidth: 40, pendingWidth: 40, reopen: false};
    resize.onResizeMove({clientX: 230} as PointerEvent);
    resize.onResizeEnd({type: "pointercancel"} as PointerEvent);
    assert.equal(grid.getColumnDefinition(0)?.width, 40);
    grid.destroy();
  } finally {
    Object.assign(globalThis, {
      HTMLElement: previousHTMLElement,
      document: previousDocument
    });
  }
});

test("HGridX merges contiguous multi-header labels and spans flat titles vertically", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    document: {createElement: (tagName: string) => new TestElement(tagName)}
  });

  try {
    const store = new HGridXStore([{name: "Ada", role: "Analyst", secret: "x", score: 10}]);
    const grid = new HGridX([
      {text: ["People", "Name"], bind: "name", width: 100, headerAlign: "right"},
      {text: ["People", "Hidden"], bind: "secret", width: 0},
      {text: ["People", "Role"], bind: "role", width: 120, headerAlign: "center"},
      {text: "Score", bind: "score", width: 80}
    ], store);
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);

    const head = getContent(wrapper).children[0];
    assert.equal(head.children.length, 3);
    assert.deepEqual(head.children[0].children.map(cell => cell.textContent), ["People", "Score"]);
    assert.equal(Number(head.children[0].children[0].getAttribute("aria-colspan")), 2);
    assert.equal(head.children[0].children[0].style.textAlign ?? "", "");
    assert.equal(Number(head.children[0].children[1].getAttribute("aria-rowspan")), 2);
    assert.deepEqual(head.children[1].children.map(cell => cell.textContent), ["Name", "Role"]);
    assert.equal(head.children[1].children[0].style.textAlign, "right");
    assert.equal(head.children[1].children[1].style.textAlign, "center");

    store.setValue(0, "name", "Ada Byron");
    assert.equal(Number(head.children[0].children[0].getAttribute("aria-colspan")), 2);
    grid.destroy();
  } finally {
    Object.assign(globalThis, {
      HTMLElement: previousHTMLElement,
      document: previousDocument
    });
  }
});

test("HGridX supports right-aligned header text independently from body alignment", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    document: {createElement: (tagName: string) => new TestElement(tagName)}
  });

  try {
    const store = new HGridXStore([{code: "CD-5678"}]);
    const grid = new HGridX([{text: "Code", bind: "code", headerAlign: "right"}], store);
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);

    const table = getContent(wrapper);
    assert.equal(table.children[0].children[0].children[0].style.textAlign, "right");
    assert.equal(table.children[2].children[0].children[0].style.textAlign, "left");
    grid.destroy();
  } finally {
    Object.assign(globalThis, {
      HTMLElement: previousHTMLElement,
      document: previousDocument
    });
  }
});

test("selection marking keeps grouped headers aligned with selected leaf columns", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore([{a: "A", b: "B"}]);
  const grid = new HGridX([
    {text: ["Group", "A"], bind: "a"},
    {text: ["Group", "B"], bind: "b"}
  ], store, {overscanRows: 0});
  const wrapper = new TestElement("div");
  try {
    grid.mount(wrapper as unknown as HTMLElement);
    const table = getContent(wrapper);
    const head = table.children[0];
    const body = table.children[2];
    grid.selectCell(0, 1);
    assert.equal(getHeaderCell(head, 0, "Group").classList.contains("hgx__header-cell--selected"), true);
    assert.equal(getHeaderCell(head, 1, "A").classList.contains("hgx__header-cell--selected"), false);
    assert.equal(getHeaderCell(head, 1, "B").classList.contains("hgx__header-cell--selected"), true);
  } finally { grid.destroy(); restore(); }
});

test("current column reset follows original identity through reorder, updates and full resets", () => {
  const restore = installDragTestDom();
  try {
    for (const binds of [["A", "B", "C"], ["same", "same", "same"], [undefined, undefined, undefined]]) {
      const columns = binds.map((bind, index) => ({text: ["A", "B", "C"][index], bind, width: (index + 1) * 100}));
      const grid = new HGridX(columns, new HGridXStore([{A: "a", B: "b", C: "c", same: "value"}]));
      const internal = grid as unknown as {
        moveColumnRange(range: {start: number; count: number}, boundary: number): void;
        handleOptionAction(action: string, col: number): void;
      };
      const read = () => Array.from({length: 3}, (_, index) => grid.getColumnDefinition(index));
      try {
        grid.mount(new TestElement("div") as unknown as HTMLElement);
        internal.moveColumnRange({start: 1, count: 1}, 0);
        grid.setColumnWidth(0, 555);
        grid.updateColumnDefinition(0, {bind: "changed", text: "Changed"});
        internal.handleOptionAction("column-default", 0);
        assert.deepEqual(read(), [columns[1], columns[0], columns[2]]);
        internal.handleOptionAction("column-default", 0);
        assert.deepEqual(read(), [columns[1], columns[0], columns[2]]);
        internal.moveColumnRange({start: 0, count: 2}, 3);
        grid.setColumnWidth(0, 666);
        internal.handleOptionAction("column-default", 0);
        assert.deepEqual(read(), [columns[2], columns[1], columns[0]]);
        for (const reset of [() => grid.resetColumnDefinitions(), () => internal.handleOptionAction("column-init-fix", 0)]) {
          reset();
          assert.deepEqual(read(), columns);
          internal.moveColumnRange({start: 1, count: 1}, 0);
          grid.setColumnWidth(0, 777);
          internal.handleOptionAction("column-default", 0);
          assert.deepEqual(read(), [columns[1], columns[0], columns[2]]);
        }
      } finally { grid.destroy(); }
    }
  } finally { restore(); }
});

test("header sorting orders untyped strings and retains success messages even for an unchanged order", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore([{name: "c"}, {name: "a"}, {name: "b"}]);
  const grid = new HGridX([{bind: "name"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const messages: string[] = [];
    grid.setToastMessageHandler(message => { messages.push(message.key); return false; });
    const internal = grid as any;
    for (const [action, values, message] of [
      ["sort-asc", ["a", "b", "c"], "sortAscApplied"],
      ["sort-asc", ["a", "b", "c"], "sortAscApplied"],
      ["sort-desc", ["c", "b", "a"], "sortDescApplied"]
    ] as const) {
      internal.handleOptionAction(action, 0);
      advanceTestFrame();
      assert.deepEqual([...store].map(row => row?.name), values);
      assert.deepEqual(getContent(wrapper).children[2].children.map(row => row.children[0].textContent), values);
      assert.equal(messages.at(-1), message);
    }
    assert.equal(messages.length, 3);
  } finally { grid.destroy(); restore(); }
});

test("column reorder keeps the sort indicator on the sorted column", () => {
  const restore = installDragTestDom();
  try {
    const store = new HGridXStore([{a: 3, b: 1, c: 2}]);
    const grid = new HGridX([
      {text: "A", bind: "a"},
      {text: "B", bind: "b"},
      {text: "C", bind: "c"}
    ], store);
    const internal = grid as unknown as {
      handleOptionAction(action: string, columnIndex: number): void;
      moveColumnRange(range: {start: number; count: number}, boundary: number): void;
    };
    try {
      const wrapper = new TestElement("div");
      grid.mount(wrapper as unknown as HTMLElement);
      const indicators = () => Array.from(getContent(wrapper).children[0].querySelectorAll(".hgx__header-option")) as unknown as Array<TestElement & {title:string}>;
      internal.handleOptionAction("sort-asc", 1);
      assert.deepEqual(store.getSort(), [{bind:"b",direction:"asc"}]);
      assert.deepEqual(indicators().map(option=>option.title), ["Column options","Sorted ASC","Column options"]);
      internal.moveColumnRange({start: 1, count: 1}, 3);
      assert.deepEqual(store.getSort(), [{bind:"b",direction:"asc"}]);
      assert.deepEqual(indicators().map(option=>option.title), ["Column options","Column options","Sorted ASC"]);
      assert.deepEqual([grid.getColumnBind(0), grid.getColumnBind(1), grid.getColumnBind(2)], ["a", "c", "b"]);
    } finally { grid.destroy(); }
  } finally { restore(); }
});

test("loading new rows clears the Header sort indicator with Store sorting", () => {
  const restore = installDragTestDom();
  try {
    const store = new HGridXStore([{a: 3}, {a: 1}]);
    const grid = new HGridX([{text: "A", bind: "a"}], store);
    const internal = grid as unknown as {
      handleOptionAction(action: string, columnIndex: number): void;
    };
    try {
      const wrapper = new TestElement("div");
      grid.mount(wrapper as unknown as HTMLElement);
      const indicator = () => (Array.from(getContent(wrapper).children[0].querySelectorAll(".hgx__header-option"))[0]) as unknown as TestElement & {title:string};
      internal.handleOptionAction("sort-asc", 0);
      assert.deepEqual(store.getSort(), [{bind:"a",direction:"asc"}]);
      assert.equal(indicator().title,"Sorted ASC");
      store.loadData([{a: 5}, {a: 2}]);
      assert.deepEqual(store.getSort(), []);
      advanceTestFrame();
      assert.equal(indicator().title,"Column options");
      assert.equal(store.isSorted(), false);
    } finally { grid.destroy(); }
  } finally { restore(); }
});

function assertDragOrder(fixture: ReturnType<typeof mountDragGrid>, expected: string[]): void {
  assert.deepEqual(Array.from({length: fixture.grid.getColumnCount()}, (_, index) => fixture.grid.getColumnDefinition(index)?.bind), expected);
  assert.deepEqual(fixture.body.children[0].children.map(cell => cell.textContent), expected);
  assert.deepEqual(fixture.head.children[0].children.map(cell => cell.textContent), expected);
  const widths: Record<string, string> = {A: "100px", B: "200px", C: "300px"};
  assert.deepEqual(fixture.body.children[0].children.map(col => col.style.width), expected.map(bind => widths[bind]));
}

for (const scenario of [
  {source: "A", target: "B", x: 199.999, expected: ["A", "B", "C"], valid: false},
  {source: "A", target: "B", x: 200, expected: ["B", "A", "C"], valid: true},
  {source: "A", target: "B", x: 200.001, expected: ["B", "A", "C"], valid: true},
  {source: "B", target: "C", x: 450, expected: ["A", "C", "B"], valid: true},
  {source: "B", target: "A", x: 49.999, expected: ["B", "A", "C"], valid: true},
  {source: "B", target: "A", x: 50, expected: ["A", "B", "C"], valid: false}
]) {
  test(`pointer half drop ${scenario.source} to ${scenario.target} at ${scenario.x}`, () => {
    const restoreDom = installDragTestDom();
    try {
      const fixture = mountDragGrid(["A", "B", "C"].map((bind, index) => ({text: bind, bind, width: (index + 1) * 100})));
      const source = getFirstRowHeader(fixture.head, scenario.source);
      const target = getFirstRowHeader(fixture.head, scenario.target);
      for (const [index, cell] of fixture.head.children[0].children.entries()) setDragRect(cell, [0, 100, 300][index], (index + 1) * 100);
      source.fire("dragstart", createDragEvent().event);
      const over = createDragEvent(null, scenario.x);
      target.fire("dragover", over.event);
      assert.equal(over.defaultPrevented(), scenario.valid);
      if (scenario.valid) {
        if (scenario.target === "C") assertDragShading(fixture.head, target);
        else if (scenario.target === "A") assertDragShading(fixture.head, undefined, target);
        else assertDragShading(fixture.head, target, getFirstRowHeader(fixture.head, "C"));
      } else assertDragShading(fixture.head);
      const drop = createDragEvent(null, scenario.x);
      target.fire("drop", drop.event);
      assert.equal(drop.defaultPrevented(), scenario.valid);
      assertDragOrder(fixture, scenario.expected);
      assertDragShading(fixture.head);
      source.fire("dragend");
      assert.equal(source.classList.contains("hgx__header-cell--dragging"), false);
      fixture.grid.destroy();
    } finally {restoreDom();}
  });
}

test("same target switches halves and drop recomputes its own pointer boundary", () => {
  const restoreDom = installDragTestDom();
  try {
    const fixture = mountDragGrid(["A", "B", "C"].map((bind, index) => ({text: bind, bind, width: (index + 1) * 100})));
    const a = getFirstRowHeader(fixture.head, "A"), b = getFirstRowHeader(fixture.head, "B"), c = getFirstRowHeader(fixture.head, "C");
    setDragRect(c, 300, 300);
    a.fire("dragstart", createDragEvent().event);
    c.fire("dragover", createDragEvent(null, 449).event);
    assertDragShading(fixture.head, b, c);
    c.fire("dragover", createDragEvent(null, 450).event);
    assertDragShading(fixture.head, c);
    c.fire("dragover", createDragEvent(null, 449).event);
    assertDragShading(fixture.head, b, c);
    c.fire("drop", createDragEvent(null, 451).event);
    assertDragOrder(fixture, ["B", "C", "A"]);
    assertDragShading(fixture.head);
    fixture.grid.destroy();
  } finally {restoreDom();}
});

test("invalid pointer coordinates and target rectangles clear shading and never reorder", () => {
  const restoreDom = installDragTestDom();
  try {
    const fixture = mountDragGrid(["A", "B", "C"].map((bind, index) => ({text: bind, bind, width: (index + 1) * 100})));
    const a = getFirstRowHeader(fixture.head, "A"), c = getFirstRowHeader(fixture.head, "C");
    for (const invalid of [
      {x: NaN, left: 300, width: 300}, {x: Infinity, left: 300, width: 300}, {x: -Infinity, left: 300, width: 300},
      {x: 400, left: NaN, width: 300}, {x: 400, left: Infinity, width: 300},
      {x: 400, left: 300, width: 0}, {x: 400, left: 300, width: -1},
      {x: 400, left: 300, width: NaN}, {x: 400, left: 300, width: Infinity},
      {x: 400, left: Number.MAX_VALUE, width: Number.MAX_VALUE}
    ]) {
      setDragRect(c, 300, 300);
      a.fire("dragstart", createDragEvent().event);
      c.fire("dragover", createDragEvent(null, 400).event);
      setDragRect(c, invalid.left, invalid.width);
      const over = createDragEvent(null, invalid.x), drop = createDragEvent(null, invalid.x);
      c.fire("dragover", over.event);
      assert.equal(over.defaultPrevented(), false);
      assertDragShading(fixture.head);
      c.fire("drop", drop.event);
      assert.equal(drop.defaultPrevented(), false);
      a.fire("dragend");
      assert.equal(a.classList.contains("hgx__header-cell--dragging"), false);
      assertDragOrder(fixture, ["A", "B", "C"]);
    }
    fixture.grid.destroy();
  } finally {restoreDom();}
});

test("group midpoint uses its full width and permits the last group boundary", () => {
  const restoreDom = installDragTestDom();
  try {
    const fixture = mountDragGrid([
      {text: ["Alpha", "A1"], bind: "a1", width: 20}, {text: ["Alpha", "A2"], bind: "a2", width: 80},
      {text: ["Beta", "B1"], bind: "b1", width: 100}, {text: ["Beta", "B2"], bind: "b2", width: 300}
    ]);
    const alpha = getFirstRowHeader(fixture.head, "Alpha"), beta = getFirstRowHeader(fixture.head, "Beta");
    setDragRect(beta, 100, 400);
    alpha.fire("dragstart", createDragEvent().event);
    const before = createDragEvent(null, 299.999);
    beta.fire("dragover", before.event);
    assert.equal(before.defaultPrevented(), false);
    assertDragShading(fixture.head);
    const middle = createDragEvent(null, 300);
    beta.fire("dragover", middle.event);
    assert.equal(middle.defaultPrevented(), true);
    assertDragShading(fixture.head, beta);
    beta.fire("drop", createDragEvent(null, 300).event);
    assert.deepEqual(fixture.body.children[0].children.map(cell => cell.textContent), ["b1", "b2", "a1", "a2"]);
    assert.deepEqual(fixture.body.children[0].children.map(col => col.style.width), ["100px", "300px", "20px", "80px"]);
    assert.deepEqual(fixture.head.children[0].children.map(cell => cell.textContent), ["Beta", "Alpha"]);
    assertDragShading(fixture.head);
    fixture.grid.destroy();
  } finally {restoreDom();}
});

test("last fixed header accepts its right half while its left half remains protected", () => {
  const restoreDom = installDragTestDom();
  try {
    const fixture = mountDragGrid([
      {text: "Fixed", bind: "fixed", fixed: true},
      {text: "A", bind: "A"}, {text: "B", bind: "B"}
    ]);
    const fixed = getFirstRowHeader(fixture.head, "Fixed"), a = getFirstRowHeader(fixture.head, "A"), b = getFirstRowHeader(fixture.head, "B");
    setDragRect(fixed, 100, 100);
    b.fire("dragstart", createDragEvent().event);
    const before = createDragEvent(null, 149.999);
    fixed.fire("dragover", before.event);
    assert.equal(before.defaultPrevented(), false);
    assertDragShading(fixture.head);
    const after = createDragEvent(null, 150);
    fixed.fire("dragover", after.event);
    assert.equal(after.defaultPrevented(), true);
    assertDragShading(fixture.head, fixed, a);
    fixed.fire("drop", createDragEvent(null, 150).event);
    assert.deepEqual(fixture.body.children[0].children.map(cell => cell.textContent), ["fixed", "B", "A"]);
    assertDragShading(fixture.head);
    fixture.grid.destroy();
  } finally {restoreDom();}
});

test("grouped header drag moves complete leaf ranges before right targets and after left targets", () => {
  const restoreDom = installDragTestDom();
  try {
    const fixture = mountDragGrid([
      {text: ["Alpha", "A1"], bind: "a1", width: 10},
      {text: ["Alpha", "A2"], bind: "a2", width: 11},
      {text: ["Beta", "B1"], bind: "b1", width: 20},
      {text: ["Beta", "B2"], bind: "b2", width: 21},
      {text: ["Gamma", "C1"], bind: "c1", width: 30},
      {text: ["Gamma", "C2"], bind: "c2", width: 31}
    ]);
    const alpha = getFirstRowHeader(fixture.head, "Alpha");
    const gamma = getFirstRowHeader(fixture.head, "Gamma");
    assert.equal(Number(alpha.getAttribute("aria-colspan")), 2);
    assert.equal(alpha.draggable, true);
    setDragRect(alpha, 0, 200);
    setDragRect(gamma, 400, 200);

    alpha.fire("dragstart", createDragEvent().event);
    assert.equal(alpha.classList.contains("hgx__header-cell--dragging"), true);
    const rightOver = createDragEvent();
    gamma.fire("dragover", rightOver.event);
    assert.equal(rightOver.defaultPrevented(), true);
    assertDragShading(fixture.head, getFirstRowHeader(fixture.head, "Beta"), gamma);

    gamma.fire("dragleave", createDragEvent().event);
    assertDragShading(fixture.head);
    gamma.fire("dragover", createDragEvent().event);
    const rightDrop = createDragEvent();
    gamma.fire("drop", rightDrop.event);
    assert.equal(rightDrop.defaultPrevented(), true);
    assertDragShading(fixture.head);
    assert.deepEqual(Array.from({length: fixture.grid.getColumnCount()}, (_, index) => fixture.grid.getColumnDefinition(index)?.bind),
      ["b1", "b2", "a1", "a2", "c1", "c2"]);
    assert.deepEqual(fixture.body.children[0].children.map(col => col.style.width), ["20px", "21px", "10px", "11px", "30px", "31px"]);
    assert.deepEqual(fixture.body.children[0].children.map(cell => cell.textContent), ["b1", "b2", "a1", "a2", "c1", "c2"]);
    alpha.fire("dragend");
    assert.equal(alpha.classList.contains("hgx__header-cell--dragging"), false);
    assertDragShading(fixture.head);

    const betaAfterRight = getFirstRowHeader(fixture.head, "Beta");
    const gammaAfterRight = getFirstRowHeader(fixture.head, "Gamma");
    setDragRect(betaAfterRight, 0, 200);
    setDragRect(gammaAfterRight, 400, 200);
    gammaAfterRight.fire("dragstart", createDragEvent().event);
    const leftOver = createDragEvent(null, 150);
    betaAfterRight.fire("dragover", leftOver.event);
    assert.equal(leftOver.defaultPrevented(), true);
    assertDragShading(fixture.head, betaAfterRight, getFirstRowHeader(fixture.head, "Alpha"));
    const leftDrop = createDragEvent(null, 150);
    betaAfterRight.fire("drop", leftDrop.event);
    assert.equal(leftDrop.defaultPrevented(), true);
    assertDragShading(fixture.head);
    assert.deepEqual(Array.from({length: fixture.grid.getColumnCount()}, (_, index) => fixture.grid.getColumnDefinition(index)?.bind),
      ["b1", "b2", "c1", "c2", "a1", "a2"]);

    const alphaAfterLeft = getFirstRowHeader(fixture.head, "Alpha");
    const betaAfterLeft = getFirstRowHeader(fixture.head, "Beta");
    setDragRect(alphaAfterLeft, 400, 200);
    setDragRect(betaAfterLeft, 0, 200);
    alphaAfterLeft.fire("dragstart", createDragEvent().event);
    betaAfterLeft.fire("dragover", createDragEvent(null, 150).event);
    assertDragShading(fixture.head, betaAfterLeft, getFirstRowHeader(fixture.head, "Gamma"));
    alphaAfterLeft.fire("dragend");
    assertDragShading(fixture.head);
    assert.equal(alphaAfterLeft.classList.contains("hgx__header-cell--dragging"), false);
    fixture.grid.destroy();
  } finally {
    restoreDom();
  }
});

test("lower-row drop uses its full logical leaf range for indicator and insertion", () => {
  const restoreDom = installDragTestDom();
  try {
    const fixture = mountDragGrid([
      {text: ["Base", "B1"], bind: "b1"},
      {text: ["Base", "B2"], bind: "b2"},
      {text: ["Target A", "Target"], bind: "t1"},
      {text: ["Target B", "Target"], bind: "t2"},
      {text: ["Other", "O"], bind: "other"},
      {text: ["Source", "S1"], bind: "s1"},
      {text: ["Source", "S2"], bind: "s2"}
    ]);
    const source = getFirstRowHeader(fixture.head, "Source");
    const lowerTarget = getHeaderCell(fixture.head, 1, "Target");
    assert.equal(Number(source.getAttribute("aria-colspan")), 2);
    assert.equal(source.draggable, true);
    assert.equal(Number(lowerTarget.getAttribute("aria-colspan")), 2);
    assert.equal(lowerTarget.draggable, false);
    setDragRect(source, 500, 200);
    setDragRect(lowerTarget, 200, 200);

    source.fire("dragstart", createDragEvent().event);
    const over = createDragEvent(null, 350);
    lowerTarget.fire("dragover", over.event);
    assert.equal(over.defaultPrevented(), true);
    assertDragShading(fixture.head, lowerTarget, getHeaderCell(fixture.head, 1, "O"));

    const drop = createDragEvent(null, 350);
    lowerTarget.fire("drop", drop.event);
    assert.equal(drop.defaultPrevented(), true);
    assertDragShading(fixture.head);
    assert.deepEqual(Array.from({length: fixture.grid.getColumnCount()}, (_, index) => fixture.grid.getColumnDefinition(index)?.bind),
      ["b1", "b2", "t1", "t2", "s1", "s2", "other"]);
    const expectedBindings = ["b1", "b2", "t1", "t2", "s1", "s2", "other"];
    assert.deepEqual(fixture.body.children[0].children.map(cell => cell.textContent),
      fixture.body.children[0].children.map(cell => expectedBindings[Number(cell.dataset.columnIndex)]));
    fixture.grid.destroy();
  } finally {
    restoreDom();
  }
});

test("noDrag blocks sources but permits targets while fixed-prefix and no-op insertions are rejected", () => {
  const restoreDom = installDragTestDom();
  try {
    const fixture = mountDragGrid([
      {text: "Fixed 0", bind: "f0", fixed: true},
      {text: "Fixed 1", bind: "f1", fixed: true},
      {text: "Locked", bind: "locked", noDrag: true},
      {text: "Middle", bind: "middle"},
      {text: "Source", bind: "source"},
      {text: "Target", bind: "target"}
    ]);
    const fixed0 = getFirstRowHeader(fixture.head, "Fixed 0");
    const locked = getFirstRowHeader(fixture.head, "Locked");
    const source = getFirstRowHeader(fixture.head, "Source");
    const middle = getFirstRowHeader(fixture.head, "Middle");
    assert.equal(fixed0.draggable, false);
    assert.equal(locked.draggable, false);
    assert.equal(source.draggable, true);

    fixed0.fire("dragstart", createDragEvent().event);
    locked.fire("dragstart", createDragEvent().event);
    middle.fire("dragover", createDragEvent().event);
    assertDragShading(fixture.head);
    assert.deepEqual(Array.from({length: fixture.grid.getColumnCount()}, (_, index) => fixture.grid.getColumnDefinition(index)?.bind),
      ["f0", "f1", "locked", "middle", "source", "target"]);

    setDragRect(source, 400, 100);
    setDragRect(locked, 100, 100);
    source.fire("dragstart", createDragEvent().event);
    const noDragTargetOver = createDragEvent(null, 175);
    locked.fire("dragover", noDragTargetOver.event);
    assert.equal(noDragTargetOver.defaultPrevented(), true);
    assertDragShading(fixture.head, locked, middle);
    const noDragTargetDrop = createDragEvent(null, 175);
    locked.fire("drop", noDragTargetDrop.event);
    assert.equal(noDragTargetDrop.defaultPrevented(), true);
    assert.deepEqual(Array.from({length: fixture.grid.getColumnCount()}, (_, index) => fixture.grid.getColumnDefinition(index)?.bind),
      ["f0", "f1", "locked", "source", "middle", "target"]);
    assertDragShading(fixture.head);

    const sourceAfterMove = getFirstRowHeader(fixture.head, "Source");
    const fixedTarget = getFirstRowHeader(fixture.head, "Fixed 0");
    setDragRect(sourceAfterMove, 300, 100);
    setDragRect(fixedTarget, 0, 100);
    sourceAfterMove.fire("dragstart", createDragEvent().event);
    const fixedOver = createDragEvent();
    fixedTarget.fire("dragover", fixedOver.event);
    assert.equal(fixedOver.defaultPrevented(), false);
    assertDragShading(fixture.head);
    const fixedDrop = createDragEvent();
    fixedTarget.fire("drop", fixedDrop.event);
    assert.equal(fixedDrop.defaultPrevented(), false);

    const sourceBeforeNoop = getFirstRowHeader(fixture.head, "Source");
    const adjacentTarget = getFirstRowHeader(fixture.head, "Middle");
    sourceBeforeNoop.fire("dragstart", createDragEvent().event);
    const noopOver = createDragEvent();
    adjacentTarget.fire("dragover", noopOver.event);
    assert.equal(noopOver.defaultPrevented(), false);
    assertDragShading(fixture.head);
    const noopDrop = createDragEvent();
    adjacentTarget.fire("drop", noopDrop.event);
    assert.equal(noopDrop.defaultPrevented(), false);
    assert.deepEqual(Array.from({length: fixture.grid.getColumnCount()}, (_, index) => fixture.grid.getColumnDefinition(index)?.bind),
      ["f0", "f1", "locked", "source", "middle", "target"]);
    fixture.grid.destroy();
  } finally {
    restoreDom();
  }
});

test("destroy clears active header boundary shading", () => {
  const restoreDom = installDragTestDom();
  try {
    const fixture = mountDragGrid([
      {text: "First", bind: "first"},
      {text: "Middle", bind: "middle"},
      {text: "Last", bind: "last"}
    ]);
    const source = getFirstRowHeader(fixture.head, "First");
    const target = getFirstRowHeader(fixture.head, "Last");
    setDragRect(source, 0, 100);
    setDragRect(target, 200, 100);
    source.fire("dragstart", createDragEvent().event);
    target.fire("dragover", createDragEvent().event);
    const middle = getFirstRowHeader(fixture.head, "Middle");
    assertDragShading(fixture.head, middle, target);
    fixture.grid.destroy();
    assertDragShading(fixture.head);
    assert.equal(fixture.wrapper.children.length, 0);
  } finally {
    restoreDom();
  }
});

test("lower-row shading includes row-spanning neighbours and skips hidden columns", () => {
  const restoreDom = installDragTestDom();
  try {
    const fixture = mountDragGrid([
      {text: ["Source", "S"], bind: "source"},
      {text: "Flat", bind: "flat"},
      {text: ["Hidden", "H"], bind: "hidden", width: 0},
      {text: ["Target", "T"], bind: "target"}
    ]);
    const source = getFirstRowHeader(fixture.head, "Source");
    const flat = getFirstRowHeader(fixture.head, "Flat");
    const target = getHeaderCell(fixture.head, 1, "T");
    assert.equal(Number(flat.getAttribute("aria-rowspan")), 2);
    source.fire("dragstart", createDragEvent().event);
    target.fire("dragover", createDragEvent().event);
    assertDragShading(fixture.head, flat, target);
    // Entering a child of the same target must not flicker the boundary.
    target.fire("dragleave", createDragEvent(target.children[0]).event);
    assertDragShading(fixture.head, flat, target);
    target.fire("drop", createDragEvent().event);
    assertDragShading(fixture.head);
    assert.deepEqual(Array.from({length: fixture.grid.getColumnCount()}, (_, index) => fixture.grid.getColumnDefinition(index)?.bind),
      ["flat", "hidden", "source", "target"]);
    fixture.grid.destroy();
  } finally {restoreDom();}
});

test("invalid, overlapping and no-op targets clear existing shading and redraw cancels dragging", () => {
  const restoreDom = installDragTestDom();
  try {
    const fixture = mountDragGrid([
      {text: "Fixed", bind: "fixed", fixed: true},
      {text: "Source", bind: "source"},
      {text: "Adjacent", bind: "adjacent"},
      {text: "Target", bind: "target"}
    ]);
    const source = getFirstRowHeader(fixture.head, "Source");
    const adjacent = getFirstRowHeader(fixture.head, "Adjacent");
    const target = getFirstRowHeader(fixture.head, "Target");
    source.fire("dragstart", createDragEvent().event);
    for (const invalid of [getFirstRowHeader(fixture.head, "Fixed"), source, adjacent]) {
      target.fire("dragover", createDragEvent().event);
      assertDragShading(fixture.head, adjacent, target);
      const over = createDragEvent();
      invalid.fire("dragover", over.event);
      assert.equal(over.defaultPrevented(), false);
      assertDragShading(fixture.head);
    }
    target.fire("dragover", createDragEvent().event);
    fixture.grid.redrawAll();
    assert.equal(source.classList.contains("hgx__header-cell--dragging"), false);
    assert.equal(adjacent.classList.contains("hgx__header-cell--drop-right"), false);
    assert.equal(target.classList.contains("hgx__header-cell--drop-left"), false);
    assertDragShading(fixture.head);
    const overAfterRedraw = createDragEvent();
    getFirstRowHeader(fixture.head, "Target").fire("dragover", overAfterRedraw.event);
    assert.equal(overAfterRedraw.defaultPrevented(), false);
    assert.deepEqual(Array.from({length: fixture.grid.getColumnCount()}, (_, index) => fixture.grid.getColumnDefinition(index)?.bind),
      ["fixed", "source", "adjacent", "target"]);
    fixture.grid.destroy();
  } finally {restoreDom();}
});

test("column definition copies protect the display format before and after reset", () => {
  const restore = installDragTestDom();
  try {
    const grid = new HGridX([
      {text: "Amount", bind: "amount", displayType: {type: "numberFormat", format: "###,###.##"}}
    ], new HGridXStore([{amount: 1234.5}]));
    try {
      grid.mount(new TestElement("div") as unknown as HTMLElement);
      const info = grid.getColumnDefinition(0)!;
      (info.displayType as {type: string; format?: string}).format = "corrupted";
      assert.equal((grid.getColumnDefinition(0)!.displayType as {format?: string}).format, "###,###.##");
      grid.resetColumnDefinitions();
      assert.equal((grid.getColumnDefinition(0)!.displayType as {format?: string}).format, "###,###.##");
    } finally { grid.destroy(); }
  } finally { restore(); }
});

test("HGridX applies static display types without changing raw Store values", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    document: {createElement: (tagName: string) => new TestElement(tagName)}
  });

  try {
    const store = new HGridXStore([{
      amount: 12345.6,
      maskedAmount: 12345.6,
      code: "123456",
      active: true,
      invalid: "not a number",
      empty: null
    }]);
    const grid = new HGridX([
      {text: "Amount", bind: "amount", displayType: "number"},
      {text: "Masked", bind: "maskedAmount", displayType: {type: "numberFormat", format: "###,###.##"}},
      {text: "Code", bind: "code", displayType: {type: "stringFormat", format: "@@-@@@@"}},
      {text: "Active", bind: "active", displayType: "checkbox"},
      {text: "Invalid", bind: "invalid", displayType: "number"},
      {text: "Empty", bind: "empty", displayType: "numberFormat"}
    ], store);
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const body = getContent(wrapper).children[2];
    const cells = body.children[0].children;

    assert.equal(cells[0].textContent, "12,345.6");
    assert.equal(cells[1].textContent, "12,345.60");
    assert.equal(cells[2].textContent, "12-3456");
    assert.equal(cells[3].children[0].tagName, "input");
    assert.equal((cells[3].children[0] as unknown as {checked: boolean}).checked, true);
    assert.equal((cells[3].children[0] as unknown as {disabled: boolean}).disabled, true);
    assert.equal(cells[4].textContent, "");
    assert.equal(cells[5].textContent, "");
    assert.equal(store.getValue(0, "amount"), 12345.6);

    store.setValue(0, "amount", 2000);
    advanceTestFrame();
    assert.equal(body.children[0].children[0].textContent, "2,000");
    assert.equal(store.getValue(0, "amount"), 2000);
    grid.destroy();
  } finally {
    Object.assign(globalThis, {
      HTMLElement: previousHTMLElement,
      document: previousDocument
    });
  }
});

for (const [value, format, expected] of [
  [1234567, "#,###", "1,234,567"], [-1234567, "#,###", "-1,234,567"],
  [1e21, "#,###", "1,000,000,000,000,000,000,000"],
  [1e-7, "#.########", "0.00000010"], ["1.235e2", "#.##", "123.50"],
  [1.239, "#.##", "1.24"], [1.235, "#.##", "1.24"], [-1.235, "#.##", "-1.24"],
  [1.005, "#.##", "1.01"], [-1.005, "#.##", "-1.01"],
  [999.995, "#,###.##", "1,000.00"], [-0.004, "#.##", "0.00"],
  [1.5, "#", "2"], [-1.5, "#", "-2"], [12, "#.###", "12.000"],
  [1e-7, "", "0.0000001"], [1.23, "", "1.23"], [0, "#,###.##", "0.00"],
  [null, "#.##", ""], [undefined, "#.##", ""], ["", "#.##", ""],
  ["abc", "#.##", "abc"], [NaN, "#.##", "NaN"], [Infinity, "#,###", "Infinity"]
] as const) test(`numberFormat renders ${String(value)} with '${format}' as '${expected}'`, () => {
  const restore = installDragTestDom();
  const store = new HGridXStore([{value}]);
  const grid = new HGridX([{bind: "value", displayType: {type: "numberFormat", format}}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    assert.equal(getContent(wrapper).children[2].children[0].children[0].textContent, expected);
    assert.ok(Object.is(store.getValue(0, "value"), value));
    assert.equal(store.hasChanges(), false);
  } finally { grid.destroy(); restore(); }
});

test("numberFormat refreshes rounded and grouped values after Store notifications", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore([{value: 999.995}]);
  const grid = new HGridX([{bind: "value", displayType: {type: "numberFormat", format: "#,###.##"}}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    store.setValue(0, "value", -1234567.235);
    advanceTestFrame();
    assert.equal(getContent(wrapper).children[2].children[0].children[0].textContent, "-1,234,567.24");
    assert.equal(store.getValue(0, "value"), -1234567.235);
    assert.deepEqual(store.getUpdatedDataObject().updatedData, [{value: -1234567.235}]);
  } finally { grid.destroy(); restore(); }
});

test("HGridX applies static and callback cell colors using displayed row indexes", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    document: {createElement: (tagName: string) => new TestElement(tagName)}
  });

  try {
    const store = new HGridXStore([{score: 10}, {score: 30}], {score: "number"});
    const calls: Array<{row: number; col: number; bind?: string; store: import("../../src/index").HGridXStoreReader<{score: number}>}> = [];
    const grid = new HGridX([
      {bind: "score", color: "navy", backgroundColor: ({store, row, col, bind}) => {
        if (row % 2 !== 0) return "#eeeeee";
        calls.push({store, row, col, bind});
        return Number(store.getValue(row, bind!) ?? 0) >= 20 ? "lightgreen" : "lightblue";
      }}
    ], store);
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);

    let body = getContent(wrapper).children[2];
    assert.equal(body.children[0].children[0].style.color, "navy");
    assert.equal(body.children[0].children[0].style.backgroundColor, "lightblue");
    assert.equal(body.children[1].children[0].style.backgroundColor, "#eeeeee");
    assert.deepEqual({row: calls[0].row, col: calls[0].col, bind: calls[0].bind}, {row: 0, col: 0, bind: "score"});
    assert.equal(calls[0].store.getValue(0, "score"), 10);
    assert.equal("setValue" in calls[0].store, false);

    store.setValue(0, "score", 25);
    advanceTestFrame();
    body = getContent(wrapper).children[2];
    assert.equal(body.children[0].children[0].style.backgroundColor, "lightgreen");
    assert.equal(store.getValue(0, "score"), 25);
    grid.destroy();
  } finally {
    Object.assign(globalThis, {
      HTMLElement: previousHTMLElement,
      document: previousDocument
    });
  }
});

test("HGridX suppresses adjacent values with hierarchical keys in the current Store view", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    HTMLElement: TestElement,
    document: {createElement: (tagName: string) => new TestElement(tagName)}
  });

  try {
    const store = new HGridXStore([
      {id: 1, group: "A", item: "x", hidden: "h1", active: true},
      {id: 2, group: "A", item: "x", hidden: "h2", active: false},
      {id: 3, group: "A", item: "y", hidden: "h3", active: false},
      {id: 4, group: "B", item: "y", hidden: "h4", active: false},
      {id: 5, group: "B", item: "y", hidden: "h5", active: true}
    ], {id: "number", group: "string", item: "string", hidden: "string", active: "boolean"});
    const grid = new HGridX([
      {bind: "group", suppress: 1},
      {bind: "item", suppress: 2},
      {bind: "hidden", suppress: 1, width: 0},
      {bind: "id"},
      {bind: "active", displayType: {type: "checkbox"}, suppress: 1}
    ], store);
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const read = () => getContent(wrapper).children[2].children.map(row =>
      row.children.slice(0, 3).map(cell => cell.textContent)
    );

    assert.deepEqual(read(), [
      ["A", "x", "1"], ["", "", "2"], ["", "y", "3"], ["B", "y", "4"], ["", "", "5"]
    ]);
    const firstCheckbox = getContent(wrapper).children[2].children[0].children[3].children[0] as unknown as {checked: boolean; disabled: boolean};
    const repeatedCheckbox = getContent(wrapper).children[2].children[1].children[3].children[0] as unknown as {checked: boolean; disabled: boolean};
    assert.equal(firstCheckbox.checked, true);
    assert.equal(firstCheckbox.disabled, true);
    assert.equal(repeatedCheckbox.checked, false);
    assert.equal(repeatedCheckbox.disabled, true);
    assert.doesNotMatch(
      getContent(wrapper).children[2].children[1].children[3].className,
      /hgx__cell--suppressed/
    );
    const lastTwoCheckboxCells = getContent(wrapper).children[2].children.slice(2, 4)
      .map(row => row.children[3]);
    assert.equal((lastTwoCheckboxCells[0].children[0] as unknown as {checked: boolean}).checked, false);
    assert.equal((lastTwoCheckboxCells[1].children[0] as unknown as {checked: boolean}).checked, false);
    assert.ok(lastTwoCheckboxCells.every(cell => !cell.className.includes("hgx__cell--suppressed")));
    assert.equal(store.getValue(1, "active"), false);
    assert.equal(
      (getContent(wrapper).children[2].children[0].children[0] as unknown as TestElement).style.borderBottomStyle,
      "none"
    );
    assert.equal(
      (getContent(wrapper).children[2].children[0].children[1] as unknown as TestElement).style.borderBottomStyle,
      "none"
    );
    assert.match(
      getContent(wrapper).children[2].children[1].children[0].className,
      /hgx__cell--suppressed/
    );

    store.setSort([{bind: "id", direction: "desc"}]);
    advanceTestFrame();
    assert.deepEqual(read(), [
      ["B", "y", "5"], ["", "", "4"], ["A", "y", "3"], ["", "x", "2"], ["", "", "1"]
    ]);

    store.filterData(row => row.group === "A");
    advanceTestFrame();
    assert.deepEqual(read(), [["A", "y", "3"], ["", "x", "2"], ["", "", "1"]]);
    store.setValue(1, "item", "z");
    advanceTestFrame();
    assert.deepEqual(read(), [["A", "y", "3"], ["", "z", "2"], ["", "x", "1"]]);
    assert.equal(store.getValue(1, "item"), "z");
    grid.destroy();
  } finally {
    Object.assign(globalThis, {
      HTMLElement: previousHTMLElement,
      document: previousDocument
    });
  }
});

test("HGridX preserves selection colors and row height through mount and redraw", () => {
  const restore = installDragTestDom();
  try {
    for (const options of [{}, {selectionBackgroundColor: "#123456", selectionTextColor: "#fedcba"}]) {
      const store = new HGridXStore([{name: "A"}]);
      const grid = new HGridX([{bind: "name"}], store, {...options, rowHeight: 38});
      const wrapper = new TestElement("div");
      try {
        grid.mount(wrapper as unknown as HTMLElement);
        const assertColors = () => {
          const style = getGridRoot(wrapper).style;
          assert.equal(style["--hgx-option-selection-background-color"], options.selectionBackgroundColor ?? "var(--hgx-selection-background-color, var(--hgx-theme-selection-background-color, #2563eb))");
          assert.equal(style["--hgx-option-selection-text-color"], options.selectionTextColor ?? "var(--hgx-selection-text-color, var(--hgx-theme-selection-text-color, #ffffff))");
          assert.equal(style["--hgx-row-height"], "38px");
        };
        assertColors();
        grid.redrawAll();
        assertColors();
        store.loadData([]);
        assertColors();
        store.loadData([{name: "B"}]);
        assertColors();
      } finally {
        grid.destroy();
      }
    }
  } finally {
    restore();
  }
});

test("HGridX applies header heights across row spans and row height through empty/load redraw", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)}});
  try {
    const headerHeight = [32, 28];
    const store = new HGridXStore([{name: "A", active: true}]);
    const grid = new HGridX([
      {text: ["Person", "Name"], bind: "name"},
      {text: "Active", bind: "active", displayType: "checkbox"}
    ], store, {rowHeight: 38, headerHeight, overscanRows: 0});
    headerHeight[0] = 100;
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper);
    const table = getContent(wrapper);
    const head = table.children[0];
    const body = table.children[2];
    assert.equal(root.style["--hgx-row-height"], "38px");
    assert.deepEqual(head.children.map(row => row.style.height), ["32px", "28px", "28px"]);
    assert.equal(head.children[0].children[1].style.height, "60px");
    assert.equal(body.children[0].style.height, "38px");
    store.loadData([]);
    advanceTestFrame();
    assert.equal(body.children[0].style.height, "100px");
    store.loadData([{name: "Long ".repeat(100), active: true}]);
    advanceTestFrame();
    assert.equal(body.children[0].style.height, "38px");
    assert.equal(body.children[0].children[0].textContent, "Long ".repeat(100));
    grid.destroy();
    grid.destroy();
    assert.equal(wrapper.children.length, 0);
  } finally {
    Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});
  }
});

test("HGridX shares visible column widths, offsets multi-headers, and defers zero-sized body rendering", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)}});
  try {
    const wrapper = Object.assign(new TestElement("div"), {clientHeight: 0, clientWidth: 300});
    const store = new HGridXStore([{a: "A", b: "B", hidden: "H"}]);
    const grid = new HGridX([
      {text: ["Group", "A"], bind: "a", width: 130},
      {text: ["Group", "B"], bind: "b", width: 70},
      {text: "Hidden", bind: "hidden", width: 0}
    ], store, {headerHeight: [32, 28]});
    grid.mount(wrapper as unknown as HTMLElement);
    const table = getContent(wrapper);
    const [head, _topSpacer, body] = table.children;
    assert.equal(table.style.width, "200px");
    assert.deepEqual(head.children[1].children.map(col => col.style.width), ["130px", "70px"]);
    assert.deepEqual(head.children.map(row => row.children.map(cell => cell.style.top)), [["0px"], ["32px", "32px"], ["60px", "60px"]]);
    assert.equal(body.children.length, 0);
    wrapper.clientHeight = 150;
    grid.redrawAll();
    assert.equal(body.children.length, 1);
    assert.deepEqual(body.children[0].children.map(cell => cell.textContent), ["A", "B"]);
    assert.equal(head.children[1].children.length, 2);
    wrapper.clientWidth = 0;
    grid.redrawBody();
    assert.equal(body.children.length, 0);
    wrapper.clientWidth = 300;
    grid.redrawBody();
    assert.equal(body.children.length, 1);
    grid.destroy();
    store.setValue(0, "a", "After destroy");
    assert.equal(wrapper.children.length, 0);
  } finally {
    Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});
  }
});

test("virtual rendering uses bounded rows, absolute indexes and previous-row suppression", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)}});
  try {
    const store = new HGridXStore(Array.from({length: 100000}, (_, id) => ({id, group: "same"})));
    const seen: number[] = [];
    const grid = new HGridX([
      {bind: "id", color: ({row}) => {seen.push(row);return row % 2 ? "blue" : "red";}},
      {bind: "group", suppress: 1}
    ], store, {overscanRows: 0});
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const root = getScrollContainer(wrapper);
    const table = root.children[0];
    const [head, top, body, bottom] = table.children;
    assert.equal(body.children.length, 6);
    root.scrollTop = 480;
    seen.length = 0;
    grid.redrawBody();
    assert.deepEqual(body.children.map(row => Number(row.dataset.rowIndex)), [20, 21, 22, 23, 24, 25]);
    assert.deepEqual(seen, [20, 21, 22, 23, 24, 25]);
    assert.equal(body.children[0].children[0].textContent, "20");
    assert.equal(body.children[0].children[1].textContent, "same");
    assert.equal(top.children[0].style.height, "480px");
    assert.equal(bottom.children[0].style.height, `${(100000 - 26) * 24}px`);
    root.scrollTop = 504;
    grid.redrawBody();
    assert.equal(body.children[0].dataset.rowIndex, "21");
    assert.equal(body.children[0].children[1].textContent, "same");
    root.scrollTop = 100000 * 24;
    grid.redrawBody();
    assert.equal(body.children.at(-1)?.dataset.rowIndex, "99999");
    assert.equal(bottom.children[0].style.height, "0px");
    store.loadData([]);
    advanceTestFrame();
    assert.equal(body.children[0].className, "hgx__empty-row");
    assert.equal(top.children[0].style.display, "none");
    assert.equal(bottom.children[0].style.display, "none");
    grid.destroy();
    assert.equal(wrapper.children.length, 0);
  } finally {
    Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});
  }
});

test("scroll callbacks track each axis, batch latest positions and resume without replay", () => {
  const restore = installDragTestDom();
  const previousRequest = globalThis.requestAnimationFrame, previousCancel = globalThis.cancelAnimationFrame;
  const frames = new Map<number, FrameRequestCallback>();
  let next = 0;
  Object.assign(globalThis, {requestAnimationFrame: (callback: FrameRequestCallback) => { frames.set(++next, callback); return next; },
    cancelAnimationFrame: (id: number) => { frames.delete(id); }});
  const grid = new HGridX([{bind: "id", width: 1000}], new HGridXStore(Array.from({length: 1000}, (_, id) => ({id}))), {overscanRows: 0});
  try {
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    (grid as unknown as {pixelAlignment: {dispose(): void}}).pixelAlignment.dispose();
    const root = getScrollContainer(wrapper), body = getContent(wrapper).children[2];
    const events: Array<{type: string; top: unknown; left: unknown}> = [];
    for (const type of ["horizontalScroll", "verticalScroll"] as const) grid.on(type, event => { events.push({type, top: event.scrollTop, left: event.scrollLeft}); });
    const flush = () => { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(16)); };
    const first = body.children[0];
    root.scrollLeft = 40; root.fire("scroll"); flush();
    assert.deepEqual(events, [{type: "horizontalScroll", top: 0, left: 40}]);
    assert.equal(body.children[0], first);
    events.length = 0;
    root.scrollTop = 50; root.fire("scroll"); flush();
    assert.deepEqual(events, [{type: "verticalScroll", top: 50, left: 40}]);
    assert.equal(body.children[0].dataset.rowIndex, "2");
    events.length = 0;
    root.scrollTop = 80; root.scrollLeft = 70; root.fire("scroll");
    root.scrollTop = 100; root.scrollLeft = 90; root.fire("scroll");
    assert.equal(frames.size, 1);
    flush();
    assert.deepEqual(events, [{type: "verticalScroll", top: 100, left: 90}, {type: "horizontalScroll", top: 100, left: 90}]);
    events.length = 0;
    root.fire("scroll"); assert.equal(frames.size, 0);
    root.scrollLeft = 100; root.fire("scroll"); root.scrollLeft = 90; root.fire("scroll"); flush();
    assert.equal(events.length, 0);
    grid.setHorizontalScrollPosition(120); root.fire("scroll"); flush();
    assert.deepEqual(events, [{type: "horizontalScroll", top: 100, left: 120}]);
    events.length = 0;
    grid.ensureCellVisible(20, 0); root.fire("scroll"); flush();
    assert.equal(events.length, 1);
    assert.equal(events[0].type, "verticalScroll");
    assert.equal(events[0].top, root.scrollTop);
    events.length = 0;
    root.scrollTop = 600; root.fire("scroll");
    grid.setEnabled(false);
    assert.equal(frames.size, 0);
    root.scrollTop = 700; root.scrollLeft = 150; root.fire("scroll");
    grid.setEnabled(true); root.fire("scroll"); flush();
    assert.equal(events.length, 0);
    root.scrollLeft = 160; root.fire("scroll"); flush();
    assert.deepEqual(events, [{type: "horizontalScroll", top: 700, left: 160}]);
  } finally {
    grid.destroy(); restore();
    Object.assign(globalThis, {requestAnimationFrame: previousRequest, cancelAnimationFrame: previousCancel});
  }
});

test("scroll merges latest positions, retains equal-range and horizontal DOM, and cleans frames", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  const previousRequest = globalThis.requestAnimationFrame;
  const previousCancel = globalThis.cancelAnimationFrame;
  const frames = new Map<number, FrameRequestCallback>();
  let nextId = 0;
  const cancelled: number[] = [];
  Object.assign(globalThis, {
    HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)},
    requestAnimationFrame: (callback: FrameRequestCallback) => {frames.set(++nextId, callback);return nextId;},
    cancelAnimationFrame: (id: number) => {cancelled.push(id);frames.delete(id);}
  });
  const flush = () => {const pending = [...frames.values()];frames.clear();for (const callback of pending) callback(16);};
  try {
    const store = new HGridXStore(Array.from({length: 1000}, (_, id) => ({id})));
    const grid = new HGridX([{bind: "id"}], store, {overscanRows: 0});
    const wrapper = new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    (grid as unknown as {pixelAlignment: {dispose(): void}}).pixelAlignment.dispose();
    const root = getScrollContainer(wrapper);const body = root.children[0].children[2];
    for (const offset of [480, 720, 960]) {root.scrollTop = offset;root.fire("scroll");}
    assert.equal(frames.size, 1);
    flush();
    assert.equal(body.children[0].dataset.rowIndex, "40");
    const first = body.children[0];
    root.scrollTop = 961;root.fire("scroll");flush();
    assert.equal(body.children[0], first);
    root.scrollLeft = 60;root.fire("scroll");
    assert.equal(frames.size, 1);
    flush();
    assert.equal(body.children[0], first);
    root.scrollTop = 1200;root.fire("scroll");
    root.scrollTop = 961;root.fire("scroll");flush();
    assert.equal(body.children[0], first);
    store.setValue(40, "id", 4000);
    flush();
    assert.equal(body.children[0], first);
    assert.equal(body.children[0].children[0].textContent, "4000");
    root.scrollTop = 1440;root.fire("scroll");
    const queued = [...frames.values()][0];
    grid.destroy();grid.destroy();
    assert.equal(frames.size, 0);
    assert.equal(cancelled.length, 1);
    assert.equal(root.listeners.get("scroll")?.size, 0);
    root.fire("scroll");queued(16);
    assert.equal(wrapper.children.length, 0);
    assert.equal(frames.size, 0);
  } finally {
    Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument,
      requestAnimationFrame: previousRequest, cancelAnimationFrame: previousCancel});
  }
});

test("a queued scroll frame reads current Store view after load and does not replay stale rows", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  const previousRequest = globalThis.requestAnimationFrame;
  const previousCancel = globalThis.cancelAnimationFrame;
  let pending: FrameRequestCallback | null = null;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)},
    requestAnimationFrame: (callback: FrameRequestCallback) => {pending = callback;return 1;},
    cancelAnimationFrame: () => {pending = null;}});
  try {
    const store = new HGridXStore(Array.from({length: 1000}, (_, id) => ({id})), {id: "number"});
    const grid = new HGridX([{bind: "id"}], store);
    const wrapper = new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    (grid as unknown as {pixelAlignment: {dispose(): void}}).pixelAlignment.dispose();
    const root = getScrollContainer(wrapper);const body = root.children[0].children[2];
    root.scrollTop = 2400;root.fire("scroll");
    store.loadData([{id: 7}]);
    (pending as unknown as FrameRequestCallback)(16);
    const fresh = body.children[0];
    assert.equal(body.children.length, 1);
    assert.equal(body.children[0], fresh);
    assert.equal(body.children[0].children[0].textContent, "7");
    assert.equal(root.scrollTop, 0);
    store.loadData([]);root.scrollTop = 0;root.fire("scroll");
    (pending as unknown as FrameRequestCallback)(16);
    assert.equal(body.children[0].className, "hgx__empty-row");
    grid.destroy();
  } finally {
    Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument,
      requestAnimationFrame: previousRequest, cancelAnimationFrame: previousCancel});
  }
});

test("Store notifications preserve Header identity and refresh formatting, color and boundary suppression", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)}});
  try {
    const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id, group: "same", amount: 1000, active: true})),
      {id: "number", group: "string", amount: "number", active: "boolean"});
    const grid = new HGridX([
      {text: "ID", bind: "id"}, {text: "Group", bind: "group", suppress: 1},
      {text: "Amount", bind: "amount", displayType: "number", backgroundColor: ({store, row}) => row % 2 !== 0 ? "gray" : Number(store.getValue(row,"amount"))>1000?"green":"white"},
      {text: "Active", bind: "active", displayType: "checkbox"}
    ], store, {overscanRows: 0});
    const wrapper = new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const root = getScrollContainer(wrapper);const table = root.children[0];
    const headRow = table.children[0].children[0];const col = table.children[0].children[0];const body = table.children[2];
    root.scrollTop = 480;grid.redrawBody();
    const retainedRow = body.children[0];
    const retainedAmount = body.children[0].children[2];
    store.setValue(20, "amount", 2000);
    advanceTestFrame();
    assert.equal(root.scrollTop, 480);
    assert.equal(body.children[0], retainedRow);
    assert.equal(body.children[0].children[2], retainedAmount);
    assert.equal(body.children[0].children[2].textContent, "2,000");
    assert.equal(body.children[0].children[2].style.backgroundColor, "green");
    assert.equal(body.children[1].children[2].style.backgroundColor, "gray");
    store.setValue(20, "active", false);
    advanceTestFrame();
    assert.equal((body.children[0].children[3].children[0] as unknown as {checked: boolean}).checked, false);
    store.setValue(19, "group", "different");
    advanceTestFrame();
    assert.equal(root.scrollTop, 480);
    assert.equal(body.children[0].children[1].textContent, "same");
    store.setValue(19, "group", "same");
    advanceTestFrame();
    assert.equal(body.children[0].children[1].textContent, "same");
    assert.equal(table.children[0].children[0], headRow);
    assert.equal(table.children[0].children[0], col);
    store.loadData([{id: 7, group: "new", amount: 3000, active: true}]);
    advanceTestFrame();
    assert.equal(root.scrollTop, 0);
    assert.equal(body.children[0].children[0].textContent, "7");
    assert.equal(table.children[0].children[0], headRow);
    grid.destroy();
  } finally {Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});}
});

for (const scenario of ["delete-before", "delete-active", "delete-last", "range-fallback", "insert", "sort", "filter", "empty", "load", "batch", "disabled"] as const) {
  test(`structural Store changes synchronize active row position (${scenario})`, () => {
    const restore = installDragTestDom();
    const store = new HGridXStore(Array.from({length: 10}, (_, id) => ({id})));
    const grid = new HGridX([{bind: "id"}], store);
    try {
      const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
      if (scenario === "range-fallback") grid.selectRange(6, 9, 0, 0);
      else grid.selectCell(scenario === "delete-last" ? 9 : 8, 0);
      let callbacks = 0;
      grid.on("cellSelectionChange", () => { callbacks++; });
      let expected = 8;
      if (scenario === "delete-active") store.deleteRow(8);
      else if (scenario === "delete-last") { store.deleteRow(9); expected = -1; }
      else if (scenario === "insert") store.insertRow(3);
      else if (scenario === "sort") store.setSort([{bind: "id", direction: "desc"}]);
      else if (scenario === "filter") { store.filterData(row => row.id < 8); expected = -1; }
      else if (scenario === "empty") { store.filterData(() => false); expected = -1; }
      else if (scenario === "load") { store.loadData([{id: 100}]); expected = -1; }
      else if (scenario === "batch") {
        store.suspendEvents(); store.deleteRow(3); store.resumeEvents();
      } else {
        if (scenario === "disabled") grid.setEnabled(false);
        store.deleteRow(3);
      }
      assert.equal(store.getRowPosition(), expected, "position is reconciled before the DOM frame");
      assert.deepEqual(grid.getSelectedCells(), expected < 0 ? [] : scenario === "range-fallback" ? [[6, 0], [7, 0], [8, 0]] : [[8, 0]]);
      advanceTestFrame();
      const active = getContent(wrapper).children[2].children.flatMap(row => row.children)
        .find(cell => cell.classList.contains("hgx__cell--active"));
      assert.equal(active ? Number(active.parentElement!.dataset.rowIndex) : -1, expected);
      assert.equal(getGridRoot(wrapper).getAttribute("aria-activedescendant"), (active as unknown as HTMLElement | undefined)?.id ?? null);
      assert.equal(callbacks, 0, "structure changes do not emit selection callbacks");
      if (scenario === "delete-before") assert.equal(store.getValue(8, "id"), 9, "selection follows display index, not identity");
    } finally { grid.destroy(); restore(); }
  });
}

test("structural Store events preserve in-range scroll, navigate outside, and synchronize position for batch", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)}});
  try {
    const rows = Array.from({length: 100}, (_, id) => ({id}));
    const store = new HGridXStore(rows, {id: "number"});
    const grid = new HGridX([{bind: "id"}], store, {overscanRows: 0});
    const wrapper = new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const root = getScrollContainer(wrapper);const body = root.children[0].children[2];
    root.scrollTop = 490;root.scrollLeft = 60;grid.redrawBody();
    store.insertRow(22);
    advanceTestFrame();
    assert.equal(root.scrollTop, 490);
    assert.equal(store.getRowPosition(), -1, "no active cell even when a scroll target exists");
    store.deleteRow(22);
    advanceTestFrame();
    assert.equal(root.scrollTop, 490);
    assert.equal(store.getRowPosition(), -1);
    store.addRow();
    assert.equal(store.getRowPosition(), -1);
    advanceTestFrame();
    assert.equal(root.scrollTop, 101 * 24 - 128);
    assert.equal(body.children.at(-1)?.dataset.rowIndex, "100");
    store.setValue(100, "id", 999);
    advanceTestFrame();
    assert.equal(root.scrollTop, 101 * 24 - 128);
    store.setRowPosition(100); // Explicit batch scroll target, independent of selection.
    store.suspendEvents();
    store.setValue(100, "id", 998);
    store.resumeEvents();
    advanceTestFrame();
    assert.equal(root.scrollTop, 101 * 24 - 128);
    assert.equal(body.children.at(-1)?.children[0].textContent, "998");
    store.setSort([{bind: "id", direction: "desc"}]);
    advanceTestFrame();
    assert.equal(root.scrollTop, 0);
    assert.equal(root.scrollLeft, 60);
    assert.equal(store.getRowPosition(), -1);
    assert.equal(body.children[0].children[0].textContent, "998");
    root.scrollTop = 480;grid.redrawBody();
    store.filterData(row => row.id >= 50);
    advanceTestFrame();
    assert.equal(root.scrollTop, 0);
    assert.equal(store.getRowPosition(), -1);
    store.resetFilter();advanceTestFrame();root.scrollTop = 480;grid.redrawBody();store.resetSort();advanceTestFrame();
    assert.equal(root.scrollTop, 0);
    store.reset();assert.equal(store.getRowPosition(), -1);advanceTestFrame();
    assert.equal(body.children[0].children[0].textContent, "0");
    root.scrollTop = 480;grid.redrawBody();store.deleteRow(0);advanceTestFrame();
    assert.equal(root.scrollTop, 0);
    assert.equal(store.getRowPosition(), -1);
    store.deleteAll();advanceTestFrame();assert.equal(root.scrollTop, 0);
    assert.equal(body.children[0].className, "hgx__empty-row");
    grid.destroy();
  } finally {Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});}
});

test("hidden created rows retain sorted/filtered scroll and batch refreshes only final view", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)}});
  try {
    const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})), {id: "number"});
    const grid = new HGridX([{bind: "id"}], store, {overscanRows: 0});
    const wrapper = new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const root = getScrollContainer(wrapper);const body = root.children[0].children[2];
    store.filterData(row => row.id % 2 === 0);store.setSort([{bind: "id", direction: "desc"}]);
    advanceTestFrame();
    root.scrollTop = 480;grid.redrawBody();
    const before = body.children.map(row => row.children[0].textContent);
    const hidden = store.addRow();
    assert.equal(hidden, 50);
    assert.equal(store.getRowCount(), 50);
    assert.equal(store.getRowPosition(), -1);
    advanceTestFrame();
    assert.equal(root.scrollTop, 480);
    assert.deepEqual(body.children.map(row => row.children[0].textContent), before);
    store.setRowPosition(0);
    store.suspendEvents();
    store.resetFilter();store.resetSort();
    store.setValue(0, "id", 1000);
    store.resumeEvents();
    advanceTestFrame();
    assert.equal(root.scrollTop, 0);
    assert.equal(body.children[0].children[0].textContent, "1000");
    assert.equal(store.getRowPosition(), -1);
    store.deleteRow(store.getRowCount() - 1);
    assert.equal(store.getUpdatedDataObject().addedData.length, 0);
    grid.destroy();
  } finally {Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});}
});


test("structural scroll decisions preserve fixed-buffer hit testing at the DOM window boundary", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)}});
  try {
    const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
    const grid = new HGridX([{bind: "id"}], store);
    const wrapper = new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const root = getScrollContainer(wrapper);const body = root.children[0].children[2];
    // The DOM range is [0,16), while the structural buffer is [0,26).
    assert.equal(body.children.length, 16);
    store.deleteRow(20);
    assert.equal(root.scrollTop, 0);
    assert.equal(store.getRowPosition(), -1);
    grid.destroy();
  } finally {Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});}
});

test("shared Store metadata and view changes remain active only in surviving Grids", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)}});
  try {
    const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})), {id: "number"});
    const first = new HGridX([{bind: "id"}], store);
    const second = new HGridX([{bind: "id"}], store);
    const a = new TestElement("div"), b = new TestElement("div");
    first.mount(a as unknown as HTMLElement);second.mount(b as unknown as HTMLElement);
    const rootB = getScrollContainer(b);rootB.clientHeight = 80;second.redrawBody();
    first.destroy();
    store.addRow();store.setValue(100, "id", 200);
    assert.equal(a.children.length, 0);
    assert.equal(store.getRowPosition(), -1);
    advanceTestFrame();
    assert.equal(rootB.scrollTop, 101 * 24 - 48);
    assert.equal(rootB.children[0].children[2].children.at(-1)?.children[0].textContent, "200");
    second.destroy();
    store.reset();assert.equal(store.hasChanges(), false);
    assert.equal(store.getRowCount(), 100);
    assert.equal(b.children.length, 0);
  } finally {Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});}
});

test("horizontal reveal excludes fixed prefix width and preserves fixed cell scrolling", () => {
  const restore = installDragTestDom();
  try {
    const scenarios = [
      {widths: [100, 100, 0, 100, 100, 200], fixed: 0, col: 1, offset: 150, expected: 0},
      {widths: [100, 100, 0, 100, 100, 200], fixed: 0, col: 3, offset: 150, expected: 100},
      {widths: [100, 100, 0, 100, 100, 200], fixed: 0, col: 4, offset: 0, expected: 100},
      {widths: [100, 100, 0, 100, 100, 200], fixed: 0, col: 5, offset: 0, expected: 300},
      {widths: [100, 100, 0, 100, 100, 200], fixed: 0, col: 0, offset: 150, expected: 150},
      {widths: [60, 0, 40, 100, 100, 300], fixed: 2, col: 3, offset: 150, expected: 0},
      {widths: [60, 0, 40, 100, 100, 300], fixed: 2, col: 0, offset: 150, expected: 150},
      {widths: [100, 100, 0, 100, 100, 300], fixed: 0, col: 5, offset: 350, expected: 350},
      {widths: [300, 100, 200], fixed: 0, col: 1, offset: 100, expected: 100}
    ];
    for (const scenario of scenarios) {
      const grid = new HGridX(scenario.widths.map((width, index) => ({bind: "value", width, fixed: index === scenario.fixed})),
        new HGridXStore([{value: "sample"}]));
      try {
        const wrapper = new TestElement("div");
        grid.mount(wrapper as unknown as HTMLElement);
        const viewport = getScrollContainer(wrapper);
        viewport.scrollLeft = scenario.offset;
        grid.ensureColumnVisible(scenario.col);
        assert.equal(viewport.scrollLeft, scenario.expected, JSON.stringify(scenario));
        viewport.scrollLeft = scenario.offset;
        grid.ensureCellVisible(0, scenario.col);
        assert.equal(viewport.scrollLeft, scenario.expected);
      } finally { grid.destroy(); }
    }
  } finally { restore(); }
});

test("scroll navigation synchronously reveals rows and columns and restores row boundaries", () => {
  const previousHTMLElement = globalThis.HTMLElement;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)}});
  try {
    const store = new HGridXStore(Array.from({length: 1000}, (_, id) => ({id})));
    const grid = new HGridX([{bind: "id", width: 80},{bind: "id",width: 0},{bind: "id",width: 200},{bind: "id",width: 80}], store, {overscanRows: 0});
    grid.ensureCellVisible(20,0);grid.restoreScroll();grid.setHorizontalScrollPosition(10);
    const wrapper = new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const root = getScrollContainer(wrapper);root.clientWidth = 120;
    const body = root.children[0].children[2];
    grid.ensureCellVisible(50,0);
    assert.equal(root.scrollTop, 51 * 24 - 128);
    assert.equal(body.children.at(-1)?.dataset.rowIndex, "50");
    assert.equal(store.getRowPosition(), -1);
    const first = body.children[0];
    grid.ensureCellVisible(50,0);
    assert.equal(body.children[0], first);
    grid.ensureCellVisible(0,0);assert.equal(root.scrollTop, 0);
    grid.ensureCellVisible(999,3);
    assert.equal(root.scrollTop, 1000 * 24 - 128);
    assert.equal(root.scrollLeft, 240);
    assert.equal(body.children.at(-1)?.dataset.rowIndex, "999");
    grid.ensureColumnVisible(0);assert.equal(root.scrollLeft, 0);
    grid.ensureColumnVisible(2);assert.equal(root.scrollLeft, 80);
    root.scrollLeft = 100;grid.ensureColumnVisible(2);assert.equal(root.scrollLeft, 100);
    grid.setHorizontalScrollPosition(999);assert.equal(root.scrollLeft, 240);
    grid.setHorizontalScrollPosition(-10);assert.equal(root.scrollLeft, 0);
    root.scrollTop = 490;root.scrollLeft = 60;grid.redrawBody();
    root.scrollTop = 720;grid.restoreScroll();
    assert.equal(root.scrollTop, 480);assert.equal(root.scrollLeft, 60);
    assert.equal(body.children[0].dataset.rowIndex, "20");
    for (const invalid of [-1, 0.5, NaN, Infinity, 1000]) {
      grid.ensureCellVisible(invalid,0);grid.ensureCellVisible(0,invalid);
    }
    grid.ensureCellVisible(0,1);
    grid.setHorizontalScrollPosition(NaN);grid.setHorizontalScrollPosition(Infinity);
    assert.equal(root.scrollTop, 480);assert.equal(root.scrollLeft, 60);
    wrapper.clientHeight = 152;root.clientHeight = 152;
    grid.ensureCellVisible(999,0);assert.equal(root.scrollTop, 23880);
    grid.restoreScroll();assert.equal(root.scrollTop, 23856);
    root.scrollLeft = 60;
    store.loadData([{id:7}]);grid.restoreScroll();assert.equal(root.scrollTop, 0);
    wrapper.clientHeight=0;grid.ensureCellVisible(0,3);assert.equal(root.scrollLeft, 60);
    grid.destroy();grid.ensureCellVisible(0,0);grid.restoreScroll();grid.setHorizontalScrollPosition(20);
    assert.equal(wrapper.children.length, 0);
  } finally {Object.assign(globalThis, {HTMLElement: previousHTMLElement, document: previousDocument});}
});

test("programmatic navigation cancels a queued scroll frame and keeps the explicit target", () => {
  const previousHTMLElement = globalThis.HTMLElement, previousDocument = globalThis.document;
  const previousRequest = globalThis.requestAnimationFrame, previousCancel = globalThis.cancelAnimationFrame;
  let queued: FrameRequestCallback | null = null;
  let cancelled = 0;
  Object.assign(globalThis, {HTMLElement: TestElement, document: {createElement: (tag: string) => new TestElement(tag)},
    requestAnimationFrame: (callback: FrameRequestCallback) => {queued=callback;return 1;},cancelAnimationFrame:()=>{cancelled++;}});
  try {
    const store=new HGridXStore(Array.from({length:1000},(_,id)=>({id})));
    const grid=new HGridX([{bind:"id"}],store,{overscanRows:0});const wrapper=new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const root=getScrollContainer(wrapper);root.scrollTop=490;root.fire("scroll");
    grid.ensureCellVisible(50,0);
    assert.equal(cancelled,1);assert.equal(root.scrollTop,51*24-128);
    (queued as unknown as FrameRequestCallback)(16);
    assert.equal(root.scrollTop,51*24-128);
    grid.destroy();
  } finally {Object.assign(globalThis,{HTMLElement:previousHTMLElement,document:previousDocument,requestAnimationFrame:previousRequest,cancelAnimationFrame:previousCancel});}
});

test("ResizeObserver merges resize frames, preserves width-only rows and recovers hidden Store changes", () => {
  const previousHTMLElement=globalThis.HTMLElement, previousDocument=globalThis.document;
  const previousObserver=globalThis.ResizeObserver, previousRequest=globalThis.requestAnimationFrame, previousCancel=globalThis.cancelAnimationFrame;
  const frames=new Map<number,FrameRequestCallback>();let next=0;
  const observers: FakeObserver[]=[];
  class FakeObserver {
    targets = new Set<Element>();disconnected=false;
    constructor(private callback: ResizeObserverCallback){observers.push(this);}
    observe(target: Element){this.targets.add(target);}
    unobserve(target: Element){this.targets.delete(target);}
    disconnect(){this.disconnected=true;}
    emit(){this.callback([],this as unknown as ResizeObserver);}
  }
  Object.assign(globalThis,{HTMLElement:TestElement,document:{createElement:(tag:string)=>new TestElement(tag)},ResizeObserver:FakeObserver,
    requestAnimationFrame:(callback:FrameRequestCallback)=>{frames.set(++next,callback);return next;},cancelAnimationFrame:(id:number)=>frames.delete(id)});
  const flush=()=>{const pending=[...frames.values()];frames.clear();pending.forEach(callback=>callback(16));};
  try {
    const store=new HGridXStore(Array.from({length:1000},(_,id)=>({id})),{id:"number"});
    const grid=new HGridX([{bind:"id",width:400}],store,{overscanRows:0});const wrapper=new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const root=getScrollContainer(wrapper),body=root.children[0].children[2],observer=observers[0];
    assert.ok(observer.targets.has(wrapper as unknown as Element));
    assert.ok(observer.targets.has(root.children[0].children[0] as unknown as Element));
    root.scrollTop=480;grid.redrawBody();grid.setHorizontalScrollPosition(60);flush();
    for(const height of [200,240,280]){wrapper.clientHeight=height;root.clientHeight=height;observer.emit();}
    assert.equal(frames.size,1);flush();assert.equal(root.scrollTop,480);assert.equal(body.children.length,11);
    const first=body.children[0];wrapper.clientWidth=700;root.clientWidth=700;observer.emit();flush();
    assert.equal(body.children[0],first);assert.equal(root.scrollLeft,0);
    wrapper.clientWidth=200;root.clientWidth=200;observer.emit();flush();grid.setHorizontalScrollPosition(60);
    wrapper.clientWidth=0;wrapper.clientHeight=0;root.clientWidth=0;root.clientHeight=0;root.scrollTop=0;root.scrollLeft=0;
    observer.emit();flush();assert.equal(body.children.length,0);
    store.setValue(20,"id",2000);
    wrapper.clientWidth=200;wrapper.clientHeight=280;root.clientWidth=200;root.clientHeight=280;
    observer.emit();flush();assert.equal(root.scrollTop,480);assert.equal(root.scrollLeft,60);assert.equal(body.children[0].children[0].textContent,"2000");
    wrapper.clientHeight=0;root.clientHeight=0;observer.emit();flush();store.loadData([{id:7}]);
    wrapper.clientHeight=160;root.clientHeight=160;observer.emit();flush();assert.equal(root.scrollTop,0);assert.equal(body.children[0].children[0].textContent,"7");
    root.scrollTop=100;root.fire("scroll");observer.emit();const late=[...frames.values()];grid.destroy();grid.destroy();
    assert.equal(observer.disconnected,true);assert.equal(root.listeners.get("scroll")?.size,0);assert.equal(frames.size,0);late.forEach(callback=>callback(16));observer.emit();assert.equal(frames.size,0);assert.equal(wrapper.children.length,0);
  } finally {Object.assign(globalThis,{HTMLElement:previousHTMLElement,document:previousDocument,ResizeObserver:previousObserver,requestAnimationFrame:previousRequest,cancelAnimationFrame:previousCancel});}
});

test("hidden redraw retries visibility once without ResizeObserver delivery or polling", () => {
  const restore = installDragTestDom(), previousObserver = globalThis.ResizeObserver;
  class SilentObserver { observe() {} unobserve() {} disconnect() {} }
  Object.assign(globalThis, {ResizeObserver: SilentObserver});
  try {
    const store = new HGridXStore([{id: 1}]);
    const grid = new HGridX([{bind: "id"}], store);
    const wrapper = new TestElement("div");
    grid.mount(wrapper as unknown as HTMLElement);
    const body = getContent(wrapper).children[2];
    wrapper.clientHeight = 0;
    store.setValue(0, "id", 2);
    grid.redrawBody();
    assert.equal(body.children.length, 0);
    wrapper.clientHeight = 160;
    for (let i = 0; i < 4; i++) advanceTestFrame();
    assert.equal(body.children[0]?.children[0].textContent, "2");
    wrapper.clientHeight = 0;
    grid.redrawBody();
    for (let i = 0; i < 4; i++) advanceTestFrame();
    assert.equal(testFrames.size, 0, "hidden grids must not poll visibility");
    assert.equal(body.children.length, 0);
    wrapper.clientHeight = 160;
    grid.redrawBody();
    assert.equal(body.children.length, 1);
    wrapper.clientHeight = 0;
    grid.redrawBody();
    grid.destroy();
    assert.equal(testFrames.size, 0, "destroy cancels the visibility retry");
  } finally { Object.assign(globalThis, {ResizeObserver: previousObserver}); restore(); }
});

test("initially hidden Grid recovers the latest deferred structural target", () => {
  const previousHTMLElement=globalThis.HTMLElement,previousDocument=globalThis.document,previousObserver=globalThis.ResizeObserver;
  const previousRequest=globalThis.requestAnimationFrame,previousCancel=globalThis.cancelAnimationFrame;
  let notify: (()=>void) | undefined,frame:FrameRequestCallback|null=null;
  class Observer {constructor(callback:ResizeObserverCallback){notify??=()=>callback([],this as unknown as ResizeObserver);}observe(){}unobserve(){}disconnect(){}}
  Object.assign(globalThis,{HTMLElement:TestElement,document:{createElement:(tag:string)=>new TestElement(tag)},ResizeObserver:Observer,
    requestAnimationFrame:(callback:FrameRequestCallback)=>{frame=callback;return 1;},cancelAnimationFrame:()=>{frame=null;}});
  try {
    const store=new HGridXStore([{id:0}],{id:"number"});const grid=new HGridX([{bind:"id"}],store);
    const wrapper=Object.assign(new TestElement("div"),{clientHeight:0});grid.mount(wrapper as unknown as HTMLElement);
    const root=getScrollContainer(wrapper),body=root.children[0].children[2];assert.equal(body.children.length,0);
    store.loadData(Array.from({length:1000},(_,id)=>({id})));store.addRow();store.setRowPosition(1000);
    wrapper.clientHeight=160;notify!();(frame as unknown as FrameRequestCallback)(16);
    assert.equal(root.scrollTop,1001*24-128);assert.equal(body.children.at(-1)?.dataset.rowIndex,"1000");
    grid.destroy();
  } finally {Object.assign(globalThis,{HTMLElement:previousHTMLElement,document:previousDocument,ResizeObserver:previousObserver,requestAnimationFrame:previousRequest,cancelAnimationFrame:previousCancel});}
});

test("width resize refreshes rows when horizontal scrollbar changes the actual viewport height", () => {
  const previousHTMLElement=globalThis.HTMLElement,previousDocument=globalThis.document,previousObserver=globalThis.ResizeObserver;
  const previousRequest=globalThis.requestAnimationFrame,previousCancel=globalThis.cancelAnimationFrame;
  let notify:(()=>void)|undefined,frame:FrameRequestCallback|null=null;
  class Observer {constructor(callback:ResizeObserverCallback){notify??=()=>callback([],this as unknown as ResizeObserver);}observe(){}unobserve(){}disconnect(){}}
  Object.assign(globalThis,{HTMLElement:TestElement,document:{createElement:(tag:string)=>new TestElement(tag)},ResizeObserver:Observer,
    requestAnimationFrame:(callback:FrameRequestCallback)=>{frame=callback;return 1;},cancelAnimationFrame:()=>{frame=null;}});
  try {
    const grid=new HGridX([{bind:"id",width:400}],new HGridXStore(Array.from({length:1000},(_,id)=>({id}))),{overscanRows:0});
    const wrapper=new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);const root=getScrollContainer(wrapper),body=root.children[0].children[2];
    root.scrollTop=480;grid.redrawBody();assert.equal(body.children.length,6);
    const before=body.children[0];wrapper.clientWidth=100;root.clientWidth=100;root.clientHeight=144;notify!();(frame as unknown as FrameRequestCallback)(16);
    assert.equal(wrapper.clientHeight,160);assert.equal(body.children.length,5);assert.equal(body.children[0],before);assert.equal(root.scrollTop,480);
    grid.destroy();
  } finally {Object.assign(globalThis,{HTMLElement:previousHTMLElement,document:previousDocument,ResizeObserver:previousObserver,requestAnimationFrame:previousRequest,cancelAnimationFrame:previousCancel});}
});

for (const overscan of [0, 2]) {
  test(`incremental scroll retains TR and TD identities with overscan ${overscan}`, () => {
    const restoreDom = installDragTestDom();
    const previousRequest = globalThis.requestAnimationFrame, previousCancel = globalThis.cancelAnimationFrame;
    let pending: FrameRequestCallback | null = null;
    Object.assign(globalThis, {requestAnimationFrame: (callback: FrameRequestCallback) => {pending = callback;return 1;}, cancelAnimationFrame: () => {pending = null;}});
    try {
      const created: Record<string, number> = {};
      Object.assign(globalThis, {document: {createElement: (tag: string) => {created[tag] = (created[tag] ?? 0) + 1;return new TestElement(tag);}}});
      const seen: number[] = [];
      const store = new HGridXStore(Array.from({length: 1000}, (_, id) => ({id, group: "same", active: true})));
      const grid = new HGridX([
        {bind: "id", fixed: true, displayType: "number", color: ({row}) => {seen.push(row);return row % 2 ? "blue" : "red";}},
        {bind: "group", suppress: 1}, {bind: "active", displayType: "checkbox"}, {bind: "id", width: 0}
      ], store, {overscanRows: overscan});
      const wrapper = new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
      const root = getScrollContainer(wrapper), table = getContent(wrapper), body = table.children[2];
      const topRow = table.children[1].children[0], bottomRow = table.children[3].children[0];
      const topCell = topRow.children[0], bottomCell = bottomRow.children[0];
      const scroll = (offset: number) => {root.scrollTop = offset;root.fire("scroll");const callback = pending;pending = null;callback?.(16);};
      scroll(480);
      const initial = [...body.children], last = initial.at(-1)!;
      const retainedCells = new Map(initial.map(row => [row.dataset.rowIndex, [...row.children]]));
      assert.equal(last.children[1].style.borderBottomStyle, "");
      const trCount = created.div, tdCount = created.div;
      seen.length = 0;scroll(504);
      assert.equal(created.div - trCount, 0);
      assert.equal(created.div - tdCount, 0);
      assert.deepEqual(seen, [Number(last.dataset.rowIndex) + 1]);
      for (const row of initial.slice(1)) {
        assert.ok(body.children.includes(row));
        row.children.forEach((cell, index) => assert.equal(cell, retainedCells.get(row.dataset.rowIndex)![index]));
      }
      assert.equal(body.children.at(-1), initial[0], "evicted row is rebound at the end");
      assert.equal(last.children[1].style.borderBottomStyle, "none");
      const newLast = body.children.at(-1)!;
      assert.equal(newLast.children[1].style.borderBottomStyle, "");
      assert.equal(newLast.children[0].classList.contains("hgx__cell--fixed"), true);
      assert.equal(newLast.children[2].children[0].tagName, "input");
      seen.length = 0;const beforeUp = created.div;scroll(480);
      assert.equal(created.div - beforeUp, 0);
      assert.deepEqual(seen, [Number(initial[0].dataset.rowIndex)]);
      assert.equal(last, body.children.at(-1));
      assert.equal(last.children[1].style.borderBottomStyle, "");
      assert.equal(body.children[0], newLast, "reverse scroll reuses the departing end row");
      for (const row of initial.slice(1)) assert.ok(body.children.includes(row));
      const beforeJump = [...body.children];scroll(12000);
      assert.ok(body.children.every(row => beforeJump.includes(row)), "large jump reuses the bounded row set");
      assert.ok(body.children.length <= 6 + overscan * 2);
      const indexes = body.children.map(row => Number(row.dataset.rowIndex));
      assert.deepEqual(indexes, Array.from({length: indexes.length}, (_, index) => indexes[0] + index));
      assert.equal(topRow, table.children[1].children[0]);assert.equal(topCell, topRow.children[0]);
      assert.equal(bottomRow, table.children[3].children[0]);assert.equal(bottomCell, bottomRow.children[0]);
      assert.equal(topRow.style.height, `${indexes[0] * 24}px`);
      assert.equal(topCell.style.height, topRow.style.height);assert.equal(topCell.style.width, "100%");
      assert.equal(bottomRow.style.height, `${(1000 - indexes.at(-1)! - 1) * 24}px`);
      scroll(24000);
      assert.equal(body.children.at(-1)?.dataset.rowIndex, "999");
      assert.equal(bottomRow.style.height, "0px");assert.equal(bottomRow.style.display, "none");
      scroll(0);assert.equal(topRow.style.display, "none");assert.equal(topCell.style.height, "0px");
      assert.equal(bottomRow.style.display, "");
      grid.destroy();assert.equal(wrapper.children.length, 0);
    } finally {restoreDom();Object.assign(globalThis, {requestAnimationFrame: previousRequest, cancelAnimationFrame: previousCancel});}
  });
}

test("force redraw refreshes external presentation while spacer nodes survive empty and column changes", () => {
  const restoreDom = installDragTestDom();
  const previousRequest = globalThis.requestAnimationFrame, previousCancel = globalThis.cancelAnimationFrame;
  let pending: FrameRequestCallback | null = null;
  Object.assign(globalThis, {requestAnimationFrame: (callback: FrameRequestCallback) => {pending = callback;return 1;}, cancelAnimationFrame: () => {pending = null;}});
  try {
    const rows = Array.from({length: 100}, (_, id) => ({id, label: `row${id}`}));
    let color = "red";
    const store = new HGridXStore(rows);
    const grid = new HGridX([{bind: "id", color: () => color}, {bind: "label", width: 0}], store, {overscanRows: 0});
    const wrapper = new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    (grid as unknown as {pixelAlignment: {dispose(): void}}).pixelAlignment.dispose();
    const root = getScrollContainer(wrapper), table = getContent(wrapper), body = table.children[2];
    const spacers = [table.children[1].children[0], table.children[3].children[0]];
    const cells = spacers.map(row => row.children[0]);
    root.scrollTop = 24;root.fire("scroll");(pending as unknown as FrameRequestCallback)(16);
    const retained = body.children[1];color = "blue";rows[2].id = 999;
    root.scrollTop = 48;root.fire("scroll");(pending as unknown as FrameRequestCallback)(16);
    assert.equal(body.children[0], retained);
    assert.equal(retained.children[0].style.color, "red");
    assert.equal(retained.children[0].textContent, "2");
    grid.redrawBody();assert.equal(body.children[0].children[0].style.color, "blue");
    assert.equal(body.children[0].children[0].textContent, "999");
    root.scrollTop = 24;grid.redrawBody();assert.equal(body.children[0].children[0].textContent, "1");
    const beforeStore = body.children[0];store.setValue(1, "id", 123);
    (pending as unknown as FrameRequestCallback)(16);
    assert.equal(body.children[0], beforeStore);assert.equal(body.children[0].children[0].textContent, "123");
    grid.setColumnWidth(1, 120);
    assert.equal(body.children[0].children.length, 2);
    assert.ok(cells.every(cell => cell.style.width === "100%"));
    store.loadData([]);(pending as unknown as FrameRequestCallback)(16);assert.equal(body.children[0].className, "hgx__empty-row");
    assert.ok(spacers.every(row => row.style.display === "none" && row.style.height === "0px"));
    store.loadData([{id: 7, label: "fresh"}]);(pending as unknown as FrameRequestCallback)(16);assert.equal(body.children[0].children[0].textContent, "7");
    assert.equal(spacers[0], table.children[1].children[0]);assert.equal(spacers[1], table.children[3].children[0]);
    assert.equal(cells[0], spacers[0].children[0]);assert.equal(cells[1], spacers[1].children[0]);
    grid.destroy();
  } finally {restoreDom();Object.assign(globalThis, {requestAnimationFrame: previousRequest, cancelAnimationFrame: previousCancel});}
});


test("cross-row styles and suppression refresh without replacing unchanged checkbox children", () => {
  const restore = installDragTestDom();
  try {
    const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id, flag: false, group: String(id), checked: true})));
    const grid = new HGridX([
      {bind: "group", suppress: 1, color: ({store}) => store.getValue(99, "flag") ? "red" : "blue",
        backgroundColor: ({store, row}) => row % 2 === 0 ? (store.getValue(2, "flag") ? "green" : "white") : (store.getValue(99, "flag") ? "yellow" : "gray")},
      {bind: "checked", displayType: "checkbox"}
    ], store, {overscanRows: 0});
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const body = getScrollContainer(wrapper).children[0].children[2];
    const checkbox = body.children[0].children[1].children[0];
    store.setValue(99, "flag", true);
    advanceTestFrame();
    assert.equal(body.children[0].children[0].style.color, "red");
    assert.equal(body.children[1].children[0].style.backgroundColor, "yellow");
    store.setValue(2, "flag", true);
    advanceTestFrame();
    assert.equal(body.children[0].children[0].style.backgroundColor, "green");
    assert.equal(body.children[0].children[1].children[0], checkbox);
    store.setValue(1, "group", "0");
    advanceTestFrame();
    assert.equal(body.children[1].children[0].textContent, "");
    assert.equal(body.children[0].children[0].style.borderBottomStyle, "none");
    store.setValue(1, "group", "1");
    advanceTestFrame();
    assert.equal(body.children[0].children[0].style.borderBottomStyle, "");
    store.setValue(0, "checked", false);
    advanceTestFrame();
    assert.equal(body.children[0].children[1].children[0], checkbox);
    assert.equal((checkbox as unknown as {checked: boolean}).checked, false);
    grid.destroy();
    assert.equal((grid as any).renderedCellRows.size, 0);
    assert.equal((grid as any).renderedSelectedCells.size, 0);
    grid.destroy();
  } finally { restore(); }
});

test("single deselection only queries changed and active cells in a large explicit selection", () => {
  const restore = installDragTestDom();
  try {
    const store = new HGridXStore(Array.from({length: 500}, () => ({a: "x"})));
    const grid = new HGridX(Array.from({length: 20}, () => ({bind: "a"})), store);
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const internal = grid as any;
    internal.selectedCells = new Set(Array.from({length: 10000}, (_, i) => `${Math.floor(i / 20)}:${i % 20}`));
    internal.updateSelectionDom();
    let queries = 0, writes = 0;
    const find = internal.findRenderedCell.bind(grid), update = internal.updateRenderedCellSelection.bind(grid);
    internal.findRenderedCell = (...args: any[]) => { queries++; return find(...args); };
    internal.updateRenderedCellSelection = (...args: any[]) => { writes++; return update(...args); };
    internal.selectedCells.delete("0:0"); internal.updateSelectionDom();
    assert.ok(queries <= 3, `queries: ${queries}`);
    assert.equal(writes, 1);
    grid.destroy();
  } finally { restore(); }
});

test("Header callback reads grouped row list once and skips it without handlers", () => {
  const restore = installDragTestDom();
  try {
    const grid = new HGridX([{bind:"a",text:["Group","A"]},{bind:"b",text:["Group","B"]},{bind:"c",text:["C"]}], new HGridXStore([{a:1,b:2,c:3}]));
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const head = getContent(wrapper).children[0];
    const query = head.querySelectorAll.bind(head); let rowQueries = 0;
    head.querySelectorAll = ((selector: string) => { if (selector === ".hgx__header-row") rowQueries++; return query(selector); }) as typeof head.querySelectorAll;
    grid.redrawAll(); assert.equal(rowQueries, 0);
    let payload: any;
    grid.on("headerRender", event => {payload = event.headerCells;});
    grid.redrawAll(); assert.equal(rowQueries, 1);
    assert.ok(Object.isFrozen(payload));
    for (const item of payload) {
      assert.equal(item.element, head.children[item.row].children.find((cell: TestElement) => Number(cell.dataset.columnStart) === item.col));
      assert.equal(item.text, item.element.textContent);
      assert.ok(Object.isFrozen(item));
    }
    assert.ok(payload.some((item: any) => Number(item.element.getAttribute("aria-rowspan")) > 1));
    grid.destroy();
  } finally {restore();}
});

test("suppression merge and split reconcile both edges across hierarchy and overscan boundaries", () => {
  for (const padding of [0, 2]) {
    const restore = installDragTestDom();
    try {
      const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({group:"g", detail: String(id), checked:true})));
      const grid = new HGridX([{bind:"group",suppress:1},{bind:"detail",suppress:2},{bind:"checked",suppress:3,displayType:"checkbox"}], store, {overscanRows:padding});
      const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
      const body = getContent(wrapper).children[2];
      store.setValue(1,"detail","0");
      advanceTestFrame();
      assert.equal(body.children[0].children[1].style.borderBottomStyle,"none");
      assert.equal(body.children[1].children[1].textContent,"");
      store.setValue(1,"group","other");
      advanceTestFrame();
      assert.equal(body.children[0].children[1].style.borderBottomStyle,"");
      assert.equal(body.children[1].children[1].textContent,"0");
      assert.equal(body.children[1].children[2].children.length,1);
      grid.ensureCellVisible(50,0);
      const snapshot = () => body.children.map(row => row.children.map(cell => [cell.textContent,cell.className,cell.style.borderBottomStyle]));
      const row = Number(body.children[0].dataset.rowIndex);
      store.setValue(row,"detail",String(row-1));
      advanceTestFrame();
      const incremental = snapshot(); grid.redrawAll(); assert.deepEqual(snapshot(),incremental);
      store.setValue(row,"detail","separate");
      advanceTestFrame();
      const split = snapshot(); grid.redrawAll(); assert.deepEqual(snapshot(),split);
      grid.destroy();
    } finally {restore();}
  }
});

test("fast native scroll trims only trailing overscan, reverses and restores without extra callbacks", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 1000}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const viewport = getScrollContainer(wrapper), internal = grid as any;
    let callbacks = 0; grid.on("verticalScroll", () => { callbacks++; });
    const bounds = (before: number, after: number) => {
      const top = viewport.scrollTop, height = internal.renderedRange.viewportHeight;
      assert.equal(internal.renderedRange.start, Math.max(0, Math.floor(top / 24) - before));
      assert.equal(internal.renderedRange.end, Math.min(1000, Math.ceil((top + height) / 24) + after));
    };
    const scroll = (top: number) => { viewport.scrollTop = top; viewport.fire("scroll"); advanceTestFrame(); };
    scroll(4800); bounds(2, 10); assert.equal(callbacks, 1);
    scroll(2400); bounds(10, 2); assert.equal(callbacks, 2);
    advanceTestFrame(); bounds(10, 10); assert.equal(callbacks, 2); assert.equal(viewport.scrollTop, 2400);
    scroll(2424); bounds(10, 10);
    scroll(7200); bounds(2, 10);
    grid.ensureCellVisible(500, 0); bounds(10, 10);
    const apiTop = viewport.scrollTop; advanceTestFrame(); assert.equal(viewport.scrollTop, apiTop); bounds(10, 10);
    scroll(1200); bounds(10, 2);
    store.setValue(50, "id", -1); advanceTestFrame(); bounds(10, 10);
    scroll(7200); bounds(2, 10);
    grid.redrawBody(); bounds(10, 10); advanceTestFrame(); bounds(10, 10);
    scroll(2400); bounds(10, 2);
    grid.setEnabled(false); advanceTestFrame(); grid.setEnabled(true); bounds(10, 10);
    scroll(7200); grid.destroy(); advanceTestFrame();
    assert.equal(wrapper.children.length, 0);
    assert.equal(internal.overscanRestoreFrame, null);
  } finally { grid.destroy(); restore(); }
});

for (const padding of [0, 1, 2]) test(`directional scroll never increases configured overscan ${padding}`, () => {
  const restore = installDragTestDom();
  const grid = new HGridX([{bind: "id"}], new HGridXStore(Array.from({length: 1000}, (_, id) => ({id}))), {overscanRows: padding});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const viewport = getScrollContainer(wrapper);
    viewport.scrollTop = 4800; viewport.fire("scroll"); advanceTestFrame();
    const internal = grid as any, range = internal.renderedRange;
    assert.equal(range.start, 200 - padding);
    assert.equal(range.end, Math.ceil((4800 + range.viewportHeight) / 24) + padding);
    assert.equal(internal.overscanRestoreFrame, null, "no redundant restore when allocation is unchanged");
  } finally { grid.destroy(); restore(); }
});

test("recycled rows clear previous values, styles, selection, checkbox and suppression", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 300}, (_, id) => ({id, checked: id < 10, group: id < 10 ? "same" : `g${id}`})));
  const grid = new HGridX([
    {bind: "id", fixed: true, color: ({row}) => row < 10 ? "red" : "", backgroundColor: ({row}) => row < 10 ? "blue" : ""},
    {bind: "checked", displayType: "checkbox"}, {bind: "group", suppress: 1}, {bind: "id", width: 0}
  ], store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    grid.selectCell(0, 0);
    const body = getContent(wrapper).children[2], oldRows = [...body.children];
    const checkboxes = oldRows.map(row => row.children[1].children[0]);
    assert.ok(oldRows.some(row => row.children[2].classList.contains("hgx__cell--suppressed")));
    const viewport = getScrollContainer(wrapper);
    viewport.scrollTop = 2424; viewport.fire("scroll"); advanceTestFrame();
    assert.ok(body.children.every(row => oldRows.includes(row)));
    for (const row of body.children) {
      const index = Number(row.dataset.rowIndex), cell = row.children[0];
      assert.equal(cell.textContent, String(index));
      assert.equal(cell.style.color, "");
      assert.equal(cell.style.backgroundColor, "", "fixed background returns to the CSS theme after reuse");
      assert.equal(cell.classList.contains("hgx__cell--selected"), false);
      assert.equal(cell.classList.contains("hgx__cell--active"), false);
      assert.equal(cell.getAttribute("aria-selected"), "false");
      assert.equal(cell.getAttribute("aria-rowindex"), null);
      assert.equal(row.getAttribute("aria-rowindex"), String(index + 1));
      assert.ok(checkboxes.includes(row.children[1].children[0]));
      assert.equal((row.children[1].children[0] as any).checked, false);
      assert.equal(row.children[2].classList.contains("hgx__cell--suppressed"), false);
      assert.equal(row.children[2].textContent, `g${index}`);
      assert.equal(row.children[2].style.borderBottomStyle, "");
    }
    const recycled = [...body.children];
    grid.redrawBody();
    assert.ok(body.children.every(row => !recycled.includes(row)), "forced redraw discards recycled structure");
    viewport.scrollTop = 0; viewport.fire("scroll"); advanceTestFrame();
    assert.equal(body.children[0].children[0].getAttribute("aria-selected"), "true");
    assert.equal(body.children[0].children[0].classList.contains("hgx__cell--active"), true);
  } finally { grid.destroy(); restore(); }
});

test("row cell index preserves hidden column coordinates and drops evicted rows", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 300}, (_, id) => ({id})));
  const grid = new HGridX([{bind:"id"}, {bind:"id", width:0}, {bind:"id"}], store, {overscanRows:0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const internal = grid as any, viewport = getScrollContainer(wrapper);
    assert.equal(internal.findRenderedCell(0,1), null);
    assert.equal(internal.findRenderedCell(0,2), getContent(wrapper).children[2].children[0].children[1]);
    assert.equal(internal.renderedCellRows.size, getContent(wrapper).children[2].children.length);
    viewport.scrollTop=2400; viewport.fire("scroll"); advanceTestFrame();
    assert.equal(internal.findRenderedCell(0,0), null);
    assert.equal(internal.renderedCellRows.has(0), false);
    assert.equal(internal.findRenderedCell(100,2).dataset.columnIndex,"2");
    grid.selectCell(100,2);
    assert.equal(internal.findRenderedCell(100,2).getAttribute("aria-selected"),"true");
    store.loadData([]); advanceTestFrame();
    assert.equal(internal.renderedCellRows.size,0);
    assert.equal(internal.findRenderedCell(100,2), null);
  } finally {grid.destroy(); restore();}
});

test("destroy releases cell cache and selection render snapshots", () => {
  const restore = installDragTestDom();
  try {
    const grid = new HGridX([{bind:"a"}],new HGridXStore([{a:1},{a:2}]));
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    grid.selectCell(0,0);
    const internal = grid as any;
    assert.ok(internal.renderedCellRows.size > 0);
    grid.destroy(); grid.destroy();
    assert.equal(internal.renderedCellRows.size,0);
    assert.equal(internal.renderedSelectedCells.size,0);
    assert.equal(internal.renderedActiveCell,null);
  } finally {restore();}
});


test("large explicit selection to one cell bounds lookups by rendered cells", () => {
  const restore = installDragTestDom();
  try {
    const grid = new HGridX(Array.from({length:20}, () => ({bind:"a"})), new HGridXStore(Array.from({length:500}, () => ({a:"x"}))));
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    grid.selectRange(0,499,0,19);
    const internal = grid as unknown as {
      renderedCellRows: Map<number, Array<HTMLElement | undefined>>;
      findRenderedCell(row:number,col:number): HTMLElement | null;
      updateRenderedCellSelection(cell:HTMLElement): void;
    };
    let queries=0, updates=0;
    const find=internal.findRenderedCell.bind(grid), update=internal.updateRenderedCellSelection.bind(grid);
    internal.findRenderedCell=(row,col)=>{queries++;return find(row,col);};
    internal.updateRenderedCellSelection=cell=>{updates++;update(cell);};
    grid.selectCell(1,1);
    assert.deepEqual(grid.getSelectedCells(),[[1,1]]);
    const rendered = [...internal.renderedCellRows.values()].reduce((sum, cells) => sum + cells.filter(Boolean).length, 0);
    assert.ok(queries <= rendered+3, `queries=${queries}, rendered=${rendered}`);
    assert.ok(updates <= rendered);
    grid.destroy();
  } finally {restore();}
});


test("same render window refreshes the first visible suppression row without recreating cells", () => {
  const restore = installDragTestDom();
  try {
    let colors=0;
    const grid = new HGridX([{bind:"a",suppress:1,color:()=>{colors++;return "red";}},{bind:"a",displayType:"checkbox"}], new HGridXStore(Array.from({length:8},()=>({a:"same"}))), {overscanRows:20});
    const wrapper=new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const body=getContent(wrapper).children[2], rows=[...body.children], checkbox=rows[1].children[1].children[0];
    const internal=grid as any;
    const range={...internal.renderedRange}; colors=0;
    getScrollContainer(wrapper).scrollTop=24; internal.renderBody(false,24);
    assert.equal(internal.renderedRange.start,range.start);assert.equal(internal.renderedRange.end,range.end);
    assert.equal(body.children[1].children[0].textContent,"same");
    assert.equal(body.children[0].children[0].style.borderBottomStyle,"");
    assert.equal(body.children[1].children[0].style.borderBottomStyle,"none");
    internal.renderBody(false,0);
    assert.equal(body.children[1].children[0].textContent,"");
    assert.equal(body.children[0].children[0].style.borderBottomStyle,"none");
    assert.deepEqual(body.children,rows);assert.equal(body.children[1].children[1].children[0],checkbox);assert.equal(colors,0);
    grid.destroy();
  } finally {restore();}
});

for (const batch of [false,true]) test(`external sort reset clears Header indicators (batch=${batch})`, () => {
  const restore=installDragTestDom();
  try {
    const store=new HGridXStore([{a:2},{a:1}]); const grid=new HGridX([{bind:"a",text:"A"}],store);
    const wrapper=new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    (grid as any).handleOptionAction("sort-asc",0);
    const option=()=>getContent(wrapper).children[0].children.at(-1)!.children[0].children[1] as TestElement & {title:string};
    assert.equal(option().title,"Sorted ASC");
    if(batch) {store.suspendEvents();store.resetSort();store.resumeEvents();} else store.resetSort();
    advanceTestFrame();
    assert.equal(option().title,"Column options");assert.equal(option().textContent,"\u22ee");
    assert.deepEqual([...store].map(row=>row?.a),[2,1]);grid.destroy();
  } finally {restore();}
});

for (const mode of ["api","column-default-all","column-init-fix"]) test(`bind restoration removes mismatched sort indicator (${mode})`,()=>{
  const restore=installDragTestDom();
  try {
    const store=new HGridXStore([{a:1,b:2},{a:2,b:1}]); const grid=new HGridX([{bind:"a",text:"A"}],store);
    const wrapper=new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    grid.updateColumnDefinition(0,{bind:"b"}); (grid as any).handleOptionAction("sort-asc",0);
    if(mode==="api") grid.resetColumnDefinitions();else (grid as any).handleOptionAction(mode,0);
    const option=getContent(wrapper).children[0].children.at(-1)!.children[0].children[1] as TestElement & {title:string};
    assert.equal(grid.getColumnBind(0),"a");assert.equal(option.title,"Column options");
    assert.equal(option.textContent,"\u22ee");assert.equal(store.isSorted(),mode!=="column-default-all");
    assert.deepEqual([...store].map(row=>row?.b),mode==="column-default-all"?[2,1]:[1,2]);grid.destroy();
  }finally{restore();}
});

test("destroy during pointer selection releases pending event and progress state",()=>{
  const restore=installDragTestDom();
  const documentEvents=new TestElement("document");
  Object.assign(document,{addEventListener:documentEvents.addEventListener.bind(documentEvents),removeEventListener:documentEvents.removeEventListener.bind(documentEvents)});
  try {
    const grid=new HGridX([{bind:"a"}],new HGridXStore([{a:1}]));const wrapper=new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    Object.assign(getGridRoot(wrapper), {focus() {}});
    const cell=getContent(wrapper).children[2].children[0].children[0];
    cell.fire("pointerdown",{button:0,buttons:1,clientX:10,clientY:10,preventDefault(){}});
    assert.ok((grid as any).pendingSelection);
    grid.destroy();grid.destroy();
    assert.equal((grid as any).pendingSelection,null);assert.equal((grid as any).selectingCells,false);
  }finally{restore();}
});

for(const eventName of ["cellSelectionChange","error"] as const) test(`destroy in ${eventName} handler stops remaining callbacks`,()=>{
  const restore=installDragTestDom();
  try{
    const grid=new HGridX([{bind:"a"}],new HGridXStore([{a:1}]));const wrapper=new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const calls:string[]=[];
    if(eventName==="error") grid.on("cellSelectionChange",()=>{throw new Error("expected");});
    grid.on(eventName,()=>{calls.push("first");grid.destroy();});
    grid.on(eventName,()=>{calls.push("second");});
    grid.selectCell(0,0);assert.deepEqual(calls,["first"]);
    grid.destroy();
  }finally{restore();}
});

for (const [action, target, sorted] of [
  ["column-default", 0, false],
  ["column-default-all", 1, false],
  ["column-default", 1, true]
] as const) test(`Reset action ${action} on column ${target} reconciles sorting`, () => {
  const restore = installDragTestDom();
  try {
    const store = new HGridXStore([{a:2,b:1},{a:1,b:2}]);
    const grid = new HGridX([{bind:"a",width:100},{bind:"b",width:120}],store);
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const internal = grid as unknown as {handleOptionAction(action:string,column:number):void};
    internal.handleOptionAction("sort-asc",0);
    grid.setColumnWidth(target,200);
    internal.handleOptionAction(action,target);
    assert.equal(store.isSorted(),sorted);
    assert.deepEqual([...store].map(row=>row?.a),sorted?[1,2]:[2,1]);
    assert.equal(grid.getColumnDefinition(target)?.width,target===0?100:120);
    const option = getContent(wrapper).children[0].children.at(-1)!.children[0].children[1] as TestElement & {title:string};
    assert.equal(option.title,sorted?"Sorted ASC":"Column options");
    grid.destroy();
  } finally {restore();}
});

test("language catalogs normalize registration and selection with EN fallback", () => {
  const restore = installDragTestDom();
  try {
    const grid = new HGridX([{bind: "a"}], new HGridXStore([{a: 1}]));
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const calls: Array<{lang: string; text: string}> = [];
    grid.setToastMessageHandler(message => {calls.push(message); return false;});
    const action = () => (grid as unknown as {handleOptionAction(action: string, column: number): void}).handleOptionAction("column-default", 0);
    assert.equal(grid.getLanguage(), "en");
    grid.setLanguage("ko");
    grid.setLanguage();
    assert.equal(grid.getLanguage(), "en");
    grid.setLanguage("not-registered"); action();
    assert.equal(calls.at(-1)?.lang, "en");
    const en = calls.at(-1)?.text;
    grid.setLocaleMessages("pt-br", {columnReset: "Restaurado"});
    action(); assert.equal(calls.at(-1)?.lang, "en", "registration alone does not switch language");
    grid.setLanguage("Pt-Br"); action();
    assert.equal(grid.getMessage("columnOptions"), "Column options");
    grid.setLocaleMessages("en", {columnOptions: "Options"});
    assert.equal(grid.getMessage("columnOptions"), "Options");
    assert.equal(grid.getMessage("unknownKey"), "unknownKey");
    assert.deepEqual(calls.at(-1), {key: "columnReset", text: "Restaurado", durationMs: 2500, lang: "pt-br"});
    grid.setLocaleMessages("PT-br", {allColumnsReset: "Tudo"});
    action(); assert.equal(calls.at(-1)?.text, "Restaurado", "merging preserves other catalog entries");
    grid.setLanguage("constructor"); action();
    assert.equal(calls.at(-1)?.text, en);
    grid.destroy();
  } finally {restore();}
});

for (const lang of ["KO", "EN"]) test(`Header actions notify once through the ${lang} message handler`, () => {
  const restore = installDragTestDom();
  try {
    const store = new HGridXStore([{a:2},{a:1}]);
    const grid = new HGridX([{bind:"a",width:100}],store);
    const wrapper = new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    grid.setLanguage(lang.toLowerCase());
    const messages: Array<{key:string;text:string;lang:string}> = [];
    grid.setToastMessageHandler(message=>{messages.push(message);return false;});
    const internal = grid as unknown as {handleOptionAction(action:string,column:number):void};
    for (const action of ["sort-asc","sort-desc","sort-clear","filter-clear","column-fix","column-release","column-init-fix","column-default","column-default-all"]) {
      internal.handleOptionAction(action,0);
    }
    assert.deepEqual(messages.map(message=>message.key),["sortAscApplied","sortDescApplied","sortCleared","noFilterToClear","columnFixed","columnUnfixed","layoutRestored","columnReset","allColumnsReset"]);
    assert.ok(messages.every(message=>message.lang===lang.toLowerCase() && message.text!==message.key));
    assert.equal(getGridRoot(wrapper).querySelector(".hgx__toast"),null,"handler false suppresses the default toast");
    grid.setLocaleMessages(lang.toLowerCase(),{columnReset:"Custom reset message"});
    grid.setToastMessageHandler(message=>{messages.push(message);return {message:message.text,durationMs:1000};});
    internal.handleOptionAction("column-default",0);
    assert.equal(messages.length,10);
    assert.equal(getGridRoot(wrapper).querySelector(".hgx__toast")?.textContent,"Custom reset message");
    grid.setEnabled(false);internal.handleOptionAction("column-default-all",0);assert.equal(messages.length,10);
    grid.destroy();internal.handleOptionAction("column-default",0);assert.equal(messages.length,10);
  } finally {restore();}
});

for (const modifier of ["ctrlKey", "metaKey"]) test(`${modifier} addition becomes the next Shift range anchor`, () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 6}, (_, row) => ({a: row, b: row, c: row})));
  const grid = new HGridX([{bind:"a",width:100},{bind:"b",width:100},{bind:"c",width:100}],store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    Object.assign(getGridRoot(wrapper), {focus() {}});
    const cell = (row:number,col:number) => getContent(wrapper).children[2].children[row].children[col];
    const counts: number[] = [];
    grid.on("cellSelectionChange", event => {
      assert.equal(event.row, store.getRowPosition());
      assert.deepEqual(event.selectedCells, grid.getSelectedCells());
      counts.push(grid.getSelectedCells().length);
    });
    cell(0,0).fire("click", {});
    cell(3,1).fire("click", {[modifier]:true});
    assert.deepEqual(grid.getSelectedCells(), [[0,0],[3,1]]);
    cell(4,2).fire("click", {shiftKey:true});
    assert.deepEqual(grid.getSelectedCells(), [[3,1],[3,2],[4,1],[4,2]]);
    assert.deepEqual(counts, [1,2,4]);
    cell(5,2).fire("click", {[modifier]:true});
    cell(3,1).fire("click", {[modifier]:true}); // Deselecting must keep the latest addition's anchor.
    cell(4,1).fire("click", {shiftKey:true});
    assert.deepEqual(grid.getSelectedCells(), [[4,1],[4,2],[5,1],[5,2]]);
  } finally {grid.destroy();restore();}
});

test("fast pointerover starts the range before the first document pointermove", () => {
  const restore = installDragTestDom();
  const documentEvents = new TestElement("document");
  Object.assign(document, {addEventListener: documentEvents.addEventListener.bind(documentEvents), removeEventListener: documentEvents.removeEventListener.bind(documentEvents)});
  const store = new HGridXStore([{a:1,b:2},{a:3,b:4}]);
  const grid = new HGridX([{bind:"a",width:100},{bind:"b",width:100}],store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    Object.assign(getGridRoot(wrapper), {focus() {}});
    const cell = (row:number,col:number) => getContent(wrapper).children[2].children[row].children[col];
    const counts:number[]=[];
    grid.on("cellSelectionChange", event => {assert.equal(event.row,store.getRowPosition());counts.push(grid.getSelectedCells().length);});
    cell(0,0).fire("pointerdown",{button:0,buttons:1,clientX:99,clientY:10});
    cell(1,1).fire("pointerover",{buttons:1,clientX:101,clientY:11,relatedTarget:cell(0,0)});
    documentEvents.fire("pointermove",{target:cell(1,1),buttons:1,clientX:101,clientY:11});
    assert.deepEqual(grid.getSelectedCells(),[[0,0],[0,1],[1,0],[1,1]]);
    assert.deepEqual(counts,[1,4]);
    documentEvents.fire("pointercancel");
    cell(0,1).fire("pointerover",{buttons:1});
    assert.deepEqual(counts,[1,4]);
  } finally {grid.destroy();restore();}
});

test("changing a sorted bind invalidates only its Header indicator", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore([{a:2,b:1},{a:1,b:2}]);
  const grid = new HGridX([{bind:"a",text:"A"},{bind:"b",text:"B"}],store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    (grid as any).handleOptionAction("sort-asc",0);
    const title=()=>((getContent(wrapper).children[0].children.at(-1)!.children[0].children[1]) as TestElement & {title:string}).title;
    grid.updateColumnDefinition(0,{bind:"a",width:120});assert.equal(title(),"Sorted ASC");
    grid.updateColumnDefinition(1,{bind:"a"});assert.equal(title(),"Sorted ASC");
    grid.updateColumnDefinition(0,{bind:"b"});assert.equal(title(),"Column options");
    assert.equal(store.isSorted(),true);assert.deepEqual([...store].map(row=>row?.a),[1,2]);
  } finally {grid.destroy();restore();}
});

test("reopen handles belong only to the first visible Header after hidden columns", () => {
  const restore=installDragTestDom();
  const grid=new HGridX([{bind:"a",text:"A",width:0},{bind:"b",text:"B",width:100},{bind:"c",text:"C",width:100}],new HGridXStore([{a:1,b:2,c:3}]));
  try {
    const wrapper=new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const headers=()=>getContent(wrapper).children[0].children[0].children;
    const hasReopen=(cell:TestElement)=>cell.children.some(child=>child.className==="hgx__column-reopen");
    assert.deepEqual(headers().map(hasReopen),[true,false]);
    grid.setColumnWidth(1,0);assert.deepEqual(headers().map(hasReopen),[true]);
    grid.setColumnWidth(1,40);assert.deepEqual(headers().map(hasReopen),[true,false]);
  } finally {grid.destroy();restore();}
});

test("merged Header resize changes the final leaf and cancellation preserves its width", () => {
  const restore=installDragTestDom();
  const documentEvents=new TestElement("document");
  Object.assign(document,{addEventListener:documentEvents.addEventListener.bind(documentEvents),removeEventListener:documentEvents.removeEventListener.bind(documentEvents)});
  const grid=new HGridX([{bind:"a",text:"Same",width:100},{bind:"b",text:"Same",width:120}],new HGridXStore([{a:1,b:2}]));
  try {
    const wrapper=new TestElement("div");grid.mount(wrapper as unknown as HTMLElement);
    const header=()=>getContent(wrapper).children[0].children[0].children[0];
    const start=()=>{const handle=header().children.find(child=>child.className==="hgx__column-resizer");assert.ok(handle);handle.fire("pointerdown",{button:0,clientX:220,preventDefault(){}});documentEvents.fire("pointermove",{clientX:250});};
    start();documentEvents.fire("pointercancel",{type:"pointercancel"});assert.equal(grid.getColumnDefinition(1)?.width,120);
    start();documentEvents.fire("pointerup",{type:"pointerup"});
    assert.equal(grid.getColumnDefinition(0)?.width,100);assert.equal(grid.getColumnDefinition(1)?.width,150);
    for(const name of ["pointermove","pointerup","pointercancel"]) assert.equal(documentEvents.listeners.get(name)?.size??0,0);
  } finally {grid.destroy();restore();}
});

test("duplicate bind filter drafts follow their own columns through reorder and layout restoration", () => {
  const restore = installDragTestDom();
  const columns = [{text: "First", bind: "name", width: 120}, {text: "Second", bind: "name", width: 180}];
  const grid = new HGridX(columns, new HGridXStore([{name: "Ada"}, {name: "Grace"}]));
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const internal = grid as unknown as {
      moveColumnRange(range: {start: number; count: number}, boundary: number): void;
      handleOptionAction(action: string, col: number): void;
    };
    const inputs = () => getContent(wrapper).children[0].children.at(-1)!.children
      .map(cell => cell.children[0] as TestElement & {value: string});
    const draft = (index: number, value: string) => { const input = inputs()[index]; input.value = value; input.fire("input"); };
    draft(0, "Ada"); draft(1, "Grace");
    grid.redrawAll();
    assert.deepEqual(inputs().map(input => input.value), ["Ada", "Grace"]);
    grid.closeHeaderOption(); grid.openHeaderOption();
    assert.deepEqual(inputs().map(input => input.value), ["Ada", "Grace"]);
    internal.moveColumnRange({start: 1, count: 1}, 0);
    assert.deepEqual(inputs().map(input => input.value), ["Grace", "Ada"]);
    internal.handleOptionAction("column-init-fix", 0);
    assert.deepEqual(inputs().map(input => input.value), ["Ada", "Grace"], "Restore layout keeps each original column's draft");
    internal.moveColumnRange({start: 1, count: 1}, 0);
    grid.updateColumnDefinition(0, {text: "Changed", width: 250});
    internal.handleOptionAction("column-default", 0);
    assert.deepEqual(grid.getColumnDefinition(0), columns[1], "Reset column restores the moved column's definition");
    internal.handleOptionAction("column-init-fix", 0);
    for (let index = 0; index < columns.length; index++) {
      assert.deepEqual(grid.getColumnDefinition(index), columns[index]);
      assert.equal(Reflect.ownKeys(grid.getColumnDefinition(index)!).some(key => typeof key === "symbol" || key === "id"), false);
    }
    assert.deepEqual(columns, [{text: "First", bind: "name", width: 120}, {text: "Second", bind: "name", width: 180}], "caller definitions stay unchanged");
  } finally { grid.destroy(); restore(); }
});

test("duplicate bind checkbox selections remain independent after column reorder and Restore layout", () => {
  const restore = installDragTestDom();
  Object.assign(document, {createTextNode: (text: string) => Object.assign(new TestElement("#text"), {textContent: text})});
  const grid = new HGridX([{text: "First", bind: "name"}, {text: "Second", bind: "name"}],
    new HGridXStore([{name: "Ada"}, {name: "Grace"}]));
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const internal = grid as unknown as {
      openFilterPopup(col: number): void;
      moveColumnRange(range: {start: number; count: number}, boundary: number): void;
      handleOptionAction(action: string, col: number): void;
    };
    const open = (index: number) => {
      internal.openFilterPopup(index);
      return getGridRoot(wrapper).children[2].children.find(child => child.className === "hgx__filter-popup")!;
    };
    const checkboxes = (popup: TestElement) => popup.children[3].children.filter(child => child.tagName === "label")
      .map(label => label.children[0] as TestElement & {checked: boolean});
    const select = (index: number, value: string) => {
      const popup = open(index);
      for (const input of checkboxes(popup)) { input.checked = input.dataset.value === value; input.fire("change"); }
      popup.children[4].children[0].fire("click");
    };
    select(0, "Ada");
    assert.deepEqual(checkboxes(open(1)).map(input => input.checked), [true, true], "untouched duplicate bind starts with all values");
    select(1, "Grace");
    assert.deepEqual(checkboxes(open(0)).map(input => input.checked), [true, false]);
    assert.deepEqual(checkboxes(open(1)).map(input => input.checked), [false, true]);
    internal.moveColumnRange({start: 1, count: 1}, 0);
    assert.deepEqual(checkboxes(open(0)).map(input => input.checked), [false, true]);
    internal.handleOptionAction("column-init-fix", 0);
    assert.deepEqual(checkboxes(open(0)).map(input => input.checked), [true, false]);
    assert.deepEqual(checkboxes(open(1)).map(input => input.checked), [false, true]);
  } finally { grid.destroy(); restore(); }
});

test("pending duplicate-bind resize reports the same column after reorder and Restore layout", () => {
  const restore = installDragTestDom();
  const previousRequest = globalThis.requestAnimationFrame, previousCancel = globalThis.cancelAnimationFrame;
  const frames = new Map<number, FrameRequestCallback>(); let next = 0;
  Object.assign(globalThis, {
    requestAnimationFrame: (callback: FrameRequestCallback) => { frames.set(++next, callback); return next; },
    cancelAnimationFrame: (id: number) => { frames.delete(id); }
  });
  const grid = new HGridX([{text: "First", bind: "name", width: 100}, {text: "Second", bind: "name", width: 200}],
    new HGridXStore([{name: "Ada"}]));
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    (grid as unknown as {pixelAlignment: {dispose(): void}}).pixelAlignment.dispose();
    const internal = grid as unknown as {
      moveColumnRange(range: {start: number; count: number}, boundary: number): void;
      handleOptionAction(action: string, col: number): void;
    };
    const events: Array<{col: unknown; oldWidth: unknown; newWidth: unknown; text: unknown}> = [];
    grid.on("columnResize", event => events.push({col: event.col, oldWidth: event.oldWidth, newWidth: event.newWidth,
      text: grid.getColumnDefinition(event.col as number)?.text}));
    const flush = () => { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(16)); };
    grid.setColumnWidth(1, 240);
    internal.moveColumnRange({start: 1, count: 1}, 0);
    grid.setColumnWidth(0, 260);
    flush();
    assert.deepEqual(events, [{col: 0, oldWidth: 200, newWidth: 260, text: "Second"}]);
    events.length = 0;
    grid.setColumnWidth(0, 280);
    internal.handleOptionAction("column-init-fix", 0);
    flush();
    assert.deepEqual(events, [{col: 1, oldWidth: 260, newWidth: 200, text: "Second"}], "Restore layout preserves pending identity and reports restored current width");
  } finally {
    grid.destroy(); restore(); Object.assign(globalThis, {requestAnimationFrame: previousRequest, cancelAnimationFrame: previousCancel});
  }
});

function countScheduledRendering(grid: HGridX<any>) {
  const internal = grid as any;
  internal.pixelAlignment.dispose();
  const counts = {header: 0, body: 0, values: 0};
  for (const [method, counter] of [["renderHeader", "header"], ["renderBodyNow", "body"], ["refreshRenderedRows", "values"]] as const) {
    const original = internal[method].bind(grid);
    internal[method] = (...args: unknown[]) => { counts[counter]++; return original(...args); };
  }
  return counts;
}

for (const outcome of ["allow", "deny", "throw"] as const) test(`validation side effects refresh Grid values when outer change will ${outcome}`, () => {
  const restore = installDragTestDom();
  const store = new HGridXStore([{a: 1, b: 1}]);
  const grid = new HGridX([{bind: "a"}, {bind: "b"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    store.on("beforeValueChange", current => {
      current.setValue(0, "b", 99);
      if (outcome === "throw") throw new Error("validation failure");
      return outcome === "allow";
    });
    if (outcome === "throw") assert.throws(() => store.setValue(0, "a", 2), /validation failure/);
    else store.setValue(0, "a", 2);
    advanceTestFrame();
    assert.deepEqual(getContent(wrapper).children[2].children[0].children.map(cell => cell.textContent),
      [outcome === "allow" ? "2" : "1", "99"]);
  } finally { grid.destroy(); restore(); }
});

test("scheduler coalesces repeated Store values without changing Header or cell identity", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore([{id: 0}, {id: 1}]);
  const grid = new HGridX([{bind: "id"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const counts = countScheduledRendering(grid), table = getContent(wrapper);
    const head = table.children[0].children[0], input = table.children[0].children.at(-1)!.children[0].children[0];
    const row = table.children[2].children[0], cell = row.children[0];
    for (let value = 1; value <= 100; value++) store.setValue(0, "id", value);
    assert.equal(store.getValue(0, "id"), 100, "Store query is synchronous");
    assert.equal(cell.textContent, "0", "DOM waits for the frame");
    assert.deepEqual(counts, {header: 0, body: 0, values: 0});
    assert.equal(testFrames.size, 1);
    advanceTestFrame();
    assert.deepEqual(counts, {header: 0, body: 0, values: 1});
    assert.equal(cell.textContent, "100");
    assert.equal(table.children[2].children[0], row);
    assert.equal(table.children[0].children[0], head);
    assert.equal(table.children[0].children.at(-1)!.children[0].children[0], input);
    advanceTestFrame(); assert.equal(counts.values, 1);
  } finally { grid.destroy(); restore(); }
});

for (const mixed of [false, true]) test(`scheduler coalesces N row additions into one Body render (mixed=${mixed})`, () => {
  const restore = installDragTestDom();
  const store = new HGridXStore([{id: 0}]); const grid = new HGridX([{bind: "id"}], store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const counts = countScheduledRendering(grid), body = getContent(wrapper).children[2];
    for (let value = 1; value <= 50; value++) {
      const row = store.addRow();
      if (mixed) store.setValue(row, "id", value);
    }
    assert.equal(store.getRowCount(), 51); assert.equal(store.getRowPosition(), -1);
    assert.equal(body.children.length, 1);
    advanceTestFrame();
    assert.deepEqual(counts, {header: 0, body: 1, values: 0});
    assert.equal(body.children.at(-1)?.dataset.rowIndex, "50");
    if (mixed) assert.equal(body.children.at(-1)?.children[0].textContent, "50");
    assert.equal(getGridRoot(wrapper).getAttribute("aria-rowcount"), "51");
  } finally { grid.destroy(); restore(); }
});

test("scheduler menu sort renders Body once before toast and keeps the Header input", () => {
  const restore = installDragTestDom(); const store = new HGridXStore([{id: 2}, {id: 1}]);
  const grid = new HGridX([{bind: "id"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const counts = countScheduledRendering(grid), table = getContent(wrapper);
    const input = table.children[0].children.at(-1)!.children[0].children[0];
    let toasts = 0;
    grid.setToastMessageHandler(() => {
      toasts++; assert.equal(table.children[2].children[0].children[0].textContent, "1");
      assert.equal(counts.body, 1);
    });
    (grid as any).handleOptionAction("sort-asc", 0);
    assert.equal(toasts, 1);
    assert.deepEqual(counts, {header: 0, body: 1, values: 0});
    assert.equal(table.children[0].children.at(-1)!.children[0].children[0], input);
    advanceTestFrame(); assert.equal(counts.body, 1);
  } finally { grid.destroy(); restore(); }
});

for (const redraw of ["redrawAll", "redrawBody"] as const) test(`scheduler ${redraw} synchronously consumes dirty state and guards its canceled frame`, () => {
  const restore = installDragTestDom(); const store = new HGridXStore([{id: 0}]);
  const grid = new HGridX([{bind: "id"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const counts = countScheduledRendering(grid);
    store.setValue(0, "id", 9);
    const stale = [...testFrames.values()][0];
    grid[redraw]();
    assert.equal(getContent(wrapper).children[2].children[0].children[0].textContent, "9");
    assert.deepEqual(counts, {header: redraw === "redrawAll" ? 1 : 0, body: 1, values: 0});
    assert.equal(testFrames.size, 0);
    stale(16); advanceTestFrame(); assert.equal(counts.body, 1);
  } finally { grid.destroy(); restore(); }
});

test("scheduler mixed load, add and filter renders only the final view and final scroll target", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id"}], store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    grid.ensureCellVisible(80, 0);
    const counts = countScheduledRendering(grid);
    store.loadData([{id: 4}, {id: 5}]); const created = store.addRow(); store.setValue(created, "id", 6);
    store.filterData(row => Number(row.id) >= 5);
    assert.deepEqual([...store].map(row => row?.id), [5, 6]);
    assert.equal(store.getRowPosition(), -1);
    advanceTestFrame();
    assert.deepEqual(counts, {header: 0, body: 1, values: 0});
    assert.equal(getScrollContainer(wrapper).scrollTop, 0);
    assert.deepEqual(getContent(wrapper).children[2].children.map(row => row.children[0].textContent), ["5", "6"]);
  } finally { grid.destroy(); restore(); }
});

test("scheduler pending Store changes are reflected before selection and Header-created callbacks", () => {
  const restore = installDragTestDom(); const store = new HGridXStore([{id: 0}]);
  const grid = new HGridX([{bind: "id"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const counts = countScheduledRendering(grid);
    let selections = 0, headers = 0;
    grid.on("cellSelectionChange", event => {
      selections++; assert.equal((event.element as unknown as TestElement).textContent, "7");
      assert.equal(getGridRoot(wrapper).getAttribute("aria-activedescendant"), (event.element as unknown as TestElement).getAttribute("id"));
    });
    grid.on("headerRender", () => { headers++; assert.equal(getContent(wrapper).children[2].children[0].children[0].textContent, "8"); });
    store.setValue(0, "id", 7); grid.selectCell(0, 0);
    assert.equal(selections, 1); assert.equal(counts.values, 1);
    store.setValue(0, "id", 8); grid.redrawAll();
    assert.equal(headers, 1); assert.equal(counts.body, 1);
    advanceTestFrame(); assert.equal(headers, 1);
  } finally { grid.destroy(); restore(); }
});

for (const interaction of ["scroll", "resize"] as const) test(`scheduler merges Store work into an already queued ${interaction} frame`, () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id"}], store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const counts = countScheduledRendering(grid), root = getScrollContainer(wrapper);
    if (interaction === "scroll") { root.scrollTop = 240; root.fire("scroll"); }
    else (grid as any).onResize();
    store.setValue(10, "id", 999);
    advanceTestFrame();
    assert.deepEqual(counts, {header: 0, body: 1, values: 0});
    advanceTestFrame(); assert.equal(counts.body, 1);
    if (interaction === "scroll") assert.equal(getContent(wrapper).children[2].children[0].children[0].textContent, "999");
  } finally { grid.destroy(); restore(); }
});

test("scheduler destroy cancels queued rendering and stale callbacks while a shared Grid survives", () => {
  const restore = installDragTestDom(); const store = new HGridXStore([{id: 0}]);
  const first = new HGridX([{bind: "id"}], store), second = new HGridX([{bind: "id"}], store);
  try {
    const a = new TestElement("div"), b = new TestElement("div");
    first.mount(a as unknown as HTMLElement); second.mount(b as unknown as HTMLElement);
    const firstCounts = countScheduledRendering(first), secondCounts = countScheduledRendering(second);
    store.setValue(0, "id", 7);
    const stale = [...testFrames.values()][0];
    first.destroy(); assert.equal(a.children.length, 0);
    stale(16); advanceTestFrame();
    assert.deepEqual(firstCounts, {header: 0, body: 0, values: 0});
    assert.deepEqual(secondCounts, {header: 0, body: 0, values: 1});
    assert.equal(getContent(b).children[2].children[0].children[0].textContent, "7");
    assert.equal(testFrames.size, 0);
  } finally { first.destroy(); second.destroy(); restore(); }
});

for (const domEvent of ["click", "dblclick"]) test(`scheduler suppresses a stale ${domEvent} when a pending load removes its rendered coordinate`, () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id"}], store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    Object.assign(getGridRoot(wrapper), {focus() {}});
    countScheduledRendering(grid);
    grid.ensureCellVisible(80, 0);
    const body = getContent(wrapper).children[2];
    const oldCell = body.children.find(row => row.dataset.rowIndex === "80")!.children[0];
    const events: unknown[] = [];
    grid.on("cellClick", event => events.push(event)); grid.on("cellDblClick", event => events.push(event));
    store.loadData(Array.from({length: 100}, (_, id) => ({id: id + 100})));
    assert.ok(body.contains(oldCell), "the old DOM remains until the scheduled frame or event flush");
    oldCell.fire(domEvent);
    assert.equal(body.children.some(row => row.dataset.rowIndex === "80"), false);
    assert.deepEqual(events, [], "no event with an absent or null element is dispatched");
    advanceTestFrame(); assert.deepEqual(events, []);
  } finally { grid.destroy(); restore(); }
});

for (const domEvent of ["click", "dblclick"]) test(`scheduler ${domEvent} on a retained coordinate exposes its latest rendered element`, () => {
  const restore = installDragTestDom(); const store = new HGridXStore([{id: 0}, {id: 1}]);
  const grid = new HGridX([{bind: "id"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    Object.assign(getGridRoot(wrapper), {focus() {}});
    countScheduledRendering(grid);
    const body = getContent(wrapper).children[2], oldCell = body.children[0].children[0];
    const events: Readonly<Record<string, unknown>>[] = [];
    grid.on(domEvent === "click" ? "cellClick" : "cellDblClick", event => events.push(event));
    store.loadData([{id: 99}]); oldCell.fire(domEvent);
    assert.equal(events.length, 1);
    assert.equal(events[0].element, body.children[0].children[0]);
    assert.equal(events[0].value, 99);
    assert.equal((events[0].element as unknown as TestElement).textContent, "99");
  } finally { grid.destroy(); restore(); }
});

test("scheduler drops cellClick when a selection handler removes the clicked DOM", () => {
  const restore = installDragTestDom(); const store = new HGridXStore([{id: 0}]);
  const grid = new HGridX([{bind: "id"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    Object.assign(getGridRoot(wrapper), {focus() {}});
    countScheduledRendering(grid);
    const body = getContent(wrapper).children[2], cell = body.children[0].children[0];
    let selections = 0, clicks = 0;
    grid.on("cellSelectionChange", () => { selections++; store.loadData([]); grid.redrawBody(); });
    grid.on("cellClick", () => { clicks++; });
    cell.fire("click");
    assert.equal(selections, 1); assert.equal(clicks, 0);
    assert.equal(body.children[0].className, "hgx__empty-row");
    advanceTestFrame(); assert.equal(clicks, 0);
  } finally { grid.destroy(); restore(); }
});

for (const allSelected of [false, true]) test(`scheduler reload clears selection DOM snapshots before the same coordinate is selected again (all=${allSelected})`, () => {
  const restore = installDragTestDom(); const store = new HGridXStore([{id: 0}, {id: 1}]);
  const grid = new HGridX([{text: "ID", bind: "id"}], store);
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper); Object.assign(root, {focus() {}});
    countScheduledRendering(grid);
    grid.selectCell(0, 0);
    if (allSelected) root.fire("keydown", {key: "a", ctrlKey: true, preventDefault() {}});
    assert.ok(getContent(wrapper).children[2].children[0].children[0].classList.contains("hgx__cell--selected"));
    store.loadData([]); advanceTestFrame();
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    store.loadData([{id: 9}, {id: 10}]); advanceTestFrame();
    const table = getContent(wrapper), cell = table.children[2].children[0].children[0];
    assert.equal(cell.classList.contains("hgx__cell--selected"), false);
    assert.equal(cell.getAttribute("aria-selected"), "false");
    assert.equal(table.children[0].children[0].children[0].classList.contains("hgx__header-cell--selected"), false);
    assert.deepEqual(grid.getSelectedCells(), []);
    grid.selectCell(0, 0);
    assert.deepEqual(grid.getSelectedCells(), [[0, 0]]);
    assert.equal(cell.classList.contains("hgx__cell--selected"), true);
    assert.equal(cell.classList.contains("hgx__cell--active"), true);
    assert.equal(cell.getAttribute("aria-selected"), "true");
    assert.equal(root.getAttribute("aria-activedescendant"), (cell as TestElement & {id: string}).id);
    assert.equal(table.children[0].children[0].children[0].classList.contains("hgx__header-cell--selected"), true);
  } finally { grid.destroy(); restore(); }
});

function mountCombinedFilterGrid(duplicateBind = false) {
  Object.assign(document, {createTextNode: (text: string) => Object.assign(new TestElement("#text"), {textContent: text})});
  const rows = [
    {id: 1, name: "Ada", team: "Platform", other: "Grace"},
    {id: 2, name: "Ada", team: "Research", other: "Grace"},
    {id: 3, name: "Grace", team: "Platform", other: "Ada"},
    {id: 4, name: "Linus", team: "Platform", other: "Ada"}
  ];
  const store = new HGridXStore(rows, {id: "number", name: "string", team: "string", other: "string"});
  const grid = new HGridX([{text: "Name", bind: "name", width: 120},
    {text: duplicateBind ? "Name copy" : "Team", bind: duplicateBind ? "name" : "team", width: 160}], store);
  const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
  const internal = grid as unknown as {
    openFilterPopup(col: number): void;
    handleOptionAction(action: string, col: number): void;
    moveColumnRange(range: {start: number; count: number}, boundary: number): void;
  };
  const inputs = () => Array.from(getContent(wrapper).children[0].querySelectorAll(".hgx__filter-input")) as unknown as Array<TestElement & {value: string}>;
  const draft = (index: number, text: string) => { const input = inputs()[index]; input.value = text; input.fire("input"); };
  const commit = (index: number, text: string) => { draft(index, text); inputs()[index].fire("keydown", {key: "Enter", preventDefault() {}, stopPropagation() {}}); };
  const open = (index: number) => {
    internal.openFilterPopup(index);
    return getGridRoot(wrapper).children[2].children.find(child => child.className === "hgx__filter-popup")!;
  };
  const checks = (popup: TestElement) => popup.children[3].children.filter(child => child.tagName === "label")
    .map(label => label.children[0] as TestElement & {checked: boolean});
  const choose = (popup: TestElement, values: readonly string[]) => {
    for (const input of checks(popup)) { input.checked = values.includes(input.dataset.value); input.fire("change"); }
  };
  const apply = (index: number, values: readonly string[]) => { const popup = open(index); choose(popup, values); popup.children[4].children[0].fire("click"); };
  const ids = () => [...store].map(row => row?.id);
  return {grid, store, wrapper, rows, internal, inputs, draft, commit, open, checks, choose, apply, ids};
}

test("combined filters AND text, same-column values and other-column values while text tokens use OR", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.commit(0, " Ada ; Grace ; "); assert.deepEqual(f.ids(), [1, 2, 3]);
    f.apply(0, ["Ada"]); assert.deepEqual(f.ids(), [1, 2]);
    f.apply(1, ["Platform"]); assert.deepEqual(f.ids(), [1]);
    f.commit(0, "Grace"); assert.deepEqual(f.ids(), [], "same-column text and checkbox are AND");
    f.apply(0, []); assert.deepEqual(f.ids(), [3], "empty checkbox selection removes only that values condition");
    f.commit(0, ""); assert.deepEqual(f.ids(), [1, 3, 4], "removing text keeps the team checkbox condition");
    f.apply(1, []); assert.deepEqual(f.ids(), [1, 2, 3, 4]); assert.equal(f.store.isFiltered(), false);
  } finally { f.grid.destroy(); restore(); }
});

test("combined filters keep duplicate bind conditions independent and intersect their selections", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid(true);
  try {
    f.apply(0, ["Ada", "Grace"]); f.apply(1, ["Grace", "Linus"]);
    assert.deepEqual(f.ids(), [3]);
    assert.deepEqual(f.checks(f.open(0)).filter(input => input.checked).map(input => input.dataset.value), ["Ada", "Grace"]);
    assert.deepEqual(f.checks(f.open(1)).filter(input => input.checked).map(input => input.dataset.value), ["Grace", "Linus"]);
    f.internal.moveColumnRange({start: 1, count: 1}, 0);
    assert.deepEqual(f.checks(f.open(0)).filter(input => input.checked).map(input => input.dataset.value), ["Grace", "Linus"]);
    f.internal.handleOptionAction("column-init-fix", 0);
    assert.deepEqual(f.ids(), [3]);
    assert.deepEqual(f.checks(f.open(0)).filter(input => input.checked).map(input => input.dataset.value), ["Ada", "Grace"]);
  } finally { f.grid.destroy(); restore(); }
});

test("combined filter Apply does not commit another input's draft", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.draft(0, "Grace"); f.apply(1, ["Platform"]);
    assert.deepEqual(f.ids(), [1, 3, 4]); assert.equal(f.inputs()[0].value, "Grace");
    f.inputs()[0].fire("blur"); assert.deepEqual(f.ids(), [3]);
  } finally { f.grid.destroy(); restore(); }
});

test("combined filter invokes filterRow once after all UI conditions and retains false/error semantics", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.commit(0, "Ada;Grace"); f.apply(0, ["Ada", "Grace"]);
    const calls: Array<[string, number]> = [], errors: unknown[] = [];
    f.grid.on("filterRow", event => { calls.push(["throw", event.rowIndex as number]); throw new Error("expected filter error"); });
    f.grid.on("filterRow", event => { calls.push(["reject", event.rowIndex as number]); return (event.rowData as {id: number}).id !== 1; });
    f.grid.on("filterRow", event => { calls.push(["tail", event.rowIndex as number]); });
    f.grid.on("error", event => errors.push(event.source));
    f.apply(1, ["Platform"]);
    assert.deepEqual(f.ids(), [3]);
    assert.deepEqual(calls, [["throw", 0], ["reject", 0], ["throw", 2], ["reject", 2], ["tail", 2]]);
    assert.deepEqual(errors, ["filterRow", "filterRow"]);
  } finally { f.grid.destroy(); restore(); }
});

test("combined Filter Clear clears input and checkbox drafts and invalidates detached blur/Apply handlers", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.commit(0, "Ada"); f.apply(1, ["Platform"]);
    const oldInput = f.inputs()[0];
    const popup = f.open(1); f.choose(popup, ["Research"]);
    const oldApply = popup.children[4].children[0];
    f.internal.handleOptionAction("filter-clear", 0);
    assert.deepEqual(f.ids(), [1, 2, 3, 4]);
    assert.deepEqual(f.inputs().map(input => input.value), ["", ""]);
    assert.equal(popup.style.display, "none");
    oldInput.fire("blur"); oldApply.fire("click");
    assert.deepEqual(f.ids(), [1, 2, 3, 4]);
    assert.ok(f.checks(f.open(1)).every(input => input.checked));
    f.grid.redrawAll(); oldInput.value = "Grace"; oldInput.fire("input"); oldInput.fire("blur");
    assert.deepEqual(f.ids(), [1, 2, 3, 4]);
    assert.equal(f.inputs()[0].value, "");
  } finally { f.grid.destroy(); restore(); }
});

test("combined Reset column removes only its own filter and clears that input and popup draft", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.commit(0, "Ada"); f.apply(1, ["Platform"]);
    const oldInput = f.inputs()[0], popup = f.open(0); f.choose(popup, ["Grace"]);
    const oldApply = popup.children[4].children[0];
    f.internal.handleOptionAction("column-default", 0);
    assert.deepEqual(f.ids(), [1, 3, 4]); assert.equal(f.inputs()[0].value, "");
    assert.equal(popup.style.display, "none");
    oldInput.value = "Grace"; oldInput.fire("blur"); oldApply.fire("click");
    assert.deepEqual(f.ids(), [1, 3, 4]);
    assert.deepEqual(f.checks(f.open(1)).filter(input => input.checked).map(input => input.dataset.value), ["Platform"]);
    assert.ok(f.checks(f.open(0)).every(input => input.checked));
  } finally { f.grid.destroy(); restore(); }
});

for (const reset of ["resetColumnDefinitions", "resetHeaderOption", "Reset all"] as const) test(`combined ${reset} clears all conditions and popup drafts`, () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.commit(0, "Ada"); f.apply(1, ["Platform"]);
    const oldInput = f.inputs()[0], popup = f.open(1); f.choose(popup, ["Research"]);
    const oldApply = popup.children[4].children[0];
    if (reset === "Reset all") f.internal.handleOptionAction("column-default-all", 0);
    else f.grid[reset]();
    if (reset === "resetHeaderOption") f.grid.openHeaderOption();
    assert.deepEqual(f.ids(), [1, 2, 3, 4]);
    assert.deepEqual(f.inputs().map(input => input.value), ["", ""]);
    assert.equal(popup.style.display, "none");
    oldInput.value = "Grace"; oldInput.fire("blur"); oldApply.fire("click");
    assert.deepEqual(f.ids(), [1, 2, 3, 4]);
    assert.ok(f.checks(f.open(1)).every(input => input.checked));
  } finally { f.grid.destroy(); restore(); }
});

test("combined bind change clears only that column state and cannot apply its old popup", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.commit(0, "Ada"); f.apply(0, ["Ada"]); f.apply(1, ["Platform"]);
    const oldInput = f.inputs()[0], popup = f.open(0); f.choose(popup, ["Grace"]);
    const oldApply = popup.children[4].children[0];
    f.grid.updateColumnDefinition(0, {bind: "other"});
    assert.deepEqual(f.ids(), [1, 3, 4]); assert.equal(f.inputs()[0].value, "");
    oldInput.fire("blur"); oldApply.fire("click"); assert.deepEqual(f.ids(), [1, 3, 4]);
    assert.ok(f.checks(f.open(0)).every(input => input.checked));
  } finally { f.grid.destroy(); restore(); }
});

test("combined load retains drafts without automatic filtering and next commit reapplies all Grid conditions", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.commit(0, "Ada"); f.apply(1, ["Platform"]); assert.deepEqual(f.ids(), [1]);
    f.store.loadData(f.rows.map(row => ({...row}))); advanceTestFrame();
    assert.deepEqual(f.ids(), [1, 2, 3, 4]); assert.equal(f.inputs()[0].value, "Ada");
    f.inputs()[0].fire("keydown", {key: "Enter", preventDefault() {}, stopPropagation() {}});
    assert.deepEqual(f.ids(), [1]);
  } finally { f.grid.destroy(); restore(); }
});

test("combined next Grid filter commit replaces an external predicate rather than implicitly ANDing it", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.commit(0, "Ada"); f.apply(1, ["Platform"]);
    f.store.filterData(row => row.id === 4); assert.deepEqual(f.ids(), [4]);
    f.inputs()[0].fire("blur"); assert.deepEqual(f.ids(), [1]);
  } finally { f.grid.destroy(); restore(); }
});

test("combined hidden text is excluded on the next commit while hidden checkbox conditions remain", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.commit(0, "Ada"); f.apply(0, ["Ada", "Grace"]);
    f.grid.updateColumnDefinition(0, {width: 0});
    f.commit(0, "Platform");
    assert.deepEqual(f.ids(), [1, 3], "hidden name text is excluded but its values still intersect team text");
    f.grid.updateColumnDefinition(0, {width: 120});
    assert.deepEqual(f.inputs().map(input => input.value), ["Ada", "Platform"]);
    f.inputs()[0].fire("blur"); assert.deepEqual(f.ids(), [1]);
  } finally { f.grid.destroy(); restore(); }
});

test("combined Restore layout preserves drafts and the active bind snapshot until the next commit", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  try {
    f.grid.updateColumnDefinition(0, {bind: "other"});
    f.commit(0, "Ada"); f.apply(1, ["Platform"]); assert.deepEqual(f.ids(), [3, 4]);
    f.internal.handleOptionAction("column-init-fix", 0);
    assert.equal(f.grid.getColumnDefinition(0)?.bind, "name");
    assert.equal(f.inputs()[0].value, "Ada");
    assert.deepEqual(f.ids(), [3, 4], "Restore does not silently replace the Store predicate");
    f.inputs()[0].fire("blur"); assert.deepEqual(f.ids(), [1]);
  } finally { f.grid.destroy(); restore(); }
});

test("combined Grid conditions stay local when two Grids share a Store", () => {
  const restore = installDragTestDom(); const f = mountCombinedFilterGrid();
  const other = new HGridX([{text: "Team", bind: "team"}], f.store);
  try {
    const wrapper = new TestElement("div"); other.mount(wrapper as unknown as HTMLElement);
    f.commit(0, "Ada"); f.apply(1, ["Platform"]); assert.deepEqual(f.ids(), [1]);
    const input = getContent(wrapper).children[0].querySelectorAll(".hgx__filter-input")[0] as unknown as TestElement & {value: string};
    input.value = "Research"; input.fire("input"); input.fire("blur");
    assert.deepEqual(f.ids(), [2], "the second Grid replaces the Store predicate with its own conditions");
    f.inputs()[0].fire("blur"); assert.deepEqual(f.ids(), [1]);
    assert.equal(input.value, "Research", "another Grid's condition does not overwrite the local draft");
  } finally { other.destroy(); f.grid.destroy(); restore(); }
});

test("Header height is cached through Body work and refreshed by Header renders without ResizeObserver", () => {
  const restore = installDragTestDom();
  const previousObserver = globalThis.ResizeObserver;
  Object.assign(globalThis, {ResizeObserver: undefined});
  const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id", text: ["Group", "ID"]}], store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const head = getContent(wrapper).children[0];
    let reads = 0, height = 64;
    head.getBoundingClientRect = () => { reads++; return {height} as DOMRect; };
    grid.redrawAll(); assert.equal(reads, 1);
    assert.equal((grid as any).getHeaderHeight(), 64);
    grid.redrawBody(); store.setValue(0, "id", 100); advanceTestFrame();
    const scroll = getScrollContainer(wrapper); scroll.scrollTop = 240; scroll.fire("scroll"); advanceTestFrame();
    grid.ensureCellVisible(20, 0);
    assert.equal(reads, 1, "Body, values and navigation only read the cached height");
    height = 92; grid.openHeaderOption(); assert.equal(reads, 2);
    assert.equal((grid as any).getHeaderHeight(), 92);
    height = 64; grid.closeHeaderOption(); assert.equal(reads, 3);
    wrapper.clientHeight = 0; height = 0; grid.redrawAll(); assert.equal(reads, 4);
    wrapper.clientHeight = 160; height = 70; grid.redrawAll();
    assert.equal((grid as any).getHeaderHeight(), 70);
    assert.equal(getContent(wrapper).children[2].children.length > 0, true);
  } finally { grid.destroy(); Object.assign(globalThis, {ResizeObserver: previousObserver}); restore(); }
});

test("Header observation merges height changes, preserves width-only rows and cancels late work on destroy", () => {
  const restore = installDragTestDom(); const previousObserver = globalThis.ResizeObserver;
  const observers: Observer[] = [];
  class Observer {
    targets = new Set<Element>(); disconnected = false;
    constructor(private readonly callback: ResizeObserverCallback) { observers.push(this); }
    observe(target: Element): void { this.targets.add(target); }
    unobserve(target: Element): void { this.targets.delete(target); }
    disconnect(): void { this.disconnected = true; }
    emit(): void { this.callback([], this as unknown as ResizeObserver); }
  }
  Object.assign(globalThis, {ResizeObserver: Observer});
  const grid = new HGridX([{bind: "id"}], new HGridXStore(Array.from({length: 100}, (_, id) => ({id}))), {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const head = getContent(wrapper).children[0], body = getContent(wrapper).children[2];
    const observer = observers[0]; assert.equal(observer.targets.size, 2);
    let reads = 0, height = 64;
    head.getBoundingClientRect = () => { reads++; return {height} as DOMRect; };
    observer.emit(); observer.emit(); observer.emit(); advanceTestFrame();
    assert.equal(reads, 1); assert.equal((grid as any).getHeaderHeight(), 64);
    const first = body.children[0]; wrapper.clientWidth = 500; observer.emit(); advanceTestFrame();
    assert.equal(body.children[0], first, "unchanged height keeps existing row DOM");
    height = 96; observer.emit(); advanceTestFrame();
    assert.equal((grid as any).getHeaderHeight(), 96); assert.equal(body.children.length, 3);
    wrapper.clientHeight = 0; height = 0; observer.emit(); advanceTestFrame(); assert.equal(body.children.length, 0);
    wrapper.clientHeight = 160; height = 64; observer.emit(); advanceTestFrame(); assert.equal(body.children.length, 4);
    observer.emit(); const late = [...testFrames.values()]; const before = reads;
    grid.destroy(); late.forEach(callback => callback(16)); observer.emit(); advanceTestFrame();
    assert.equal(observer.disconnected, true); assert.equal(reads, before); assert.equal(testFrames.size, 0);
  } finally { grid.destroy(); Object.assign(globalThis, {ResizeObserver: previousObserver}); restore(); }
});

test("Header interaction listeners remain constant across column count and redraw, and detach on destroy", () => {
  const restore = installDragTestDom();
  const fixture = mountDragGrid(Array.from({length: 30}, (_, index) => ({bind: `c${index}`, text: `C${index}`})));
  try {
    const types = ["dragstart", "dragend", "dragover", "dragleave", "drop", "pointerdown", "pointerover", "pointerout"];
    const check = () => {
      for (const type of types) assert.equal(fixture.head.listeners.get(type)?.size, 1, type);
      for (const row of fixture.head.children) for (const cell of row.children) {
        for (const element of [cell, ...cell.children]) for (const type of types) {
          assert.equal(element.listeners.get(type)?.size ?? 0, 0, `${element.tagName} ${type}`);
        }
      }
    };
    check(); for (let index = 0; index < 4; index++) { fixture.grid.redrawAll(); check(); }
    const retained = fixture.head; fixture.grid.destroy();
    for (const type of types) assert.equal(retained.listeners.get(type)?.size, 0, type);
  } finally { fixture.grid.destroy(); restore(); }
});

test("delegated Header resize uses a nested handle target, grouped last leaf and hidden reopen", () => {
  const restore = installDragTestDom(); const events = new TestElement("document");
  Object.assign(document, {addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events)});
  const fixture = mountDragGrid([
    {bind: "hidden", text: ["Hidden", "H"], width: 0},
    {bind: "a", text: ["Group", "A"], width: 100},
    {bind: "b", text: ["Group", "B"], width: 120}
  ]);
  try {
    const resizes: Array<{col: number; oldWidth: number; newWidth: number}> = [];
    fixture.grid.on("columnResize", event => resizes.push({col: Number(event.col), oldWidth: Number(event.oldWidth), newWidth: Number(event.newWidth)}));
    const start = (className: string) => {
      const group = getFirstRowHeader(fixture.head, "Group");
      const handle = group.children.find(child => child.className === className)!;
      const child = new TestElement("i"); handle.append(child);
      child.fire("pointerdown", {button: 0, clientX: 100, preventDefault() {}});
    };
    start("hgx__column-resizer"); events.fire("pointermove", {clientX: 130});
    assert.equal(fixture.grid.getColumnDefinition(2)?.width, 120, "resize movement keeps the guide without committing width");
    events.fire("pointerup", {type: "pointerup"}); advanceTestFrame();
    assert.equal(fixture.grid.getColumnDefinition(1)?.width, 100);
    assert.equal(fixture.grid.getColumnDefinition(2)?.width, 150);
    assert.deepEqual(resizes, [{col: 2, oldWidth: 120, newWidth: 150}]);
    start("hgx__column-reopen"); events.fire("pointermove", {clientX: 140}); events.fire("pointerup", {type: "pointerup"}); advanceTestFrame();
    assert.equal(fixture.grid.getColumnDefinition(0)?.width, 40);
    assert.deepEqual(resizes.at(-1), {col: 0, oldWidth: 0, newWidth: 40});
    start("hgx__column-resizer"); events.fire("pointermove", {clientX: 180}); events.fire("pointercancel", {type: "pointercancel"});
    assert.equal(fixture.grid.getColumnDefinition(2)?.width, 150);
    for (const type of ["pointermove", "pointerup", "pointercancel"]) assert.equal(events.listeners.get(type)?.size, 0);
  } finally { fixture.grid.destroy(); restore(); }
});

test("plain viewport render reads horizontal offset before recycled cell writes", () => {
  const restore = installDragTestDom();
  const grid = new HGridX([{bind: "id"}], new HGridXStore(Array.from({length: 300}, (_, id) => ({id}))), {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const viewport = getScrollContainer(wrapper), body = getContent(wrapper).children[2];
    let wrote = false, readsAfterWrite = 0;
    Object.defineProperty(viewport, "scrollLeft", {configurable: true, get() {if (wrote) readsAfterWrite++; return 37;}, set() {}});
    for (const row of body.children) {
      const set = row.setAttribute.bind(row);
      row.setAttribute = (name, value) => {wrote = true; set(name, value);};
    }
    viewport.scrollTop = 2400;
    (grid as any).renderBodyNow(false);
    assert.equal(readsAfterWrite, 0);
    assert.equal((grid as any).retainedScrollLeft, 37);
    assert.ok(wrote);
  } finally {grid.destroy(); restore();}
});

test("forced body render retains the actual horizontal offset changed by style callback", () => {
  const restore = installDragTestDom();
  let viewport: TestElement | undefined;
  const grid = new HGridX([{bind: "id", color: () => {if (viewport) viewport.scrollLeft = 23; return "red";}}], new HGridXStore([{id: 1}]));
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    viewport = getScrollContainer(wrapper); viewport.scrollLeft = 10;
    grid.redrawBody();
    assert.equal(viewport.scrollLeft, 23);
    assert.equal((grid as any).retainedScrollLeft, 23);
  } finally {grid.destroy(); restore();}
});

test("recycled selection slots follow API changes without rewriting unchanged selection", () => {
  const restore = installDragTestDom();
  const grid = new HGridX([{bind: "id"}], new HGridXStore(Array.from({length: 300}, (_, id) => ({id}))), {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    grid.selectRange(0, 299, 0, 0);
    const viewport = getScrollContainer(wrapper), body = getContent(wrapper).children[2];
    let writes = 0;
    for (const row of body.children) for (const cell of row.children) {
      const set = cell.setAttribute.bind(cell);
      cell.setAttribute = (name, value) => {if (name === "aria-selected") writes++; set(name, value);};
    }
    viewport.scrollTop = 2400; viewport.fire("scroll"); advanceTestFrame();
    assert.equal(writes, 0, "selection state stays true in recycled slots");
    grid.selectCell(100, 0);
    viewport.scrollTop = 4800; viewport.fire("scroll"); advanceTestFrame();
    assert.ok(body.children.every(row => row.children[0].getAttribute("aria-selected") === "false"));
    viewport.scrollTop = 2400; viewport.fire("scroll"); advanceTestFrame();
    assert.equal(body.children[0].children[0].getAttribute("aria-selected"), "true");
    assert.ok(body.children.slice(1).every(row => row.children[0].getAttribute("aria-selected") === "false"));
    grid.destroy(); assert.equal((grid as any).renderedCellSelections.size, 0);
  } finally {grid.destroy(); restore();}
});

test("plain scroll skips suppression/style work and preserves stable root row count", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 300}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id"}, {bind: "id", width: 0}], store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const internal = grid as any, root = getGridRoot(wrapper), viewport = getScrollContainer(wrapper);
    const suppress = internal.findSuppressedCells.bind(grid), styles = internal.applyCellStyles.bind(grid);
    let suppressionCalls = 0, styleCalls = 0, rowCountWrites = 0;
    internal.findSuppressedCells = (...args: unknown[]) => {suppressionCalls++; return suppress(...args);};
    internal.applyCellStyles = (...args: unknown[]) => {styleCalls++; return styles(...args);};
    const set = root.setAttribute.bind(root);
    root.setAttribute = (name, value) => {if (name === "aria-rowcount") rowCountWrites++; set(name, value);};
    viewport.scrollTop = 2400; viewport.fire("scroll"); advanceTestFrame();
    assert.equal(suppressionCalls, 0); assert.equal(styleCalls, 0); assert.equal(rowCountWrites, 0);
    grid.updateColumnDefinition(0, {color: "red", suppress: 1, text: "Changed"});
    assert.ok(styleCalls > 0); assert.ok(suppressionCalls > 0);
    assert.equal(getContent(wrapper).children[2].children[0].children[0].style.color, "red");
    store.addRow(); advanceTestFrame(); assert.equal(root.getAttribute("aria-rowcount"), "301");
  } finally {grid.destroy(); restore();}
});

test("only the rendered active cell owns an ID and row indices stay on TR", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 300}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id"}, {bind: "id"}], store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement);
    const root = getGridRoot(wrapper), body = getContent(wrapper).children[2];
    const ids = () => body.children.flatMap(row => row.children).filter(cell => cell.id);
    assert.equal(ids().length, 0);
    for (const row of body.children) {
      assert.equal(row.getAttribute("aria-rowindex"), String(Number(row.dataset.rowIndex) + 1));
      for (const cell of row.children) assert.equal(cell.getAttribute("aria-rowindex"), null);
    }
    grid.selectCell(0, 0); const old = body.children[0].children[0], firstId = old.id;
    assert.ok(firstId); assert.equal(ids().length, 1);
    grid.selectCell(0, 1);
    assert.equal(old.id, ""); assert.equal(ids().length, 1);
    assert.equal(root.getAttribute("aria-activedescendant"), body.children[0].children[1].id);
    grid.selectCell(0, 0); assert.equal(old.id, firstId);
    const viewport = getScrollContainer(wrapper);
    viewport.scrollTop = 2400; viewport.fire("scroll"); advanceTestFrame();
    assert.equal(ids().length, 0); assert.equal(old.id, "");
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    viewport.scrollTop = 0; viewport.fire("scroll"); advanceTestFrame();
    assert.equal(ids().length, 1); assert.equal(ids()[0].id, firstId);
    store.loadData([]); advanceTestFrame(); assert.equal(ids().length, 0);
    assert.equal(root.getAttribute("aria-activedescendant"), null);
    grid.destroy(); assert.equal((grid as any).activeDescendantCell, null);
  } finally {grid.destroy(); restore();}
});

test("retained active cell keeps its ID without repeated ID or descendant writes", () => {
  const restore = installDragTestDom();
  const store = new HGridXStore(Array.from({length: 100}, (_, id) => ({id})));
  const grid = new HGridX([{bind: "id"}], store, {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement); grid.selectCell(4, 0);
    const root = getGridRoot(wrapper), viewport = getScrollContainer(wrapper);
    const cell = getContent(wrapper).children[2].children[4].children[0], id = cell.id;
    let writes = 0, queries = 0;
    const internal = grid as any, find = internal.findRenderedCell.bind(grid);
    internal.findRenderedCell = (...args: unknown[]) => {queries++; return find(...args);};
    const set = cell.setAttribute.bind(cell), remove = cell.removeAttribute.bind(cell), rootSet = root.setAttribute.bind(root);
    cell.setAttribute = (name, value) => {if (name === "id") writes++; set(name, value);};
    cell.removeAttribute = name => {if (name === "id") writes++; remove(name);};
    root.setAttribute = (name, value) => {if (name === "aria-activedescendant") writes++; rootSet(name, value);};
    viewport.scrollTop = 24; viewport.fire("scroll"); advanceTestFrame();
    store.setValue(4, "id", 400); advanceTestFrame();
    assert.equal(cell.id, id); assert.equal(root.getAttribute("aria-activedescendant"), id); assert.equal(writes, 0); assert.equal(queries, 0);
  } finally {grid.destroy(); restore();}
});

test("recycling clears the old active ID before style callback selection", () => {
  const restore = installDragTestDom();
  let armed = false, old: TestElement, root: TestElement;
  const grid = new HGridX([{bind: "id", color: ({row}) => {
    if (armed) {
      armed = false; assert.equal(old.id, ""); assert.equal(root.getAttribute("aria-activedescendant"), null);
      grid.selectCell(row, 0);
    }
    return "red";
  }}], new HGridXStore(Array.from({length: 300}, (_, id) => ({id}))), {overscanRows: 0});
  try {
    const wrapper = new TestElement("div"); grid.mount(wrapper as unknown as HTMLElement); grid.selectCell(0, 0);
    root = getGridRoot(wrapper); old = getContent(wrapper).children[2].children[0].children[0]; const initialId = old.id;
    grid.on("cellSelectionChange", event => {
      const cell = event.element as unknown as TestElement;
      assert.ok(cell.id); assert.equal(root.getAttribute("aria-activedescendant"), cell.id); assert.ok(root.contains(cell));
    });
    armed = true;
    const viewport = getScrollContainer(wrapper); viewport.scrollTop = 2400; viewport.fire("scroll"); advanceTestFrame();
    assert.equal(armed, false); assert.notEqual(old.id, initialId);
    assert.equal(root.getAttribute("aria-activedescendant"), old.id);
    assert.deepEqual(grid.getSelectedCells(), [[100, 0]]);
  } finally {grid.destroy(); restore();}
});


test("Header handle hover restores drag eligibility and cancels handle and active resize drags", () => {
  const restore = installDragTestDom();
  const documentEvents = new TestElement("document");
  Object.assign(document, {addEventListener: documentEvents.addEventListener.bind(documentEvents),
    removeEventListener: documentEvents.removeEventListener.bind(documentEvents)});
  const fixture = mountDragGrid([{bind: "a", text: "A", width: 100}, {bind: "b", text: "B", width: 0},
    {bind: "c", text: "C", width: 100, noDrag: true}, {bind: "d", text: "D", width: 100}]);
  try {
    const cell = () => getFirstRowHeader(fixture.head, "A");
    let header = cell();
    const handle = header.children.find(child => child.className === "hgx__column-resizer")!;
    const nested = new TestElement("i"); handle.append(nested);
    assert.equal(header.draggable, true);
    nested.fire("pointerover"); assert.equal(header.draggable, false);
    nested.fire("pointerout", {relatedTarget: handle}); assert.equal(header.draggable, false);
    let prevented = false;
    nested.fire("dragstart", {preventDefault() { prevented = true; }});
    assert.equal(prevented, true);
    handle.fire("pointerout", {relatedTarget: header}); assert.equal(header.draggable, true);
    nested.fire("pointerover"); fixture.grid.redrawAll();
    assert.equal(header.draggable, true, "detached Header property restored");
    header = cell();
    const nextHandle = header.children.find(child => child.className === "hgx__column-resizer")!;
    nextHandle.fire("pointerover"); fixture.grid.setEnabled(false);
    assert.equal(header.draggable, true);
    fixture.grid.setEnabled(true); header = cell();
    header.children.find(child => child.className === "hgx__column-resizer")!.fire("pointerdown",
      {button: 0, clientX: 100, preventDefault() {}});
    prevented = false;
    getFirstRowHeader(fixture.head, "D").fire("dragstart", {preventDefault() { prevented = true; }});
    assert.equal(prevented, true, "active resize blocks another Header drag");
    documentEvents.fire("pointercancel", {type: "pointercancel"});
    const forbidden = getFirstRowHeader(fixture.head, "C");
    const reopen = forbidden.children.find(child => child.className === "hgx__column-reopen")!;
    reopen.fire("pointerover"); reopen.fire("pointerout", {relatedTarget: forbidden});
    assert.equal(forbidden.draggable, false, "noDrag eligibility preserved");
    const retained = cell(); retained.children.find(child => child.className === "hgx__column-resizer")!.fire("pointerover");
    fixture.grid.destroy(); assert.equal(retained.draggable, true);
  } finally {fixture.grid.destroy(); restore();}
});


test("column virtualization keeps fixed columns and whole-column half-viewport buffers", () => {
  const restore = installDragTestDom();
  const columns = Array.from({length: 20}, (_, index) => ({bind: `c${index}`, width: 100, fixed: index === 1}));
  const grid = new HGridX(columns, new HGridXStore([{c19: "old"}]), {columnVirtualScroll: true});
  const wrapper = new TestElement("div");
  const rendered = () => getContent(wrapper).children[2].children[0].children.map(cell => Number(cell.dataset.columnIndex));
  try {
    grid.mount(wrapper as unknown as HTMLElement);
    assert.deepEqual(rendered(), [0, 1, 2, 3, 4]);
    grid.setHorizontalScrollPosition(500);
    assert.deepEqual(rendered(), [0, 1, 5, 6, 7, 8, 9]);
    assert.equal(getContent(wrapper).children[2].children[0].children[2].style.marginLeft, "300px");
    grid.setColumnWidth(6, 0);
    assert.ok(!rendered().includes(6));
    grid.setColumnWidth(6, 100);
    assert.ok(rendered().includes(6));
    grid.ensureColumnVisible(19);
    assert.ok(rendered().includes(19));
    assert.equal(grid.getColumnCount(), 20);
  } finally {grid.destroy(); restore();}
});

test("column virtualization includes neighbours around a column wider than the viewport", () => {
  const restore = installDragTestDom();
  const grid = new HGridX([{bind: "a", width: 50}, {bind: "b", width: 1000}, {bind: "c", width: 50}],
    new HGridXStore([{a: 1, b: 2, c: 3}]), {columnVirtualScroll: true});
  const wrapper = new TestElement("div");
  try {
    grid.mount(wrapper as unknown as HTMLElement);
    grid.setHorizontalScrollPosition(400);
    assert.deepEqual(getContent(wrapper).children[2].children[0].children.map(cell => cell.dataset.columnIndex), ["0", "1", "2"]);
  } finally {grid.destroy(); restore();}
});
