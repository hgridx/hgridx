# HGridX product scope

[한국어](../product-scope.md)

HGridX is a TypeScript data grid for JSON rows already loaded in browser memory. `HGridXStore` manages data changes. `HGridX` displays the data and handles input.

## Features

- Read, add, update, and delete rows, and retrieve the resulting changes.
- Sort and filter locally, select cells, navigate with the keyboard, copy to the clipboard, and export CSV.
- Group headers, pin or hide columns, resize and reorder columns, and use virtual scrolling.
- Format and edit cells, toggle checkboxes, subscribe to events, apply themes, and supply DOM slots.
- Page through local rows, display pages returned by an app-provided loader, or append batches as the user scrolls.

## Application responsibilities

The app fetches and saves data, supplies loaders, and handles server queries, sorting, and filtering. HGridX displays the rows a loader returns and applies local operations to them. Spreadsheet features, row forms, and external editors belong to the application.

Call `destroy()` when removing a Grid or Widget. Call `dispose()` on an external Store once its last consumer is done. See the [usage guide](usage.md) and [Widget guide](widgets.md) for examples.
