/** Grid row height and virtual scrolling options. */
export interface GridHeightOptions {
  /** Body row height as a finite, positive value in CSS pixels. @default 24 */
  rowHeight?: number;
  /** Header row height in CSS pixels, as one value or an array by level. Each value must be positive. @default 32 */
  headerHeight?: number | readonly number[];
  /** Extra rows rendered above and below the viewport. Must be a nonnegative integer. @default 10 */
  overscanRows?: number;
}

const height = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;

/** Internal normalization; no input references are retained. */
export function normalizeGridHeightOptions(options: GridHeightOptions) {
  return {
    rowHeight: height(options.rowHeight, 24),
    headerHeight: Array.isArray(options.headerHeight)
      ? Array.from(options.headerHeight, value => height(value, 32))
      : height(options.headerHeight, 32),
    overscanRows: typeof options.overscanRows === "number" &&
      Number.isInteger(options.overscanRows) && options.overscanRows >= 0
      ? options.overscanRows : 10
  };
}

export function headerRowHeight(value: number | readonly number[], index: number): number {
  return typeof value === "number" ? value : value[index] ?? 32;
}
