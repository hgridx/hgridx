import {HGridXStore, type HGridXStoreDataTypeMap, type HGridXStoreRowType, type HGridXStoreUpdatedData, type HGridXStoreValueChangeEvent} from "../../src/index";

interface Person {id: number; name: string;}

// Compile-only consumer: this function is not executed by the test runner.
export function consumePublicTypes(): void {
  const types: HGridXStoreDataTypeMap = {id: "number", name: "string"};
  const store = new HGridXStore<Person>([{id: 1, name: "A"}], types);
  const row: Person | null = store.getRowData(0);
  const status: HGridXStoreRowType = store.getRowType(0);
  const payload: HGridXStoreUpdatedData<Person> = store.getUpdatedDataObject();
  const deleted: Person[] = payload.deletedData;
  const iterator: IterableIterator<Person | null> = store[Symbol.iterator]();
  const sourceIndex: number = store.getSourceIndex(0);
  const changed: {updated: number[]; deleted: number[]} = store.getChangedIndexes();
  const columns: string[] = store.getChangedColumns(0);
  const data: Person[] = store.getData(true);
  const total: number = store.getTotalRowCount();
  const type: HGridXStoreDataTypeMap[string] | undefined = store.getColumnDataType("id");
  const result: string = store.batch(source => String(source.getValue(0, "name")));
  const sameStore: typeof store = store.batch(source => source);
  const removed: number = store.deleteRows([0, 1]);
  const disposed: void = store.dispose();
  const filtered: boolean = store.filterData(row => row.id > 0);
  const resetCompleted: boolean = store.resetFilter();
  const legacyResetCall: () => void = store.resetFilter.bind(store);
  legacyResetCall();
  void [filtered, resetCompleted];
  void [sourceIndex, changed, columns, data, total, type, result, sameStore, removed, disposed];
  store.on("beforeValueChange", (_source, event: HGridXStoreValueChangeEvent) => event.newValue !== null);
  store.on("load", source => source.getRowData(0)?.name.toUpperCase());
  const unsubscribe = store.subscribe((source, event) => {
    if (event.type === "valueChange") event.bind.toUpperCase();
    if (event.type === "viewChanged" || event.type === "batchChanged") event.row.toFixed();
    source.getRowData(0)?.id.toFixed();
  });
  unsubscribe();
  void [row, status, payload, deleted, iterator];
  // @ts-expect-error row shape must match the declared generic.
  store.loadData([{id: "wrong", name: "A"}]);
  // @ts-expect-error only supported data types can be declared.
  store.setDataTypeColumns({id: "date"});
  // @ts-expect-error internal row keys are not public API.
  store.rowKeys;
  // @ts-expect-error null is a possible row result during live iteration.
  const nonNullable: IterableIterator<Person> = iterator;
  void nonNullable;
}
