import type {HGridXOptions} from "./HGridX.js";

export const GRID_OPTION_KEYS = {
  rowHeight: true, headerHeight: true, overscanRows: true, editors: true, theme: true,
  noDataMessage: true, language: true, messages: true, defaultCellWidth: true, showFixedHeaderIndicator: true,
  columnDraggable: true, columnVirtualScroll: true, allowScrollChaining: true, filterSeparator: true,
  toastDurationMs: true, toastPosition: true, selectionBackgroundColor: true, selectionTextColor: true
} satisfies Record<keyof HGridXOptions, true>;

export function isOptionsObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function validateGridOptions(options: unknown): void {
  if (!isOptionsObject(options)) throw new TypeError("Invalid Grid options.");
  for (const key of Object.keys(options)) {
    if (!Object.hasOwn(GRID_OPTION_KEYS, key) && options[key] !== undefined) {
      throw new TypeError(`Unknown Grid option: ${key}.`);
    }
  }
}

/** Recursively makes option records and arrays readonly while keeping callbacks callable. */
type ReadonlyOptions<T> = T extends (...args: never[]) => unknown ? T
  : T extends object ? {readonly [K in keyof T]: ReadonlyOptions<T[K]>} : T;

/** Deeply readonly snapshot of the options supplied to the Grid constructor. */
export type HGridXInitialOptions = ReadonlyOptions<HGridXOptions>;

export function snapshotGridOptions(options: HGridXOptions): HGridXInitialOptions {
  const copies = new WeakMap<object, object>();
  function copy(value: unknown, root = false): unknown {
    if (value === null || typeof value !== "object") return value;
    const previous = copies.get(value);
    if (previous) return previous;
    const prototype = Object.getPrototypeOf(value);
    const array = Array.isArray(value);
    if (!root && !array && prototype !== Object.prototype && prototype !== null) return value;

    const result: object = array ? new Array(value.length) : Object.create(prototype === null ? null : Object.prototype);
    copies.set(value, result);
    for (const key of Reflect.ownKeys(value)) {
      if (Object.prototype.propertyIsEnumerable.call(value, key)) {
        Object.defineProperty(result, key, {enumerable: true, value: copy(Reflect.get(value, key))});
      }
    }
    return Object.freeze(result);
  }
  return copy(options, true) as HGridXInitialOptions;
}
