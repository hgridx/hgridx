import type {HGridX, HGridXOptions} from "../HGridX.js";
import type {HGridXPagingWidget} from "./HGridXPagingWidget.js";
import type {HGridXInfiniteWidget} from "./HGridXInfiniteWidget.js";

/** Keys for the total row count, selected cell count, sum, and average in the Widget footer. */
export type HGridXWidgetSummary = "total" | "count" | "sum" | "avg";
/** Shared Widget API for Grid access, lifecycle, and display controls. */
export interface HGridXWidgetHandle<T extends object> {
  /** Public API of the Grid that the Widget mounts and destroys. */
  readonly grid: HGridX<T>;
  /** Mounts the Widget in a host with a visible height. */
  mount(host: HTMLElement): void;
  /** Sets whether the header options and filter controls are visible. */
  setFilterOpen(open: boolean): void;
  /** Redraws the Grid and Widget controls. Infinite Widgets also check whether to load the next batch. */
  redraw(): void;
  /** Destroys the Widget and detaches user slots. */
  destroy(): void;
}
/** Shared options for the basic, paging, and infinite Widgets. */
export interface HGridXWidgetOptions<T extends object> {
  /** Options passed to the inner HGridX constructor. */
  gridOptions?: HGridXOptions;
  /** Builds the upper area when it has content. False hides the top-left slot, filter button and CSV button. Paging and loading controls are independent. @default true */
  toolbar?: boolean;
  /** Builds the lower area when it has content. False skips the summary, its decimal settings and the bottom-right slot. Paging and loading controls are independent. @default true */
  footer?: boolean;
  /** Shows the button that toggles header options. @default true */
  filterButton?: boolean;
  /** Shows the CSV download button for the current Grid. @default true */
  csvButton?: boolean;
  /** Download filename, resolved on click. Blank or omitted uses hgridx.csv. */
  csvFilename?: string | (() => string);
  /** Summary items to display. Defaults to all items. Use false or an empty array to hide the summary. */
  summary?: false | readonly HGridXWidgetSummary[];
  /** SUM maximum decimal places; AVG is additionally capped at two. Default 2. */
  fractionDigits?: number;
  /** Parentless elements for the upper-left and lower-right slots. Destroy detaches them for reuse. */
  slots?: {topLeft?: HTMLElement; bottomRight?: HTMLElement};
}
/** Configures the current page Grid and page size selection. */
export interface HGridXPagingWidgetOptions<T extends object> extends HGridXWidgetOptions<T> {
  /** A detached pagination element replaces the built-in navigation and page-size controls. */
  slots?: HGridXWidgetOptions<T>["slots"] & {pagination?: HTMLElement};
  /**
   * Initial 1-based page as a positive safe integer. Invalid values throw RangeError.
   * Local paging clamps it to the available range. Remote paging uses it for the first loader request.
   * @default 1
   */
  page?: number;
  /** Initial rows per page. Must be a positive safe integer. @default 50 */
  pageSize?: number;
  /** Selectable page sizes as positive safe integers. @default [20, 50, 100] */
  pageSizeOptions?: readonly number[];
}
/** One-based page, page size, and abort signal passed to the loader. */
export interface HGridXPagingLoadRequest {
  /** Requested page number, starting at 1. */
  page: number;
  /** Maximum rows per page. */
  pageSize: number;
  /** Signal aborted when the request is replaced or the Widget is destroyed. */
  signal: AbortSignal;
}
/** Rows for the requested page and the total result row count. */
export interface HGridXPagingLoadResult<T extends object> {
  /** Rows to display on the requested page. */
  rows: readonly T[];
  /** Total rows matching the current query. */
  total: number;
}
/** Read-only paging options that use the caller's loader. */
export interface HGridXRemotePagingWidgetOptions<T extends object> extends HGridXPagingWidgetOptions<T> {
  /** Loads the requested page. The caller manages HTTP and query criteria. */
  loader: (request: HGridXPagingLoadRequest) => Promise<HGridXPagingLoadResult<T>>;
}
/** Snapshot of the applied page, page size, total row count, and latest loading state. */
export interface HGridXPagingState {
  /** One-based page number. In remote mode, this is 1 until a page is applied. */
  readonly page: number;
  /** Current rows per page. */
  readonly pageSize: number;
  /** Total row count, or null until a loader result is applied in remote mode. */
  readonly total: number | null;
  /** Whether a page request is in progress. */
  readonly loading: boolean;
  /** Most recent failure, or null when there is no error. */
  readonly error: unknown;
}
/** Current cursor, requested row count, and abort signal passed to the infinite loader. */
export interface HGridXInfiniteLoadRequest<C = unknown> {
  /** Initial cursor or the next cursor returned by the previous request. */
  cursor: C | undefined;
  /** Number of rows to request from the loader. */
  limit: number;
  /** Signal aborted by reset or destroy. */
  signal: AbortSignal;
}
/** Rows to append, next cursor, completion flag, and optional total row count. */
export interface HGridXInfiniteLoadResult<T extends object, C = unknown> {
  /** Rows to append to the existing results. */
  rows: readonly T[];
  /** Cursor to pass to the loader on the next request. */
  nextCursor?: C;
  /** True when there are no more rows to load. */
  done: boolean;
  /** Known total row count for the query. */
  total?: number;
}
/** Loader and automatic loading options for the read-only infinite Widget. */
export interface HGridXInfiniteWidgetOptions<T extends object, C = unknown> extends HGridXWidgetOptions<T> {
  /** Loads the next batch of rows. The caller manages HTTP and cursor semantics. */
  loader: (request: HGridXInfiniteLoadRequest<C>) => Promise<HGridXInfiniteLoadResult<T, C>>;
  /** Cursor for the initial request and the first request after reset. */
  initialCursor?: C;
  /** Number of rows to request. Must be a positive safe integer. @default 50 */
  limit?: number;
  /** Remaining display rows at which automatic loading starts. Must be a nonnegative safe integer. @default 5 */
  threshold?: number;
}
/** Snapshot of loaded rows, known total, and loading, error, completion, and pause state. */
export interface HGridXInfiniteState {
  /** Whether the next batch is being requested. */
  readonly loading: boolean;
  /** Whether the loader has indicated that there are no more rows. */
  readonly done: boolean;
  /** Total number of rows appended to the Store. */
  readonly loaded: number;
  /** Total row count reported by the loader, or null if unknown. */
  readonly total: number | null;
  /** Most recent failure, or null when there is no error. */
  readonly error: unknown;
  /** Whether automatic loading is paused. */
  readonly paused: boolean;
}

