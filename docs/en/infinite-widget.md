# Appending rows and infinite loading

[한국어](../infinite-widget.md)

```ts
import {HGridXInfiniteWidget} from '@hgridx/core';
import '@hgridx/core/style.css';
type Row = {id: number; name: string};
const host = document.querySelector<HTMLElement>('#grid')!;
host.style.height = '400px';
const toolbar = document.createElement('div');
const reset = document.createElement('button');
reset.type = 'button';
reset.textContent = 'Start over';
toolbar.append('Loaded results ', reset);
const widget = new HGridXInfiniteWidget<Row, number>([
  {bind: 'id', width: 100}, {bind: 'name', width: 220}
], {
  initialCursor: 0, limit: 50, threshold: 5, slots: {topLeft: toolbar},
  loader: async ({cursor = 0, limit, signal}) => {
    const result = await loadRowsFromApplication({offset: cursor, limit, signal});
    return {rows: result.rows, nextCursor: result.nextOffset, done: result.done, total: result.total};
  }
});
reset.addEventListener('click', () => widget.reset());
widget.mount(host);
await widget.loadMore();
await widget.retry();
const state = widget.getState(); // readonly loading/done/loaded/total/error/paused
widget.destroy();
```

Implement `loadRowsFromApplication()` in your app, using a local array or your own data source.

## Options and data scope

See [common Widget options](widgets.md#common-options) for toolbar, footer, and Grid settings. The required `loader` receives `cursor`, `limit`, and `signal`. Set optional `initialCursor`, a positive safe integer `limit` (50 by default), and a nonnegative safe integer `threshold` (5 by default). The threshold counts remaining logical rows. Callback payloads reference the Widget.

Return `{rows, done, nextCursor?, total?}`. Each row is an object, the array is copied, and row objects are shared. `done: true` marks the final batch. Supply `total` as a safe integer at least as large as the accumulated row count. The summary displays the reported total or an em dash. To display loaded rows separately, update a `slots.bottomRight` element with `loaded` from the `load` event.

Sorting, filtering, selection, and SUM/AVG operate on accumulated rows. The Widget rejects `editType` declarations and permits display-only checkboxes. The Widget owns `mount()` and `destroy()`. `setFilterOpen()` toggles the filter controls and `redraw()` redraws the Grid and checks whether another batch is needed.

## Request lifecycle

Once mounted, automatic loading needs a visible viewport near the end. It can load at most two batches per fill cycle, including the first. Calling `loadMore()` or `retry()`, vertical scrolling, or a sort or filter change starts a new cycle. Opening filter controls or resizing alone keeps the current limit. A hidden host pauses automatic requests. The limit still applies if loaded rows cannot fill the screen or the filter excludes all rows.

At most one request runs at a time. Repeated calls share the active promise. Failures preserve rows and cursor. Check `getState().error` or `loadError` and call `retry()`. The promise resolves after state cleanup. An empty response with `done: false` pauses automatic loading until an explicit load. A final response ends loading.

`reset()` aborts pending work, ignores late responses, resets cursor to `initialCursor`, `total` to `null`, and `loaded` to zero. It clears Header conditions, sort, selection, and scroll, preserves filter visibility, and starts a new fill cycle. `destroy()` closes the Widget permanently. Use the supplied `signal` to release the app's requests, timers, and other resources.

If a Store observer throws after committing an append, the Widget retains the appended rows, advances the cursor and count, then pauses in an error state. Retrying proceeds from the next cursor.

## Core appendData

`HGridXStore.appendData(rows)` adds original-status rows (`O`) and preserves existing changes, source indexes, types, and active sort and filter. It registers new own-property binds, leaves the array intact, and preserves input values without deduplication by business keys. If a getter, predicate, or reentrant mutation interrupts the candidate append, existing completed mutations are preserved. Successful appends reapply current transforms and update selection and viewport position.

## Loading events

```ts
const stopLoad = widget.on("load", ({addedCount, loaded, total, done}) => {
  console.log({addedCount, loaded, total, done});
});
const stopError = widget.on("loadError", ({error}) => console.error(error));
```

Events fire after state updates. Call the returned unsubscriber or destroy the Widget to remove a registration.

## Core viewport

`grid.getViewportInfo()` returns a read-only `{visibleStartRow, visibleEndRowExclusive, viewRowCount}` or `null`. The range counts visible logical rows excluding overscan, including with scaled scrolling for very large datasets. It is `null` before mount, after destruction, or when the viewport is hidden or has zero height. `viewportChange` exposes the same range on `event.viewport` and emits only when it changes.
