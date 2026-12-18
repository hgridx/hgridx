import {HGridXWidget, HGridXPagingWidget, HGridXStore, type HGridXWidgetOptions, type HGridXPagingWidgetOptions} from "../../src/index.js";
type Row = {a: number};
export function widgetTypes(host: HTMLElement) {
  const options: HGridXWidgetOptions<Row> = {summary: ["avg", "total"], slots: {topLeft: document.createElement("button")}};
  const paging: HGridXPagingWidgetOptions<Row> = {slots: {topLeft: document.createElement("button")}};
  const base = new HGridXWidget([{bind: "a"}], new HGridXStore([{a: 1}]), options);
  const page = new HGridXPagingWidget([{bind: "a"}], [{a: 1}], paging);
  // @ts-expect-error grid lifecycle is owned by Widget and its reference is readonly.
  base.grid = page.grid;
  // @ts-expect-error invalid summary entry.
  new HGridXWidget([], new HGridXStore<Row>(), {summary: ["average"]});
  // @ts-expect-error slots accept DOM elements, not HTML strings.
  new HGridXWidget([], new HGridXStore<Row>(), {slots: {topLeft: "<button>"}});
  page.setPageSize(20);
  page.setData([{a: 2}]);
  // @ts-expect-error paging row type must be preserved.
  page.setData([{a: "wrong"}]);
  // @ts-expect-error custom titles belong in slots.topLeft.
  new HGridXWidget([], new HGridXStore<Row>(), {title: "Orders"});
  // @ts-expect-error custom buttons belong in slots.topLeft.
  new HGridXWidget([], new HGridXStore<Row>(), {buttons: []});
  base.mount(host); base.destroy(); page.destroy();
}
