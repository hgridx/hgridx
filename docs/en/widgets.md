# Widgets, slots, and pagination

[한국어](../widgets.md)

Each Widget wraps a Grid and adds an optional toolbar and summary. Use the read-only `widget.grid` property for the Core APIs. Mount and destroy the Widget itself.

| Widget | Input | Store ownership |
| --- | --- | --- |
| `HGridXWidget` | An existing `HGridXStore` | The caller owns and disposes the Store. |
| `HGridXPagingWidget` | A local array or a page loader | The Widget owns a read-only page Store. |
| `HGridXInfiniteWidget` | A batch loader | The Widget owns a read-only Store for accumulated rows. |

## Quick start

```ts
import {HGridXStore, HGridXWidget, HGridXPagingWidget} from '@hgridx/core';
import '@hgridx/core/style.css';
const rows = [{name: 'Ada', amount: 10}, {name: 'Grace', amount: -2}];
const columns = [{bind: 'name', width: 180}, {bind: 'amount', width: 140}];
const store = new HGridXStore(rows, {amount: 'number'});
const toolbar = document.createElement('div');
const title = document.createElement('strong');
title.textContent = 'Results';
const select = document.createElement('button');
select.type = 'button';
select.textContent = 'Select first row';
toolbar.append(title, ' ', select);
const widget = new HGridXWidget(columns, store, {slots: {topLeft: toolbar}});
select.addEventListener('click', () => widget.grid.selectRange(0, 0, 0, 1));
const host = document.querySelector<HTMLElement>('#grid')!;
host.style.height = '360px';
widget.mount(host);
widget.setFilterOpen(true);
widget.grid.selectCell(0, 1);
widget.redraw();
widget.destroy();
store.dispose();

const paging = new HGridXPagingWidget(columns, rows, {pageSize: 50, pageSizeOptions: [20, 50, 100]});
const pageHost = document.querySelector<HTMLElement>('#paging')!;
pageHost.style.height = '360px';
paging.mount(pageHost);
paging.setPage(2);
paging.setPageSize(100);
paging.setData(rows);
paging.destroy();
```

## Common options

| Option | Default and behavior |
| --- | --- |
| `gridOptions` | Passes Core `HGridXOptions`, including `language` and `theme`. |
| `toolbar` | `true`. Turn off the top area, including filter, CSV, and `slots.topLeft`, with `false`. |
| `footer` | `true`. Turn off the summary and `slots.bottomRight` with `false`. |
| `filterButton` | `true`. The filter starts closed. `setFilterOpen()` works with the button hidden. |
| `csvButton` | `true`. Offers a confirmation in the Grid language and downloads the current Grid view. |
| `csvFilename` | `"hgridx.csv"` by default. Supply a name or a function that returns it at confirmation time. Blank names fall back to the default. Exceptions and non-string values show an error. |
| `summary` | `total`, `count`, `sum`, and `avg`. Use `false` or `[]` to hide it. Total appears first and selection metrics keep their configured order. Duplicate metrics throw `TypeError`. |
| `fractionDigits` | `2`. Accepts integers from 0 to 20. SUM uses this maximum and AVG caps it at 2. |
| `slots` | Detached HTML elements for `topLeft` and `bottomRight`. |

Supply Widget options at the top level and Core options inside `gridOptions`. Unsupported and unknown keys with a defined value throw `TypeError`. Empty or disabled areas are omitted. Hidden slots are still validated and stay detached. Pagination and loading controls work independently of toolbar and footer visibility.

Set the host height for the toolbar, body, and footer together. Top controls can wrap on narrow screens. The summary stays on one line and scrolls horizontally if needed. Filter and summary colors follow the Grid theme and can be overridden through [CSS variables](css-variables.md). To allow scroll chaining, set `gridOptions.allowScrollChaining` or override `--hgx-overscroll-behavior`.

CSV uses the default `grid.exportCsv()` settings, including the current filter, sort, and visible column order. Paging exports the current page. Infinite loading exports the current view of accumulated rows.

## Summary

| Widget | `total` |
| --- | --- |
| Basic | Current Store view after sorting and filtering. |
| Local paging | All input rows across pages. |
| Remote paging | Loader-reported total, or an em dash before the first successful load. |
| Infinite | Loader-reported total, or an em dash when unknown. |

`count` includes all selected cells. SUM and AVG include finite numbers, including zero and negatives. They skip numeric strings, booleans, dates represented as strings, empty values, `NaN`, and infinities. If no numeric values are selected or the sum is nonfinite, both show an em dash. AVG displays up to two decimals and trims trailing zeroes.

Selection metrics use displayed coordinates and read raw values from the Store, including off-screen selections. The Widget merges selection, Store, edit-end, and column changes per frame. A total-only summary skips selection enumeration. A count-only summary skips value reads. Processing a large selection takes time and memory proportional to its size.

## Slots and lifecycle

```ts
const topLeft = document.createElement('label');
const input = document.createElement('input'); topLeft.append(input);
const bottomRight = document.createElement('span'); bottomRight.textContent = 'Custom help';
const widget = new HGridXWidget(columns, store, {slots: {topLeft, bottomRight}, filterButton: false, summary: false});
widget.mount(host);
widget.destroy();
```

