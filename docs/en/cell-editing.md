# Cell editing

[한국어](../cell-editing.md)

Edits update values in the in-memory Store. Register write validation with `store.on("beforeValueChange", listener)`. Validators run in registration order, each receiving its own shallow payload. The first `false` or exception stops later validators. See [Store events](usage.md#store-events) for nested writes and exceptions.

## Start and finish an edit

```ts
import {HGridX, HGridXStore} from "@hgridx/core";

const store = new HGridXStore([{name: "Kim", score: 10, active: true}]);
const grid = new HGridX([
  {bind: "name", editType: {type: "text", maxLength: 20}},
  {bind: "score", editType: {type: "number", min: 0, max: 100}},
  {bind: "active", editType: "checkbox"}
], store);
grid.mount(wrapper);
grid.startEdit(0, 0);
grid.commitEdit();
grid.cancelEdit();
```

Use the [quick start](../../README.md#quick-start) for package setup. The column needs a registered bind and an `editType`. Coordinates refer to current display order. Hidden columns, invalid coordinates, and calls outside the mounted lifetime return `false`. Starting the same cell keeps its session. Starting another cell first commits the current edit. A factory returning `null` leaves the session closed and emits neither `editStart` nor `editEnd`.

Double-click, Enter, F2, or `startEdit()` opens text, number, date, and custom editors. Typing while a cell is selected keeps focus on the Grid until editing starts. `startEdit(row, col, initialInput)` accepts explicit initial text. Checkbox inputs toggle by click or Space on the active cell.

Editors normally select the existing value. Native date fields follow browser behavior. During IME composition, key events marked `isComposing` or key code 229 keep editing. A regular Enter commits after composition ends. Escape cancels. Tab and Shift+Tab commit and move to the next or previous eligible cell in display order, crossing row boundaries. They skip hidden, nonselectable, read-only, and checkbox cells. A rejected commit keeps the editor open. If there is no next cell, the session ends. From an editable selected cell, Tab can also open the next editor directly. A custom editor can intercept a key with `stopPropagation()`.

## Values and validation

An untouched built-in text or number editor preserves the original Store value, including line breaks, Date references, and numeric string representations. It ends with `changed: false` and skips `setValue()`. Explicit `initialInput` counts as new input. If you edit a multiline value in a single-line text input, browser input behavior removes the line breaks.

The Grid registers string column binds during mount, column definition changes or restoration, and Store load. Edits can target added rows in an initially empty Store and fields absent from its first row. A function-valued `editType` is evaluated once for each double-click entry decision. Exceptions report `error` with source `editType`. A checkbox double-click does not start an edit, and `cellDblClick` still fires.

Commit proceeds through editor `validate()`, `getValue()`, common value rules for changed values, Store type conversion and `setValue()`, then final rendering and session cleanup. A validator returning `false` or a string rejects the edit. The string becomes the message. Unchanged values still run custom validation.

- **Text** accepts empty strings and supports `maxLength` and a final `pattern` check at commit. Regex checks use an independent copy.
- **Number** accepts finite decimal input. Exponents, hex, and infinity are rejected. Empty input, a minus sign, a decimal point, and a minus followed by a point become `null`. Bounds apply at commit.
- **Date** takes a format with one `YYYY` or `YY`, one `MM`, one `DD`, and nonnumeric separators. Two-digit years map to 2000–2099. It validates dates including leap years. Empty values become `null`. Native change events leave commit under the usual session rules. An existing value that cannot be parsed prevents entry.
- **Checkbox** toggles with a click or Space. A native double-click includes two clicks, so it can toggle twice. The Store type determines the saved representation. An untyped checkbox preserves boolean, number, and recognized string pairs. Empty values toggle on, using `1` for declared numeric columns. Display-only checkboxes use `Boolean(value)`.

`null` and empty strings are equivalent for change detection. A Store rejection keeps the overlay editor open. A rejected checkbox write restores the displayed Store value, emits `editReject`, and ends as canceled. If an observer throws after writing, `error` with source `setValue` is reported and the committed Store value is retained.

A custom editor returning `undefined` supplies an empty value. Invalid new number input fails with `invalidNumber`, while an untouched existing value can be preserved. Other built-in validation message keys are `invalidDate`, `valueOutOfRange`, and `invalidFormat`. They use the active message catalog and toast handler.

## Combo editing

`editType: "combo"` builds a native `<select>` from the [column's code list](usage.md#code-lists-and-combo-columns). Use `displayType` separately to control rendering. An empty list keeps the editor closed.

The editor selects the current code and returns the chosen code on commit. Duplicate display names get their code appended. Empty and unregistered values are preserved until a different option is chosen. Numeric and string code types are preserved through the editor return value, then Store conversion applies. Omit the Store type for a bind that must retain both numeric and string codes.

Combo editors share commit, validation, cancellation, and Tab behavior. Replacing the options through a column definition update cancels the active edit.

## Editor factory and registry

```ts
import {createTextEditor, type HGridXEditorFactory} from "@hgridx/core";

const companyText: HGridXEditorFactory = params => {
  const editor = createTextEditor(params)!;
  return editor;
};
HGridX.registerEditor("text", companyText);
HGridX.unregisterEditor("text");
```

Resolution order is the column's custom factory, the constructor's `editors`, the global registry, and then the built-in editor. Empty names, `checkbox`, `custom`, and registrations without a factory function throw `TypeError`. Unknown named editors emit `error` with source `editType` once per name per Grid. Changing a registration affects later sessions.

A factory runs synchronously and returns an `HTMLElement` and synchronous `getValue()`. It receives the current unformatted `value`, a shallow-frozen top-level `rowData` snapshot, and the live `store`. Nested values and object references are shared. Use Store APIs for writes. Optional methods include `focus()`, `validate()`, `containsTarget()`, and `destroy()`.

For a popup outside the Grid, implement `containsTarget()` and clean up DOM and listeners in `destroy()`. Use `params.commit()` and `params.cancel()` for popup actions. During factory execution, commit returns `false` and cancel prevents entry. Callbacks captured from earlier sessions have no effect on later ones.

## Session end, events, and cleanup

Disabling the Grid cancels the edit and disables visible and subsequently rendered checkbox inputs. Re-enabling restores controls according to whether each checkbox is editable. Overlay editors dim the Grid without blocking pointer or scroll behavior. Use `--hgx-edit-dim-color` to change or remove the default 6% shade.

A pointer down outside the editor, its associated popup, and actual scrollbars attempts commit. This includes empty space below rows. Rejection blocks the matching click and keeps focus in the editor. On successful outside interaction, the target keeps focus. On an internal or keyboard exit, focus returns to the Grid before the editor is removed.

An editor remains open while any of its cell is visible. Scrolling it completely out of view or behind fixed columns attempts commit. Rejection brings it back into view. Rendering and recycling maintain the session. Column structure, width, or bind changes cancel it. Changing the edited value externally, changing a function-valued editor configuration, Store loads or view and batch changes, or disabling the Grid also cancel it. Suspended Store changes are checked when events resume.

Function-based editor options are compared by type, keys, and values. Regular expressions compare source and flags. Functions and other object options compare by reference, so define reusable factories outside a function-valued `editType`.

`beforeEditStart` can reject entry with `false`. If it throws, the Grid reports the original error once and skips later entry handlers, factory work, edit events, and writes. `editStart` follows successful entry. `editEnd` includes `reason`, `changed`, `oldValue`, and the actual Store `newValue`. `editReject` distinguishes `invalid` and `rejected`. The Grid rechecks the active session after callbacks and blocks nested commits.

Exceptions from `getValue()` or `validate()` produce an editor error and invalid rejection. A failing `containsTarget()` blocks the click and reports an editor error. Factory or focus failures clean up and abort entry. A normal `destroy()` callback failure is reported while remaining cleanup continues. Grid destruction releases the editor, popups, listeners, animation frames, subscriptions, and observers without editing the Store.

## Start the next row after editEnd

A synchronous `startEdit()` inside an `editEnd` handler triggered by commit returns `false`. Schedule the next edit in a microtask and check that another handler has not opened an editor. Calls after destruction or with invalid coordinates return `false`.

```ts
grid.on("editEnd", event => {
  if (event.reason !== "commit" || typeof event.row !== "number" || typeof event.col !== "number") return;
  const nextRow = event.row + 1, col = event.col;
  queueMicrotask(() => {
    if (!grid.isEditing()) grid.startEdit(nextRow, col);
  });
});
```

## React and Vue examples

Mount the framework root before the factory returns and supply a synchronous `getValue()`. Framework libraries belong to the app. These examples show integration points.

```tsx
import {createRoot} from "react-dom/client";
import {flushSync} from "react-dom";
const reactEditor = params => {
  const element = document.createElement("div");
  const root = createRoot(element);
  let value = String(params.value ?? "");
  flushSync(() => root.render(<input defaultValue={value}
    onChange={event => { value = event.currentTarget.value; }} />));
  return {element, getValue: () => value,
    focus: () => element.querySelector("input")?.focus(),
    destroy: () => root.unmount()};
};
```

```ts
import {createApp, h} from "vue";
const vueEditor = params => {
  const element = document.createElement("div");
  let value = String(params.value ?? "");
  const app = createApp({render: () => h("input", {value,
    onInput: event => { value = event.target.value; }})});
  app.mount(element);
  return {element, getValue: () => value,
    focus: () => element.querySelector("input")?.focus(),
    destroy: () => app.unmount()};
};
```

For a row-level form, return `false` from `beforeEditStart` and open an app-managed dialog with its own validation flow.
