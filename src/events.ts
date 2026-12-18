import type {HGridX, HGridXViewportInfo} from "./HGridX.js";

type Event<T extends object, K extends string, P> = Readonly<{type: K; grid: HGridX<T>} & P>;
type Cell = {row: number; col: number; bind?: string; value: unknown; element: HTMLElement; originalEvent: MouseEvent};
type Edit = {row: number; col: number; bind: string};
type Scroll = {scrollTop: number; scrollLeft: number};

/** Public callback payloads. row/col are current display indexes; header rows are header indexes. */
export interface HGridXEventMap<T extends object = Record<string, unknown>> {
  /** Reports a body cell click and the original browser event. */
  cellClick: Event<T, "cellClick", Cell>;
  /** Reports a body cell double click and the original browser event. */
  cellDblClick: Event<T, "cellDblClick", Cell>;
  /** Reports the position and display text of a clicked header cell. */
  headerClick: Event<T, "headerClick", Cell & {text: string}>;
  /** Reports the position and display text of a double-clicked header cell. */
  headerDblClick: Event<T, "headerDblClick", Cell & {text: string}>;
  /** Reports the active cell and selected [row, column] display coordinates. */
  cellSelectionChange: Event<T, "cellSelectionChange", {row: number; col: number; selectedCells: readonly (readonly [number, number])[]; element: HTMLElement | null; originalEvent?: globalThis.Event}>;
  /** Reports the resized column and its previous and new widths in CSS pixels. */
  columnResize: Event<T, "columnResize", {col: number; oldWidth: number; newWidth: number}>;
  /** Reports both scroll offsets when the vertical scroll position changes. */
  verticalScroll: Event<T, "verticalScroll", Scroll>;
  /** Reports both scroll offsets when the horizontal scroll position changes. */
  horizontalScroll: Event<T, "horizontalScroll", Scroll>;
  /** Fires when the logical visible row range changes, excluding overscan. */
  viewportChange: Event<T, "viewportChange", {viewport: Readonly<HGridXViewportInfo> | null}>;
  /** Reports the DOM, coordinates, bind, and text for each rendered header cell. */
  headerRender: Event<T, "headerRender", {headerCells: readonly Readonly<{element: Element; row: number; col: number; bind?: string; text: string}>[]}>;
  /** Decides whether to include a candidate row in the header filter result. Return false to exclude it. */
  filterRow: Event<T, "filterRow", {rowData: T; rowIndex: number}>;
  /** Fires before editing starts. Return false to prevent the edit session from starting. */
  beforeEditStart: Event<T, "beforeEditStart", Edit & {value: unknown}>;
  /** Reports the target cell and original value when an edit session starts. */
  editStart: Event<T, "editStart", Edit & {value: unknown}>;
  /** Reports a validation failure or a Store rejection when saving an edit. */
  editReject: Event<T, "editReject", Edit & {reason: "invalid" | "rejected"}>;
  /** Reports the change status and values when commit or cancel ends an edit session. */
  editEnd: Event<T, "editEnd", Edit & {reason: "commit" | "cancel"; changed: boolean; oldValue: unknown; newValue: unknown}>;
  /** Reports isolated errors from Grid event processing. */
  error: Event<T, "error", {error: unknown; source: string}>;
}
/** Grid event names used by grid.on and grid.off. */
export type HGridXEventName = keyof HGridXEventMap;
/** Receives the event payload. Return false from beforeEditStart or filterRow to block the action. */
export type HGridXEventListener<K extends HGridXEventName = HGridXEventName, T extends object = Record<string, unknown>> =
  (event: HGridXEventMap<T>[K]) => K extends "beforeEditStart" | "filterRow" ? boolean | void : unknown;