/** Committed page and loader error events from HGridXPagingWidget. */
export interface HGridXPagingWidgetEventMap<T extends object = Record<string, unknown>> {
  /** Fires after a mounted page is applied. Local paging emits once on mount and never before mount. */
  pageChange: Readonly<{type: "pageChange"; widget: HGridXPagingWidget<T>; page: number; pageSize: number; total: number | null}>;
  /** Fires after a loading error is recorded. */
  loadError: Readonly<{type: "loadError"; widget: HGridXPagingWidget<T>; error: unknown; page: number; pageSize: number}>;
}

/** Callback for one HGridXPagingWidget event. */
export type HGridXPagingWidgetEventListener<K extends keyof HGridXPagingWidgetEventMap<T>, T extends object = Record<string, unknown>> =
  (event: HGridXPagingWidgetEventMap<T>[K]) => void;

/** Committed append and loader error events from HGridXInfiniteWidget. */
export interface HGridXInfiniteWidgetEventMap<T extends object = Record<string, unknown>, C = unknown> {
  /** Fires after an append updates the loader state. */
  load: Readonly<{type: "load"; widget: HGridXInfiniteWidget<T, C>; addedCount: number; loaded: number; total: number | null; done: boolean}>;
  /** Fires after a loading error is recorded. */
  loadError: Readonly<{type: "loadError"; widget: HGridXInfiniteWidget<T, C>; error: unknown}>;
}

/** Callback for one HGridXInfiniteWidget event. */
export type HGridXInfiniteWidgetEventListener<K extends keyof HGridXInfiniteWidgetEventMap<T, C>, T extends object = Record<string, unknown>, C = unknown> =
  (event: HGridXInfiniteWidgetEventMap<T, C>[K]) => void;
