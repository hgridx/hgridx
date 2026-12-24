import {HGridXStore, HGridXWidget} from "@hgridx/core";
import "@hgridx/core/style.css";

export function mountGrid(host: HTMLElement) {
  const rows = Array.from({length: 100_000}, (_, index) => ({
    id: index + 1,
    customer: "Customer " + (index % 500 + 1),
    status: ["New", "Paid", "Shipped"][index % 3],
    amount: 100 + (index * 137) % 9900
  }));
  const store = new HGridXStore(rows);
  const widget = new HGridXWidget([
    {bind: "id", text: "ID", fixed: true, width: 85},
    {bind: "customer", text: "Customer", width: 150},
    {bind: "status", text: "Status", width: 105},
    {bind: "amount", text: "Amount", width: 125, align: "right",
      displayType: {type: "numberFormat", format: "#,##0"}}
  ], store, {gridOptions: {language: "en"}});
  widget.mount(host);

  return () => {
    widget.destroy();
    store.dispose();
  };
}
