import {HGridXStore, HGridX, type HGridXColumn, type HGridXEventListener} from "../../src/index.js";

export function developerConsumer(wrapper: HTMLElement): void {
  type Row = {name: string; amount: number};
  const store = new HGridXStore<Row>([{name: "A", amount: 1}]);
  const columns = [{bind: "name", editType: ({store, row}) => store.getValue(row, "amount") ? "text" : null}] satisfies HGridXColumn<Row>[];
  const grid = new HGridX(columns, store, {toastDurationMs: 2500, overscanRows: 10, noDataMessage: "Empty", showFixedHeaderIndicator: true});
  const click: HGridXEventListener<"cellClick", Row> = event => {
    const row: number = event.row;
    const original: MouseEvent = event.originalEvent;
    // @ts-expect-error event metadata is readonly.
    event.row = 4;
    void [row, original];
  };
  grid.on("cellClick", click); grid.off("cellClick", click);
  grid.on("filterRow", event => event.rowData.amount > 0);
  grid.on("editEnd", event => {const changed: boolean = event.changed; void changed;});
  // @ts-expect-error misspelled events are not accepted.
  grid.on("cellClik", () => {});
  // @ts-expect-error wrong payload annotation is not accepted.
  grid.on("columnResize", (event: {newWidth: string}) => {});
  // @ts-expect-error old option names are removed before release.
  new HGridX(columns, store, {toastPopupSecond: 1});
  grid.mount(wrapper); grid.destroy(); store.dispose();
}