Supply detached elements. The Widget checks duplicate elements, existing parents, and whether an element is the host or its ancestor before moving any slots. It attaches and detaches the supplied elements in place. The app owns their listeners, framework roots, and other resources. Detached slots can be reused after `destroy()`. Use `redraw()` after updates the Widget could not observe.

Mount once. A failed first mount cleans up partial DOM, slots, subscriptions, and Grid and closes that instance. A second mount attempt after success leaves the existing view intact. `destroy()` is idempotent and releases frames, listeners, subscriptions, owned DOM, and the Grid. It preserves unrelated host children and externally owned Stores.

## Read-only local pagination

The Widget copies the input array and shares the row objects. Call `setData(rows)` to replace the source. Column `editType` declarations are rejected, including functions. Display-only checkboxes are supported.

| Option | Default | Behavior |
| --- | --- | --- |
| `page` | `1` | Positive safe integer. Local values beyond the range are clamped. Remote loaders use it for the first request. |
| `pageSize` | `50` | Positive safe integer. |
| `pageSizeOptions` | `[20, 50, 100]` | Positive safe integers. The current size is added if missing. |

`setPage()` accepts safe integers and clamps them to the valid range. Empty local data uses internal page 1, displays 0 / 0, and disables navigation. Sorting, filtering, selected-cell counts, SUM, and AVG apply to the current page. A filter that hides all rows keeps the overall total and page count. Page changes load the rows, clear Header filter and sort state, restore whether the filter controls are open, and reset scroll. `setPageSize()`, `setData()`, and `reset()` return to page 1. Local errors propagate synchronously.

Use `slots.pagination` to place a detached element in a separate row below the footer in either paging mode. It replaces built-in page and page-size controls. Wire your controls to `setPage()` and `setPageSize()` and render their state from `getState()` and `pageChange`. Remote loading and retry status remain available.

## Read-only page loading

```ts
const local = new HGridXPagingWidget(columns, allRows, {pageSize: 50});
const remote = new HGridXPagingWidget(columns, {
  page: 3,
  pageSize: 50,
  loader: ({page, pageSize, signal}) => fetchOrders({page, pageSize, signal})
});
remote.mount(host);
```

A loader receives `HGridXPagingLoadRequest` with `page`, `pageSize`, and `signal`, and returns `Promise<HGridXPagingLoadResult<Row>>` containing `{rows, total}`. Pages start at 1. For offset-based APIs use `(page - 1) * pageSize`. The app owns HTTP, authentication, and response mapping.

Return the exact total as a nonnegative safe integer and all rows for the requested page. Return an empty array for an empty result or an out-of-range page. If the total shrank, the Widget tries the last valid page once. Invalid row counts, invalid responses, or an out-of-range correction become load errors.

Mount requests the configured initial page. `setPage()` and `setPageSize()` schedule a request and return `void`. The last known total bounds page selection after the first successful load. Page-size changes request page 1. Ordinary matching requests share an in-flight request. Reset or destruction cancels pending work and ignores canceled responses.

A successful response updates rows, page, size, and total together and resets the Grid view as in local paging. Sorting, filtering, selection, and CSV apply to the committed page. On failure the Widget keeps the last successful page and offers retry.

- `getState()` returns a read-only page, size, total, loading state, and error. Before the first success it reports page 1, the configured size, and `total: null`.
- `reset()` clears errors and reloads page 1 at the current size. It keeps the last committed page until success.
- `reload()` requests the current page. `retry()` requests the failed page or waits for an active request. Read `getState().error` or subscribe to `loadError` for failures.
- `redraw()` redraws the Grid, summary, and navigation. Remote `setData()` throws `TypeError`. Local `reload()` and `retry()` and remote calls outside a mounted lifetime complete immediately.

See the [standalone local paging example](usage.md#local-pagination-widget) and the [Infinite Widget guide](infinite-widget.md).

## Grid and Widget events

Register Grid listeners on `widget.grid` before or after mount. The unsubscriber removes that registration, and destroying the Widget cleans up the Grid and its listeners.

```ts
const stop = widget.grid.on("cellClick", ({row, col}) => console.log(row, col));
stop();
```

| Widget | Event | Payload and timing |
| --- | --- | --- |
| Paging | `pageChange` | `page`, `pageSize`, `total` after a committed page operation. Local paging also reports its state at mount. |
| Paging | `loadError` | `error` and the requested `page` and `pageSize` after a remote failure. |
| Infinite | `load` | `addedCount`, `loaded`, `total`, `done` after applying rows and state. |
| Infinite | `loadError` | `error` after a loader or response validation failure. |

Re-selecting the current page normally emits no event. Successful reset, reload, and retry do emit `pageChange`, even for the same page. Infinite loading reports an applied empty non-final response with `addedCount: 0`. Discarded responses emit no events.

Widget `on()` returns an unsubscriber and `off()` removes all registrations of the same function. Payloads are frozen and include `type` and the actual Widget instance. Widget events are independent of whether the Grid is enabled and stop at destruction. Listener errors reach the Grid `error` event as `widget:<event name>` while remaining listeners continue.
