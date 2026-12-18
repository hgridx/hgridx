import type {HGridXStore} from "../HGridXStore.js";
import type {HGridX} from "../HGridX.js";
import type {HGridXWidgetSummary} from "./types.js";

export const summaryNames: readonly HGridXWidgetSummary[] = ["total", "count", "sum", "avg"];
export function validateSummary(summary: false | readonly HGridXWidgetSummary[] | undefined, digits = 2): HGridXWidgetSummary[] {
  if (!Number.isInteger(digits) || digits < 0 || digits > 20) throw new RangeError("fractionDigits must be an integer from 0 to 20.");
  if (summary === false) return [];
  if (summary === undefined) return [...summaryNames];
  if (!Array.isArray(summary) || summary.some(item => !summaryNames.includes(item)) || new Set(summary).size !== summary.length) throw new TypeError("Invalid Widget summary.");
  return [...summary];
}

/** Uses logical selection coordinates, never rendered cells. Materializing selection is O(selected cells). */
export function summaryEntries<T extends object>(grid: Pick<HGridX<T>, "getSelectedCells" | "getColumnBind">,
  store: Pick<HGridXStore<T>, "getValue">, items: readonly HGridXWidgetSummary[], total: () => number | string, digits: number) {
  const selectionNeeded = items.some(item => item !== "total");
  const cells = selectionNeeded ? grid.getSelectedCells() : [];
  let sum = 0, numbers = 0;
  if (items.includes("sum") || items.includes("avg")) {
    for (const [row, col] of cells) {
      const bind = grid.getColumnBind(col);
      if (!bind) continue;
      const value = store.getValue(row, bind);
      if (typeof value === "number" && Number.isFinite(value)) {sum += value; numbers++;}
    }
  }
  const format = (value: number, maximumFractionDigits: number) => new Intl.NumberFormat("en-US", {
    maximumFractionDigits, useGrouping: true
  }).format(Object.is(value, -0) ? 0 : value);
  const numeric = numbers > 0 && Number.isFinite(sum);
  const entries = items.map(item => {
    switch (item) {
      case "total": {
        const value = total();
        return {label: "Total", value: typeof value === "number" ? format(value, 0) : value};
      }
      case "count": return {label: "Count", value: format(cells.length, 0)};
      case "sum": return {label: "SUM", value: numeric ? format(sum, digits) : "—"};
      case "avg": return {label: "AVG", value: numeric ? format(sum / numbers, Math.min(digits, 2)) : "—"};
    }
  });
  return {entries, selectionCount: cells.length};
}
