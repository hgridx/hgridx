# HGridX

[한국어](README.ko.md)

HGridX is a framework-agnostic TypeScript data grid for JSON rows already in browser memory. The grid uses div elements and applies sorting and filtering to the data in memory. Your app handles fetching and saving data.

[![HGridX demo: scrolling 100,000 rows and selecting cells to see count, SUM, and AVG](docs/images/hgridx-demo.gif)](https://hgridx.github.io/hgridx/)

`HGridX` (grid) · `HGridXStore` (data) · `HGridXWidget` family (grid with toolbar and summary)

| Component | Role and Store ownership |
| --- | --- |
| `HGridX` | A single grid for display, selection, editing, and events. The supplied Store stays usable after the Grid is destroyed. |
| `HGridXStore` | Holds grid data and tracks sorting, filtering, and O/C/U/D changes. Grids can share it separately from app state in Pinia or Redux. |
| `HGridXWidget` | Adds a toolbar and summary to a grid backed by the supplied Store. Access the Grid through `widget.grid`. |
| `HGridXPagingWidget` | Read-only pagination from a local array or loader. Owns its Store. |
| `HGridXInfiniteWidget` | Read-only scrolling view that requests batches from a loader. Owns its Store. |

- Cell selection, keyboard navigation, clipboard copy, and CSV export
- Grouped headers, fixed and hidden columns, resize and reorder, and virtual scrolling
- Cell editing, row change tracking, themes, and read-only pagination and incremental loading widgets

[Live demos and guides](https://hgridx.github.io/hgridx/)

## Installation

```sh
npm install @hgridx/core
```

## Quick start

**Try on StackBlitz** · [JavaScript](https://stackblitz.com/fork/github/hgridx/hgridx/tree/main/examples/javascript) · [TypeScript](https://stackblitz.com/fork/github/hgridx/hgridx/tree/main/examples/vanilla) · [React](https://stackblitz.com/fork/github/hgridx/hgridx/tree/main/examples/react) · [Vue](https://stackblitz.com/fork/github/hgridx/hgridx/tree/main/examples/vue)

Create a container with a height and load your module through a bundler.

```html
<style>body { font-family: system-ui, sans-serif; }</style>
<div id="grid" style="width: 100%; height: 240px"></div>
<script type="module" src="./main.ts"></script>
```

In `main.ts`, create an `HGridXStore` to hold the grid data and pass it to `HGridX`.

```ts
import {HGridXStore, HGridX} from "@hgridx/core";
import "@hgridx/core/style.css";

const store = new HGridXStore([{name: "Ada", score: 90}, {name: "Grace", score: 95}]);
const grid = new HGridX([{bind: "name"}, {bind: "score"}], store, {language: "en"});
grid.mount(document.querySelector<HTMLElement>("#grid")!);
// Call grid.destroy() when removing the grid.
// Call store.dispose() when its last consumer is done.
```

English is the default UI language. To choose another language, set `language` to `"ko"` (Korean), `"zh"` (Simplified Chinese), or `"ja"` (Japanese) in the constructor options.

[![HGridX order editing demo with row change tracking and conditional cell styling](docs/images/hgridx-editing.png)](https://hgridx.github.io/hgridx/demo/editing/)

## Run the demo locally

To explore the complete demo and guide on your own computer, clone the GitHub repository and start the demo server.

```sh
git clone https://github.com/hgridx/hgridx.git
cd hgridx
npm ci
npm run dev:site
```

Open [http://localhost:5175/](http://localhost:5175/) in your browser.

## Versioning

HGridX follows Semantic Versioning. Breaking public API changes require a new major version.

## Browser coverage

Full regression runs have passed in Edge, Chrome, and Playwright Firefox. Firefox passed all supported regression tests, with three Chromium CDP-specific tests unsupported. Targeted cases have passed in Playwright WebKit. Native Safari, touch devices, and screen reader announcements still need manual verification.

Large datasets map scroll offsets to logical row positions. With column virtualization enabled, browser find, printing, and direct DOM queries cover the body cells currently rendered.

## Documentation

- [Usage guide](docs/en/usage.md) and [product scope](docs/en/product-scope.md)
- [Cell editing](docs/en/cell-editing.md)
- [Widgets and pagination](docs/en/widgets.md) and [infinite loading](docs/en/infinite-widget.md)
- [Themes](docs/en/theme.md) and [CSS variables](docs/en/css-variables.md)
- [Safe rendering and CSV export](docs/en/usage.md#safe-rendering-and-export)

## License and contributions

HGridX is available under the [MIT license](LICENSE). For bug reports and feature requests, see [Contributing](https://github.com/hgridx/hgridx/blob/main/CONTRIBUTING.md).
