import {HGridX, HGridXStore, createTextEditor, createNumberEditor, createDateEditor, parseEditorDate, formatEditorDate,
  type HGridXColumn, type HGridXEditorFactory, type HGridXCellEditor, type HGridXEditType} from "../../src/index.js";

// Compile-only public consumer for row-aware factories and callbacks.
export function editingPublicConsumer(wrapper: HTMLElement): void {
  type Row = {name: string; active: boolean};
  const store = new HGridXStore<Row>([{name: "A", active: true}]);
  const factory: HGridXEditorFactory<Row> = params => {
    const current: string = params.rowData.name;
    // @ts-expect-error rowData is a readonly shallow snapshot.
    params.rowData.name = "blocked";
    const editor: HGridXCellEditor | null = createTextEditor({...params, value: current});
    return editor;
  };
  const dynamic: HGridXEditType<Row> = p => p.store.getValue(p.row, "active") ? "text" : null;
  const columns: HGridXColumn<Row>[] = [{bind: "name", editType: dynamic}, {bind: "active", editType: "checkbox"}];
  const grid = new HGridX(columns, store, {editors: {company: factory}});
  HGridX.registerEditor("company", factory);
  grid.mount(wrapper);
  const started: boolean = grid.startEdit(0, 0, "x");
  const committed: boolean = grid.commitEdit();
  const cell: {row: number; col: number; bind: string} | null = grid.getEditingCell();
  grid.cancelEdit();
  const active: boolean = grid.isEditing();
  const removed: boolean = HGridX.unregisterEditor("company");
  const factories: HGridXEditorFactory<Row>[] = [createTextEditor, createNumberEditor, createDateEditor];
  const date: string | null = parseEditorDate("26/11/09", "YY/MM/DD");
  const formatted: string | null = formatEditorDate("2026-11-09", "YY/MM/DD");
  void [started, committed, cell, active, removed, factories, date, formatted];
}
