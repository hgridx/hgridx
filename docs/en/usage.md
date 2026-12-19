# Developer guide

[한국어](../usage.md)

## Components

| Component | Role and ownership |
| --- | --- |
| `HGridX` | Displays one grid and handles selection, edits, and events. Its external Store can outlive the Grid. |
| `HGridXStore` | Holds data, sorting, filters, and O/C/U/D change tracking. Grids can share it independently of app state in Pinia or Redux. |
| `HGridXWidget` | Pairs a Grid with toolbar, filters, CSV export, and a selection summary. It uses a caller-owned Store. |
| `HGridXPagingWidget` | Displays read-only pages from a local array or loader and manages its own Store. |
| `HGridXInfiniteWidget` | Appends read-only batches as the user scrolls and manages its own Store. |

Import `@hgridx/core/style.css` separately and give the container a height. Store reads and writes are synchronous, while DOM updates from Store changes normally run on the next animation frame. Sorting and filtering operate on rows in memory. The app handles server queries for Widget loaders.

## Create and destroy a grid

Follow the [quick start](../../README.md#quick-start) to install the package and add `<div id="grid"></div>`.

```ts
import {HGridX, HGridXStore, type HGridXColumn} from '@hgridx/core';
import '@hgridx/core/style.css';

type Row = {name: string; score: number};
const wrapper = document.querySelector<HTMLElement>('#grid')!;
const store = new HGridXStore<Row>([{name: 'Ada', score: 10}], {score: 'number'});
const columns = [
  {bind: 'name', text: 'Name', width: 140, fixed: true, editType: 'text'},
  {bind: 'score', text: 'Score', width: 120, editType: 'number'}
] satisfies HGridXColumn<Row>[];
const grid = new HGridX(columns, store, {overscanRows: 10, toastDurationMs: 2500});
wrapper.style.height = '320px';
grid.mount(wrapper);
```

Mount an instance once and create a new one after destruction or on framework remount. Call `grid.destroy()` when removing the screen. Dispose an external Store only when all its consumers are finished.

Omit the options or pass an object. An unknown key with a defined value throws `TypeError`. `getInitialOptions()` returns a read-only snapshot of the constructor options. It recursively copies and freezes plain objects and arrays, preserving references to functions, class instances, and DOM nodes. Missing options produce an empty object. Defaults and setter changes are excluded. The snapshot remains available after destruction. For a Widget use `widget.grid.getInitialOptions()`.

```ts
const grid = createGrid();
if (grid.getInitialOptions().theme === undefined) {
  grid.setTheme({preset: 'teal'});
}
grid.mount(wrapper);
```

Use React effect cleanup or Vue lifecycle cleanup to release the instance. These examples show framework integration and Store ownership.

```tsx
import {useEffect, useRef} from 'react';
import {HGridX, HGridXStore} from '@hgridx/core';
import '@hgridx/core/style.css';
export function ExampleGrid() {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const store = new HGridXStore([{name: 'Ada'}]);
    const grid = new HGridX([{bind: 'name'}], store);
    grid.mount(element.current!);
    return () => {grid.destroy(); store.dispose();};
  }, []);
  return <div ref={element} style={{height: 320}} />;
}
```

```vue
<script setup lang="ts">
import {ref, onMounted, onBeforeUnmount} from 'vue';
import {HGridX, HGridXStore} from '@hgridx/core';
import '@hgridx/core/style.css';
const element = ref<HTMLElement>();
let grid: HGridX<{name: string}> | undefined;
let store: HGridXStore<{name: string}> | undefined;
onMounted(() => {
  store = new HGridXStore([{name: 'Ada'}]);
  grid = new HGridX([{bind: 'name'}], store);
  grid.mount(element.value!);
});
onBeforeUnmount(() => {grid?.destroy(); store?.dispose();});
</script>
<template><div ref="element" style="height:320px" /></template>
```

## Update data and refresh the view

```ts
store.setValue(0, 'score', 20);
grid.redrawBody();
store.batch(current => {
  current.setValue(0, 'score', 30);
  current.addRow();
});
const changes = store.getUpdatedDataObject();
```

`setValue()` returns `true` for a write, `false` for no change, a rejected write, or a reentrant interruption, and `null` for an invalid row or bind. `getRowData()` and `getData()` expose live row references. Direct property writes bypass change tracking, validation, and notifications. `getData()` returns display order and `getData(true)` returns base order with sorting and filtering ignored. Both copy the array and reflect additions, updates, and deletions.

Use `batch()` for multiple writes. `grid.setEnabled(false)` pauses user interaction, editing, and scroll-driven rendering. `store.suspendEvents()` governs Store validation callbacks and notifications.

## HGridXStore

### Row queries and indexes

`getRowCount()` counts displayed rows, and `getTotalRowCount()` counts all current rows regardless of sorting and filtering. `getSourceIndex(row)` maps a displayed row to its current `loadData()` input index. Invalid positions and newly added rows return `-1`. Use a business key for persistent identity. `getSourceView()` provides a synchronous base-order view including current additions and updates but excluding deleted rows. Iterators read the current view at each step. Copy values before mutating during iteration.

`getRowData()` and `getValue()` return `null` for an invalid row. `getValue()` returns `null` for an unregistered bind and `undefined` for a registered bind missing as an own property. The initial type map and first row register binds. Use `registerBinds()` or `setDataTypeColumns()` for additional binds. `getColumnDataType(bind)` returns the declared type or `undefined`. `loadData()` resets current view and changes while keeping types and registered listeners.

### Changes and save data

The first Store edit shallow-copies an original row. Restoring a field to its original value clears that field's change, and restoring all fields restores the original row reference. Nested values are shared. Call `loadData()` again if the app replaces or mutates the input array directly.

For declared numeric binds, finite numbers and valid numeric strings are accepted, and empty values become `null`. Untyped binds retain the input value. `beforeValueChange` runs after conversion and before the write. A validator that changes the structure or view interrupts the outer write and preserves any work already performed inside it. Exceptions reach the caller.

`getUpdatedDataObject()` returns `{addedData, updatedData, deletedData}` as shallow copies. Added rows use base order. Updated and deleted rows use source-index order, and deleted data contains original values. Added rows deleted before saving are omitted. With no intervening Store changes, `getChangedIndexes()` returns corresponding updated and deleted indexes in the same order. `getChangedColumns()` returns a new array of changed binds.

`addRow()` and `insertRow()` start from an empty object. An active sort or filter can prevent the returned index from identifying the new row's display position. `deleteRows()` reads indexes from the view at call start, skips invalid and duplicate indexes, and returns the number deleted. `deleteAll()` includes hidden rows. `reset()` restores originals. Use `loadData([])` to clear rows and change history.

`batch()` runs a synchronous callback and returns its result. It supports nesting and restores the prior notification state. It combines view notifications and reports a row-count change when the final count differs. Writes already performed survive a thrown callback. Finish asynchronous work before passing the results to a batch.

### Sorting, filtering, and distinct values

`setSort([{bind: "group", direction: "asc"}, {bind: "score", direction: "desc"}])` evaluates criteria in order. `getSort()` returns a frozen snapshot of the effective sort. Direction is case-insensitive and defaults to `asc`. Invalid directions and unknown binds are skipped, and an empty effective sort clears it. Missing values sort last in both directions. String comparison follows the runtime locale. Headers sharing the bind reflect the direction.

`filterData((row, rowIndex, view) => ...)` evaluates rows in base order. The callback's view reads the same data used by the evaluation. The call returns `true` when the result remains applied after synchronous notification and `false` when a structure or view change interrupts it. Predicate exceptions propagate. `getDistinctValues()` returns original values ordered by ascending comparison. Pass `true` as the second argument to collect distinct values from all current rows.

Editing retains each row's current sort position and filter membership until transforms are reapplied. Header text filters commit on Enter or blur after IME composition. Terms in one input use OR with `;` as the default separator. Conditions across columns and checked values combine with AND. Preserved header input after `loadData()` applies to current rows on the next commit.

## Columns and coordinates

`getColumnIndex(bind)` finds the first matching string bind in current column order, including hidden columns, or returns `-1`. `getDisplayValue(row, col)` returns formatted text for display coordinates, including checkbox strings `"true"` and `"false"`. It excludes CSV escaping, repeated-value suppression, and custom renderer DOM. Invalid coordinates return `null`. Both methods work before mount.

### Persist column layout and header filters

```ts
const saved = JSON.stringify({columns: grid.getColumnState(), filters: grid.getFilterState()});
const {columns: columnState, filters: filterState} = JSON.parse(saved);
nextGrid.applyColumnState(columnState);
nextGrid.setFilterState(filterState);
```

State getters return frozen copies. Restore entries whose original column index and string bind agree with the current definition. Reordering definitions can affect compatibility. Empty and function binds are represented as `null` and cannot distinguish two functions at the same position.

`applyColumnState()` orders valid entries as provided and appends omitted columns in their current relative order. Zero width hides a column. The rightmost input marked `fixed: true` defines the fixed boundary. Omitted columns lose existing fixed settings, and valid input with no fixed entries clears all pins. With no valid entries, the current layout is kept. Layout changes cancel editing. After mount, width changes emit the affected `columnResize` notifications together.

`setFilterState()` replaces current header conditions in one operation. Store the encoded checkbox values returned by `getFilterState()` unchanged. Applying conditions replaces the Store filter. An empty state only clears a Store filter applied by this Grid. App-supplied Store filters are excluded from saved header state. Restore methods work before mount, and getters return empty arrays after destruction.

A bind can be a field name or a synchronous computation. Display APIs use current display indexes. After adding a row, use a string bind or `registerBinds()` to register fields.

```ts
{text: "Total", displayType: "number",
 bind: ({store, row}) => Number(store.getValue(row, "price")) * Number(store.getValue(row, "quantity"))}
```

A function bind receives `{store, row, col, bind, purpose}`. With `purpose: "render"`, it reads display order and supplies values for rendering, events, copy, and CSV. With `purpose: "filter"`, it reads all current rows in base order, including candidates passed to `appendData()`. The filter column index is the index when the condition was committed.

Use `getValue()`, `getRowData()`, or `getRowCount()` from the read-only Store view, and use the data within the callback. Calculations based on positions or other rows can differ by purpose. Set `noFilter: true` for display-only calculations or branch by purpose.

Header filters on computed columns use raw calculated values. Value lists group equal labels, sort numbers numerically, and sort strings and dates by their string representations. Nullish values and empty strings share a blank entry. Editing and per-column header sorting require a string bind. Computed-column event payloads have an undefined bind. `getColumnBind(col)` returns an empty string, while `getColumnDefinition(col).bind` returns the function.

Use `\n` in `text` for multiline headers, including entries in group headers. The default 32px header displays two lines. Use `headerHeight` to give a row more room.

```ts
grid.selectCell(0, 1);
grid.ensureCellVisible(0, 1);
grid.selectRange(0, 9, 0, 1);
grid.updateColumnDefinition(1, {width: 180});
grid.resetColumnDefinitions();
store.setSort([{bind: 'score', direction: 'desc'}]);
store.filterData(row => row.score >= 10);
```

The rightmost `fixed: true` column sets the fixed boundary. `showFixedHeaderIndicator: false` hides highlighting while leaving sticky positioning enabled. Set width to zero to hide a column, and use `setColumnWidth()` or a column definition method to keep Header and body layout in sync.

Grouped headers use the sum of child widths and spanned header heights. Dragging a top-level group moves its children within fixed-column and `noDrag` limits. A drop before the target midpoint inserts before it, and a drop from the midpoint rightward inserts after it. Resize from the right edge, or from the last visible column within a group. Drag the next visible header's left reopen area rightward to recover hidden columns, starting with the last hidden column in a run.

Headers center text by default. Use `headerAlign` to change it. Ellipsis is handled by `.hgx__header-text`. Setting `overflow: hidden` on the outer cell can clip handles and drop markers. Read titles via `textContent` or `dataset.headerText`.

### Customize header content

`getHeaderContentElement(colIndex)` uses a zero-based current column index and returns the innermost leaf header content element. Merged columns may share it. Hidden or invalid columns and calls outside the mounted lifetime return `null`. Reacquire the element on `headerRender` after the Header is rebuilt.

A single checkbox is centered and styled like body checkboxes. Set `align: "center"` on the body column to align their centers. The application manages the checkbox state and change listener.

```js
grid.on("headerRender", () => {
  const content = grid.getHeaderContentElement(grid.getColumnIndex("checked"));
  if (!content) return;
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.setAttribute("aria-label", "Select all sample rows");
  checkbox.checked = store.getData().every(row => row.checked === true);
  checkbox.addEventListener("change", () => {
    for (let row = 0; row < store.getRowCount(); row++) {
      store.setValue(row, "checked", checkbox.checked);
    }
  });
  content.replaceChildren(checkbox);
});
grid.mount(container);
```

### Cell typography

`fontStyle` supports `normal`, `italic`, and `oblique`. `textDecoration` supports `none`, `underline`, `line-through`, and `overline`. Supply a value or a function receiving `{store, row, col, bind}`. Returning `null` or `undefined` clears that style. Attach click behavior separately.

```ts
{bind: "name", fontStyle: "italic",
  textDecoration: ({store, row}) => store.getValue(row, "hasDetails") ? "underline" : undefined}
```

### Code lists and combo columns

Use `comboOptions` for codes and labels, `displayType: "combo"` for display, and `editType: "combo"` for editing.

```ts
const store = new HGridXStore([{ shipment: "transit" }]);
const grid = new HGridX([{
  bind: "shipment",
  text: "Shipment status",
  displayType: "combo",
  editType: "combo",
  comboOptions: [
    { code: "transit", label: "In transit" },
    { code: "delivered", label: "Delivered" },
    { code: "preparing", label: "Preparing shipment" }
  ]
}], store);
```

- Unregistered codes display as stored. Nullish values display blank. An empty string can be a code if registered.
- Codes are strings or finite numbers, so `1` and `"1"` are distinct. Multiple codes may share a label. Duplicate codes in column definitions throw `TypeError`.
- The Grid retains the input array. Populating it in place affects the next cell render and newly opened menus but does not schedule a redraw. After array mutation the first valid duplicate wins and invalid entries are skipped. Open editors retain their initial list.
- Checkbox filters search labels and compare codes. Ambiguous labels show the code alongside. Function-valued display types use the column's shared list in filters. Sorting and header text filters use Store values.
- Copy and CSV display mode use labels, and raw CSV uses stored codes. Custom cell renderers receive the raw code and a cell with default rendering applied.
- Replace labels with `updateColumnDefinition(index, {comboOptions})`. It retains code-based filters and closes active menus and edits.

See [combo editing](cell-editing.md#combo-editing).

### Customize cell rendering

A synchronous callback can compute `color`, `backgroundColor`, `align`, or `displayType` per cell. Missing colors fall back to base styling, and invalid alignment or display types fall back to left alignment and plain text. A function-valued `editType` can return `null` to prevent editing. Callbacks use current display coordinates and a read-only Store view for the duration of the call.

Use `cellRenderCallback` to adjust child DOM after default display. It receives `{cellElement, store, row, col, bind, value}` and skips cells with suppressed repeated values. The Grid may invoke it again when refreshing or recycling a cell. Treat the element as temporary.

```ts
const columns = [{
  bind: "name",
  cellRenderCallback: ({cellElement, value}) => {
    const label = document.createElement("span");
    label.textContent = String(value ?? "");
    cellElement.replaceChildren(label);
  },
}];
```

Return a cleanup function for any resources you install. The Grid calls it on rerender, reuse, removal, or destruction. Errors are reported through `error` and default display is restored. The Grid owns cell layout, state, accessible structure, and the built-in editable checkbox. Your app supplies accessible names for custom children and handles business status, pending deletions, and save results.

`displayType: {type: "numberFormat", format: "#,###.##"}` displays `1234567.5` as `1,234,567.50`. Formatting rounds to the mask's precision, shows nullish values and empty strings as blank, and preserves Store values.

## Selection and scrolling

`getActiveCell()` returns displayed coordinates or `null`. `getSelectedCells()` enumerates individual cells and `getSelectedRanges()` returns inclusive ranges in row and column order, skipping hidden and `noSelect` columns. For large selections use ranges to avoid enumerating every cell.

`clearSelection()` clears anchor, active position, and range without moving scroll or changing the current edit. With events enabled it reports a single `cellSelectionChange` for an actual change, with empty `selectedCells` and the former active coordinate or `-1` for both axes. Selection APIs can be used before mount.

Click to select a cell, Shift-click for a range, and Ctrl/Cmd-click for noncontiguous selection. Use arrow keys, Home/End, and PageUp/PageDown to move the active cell. Ctrl/Cmd+A selects all eligible cells. Ctrl/Cmd+C copies selected display values as TSV. Enumeration and copying cost scales with result size.

Default row height is 24px, header height is 32px, and `overscanRows` is 10. Multirow headers accept an array such as `[32, 28]`. The Grid virtualizes fixed-height rows and keeps headers sticky. Set `columnVirtualScroll: true` at construction to render regular body columns near the viewport plus a buffer. Headers and fixed columns remain rendered. Off-screen rows and cells stay available to Store and selection APIs. Browser find, printing, and DOM queries see currently rendered elements. With `ResizeObserver` available, container resizing and reveal are observed. Use `redrawAll()` if you need to refresh layout explicitly.

`selectCell()` changes selection. `ensureCellVisible()` scrolls a cell into view. `ensureColumnVisible()` only adjusts the horizontal position. `setHorizontalScrollPosition()` clamps offsets. `restoreScroll()` restores a saved vertical position at a row boundary. `getViewportInfo()` and `viewportChange` report logical visible rows excluding overscan. A logical-height limit of 8 million pixels scales vertical scrolling for larger row counts, so an event's `scrollTop` can differ from the DOM pixel offset. Disabling the Grid pauses input and scroll rendering, and enabling it redraws the current view.

## Grid events and editing

```ts
import type {HGridXEventListener} from '@hgridx/core';
const handler: HGridXEventListener<'cellClick', Row> = event => {
  console.log(event.row, event.col, event.bind);
};
const unsubscribe = grid.on('cellClick', handler);
unsubscribe();
grid.off('cellClick', handler);
grid.on('beforeEditStart', event => event.bind !== 'name');
grid.on('filterRow', event => event.rowData.score >= 0);
```

Event metadata is read-only. The Grid, DOM, Store, and value references remain live. Duplicate registrations call the handler multiple times. An unsubscriber removes one registration and `off()` removes all registrations of the same function. `beforeEditStart` can veto an edit, and `filterRow` can exclude a row with `false`. Other listener return values are ignored.

Cell and header event `element` values point to the Grid-owned element at the time of the event and can be `null` for off-screen selections. The `originalEvent.target` may be a child. Use event `row`, `col`, and `bind` for coordinates. `headerRender.headerCells` is read-only. Scroll events identify the axis through `type` and supply `scrollTop` and `scrollLeft`.

Start edits with Enter, F2, double-click, or `startEdit()`. `commitEdit()` returns `true` for a successful or unchanged edit and `false` when the edit is rejected, interrupted, or absent. See [cell editing](cell-editing.md).

## Store events

`getOriginalValue(row, bind)` returns the original value for the current display row even after sorting or filtering. Invalid rows and binds return `null`. New rows and fields absent from the original return `undefined`. Use `getValue()` for the current value.

Register with `store.on("beforeValueChange", (current, event) => event.newValue !== null)`. `HGridXStoreEventMap` and `HGridXStoreEventListener<K, Row>` provide event types. `load` and `rowCountChange` receive the Store, and `valueChange` and `beforeValueChange` also receive an event payload. Unsubscribe removes one registration, and `off()` removes all with the same function. Callbacks run in registration order from a snapshot. Disposing the Store or disabling events stops later callbacks in that dispatch.

The first rejection or throw stops write validation. Exceptions reach the caller, including after a successful write, which remains committed. Nested writes during validation suppress public callbacks but preserve internal rendering updates. Batch and event suspension deliver pending view updates and final row-count changes on resume.

## Notifications and languages

```ts
import type {HGridXToastHandler} from '@hgridx/core';
const toastHandler: HGridXToastHandler = message => ({message: message.text, durationMs: 1500});
grid.setToastMessageHandler(toastHandler);
grid.setToastMessageHandler(null);
grid.setLocaleMessages('en', {sortAscApplied: 'Sorted'});
grid.setLanguage('en');
```

Toast message payloads expose `key`, `text`, `durationMs`, and `lang`. Return `false` to suppress the default toast, a string to replace its text, or a settings object for text and duration. `toastPosition` and `setToastPosition()` accept `top-left`, `top-center`, `top-right`, `bottom-left`, `bottom-center`, and `bottom-right`. The default is `top-center`. Top toasts appear below the header. Click a toast to dismiss it.

Use `language` or `setLanguage()` to choose `ko`, `en`, `zh` (Simplified Chinese), `ja`, or a registered language. English is the default. `messages` and `setLocaleMessages()` register or override messages without changing the selected language. Codes are case-insensitive and normalize to lowercase. Unknown codes fall back to `en`. Missing messages fall back to the English text and then to the key. Use `getLanguage()` to read the selected language, `getMessage(key, {column: "Customer"})` for named substitutions, and `onMessagesChanged()` to subscribe. Widget settings go through `gridOptions` or `widget.grid`. Supply a string or language map to `noDataMessage` or `setNoDataMessage()` to override empty-state text.

## Themes and layout

`getTheme()` returns a normalized copy of the current theme options. For example, `#0af` becomes `#00AAFF`. To switch presets while keeping other options, use `grid.setTheme({...grid.getTheme(), primaryColor: undefined, preset: "teal"})`. `isEnabled()` reads current interaction and event state. Before mount both methods are available, and after destruction they return `{}` and `false` respectively.

```ts
grid.setTheme({preset: 'teal', fontFamily: 'system-ui, sans-serif'});
grid.setTheme({fontFamily: 'serif'});
wrapper.style.setProperty('--hgx-fixed-pin-opacity', '0.35');
```

Use [CSS variables](css-variables.md) on the wrapper for live overrides and [theme options](theme.md) for generated palettes. Keep layout values in the Grid options and APIs. `columnDraggable` and `columnVirtualScroll` default to `false`. Selection color options take precedence over CSS. To allow scroll chaining, set `allowScrollChaining: true` or set `--hgx-overscroll-behavior`, which takes precedence.

## Widgets and paging

`HGridXWidget` connects an existing Store, toolbar buttons, filter controls, a logical selection summary, and DOM slots. `HGridXPagingWidget` supports read-only local pages or a loader, with sort, filter, and selection summary scoped to the current page. Call `mount()` and `destroy()` on the Widget and use `widget.grid` for Core APIs. [Widgets and pagination](widgets.md)

`HGridXInfiniteWidget` appends loader results to its Store and uses the logical viewport to request more rows. Core `appendData()` adds original-status rows while preserving existing change tracking and transforms. The app provides the loader and handles requests. [Infinite loading](infinite-widget.md)

## CSV export

CSV reads committed rows after filtering and sorting and includes visible bound columns in display order. Defaults are `values: "raw"`, `header: true`, `bom: true`, `delimiter: ","`, `lineEnding: "\r\n"`, and `sanitizeFormula: true`. Use `values: "display"` for formatted text, including checkbox values as `true` or `false`. Repeated-value suppression and custom renderer DOM are excluded. Export is synchronous. Paging exports the current page, while Infinite exports accumulated rows.

```ts
import {downloadCsv, HGridXWidget} from "@hgridx/core";

const download = document.createElement("button");
download.type = "button";
download.textContent = "Download CSV";
const widget = new HGridXWidget(columns, store, {slots: {topLeft: download}});
download.addEventListener("click", () =>
  downloadCsv(widget.grid.exportCsv({values: "display"}), "orders.csv")
);
```

## Safe rendering and export

The built-in cell renderer displays values as text. Use `textContent` or DOM APIs for untrusted values in custom cell renderers, editors, and Widget slots.

Spreadsheets can interpret strings beginning with `=`, `+`, `-`, or `@` as formulas. With `sanitizeFormula: true`, the exporter prefixes a single quote to matching headers and nonnumeric field strings, including those with leading whitespace. If you set `sanitizeFormula: false`, manage both exported input and how the CSV will be opened.

## Standalone examples

Each example can replace `main.ts` in the [quick start](../../README.md#quick-start).

### Sort and filter

```ts
import {HGridXStore, HGridX} from "@hgridx/core";
import "@hgridx/core/style.css";

const store = new HGridXStore([
  {name: "Ada", score: 90},
  {name: "Grace", score: 95},
  {name: "Lin", score: 70},
], {score: "number"});
store.filterData(row => row.score >= 90);
store.setSort([{bind: "score", direction: "desc"}]);

const grid = new HGridX([{bind: "name"}, {bind: "score"}], store);
grid.mount(document.querySelector<HTMLElement>("#grid")!);
```

### Cell editing and changed rows

Double-click the score, or select it and press Enter. The example logs updated rows after a changed edit commits.

```ts
import {HGridXStore, HGridX} from "@hgridx/core";
import "@hgridx/core/style.css";

const store = new HGridXStore([{name: "Ada", score: 90}], {score: "number"});
const grid = new HGridX([
  {bind: "name"},
  {bind: "score", editType: {type: "number", min: 0, max: 100}},
], store);
grid.on("editEnd", event => {
  if (event.changed) console.log(store.getUpdatedDataObject().updatedData);
});
grid.mount(document.querySelector<HTMLElement>("#grid")!);
```

### Local pagination widget

```ts
import {HGridXPagingWidget} from "@hgridx/core";
import "@hgridx/core/style.css";

const widget = new HGridXPagingWidget(
  [{bind: "name"}],
  [{name: "Ada"}, {name: "Grace"}],
  {pageSize: 1}
);
widget.mount(document.querySelector<HTMLElement>("#grid")!);
widget.setPage(2);
```

### Read selected cells

Selection uses zero-based display coordinates. Read the current coordinates again after sorting or filtering.

```ts
import {HGridXStore, HGridX} from "@hgridx/core";
import "@hgridx/core/style.css";

const store = new HGridXStore([{name: "Ada", score: 90}, {name: "Grace", score: 95}]);
const grid = new HGridX([{bind: "name"}, {bind: "score"}], store);
grid.mount(document.querySelector<HTMLElement>("#grid")!);
grid.selectRange(0, 1, 1, 1);
const values = grid.getSelectedCells().map(([row, col]) => store.getValue(row, grid.getColumnBind(col)));
console.log(values); // [90, 95]
```

### Export CSV

```ts
import {HGridXStore, HGridX, downloadCsv} from "@hgridx/core";
import "@hgridx/core/style.css";

const store = new HGridXStore([{name: "Ada", score: 90}]);
const grid = new HGridX([{bind: "name", text: "Name"}, {bind: "score", text: "Score"}], store);
const host = document.querySelector<HTMLElement>("#grid")!;
const button = document.createElement("button");
button.textContent = "Download CSV";
button.addEventListener("click", () => downloadCsv(grid.exportCsv(), "scores.csv"));
host.before(button);
grid.mount(host);
```

## Row status

| `HGridXStoreRowType` | Meaning |
| --- | --- |
| `O` | Original |
| `C` | Created |
| `U` | Updated |
| `D` | Deleted |

## Built-in message keys

| Key | English text |
| --- | --- |
| `sortAscApplied` | Sorted ascending. |
| `sortDescApplied` | Sorted descending. |
| `sortCleared` | Sort cleared. |
| `filterCleared` | Filter cleared. |
| `noFilterToClear` | No filter to clear. |
| `columnFixed` | Column fixed. |
| `columnUnfixed` | Column released. |
| `layoutRestored` | Initial column layout restored. |
| `columnReset` | Column settings reset. |
| `allColumnsReset` | All column settings reset. |
| `filterApplied` | Filter applied. |
| `clipboardCopied` | Copied to clipboard. |
| `clipboardCopyFailed` | Clipboard copy failed. |
| `invalidNumber` | Enter a decimal number. |
| `invalidDate` | Invalid date format. |
| `valueOutOfRange` | Value is outside the allowed range. |
| `invalidFormat` | Invalid input format. |
| `grid` | Data grid |
| `noData` | No data available |
| `column` | Column |
| `columnOptions` | Column options |
| `columnOptionsFor` | Column options: {column} |
| `columnFilter` | {column} filter |
| `closeMenu` | Close header options menu |
| `sortGroup` | SORT |
| `filterGroup` | FILTER |
| `fixedGroup` | FIX COLUMN |
| `defaultGroup` | DEFAULT |
| `sortAsc` | ↑ ASC |
| `sortDesc` | ↓ DESC |
| `sortAscTitle` | Sort ascending |
| `sortDescTitle` | Sort descending |
| `sortedAsc` | Sorted ASC |
| `sortedDesc` | Sorted DESC |
| `clear` | Clear |
| `clearSort` | Clear sort |
| `filterAction` | Filter… |
| `filterActive` | Filter · Active |
| `fixColumn` | Fix to here |
| `unfixColumn` | Unfix |
| `restoreLayout` | Restore layout |
| `restoreLayoutTitle` | Restore initial column order, widths and fixed columns. Keep filters. |
| `resetColumn` | Reset column |
| `resetColumnTitle` | Restore this column's initial settings and clear its sort. Keep column order. |
| `resetAll` | Reset all |
| `resetAllTitle` | Restore all column settings and clear sorting and filters. |
| `filterFor` | Filter: {column} |
| `filterLabel` | Filter |
| `close` | Close |
| `closeFilter` | Close filter values popup |
| `searchValues` | Search values |
| `selectAll` | Select all |
| `clearAll` | Clear all |
| `apply` | Apply |
| `more` | More |
| `blank` | (Blank) |
| `filterAppliedSummary` | Filter applied: {conditions} |
| `filterText` | Contains text ({values}) |
| `filterValues` | Selected values ({values}) |
| `filterAnd` |  and  |
| `filterOr` |  or  |
| `openFilter` | Open filters |
| `exportCsv` | Export CSV |
| `exportCsvConfirm` | Download the CSV file? |
| `exportCsvOk` | OK |
| `exportCsvCancel` | Cancel |
| `exportCsvStarted` | CSV download started. |
| `exportCsvFailed` | Could not export CSV. |
| `hideFilter` | Close filters |
| `filtersOpened` | Filters opened. |
| `filtersClosed` | Filters closed. |
| `paging` | Local pagination |
| `remotePaging` | Remote pagination |
| `first` | First |
| `previous` | Previous |
| `next` | Next |
| `last` | Last |
| `pageSize` | Rows per page |
| `pageNotice` | Sorting and filtering apply only to this page |
| `loadingRegion` | Incremental data loading |
| `loading` | Loading |
| `loadFailed` | Could not load data |
| `loadDone` | All data loaded |
| `loadPaused` | Automatic loading paused |
| `retry` | Retry |
| `loadMore` | Load more |
| `loaded` | Loaded {count} |
| `total` | Total rows |
| `count` | Selected |
| `sum` | SUM |
| `avg` | AVG |
