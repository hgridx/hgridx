import {HGridXInfiniteWidget, HGridXStore, type HGridXViewportInfo, type HGridXInfiniteWidgetOptions} from "../../src/index.js";
type Row = {id: number};
export function infiniteTypes(host: HTMLElement) {
  const options: HGridXInfiniteWidgetOptions<Row, number> = {
    initialCursor: 0, loader: async ({cursor, signal, limit}) => {
      const offset: number | undefined = cursor; const active: AbortSignal = signal;
      return {rows: [{id: (offset ?? 0) + limit}], nextCursor: 2, done: active.aborted};
    }, slots: {topLeft: document.createElement("button")}
  };
  const widget = new HGridXInfiniteWidget([{bind: "id"}], options);
  const viewport: Readonly<HGridXViewportInfo> | null = widget.grid.getViewportInfo(); void viewport;
  widget.grid.on("viewportChange", event => {
    const end: number | undefined = event.viewport?.visibleEndRowExclusive; void end;
    // @ts-expect-error viewport metadata is readonly.
    if (event.viewport) event.viewport.viewRowCount = 2;
  });
  // @ts-expect-error cursor type must match the declared loader contract.
  new HGridXInfiniteWidget<Row, number>([], {loader: async () => ({rows: [], done: false, nextCursor: "bad"})});
  // @ts-expect-error loader must return an explicit done flag.
  new HGridXInfiniteWidget<Row>([], {loader: async () => ({rows: []})});
  new HGridXStore<Row>().appendData(Object.freeze([{id: 1}]));
  widget.mount(host); widget.destroy();
}
