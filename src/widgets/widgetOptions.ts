import {GRID_OPTION_KEYS, isOptionsObject} from "../gridOptions.js";
import type {HGridXInfiniteWidgetOptions, HGridXPagingWidgetOptions, HGridXRemotePagingWidgetOptions, HGridXWidgetOptions} from "./types.js";

const common = {
  gridOptions: true, filterButton: true, csvButton: true, csvFilename: true,
  summary: true, fractionDigits: true, slots: true, toolbar: true, footer: true
} satisfies Record<keyof HGridXWidgetOptions<object>, true>;
const localPaging = {
  ...common, page: true, pageSize: true, pageSizeOptions: true
} satisfies Record<keyof HGridXPagingWidgetOptions<object>, true>;
const remotePaging = {
  ...localPaging, loader: true
} satisfies Record<keyof HGridXRemotePagingWidgetOptions<object>, true>;
const infinite = {
  ...common, loader: true, initialCursor: true, limit: true, threshold: true
} satisfies Record<keyof HGridXInfiniteWidgetOptions<object>, true>;
const allWidgetKeys = {...remotePaging, ...infinite};

const widgetKinds = {
  basic: {name: "HGridXWidget", keys: common},
  localPaging: {name: "HGridXPagingWidget", keys: localPaging},
  remotePaging: {name: "HGridXPagingWidget", keys: remotePaging},
  infinite: {name: "HGridXInfiniteWidget", keys: infinite}
};

export function validateWidgetOptions(options: unknown, kind: keyof typeof widgetKinds): void {
  if (!isOptionsObject(options)) throw new TypeError("Invalid Widget options.");
  const {name, keys} = widgetKinds[kind];
  for (const key of Object.keys(options)) {
    if (Object.hasOwn(keys, key) || options[key] === undefined) continue;
    if (Object.hasOwn(GRID_OPTION_KEYS, key)) throw new TypeError(`${key} is a Grid option; pass it in gridOptions.`);
    if (Object.hasOwn(allWidgetKeys, key)) throw new TypeError(`${key} is not supported by ${name}.`);
    throw new TypeError(`Unknown Widget option: ${key}.`);
  }
  const gridOptions = options.gridOptions;
  if (gridOptions === undefined) return;
  if (!isOptionsObject(gridOptions)) throw new TypeError("Invalid gridOptions.");
  for (const key of Object.keys(gridOptions)) {
    if (Object.hasOwn(allWidgetKeys, key) && !Object.hasOwn(GRID_OPTION_KEYS, key) && gridOptions[key] !== undefined) {
      throw new TypeError(`${key} is a Widget option; pass it outside gridOptions.`);
    }
  }
}
