import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridXStore, HGridX} from "../../src/index.js";

test("CSV exports computed bind values in the current display order", () => {
  const store = new HGridXStore([{amount: 1500}, {amount: 1000}, {amount: 0}]);
  const grid = new HGridX([
    {text: "Total", bind: ({store, row}) => Number(store.getValue(row, "amount")) * 2,
      displayType: {type: "numberFormat", format: "#,##0"}},
  ], store);
  store.setSort([{bind: "amount", direction: "asc"}]);
  assert.equal(grid.exportCsv({bom: false}), "Total\r\n0\r\n2000\r\n3000");
  assert.equal(grid.exportCsv({bom: false, values: "display"}), 'Total\r\n0\r\n"2,000"\r\n"3,000"');
  store.filterData(row => row.amount >= 1000);
  grid.updateColumnDefinition(0, {bind: ({store, row}) => Number(store.getValue(row, "amount")) * 3});
  assert.equal(grid.exportCsv({bom: false}), "Total\r\n3000\r\n4500");
  store.dispose();
});

test("CSV exports committed filtered and sorted rows with safe fields and custom dialects", () => {
  const store = new HGridXStore([
    {id: 2, value: -1000, text: ' a,"b"\n', object: [1, 2]},
    {id: 1, value: -2000, text: "  =formula", object: null},
    {id: 3, value: 100, text: "excluded", object: null},
  ]);
  const grid = new HGridX([
    {bind: "value", text: ["Group", " =amount"], displayType: {type: "numberFormat", format: "#,##0"}},
    {bind: "text"}, {text: "Unbound"}, {bind: "object"},
  ], store);
  store.filterData(row => row.id < 3);
  store.setSort([{bind: "id", direction: "asc"}]);
  assert.equal(grid.exportCsv(), '\ufeff\' =amount,text,object\r\n-2000,\'  =formula,\r\n-1000," a,""b""\n","[1,2]"');
  assert.equal(grid.exportCsv({bom: false, header: false, delimiter: ";", lineEnding: "\n", sanitizeFormula: false}),
    '-2000;"  =formula";\n-1000;" a,""b""\n";[1,2]');
  assert.match(grid.exportCsv({values: "display"}), /"\-2,000"/);
  grid.setColumnWidth(1, 0);
  assert.match(grid.exportCsv({bom: false}), /^' =amount,object\r\n-2000,\r\n/);
  const columns = grid as unknown as {moveColumnRange(range: {start: number; count: number}, boundary: number): void};
  columns.moveColumnRange({start: 3, count: 1}, 0);
  assert.match(grid.exportCsv({bom: false}), /^object,' =amount\r\n,-2000\r\n/);
  assert.throws(() => grid.exportCsv({delimiter: '"'}), TypeError);
  store.dispose();
});

test("combo display CSV resolves typed codes and sanitizes labels from numeric codes", () => {
  const options = [
    {code: 1, label: "=formula"}, {code: "1", label: "String one"}, {code: "", label: "Unassigned"},
  ];
  const store = new HGridXStore([{value: 1}, {value: "1"}, {value: ""}, {value: "unknown"}, {value: null}]);
  const grid = new HGridX([{bind: "value", displayType: "combo", comboOptions: options}], store);
  assert.throws(() => grid.updateColumnDefinition(0, {comboOptions: [{code: 1, label: "One"}, {code: 1, label: "Duplicate"}]}),
    /Duplicate combo code/);
  assert.equal(grid.exportCsv({bom: false}), "value\r\n1\r\n1\r\n\r\nunknown\r\n");
  assert.equal(grid.exportCsv({bom: false, values: "display"}), "value\r\n'=formula\r\nString one\r\nUnassigned\r\nunknown\r\n");
  options[0].label = "Modified outside the grid";
  options.push({code: "unknown", label: "Added later"}, {code: "unknown", label: "Duplicate"});
  assert.match(grid.exportCsv({values: "display"}), /Modified outside the grid[^]*Added later/);
  grid.updateColumnDefinition(0, {comboOptions: [{code: 1, label: "Updated"}]});
  assert.match(grid.exportCsv({values: "display"}), /\r\nUpdated\r\n1\r\n/);
  grid.resetColumnDefinitions();
  assert.match(grid.exportCsv({values: "display"}), /\r\nModified outside the grid\r\nString one\r\n/);
  store.dispose();
});
