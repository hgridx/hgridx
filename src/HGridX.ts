import type {HGridXCsvOptions} from "./csv.js";
import {comboLabel, labelWithComboCode, validateComboOptions, type HGridXComboOption} from "./comboOptions.js";
import {createMessageCatalog, type HGridXMessageKey} from "./messages.js";
import {resolveGridTheme, themeScopes, type HGridXThemeOptions} from "./HGridXTheme.js";
import type {HGridXEventMap, HGridXEventName, HGridXEventListener} from "./events.js";
export type {HGridXEventMap, HGridXEventName, HGridXEventListener} from "./events.js";
import {revealScrollOffset} from "./scrollOffset.js";
import {structuralHitTestRowRange, virtualRowRange} from "./virtualRowRange.js";
import {MAX_SCROLL_HEIGHT, isLargeRowCount, scrollGeometry, projectScroll, logicalScroll, matchesScrollGoal, projectRowRange,
  type ScrollGeometry, type ScrollGoal} from "./largeRowScroll.js";
import {HGridXStore, sortFilterValues, type HGridXStoreReader} from "./HGridXStore.js";
import {RowBandSelectionModel} from "./selection/RowBandSelectionModel.js";
import {installGridPixelAlignment} from "./gridPixelAlignment.js";
import type {HGridXCellEditor, HGridXEditorFactory, HGridXEditType, ResolvedEditType} from "./editing/types.js";
import {registerEditor, unregisterEditor, registeredEditor, validateEditor} from "./editing/registry.js";
import {createComboEditor, defaultEditors} from "./editing/defaultEditors.js";
import {checkboxChecked, toggleCheckboxValue, equalEditValues, storedEditValue, numberEditValue, editRuleMessage, resolveEditType} from "./editing/rules.js";

import {headerRowHeight, normalizeGridHeightOptions, type GridHeightOptions} from "./gridHeightOptions.js";
import {snapshotGridOptions, validateGridOptions, type HGridXInitialOptions} from "./gridOptions.js";

/** Visible logical rows, excluding overscan. */
export interface HGridXViewportInfo {
  /** Zero-based display index of the first visible row. */
  visibleStartRow: number;
  /** Exclusive end index of the visible row range. */
  visibleEndRowExclusive: number;
  /** Total display row count after filtering. */
  viewRowCount: number;
}

/** HGridX constructor options. Heights are in CSS pixels and column virtualization applies to the body only. */
export interface HGridXOptions extends GridHeightOptions {
  /** Named editors for this Grid. They take precedence over global registrations with the same name. */
  editors?: Record<string, HGridXEditorFactory<any>>;
  /** Initial colors and typography. Public CSS variables take precedence over generated values. */
  theme?: HGridXThemeOptions;
  /** Empty-state message. Omit it to use the default message for the current language. */
  noDataMessage?: HGridXNoDataMessage;
  /** Initial UI language. Input is case-insensitive. Both the default and the fallback for unknown codes are "en". */
  language?: HGridXLanguage;
  /** Message overrides by language. Language codes are case-insensitive. */
  messages?: Record<string, HGridXMessages>;
  /** Default column width as a finite, nonnegative value in CSS pixels. @default 80 */
  defaultCellWidth?: number;
  /** Shows a pin in headers of fixed columns. @default true */
  showFixedHeaderIndicator?: boolean;
  /** Lets users drag headers to reorder columns. @default false */
  columnDraggable?: boolean;
  /** Renders regular body columns around the visible range. Fixed columns and all headers remain rendered. @default false */
  columnVirtualScroll?: boolean;
  /** Allows scrolling to chain to an ancestor at the grid viewport boundary. Default false. */
  allowScrollChaining?: boolean;
  /** Separator for search terms in the header text filter. @default ";" */
  filterSeparator?: string;
  /** Default toast duration as a finite, nonnegative value in milliseconds. @default 2500 */
  toastDurationMs?: number;
  /** Toast position within the Grid. @default "top-center" */
  toastPosition?: HGridXToastPosition;
  /** CSS color for the selection background. Takes precedence over the public selection background CSS variable. */
  selectionBackgroundColor?: string;
  /** CSS color for selected text. Takes precedence over the public selection text CSS variable. */
  selectionTextColor?: string;
}

/** A serializable column layout entry. Array order determines display order on restore. */
export interface HGridXColumnState {
  /** Zero-based position in the original column definitions. */
  readonly index: number;
  /** Current string binding, or null for a missing or computed binding. */
  readonly bind: string | null;
  /** Effective width in CSS pixels. Zero hides the column. */
  readonly width: number;
  /** Whether the column belongs to the fixed prefix. */
  readonly fixed: boolean;
}

/** Applied Header filter conditions for one original column. */
export interface HGridXFilterState {
  /** Zero-based position in the original column definitions. */
  readonly index: number;
  /** Current string binding, or null for a missing or computed binding. */
  readonly bind: string | null;
  /** Committed text filter input, including the configured separator. */
  readonly text?: string;
  /** Encoded checkbox values from getFilterState, suitable for JSON round-trips. */
  readonly values?: readonly string[];
}

/** Bind, header, cell formatting, and interaction settings for a display column. */
export interface HGridXColumn<T extends object = Record<string, unknown>> {
  /** Editor configuration for this column. A cell is read-only when the option is omitted or the function returns null. */
  editType?: HGridXEditType<T>;
  /** List of codes and display labels. Code matching includes the value type. Duplicate codes are invalid. */
  comboOptions?: readonly HGridXComboOption[];
  /** Header title. For a multi-level header, pass titles in top-to-bottom order. */
  text?: string | readonly string[];
  /** Store field name or function that computes display and header filter values. */
  bind?: string | ((params: HGridXBindParams<T>) => unknown);
  /** Column width in CSS pixels. Zero hides the column. Omit it to use defaultCellWidth. */
  width?: number;
  /** Body cell alignment, optionally computed per cell. */
  align?: HGridXCellAlign | ((params: HGridXCellStyleParams<T>) => HGridXCellAlign | null | undefined);
  /** Header text alignment. Defaults to centered. */
  headerAlign?: "left" | "center" | "right";
  /** Keeps the column fixed during horizontal scrolling. */
  fixed?: boolean;
  /** Disables header dragging for this column. */
  noDrag?: boolean;
  /** Disables cell selection for this column. */
  noSelect?: boolean;
  /** Hides the header filter for this column. */
  noFilter?: boolean;
  /** Group number that suppresses repeated display of consecutive cells with equal values. */
  suppress?: number;
  /** CSS text color for body cells, optionally computed per cell. */
  color?: HGridXCellStyle<T>;
  /** Font style for body cells, optionally computed per cell. */
  fontStyle?: HGridXCellStyle<T, HGridXCellFontStyle>;
  /** Text decoration, such as underline, for body cells, optionally computed per cell. */
  textDecoration?: HGridXCellStyle<T, HGridXCellTextDecoration>;
  /** CSS background color or a function of the zero-based display row. Use the row index for alternating colors. */
  backgroundColor?: HGridXCellStyle<T>;
  /** Text format for body cells, optionally computed per cell. */
  displayType?: HGridXDisplayType | ((params: HGridXCellStyleParams<T>) => HGridXDisplayType | null | undefined);
  /** Builds the cell's child DOM after default rendering. The returned cleanup function runs when the cell is redrawn, reused, or removed. */
  cellRenderCallback?: (params: HGridXCellRenderParams<T>) => void | (() => void);
}


/** Store and zero-based display coordinates passed to a cell property function. */
export interface HGridXCellStyleParams<T extends object = Record<string, unknown>> {
  /** Read-only Store view in display order. Use it only within the callback. */
  store: HGridXStoreReader<T>;
  /** Zero-based display row index. */
  row: number;
  /** Zero-based display column index. */
  col: number;
  /** Field bind. Omitted for computed columns. */
  bind?: string;
}

/** Fixed CSS value or per-cell function. null and undefined use the default appearance. */
export type HGridXCellStyle<T extends object = Record<string, unknown>, Value extends string = string> =
  Value | ((params: HGridXCellStyleParams<T>) => Value | null | undefined);

/** Supported CSS font-style values for body cells. */
export type HGridXCellFontStyle = "normal" | "italic" | "oblique";
/** Supported CSS text-decoration values for body cells. */
export type HGridXCellTextDecoration = "none" | "underline" | "line-through" | "overline";

/** Supported horizontal alignment values for body cells. */
export type HGridXCellAlign = "left" | "center" | "right";

function fieldBind<T extends object>(column?: HGridXColumn<T>): string | undefined {
  return typeof column?.bind === "string" ? column.bind : undefined;
}

/** Synchronous callback parameters for computing a column value. Filtering reads rows in source order. */
export interface HGridXBindParams<T extends object = Record<string, unknown>> {
  /** Read-only view in display or filter evaluation order. Use it only within the callback. */
  store: HGridXStoreReader<T>;
  /** Zero-based row index in the same order as store. */
  row: number;
  /** Zero-based column index. During filtering, this is the index when the condition was set. */
  col: number;
  /** Computed columns have no bound Store field. */
  bind?: undefined;
  /** Distinguishes display value lookup from header filter evaluation. */
  purpose: "render" | "filter";
}

function filterBinding<T extends object>(column: HGridXColumn<T>): HGridXColumn<T>["bind"] {
  return typeof column.bind === "function" ? column.bind : fieldBind(column);
}

/** Cell DOM and computed value at render time. The cell element may be reused. */
export interface HGridXCellRenderParams<T extends object = Record<string, unknown>> extends HGridXCellStyleParams<T> {
  /** Cell whose child DOM can be customized. The Grid owns the element and its layout. */
  cellElement: HTMLElement;
  /** Cell value before default formatting. */
  value: unknown;
}

/** Body cell display type, such as text, number, date, or combo, and its optional format. */
export type HGridXDisplayType = string | {type: string; format?: string};

interface DisplayTypeInfo {
  type: string;
  format?: string;
}

const obsoleteCellRender = Symbol("obsolete cell render");

/** Built-in language hints; custom catalogs may use any language code. */
export type HGridXLanguage = "en" | "en" | "zh" | "ja" | "KO" | "EN" | "ZH" | "JA" | (string & {});
/** UI message overrides keyed by message key. */
export type HGridXMessages = Partial<Record<HGridXMessageKey | (string & {}), string>>;
/** A single empty-state message or messages by language. */
export type HGridXNoDataMessage = string | Partial<Record<HGridXLanguage, string>>;
const toastPositions = ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"] as const;
/** Vertical and horizontal placement of a toast. */
export type HGridXToastPosition = typeof toastPositions[number];
/** Message key, localized text, duration in milliseconds, and language passed to a toast handler. */
export interface HGridXToastMessage {
  /** Message catalog key. */
  key: string;
  /** Display text resolved for the current language. */
  text: string;
  /** Default duration in milliseconds. */
  durationMs: number;
  /** Current message language. */
  lang: HGridXLanguage;
}
/** Return false to suppress the toast, or a string or object to override its text or duration. */
export type HGridXToastHandler = (message: HGridXToastMessage) => string | boolean | {message?: string; durationMs?: number} | void;

interface EditSession<T extends object> {
  row: number; col: number; bind: string; value: unknown;
  config: ResolvedEditType<T>; editor: HGridXCellEditor | null; overlay: HTMLElement | null;
  modelId: number; started: boolean; writing: boolean; committedWrite: boolean;
  columns: HGridXColumn<T>[];
}

interface ColumnModel<T extends object> {
  readonly id: number;
  readonly initial: HGridXColumn<T>;
  column: HGridXColumn<T>;
  filter: {text?: string; values?: Set<string>};
  filterInputValue?: string;
  filterSelectedValues?: Set<string>;
}

function cloneColumn<T extends object>(column: HGridXColumn<T>): HGridXColumn<T> {
  const cloned: HGridXColumn<T> = {
    ...column,
    text: Array.isArray(column.text) ? [...column.text] : column.text
  };
  if (column.editType && typeof column.editType === "object") cloned.editType = {...column.editType};
  if (Object.prototype.hasOwnProperty.call(column, "displayType")) {
    cloned.displayType = typeof column.displayType === "object" && column.displayType !== null
      ? {...column.displayType}
      : column.displayType;
  }
  return cloned;
}

let nextGridInstanceId = 0;
const numericDisplayInput = (value: unknown): boolean => typeof value === "number" ||
  typeof value === "string" && value.trim() !== "" && !/^[+-]?0[xob]/i.test(value.trim());

function isComboDisplay(display: unknown): boolean {
  return display === "combo" || typeof display === "object" && display !== null && "type" in display && display.type === "combo";
}

function usesComboFilter<T extends object>(column: HGridXColumn<T>): boolean {
  return Boolean(fieldBind(column)) &&
    (isComboDisplay(column.displayType) || typeof column.displayType === "function" && column.comboOptions !== undefined);
}

function filterValueKey(value: unknown, combo: boolean): string {
  if (combo && (typeof value === "number" || typeof value === "string")) return `${typeof value}:${value}`;
  return value == null || value === "" ? "blank:" : `label:${String(value)}`;
}

const supersededHeaderFilter = Symbol("supersededHeaderFilter");

function equalComboValues(a: unknown, b: unknown): boolean {
  return a === b || Number.isNaN(a) && Number.isNaN(b);
}

/** Renders HGridXStore display rows in the browser and handles user input. */
export class HGridX<T extends object = Record<string, unknown>> {
  private cellEvaluationEpoch = 0;
  private readonly cellDisplayTypes = new Map<string, HGridXDisplayType | undefined>();
  private readonly computedCellValues = new Map<string, unknown>();
  private readonly suppressionEditTypes = new Map<string, ResolvedEditType<T> | null>();
  private readonly cellRenderCleanups = new Map<HTMLElement, () => void>();
  private readonly cellIdPrefix = `hgx-${++nextGridInstanceId}-cell`;
  private readonly initialColumnModels: readonly ColumnModel<T>[];
  private columnModels: ColumnModel<T>[];
  private readonly heightOptions: ReturnType<typeof normalizeGridHeightOptions>;
  private noDataMessage?: HGridXNoDataMessage;
  private readonly defaultCellWidth: number;
  private readonly selectionBackgroundColor: string;
  private readonly selectionTextColor: string;
  private readonly showFixedHeaderIndicator: boolean;
  private wrapper: HTMLElement | null = null;
  private gridRoot: HTMLElement | null = null;
  private themeVariables: Record<string, string> = {};
  private themeOptions: HGridXThemeOptions = {};
  private readonly headerFilterPredicates = new WeakSet<Parameters<HGridXStore<T>["filterData"]>[0]>();
  private headerFilterRevision = 0;
  private pixelAlignment: ReturnType<typeof installGridPixelAlignment> | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private headerHeight = 0;
  private resizeFrame: number | null = null;
  private renderFrame: number | null = null;
  private renderFrameVersion = 0;
  private pendingHeader = false;
  private pendingBody = false;
  private pendingValues = false;
  private pendingForceBody = false;
  private pendingSortIndicators = false;
  private pendingRenderScrollTop: number | undefined;
  private storeTargetPhysicalTop: number | undefined;
  private hiddenObservationArmed = false;
  private pendingScrollCallbackSync = false;
  private pendingSelectionDom = false;
  private flushingRender = false;
  private pendingHeaderCreated: Record<string, unknown> | null = null;
  private retainedScrollTop = 0;
  private retainedPhysicalScrollTop = 0;
  private failedRenderPosition: {top: number; left: number; width: number; height: number; headerHeight: number; target: number | undefined} | null = null;
  private retainedScrollLeft = 0;
  private deferredScrollTop: number | null = null;
  private deferredStoreTarget = false;
  private deferredPhysicalTop: number | null = null;
  private deferredScrollLeft: number | null = null;
  private verticalModeCount = -1;
  private largeScroll: {geometry: ScrollGeometry; goal: ScrollGoal | null} | null = null;

  private verticalOffset(): number {
    const physical = this.scrollContainer?.scrollTop ?? 0, state = this.largeScroll;
    if (!state) return physical;
    if (state.goal && !matchesScrollGoal(physical, state.goal)) state.goal = null;
    return logicalScroll(state.geometry, physical, state.goal);
  }

  private syncVerticalMode(count: number, preserve = true): void {
    if (count === this.verticalModeCount) return;
    this.verticalModeCount = count;
    const previous = this.verticalOffset(), wasLarge = this.largeScroll !== null;
    if (isLargeRowCount(count, this.heightOptions.rowHeight)) {
      this.largeScroll = {geometry: scrollGeometry(count, this.heightOptions.rowHeight,
        Math.max(0, (this.scrollContainer?.clientHeight ?? 0) - this.getHeaderHeight()), this.getHeaderHeight()), goal: null};
      if (preserve) this.pendingRenderScrollTop ??= previous;
      if (!this.wheelContainmentFallback && !wasLarge) {
        this.scrollContainer?.addEventListener("wheel", this.onLargeWheel, {passive: false});
      }
    } else if (wasLarge) {
      this.scrollContainer?.removeEventListener("wheel", this.onLargeWheel);
      this.largeScroll = null;
      if (preserve) this.pendingRenderScrollTop ??= previous;
      if (this.content) { this.content.style.height = ""; this.content.style.overflowY = ""; }
      if (this.body) { this.body.style.marginTop = ""; this.body.style.marginBottom = ""; }
      if (this.topSpacer) this.topSpacer.style.display = "";
      if (this.bottomSpacer) this.bottomSpacer.style.display = "";
    }
  }

  private moveLargeScroll(logical: number): void {
    if (!this.largeScroll || !this.scrollContainer) return;
    const g = this.largeScroll.geometry, target = Math.min(Math.max(0, logical), g.logicalMax);
    this.scrollContainer.scrollTop = projectScroll(g, target);
    this.largeScroll.goal = {logical: target, physical: this.scrollContainer.scrollTop};
  }

  private readonly onLargeWheel = (event: WheelEvent): void => {
    if (!this.largeScroll || !this.eventsEnabled || this.destroyed || event.defaultPrevented ||
        event.ctrlKey || event.shiftKey || !event.deltaY || !event.cancelable) return;
    const g = this.largeScroll.geometry;
    const unit = event.deltaMode === 1 ? this.heightOptions.rowHeight : event.deltaMode === 2 ? g.viewportHeight : 1;
    const current = this.verticalOffset(), target = Math.min(Math.max(0, current + event.deltaY * unit), g.logicalMax);
    if (!Number.isFinite(target) || (target === current && !event.deltaX)) return;
    if (target !== current) event.preventDefault();
    const previousLeft = this.scrollContainer!.scrollLeft;
    if (event.deltaX) this.setHorizontalScrollPosition(this.scrollContainer!.scrollLeft + event.deltaX *
      (event.deltaMode === 2 ? this.scrollContainer!.clientWidth : unit));
    if (!this.scrollContainer) return;
    if (target === current && this.scrollContainer!.scrollLeft !== previousLeft) event.preventDefault();
    if (target !== current) { this.cancelScrollFrame(); this.renderBody(false, target); }
  };

  private readonly onViewportWheel = (event: WheelEvent): void => {
    this.onLargeWheel(event);
    const viewport = this.scrollContainer;
    if (viewport) this.containWheel(event, viewport, viewport, this.allowScrollChaining ? "auto" : "contain");
  };

  private readonly onOverlayWheel = (event: WheelEvent): void => {
    const overlay = this.dimmedOverlay;
    if (!overlay || (event.target instanceof Node && this.filterPopup?.contains(event.target))) return;
    this.containWheel(event, overlay, null, "contain");
  };

  private readonly onFilterPopupWheel = (event: WheelEvent): void => {
    const popup = this.filterPopup;
    if (popup) this.containWheel(event, popup, this.filterPopupList, "contain");
  };

  private containWheel(event: WheelEvent, root: HTMLElement, scroller: HTMLElement | null, fallback: "auto" | "contain"): void {
    if (event.defaultPrevented || !event.cancelable || event.ctrlKey) return;
    const horizontal = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    const vertical = event.shiftKey && !event.deltaX ? 0 : event.deltaY;
    if (!horizontal && !vertical) return;
    if (scroller && (scroller === root || (event.target instanceof Node && scroller.contains(event.target))) &&
        (this.hasWheelRoom(scroller, vertical, false) || this.hasWheelRoom(scroller, horizontal, true))) return;
    const behavior = getComputedStyle(root).getPropertyValue("--hgx-overscroll-behavior").trim().toLowerCase() || fallback;
    if (behavior !== "contain" && behavior !== "none") return;
    for (const node of event.composedPath()) {
      if (node instanceof HTMLElement && node !== scroller) {
        const x = this.hasWheelRoom(node, horizontal, true), y = this.hasWheelRoom(node, vertical, false);
        if (x || y) {
          const {overflowX, overflowY} = getComputedStyle(node);
          if ((x && (overflowX === "auto" || overflowX === "scroll")) ||
              (y && (overflowY === "auto" || overflowY === "scroll"))) return;
        }
      }
      if (node === root) break;
    }
    // Cancel the whole event only when neither active axis can scroll within the layer.
    event.preventDefault();
  }

  private hasWheelRoom(element: HTMLElement, delta: number, horizontal: boolean): boolean {
    if (!delta) return false;
    const position = horizontal ? element.scrollLeft : element.scrollTop;
    if (delta < 0) return position > 1;
    const max = horizontal ? element.scrollWidth - element.clientWidth : element.scrollHeight - element.clientHeight;
    return max - position > 1;
  }

  private readonly onResize = (): void => {
    if (this.destroyed || this.resizeFrame !== null) return;
    this.resizeFrame = requestAnimationFrame(() => {
      this.resizeFrame = null;
      if (this.destroyed || !this.scrollContainer) return;
      const failed = this.failedRenderPosition;
      if (failed && failed.width === this.wrapper?.clientWidth && failed.height === this.wrapper?.clientHeight &&
          failed.headerHeight === this.head?.getBoundingClientRect().height) return;
      this.cancelScrollFrame();
      this.measureHeaderHeight();
      this.renderBody(false);
      if (this.filterPopupWrapperSize && this.wrapper &&
          (this.filterPopupWrapperSize[0] !== this.wrapper.clientWidth || this.filterPopupWrapperSize[1] !== this.wrapper.clientHeight)) this.closeFilterPopup();
      this.pixelAlignment?.request();
      if (this.scrollContainer) this.setHorizontalScrollPosition(this.scrollContainer.scrollLeft);
      this.notifyScrollPosition();
    });
  };
  private scrollFrame: number | null = null;
  private overscanRestoreFrame: number | null = null;
  private renderingScroll = false;
  private callbackScrollTop = 0;
  private callbackScrollLeft = 0;
  private renderedScrollTop = 0;
  private structuralRange: {start: number; end: number} | null = null;
  private renderedRange: {start: number; end: number; count: number; viewportHeight: number; headerHeight: number} | null = null;
  private observeHiddenWrapper(): void {
    if (this.hiddenObservationArmed || !this.wrapper || !this.resizeObserver) return;
    this.hiddenObservationArmed = true;
    // Re-register once per hidden interval so the next nonzero size is reported
    // even if no zero-size observation was delivered between hide and show.
    this.resizeObserver.unobserve(this.wrapper);
    this.resizeObserver.observe(this.wrapper);
  }

  private readonly onScroll = (): void => {
    if (!this.eventsEnabled) return;
    if (this.destroyed || !this.scrollContainer || !this.wrapper) return;
    if (this.wrapper.clientHeight === 0 || this.wrapper.clientWidth === 0) {
      this.observeHiddenWrapper();
      return;
    }
    const failed = this.failedRenderPosition;
    if (failed && failed.top === this.scrollContainer.scrollTop && failed.left === this.scrollContainer.scrollLeft) return;
    const resizeScroll = this.externalResizeScroll();
    if (!this.largeScroll || this.largeScroll.geometry.viewportHeight === Math.max(0, this.scrollContainer.clientHeight - this.getHeaderHeight()) ||
        resizeScroll !== undefined) {
      this.retainedScrollTop = resizeScroll ?? this.verticalOffset();
      this.retainedPhysicalScrollTop = this.scrollContainer.scrollTop;
    }
    this.retainedScrollLeft = this.scrollContainer.scrollLeft;
    if (this.retainedScrollTop !== this.renderedScrollTop) this.cancelOverscanRestore();
    if (this.pendingBody && this.retainedScrollTop !== this.renderedScrollTop &&
        (this.storeTargetPhysicalTop === undefined || this.storeTargetPhysicalTop !== this.scrollContainer.scrollTop)) {
      // Native input supersedes an older pending target. Read its live DOM
      // position when rendering; another rAF callback may move it again.
      this.pendingRenderScrollTop = undefined;
    }
    if (this.scrollFrame !== null || (!this.hasPendingRender() && this.verticalOffset() === this.renderedScrollTop &&
        this.retainedScrollTop === this.callbackScrollTop && this.retainedScrollLeft === this.callbackScrollLeft)) return;
    this.scrollFrame = requestAnimationFrame(() => {
      this.scrollFrame = null;
      if (!this.eventsEnabled || !this.canNavigate()) return;
      if (this.hasPendingRender() || this.verticalOffset() !== this.renderedScrollTop ||
          (this.columnVirtualScroll && this.scrollContainer!.scrollLeft !== this.callbackScrollLeft)) {
        this.renderingScroll = true;
        try { this.renderBody(false); } finally { this.renderingScroll = false; }
      }
      this.notifyScrollPosition();
    });
  };
  private scrollContainer: HTMLElement | null = null;
  private topSpacer: HTMLElement | null = null;
  private bottomSpacer: HTMLElement | null = null;
  private content: HTMLElement | null = null;
  private head: HTMLElement | null = null;
  private body: HTMLElement | null = null;
  private noDataCell: HTMLElement | null = null;
  private resizeGuide: HTMLElement | null = null;
  private readonly columnDraggable: boolean;
  private readonly columnVirtualScroll: boolean;
  private readonly allowScrollChaining: boolean;
  private wheelContainmentFallback = false;
  private renderedBodyColumns: number[] = [];
  private readonly filterSeparator: string;
  private readonly toastDurationMs: number;
  private dragRange: {start: number; count: number} | null = null;
  private selectedCells = new RowBandSelectionModel();
  private allSelected = false;
  private renderedSelectedCells = new Set<string>();
  private renderedAllSelected = false;
  private activeDescendantCell: HTMLElement | null = null;
  private renderedActiveCell: {row: number; col: number} | null = null;
  private renderedCellRows = new Map<number, Array<HTMLElement | undefined>>();
  private readonly renderedCellSelections = new Map<number, boolean[]>();
  private columnLayoutCache: {offsets: number[]; total: number} | null = null;
  private selectionAnchor: {row: number; col: number} | null = null;
  private activeCell: {row: number; col: number} | null = null;
  private selectingCells = false;
  private selectionClickPending = false;
  private selectionClickTimer: ReturnType<typeof setTimeout> | null = null;
  private selectionDragBase: ReturnType<RowBandSelectionModel["getOrder"]> | null = null;
  private pendingSelectionCells: Set<string> | null = null;
  private eventCell(event: Event, container: HTMLElement | null, className: string): HTMLElement | null {
    if (!container || this.destroyed) return null;
    // SVG icons and other non-HTML child nodes still belong to an HTML cell.
    let element = event.target instanceof HTMLElement ? event.target :
      event.target instanceof Node ? event.target.parentElement : null;
    if (!element || !container.contains(element)) return null;
    while (element && element !== container) {
      if (element instanceof HTMLElement && element.classList.contains(className)) return element;
      element = element.parentElement;
    }
    return null;
  }

  private readonly onBodyPointerDown = (event: PointerEvent): void => {
    if (!this.eventsEnabled || event.button !== 0) return;
    const cell = this.eventCell(event, this.body, "hgx__cell");
    if (!cell) return;
    const row = Number(cell.parentElement?.dataset.rowIndex), col = Number(cell.dataset.columnIndex);
    if (!this.isValidSelectionCell(row, col)) return;
    this.selectionClickPending = false;
    if (this.selectionClickTimer !== null) clearTimeout(this.selectionClickTimer);
    this.selectionClickTimer = null;
    this.selectionDragBase = (event.ctrlKey || event.metaKey) && !event.shiftKey
      ? this.allSelected ? [[{r0: 0, r1: this.dataStore.getRowCount() - 1,
        cols: [...this.selectedColumnIndexes()].map(index => [index, index] as [number, number])}]] : this.selectedCells.getOrder() : null;
    this.gridRoot?.focus({preventScroll: true});
    this.pendingSelection = {row, col, x: event.clientX, y: event.clientY, event, scrollTop: this.verticalOffset()};
    this.selectingCells = false;
    document.addEventListener("pointermove", this.onSelectionPointerMove);
    document.addEventListener("pointerup", this.onSelectionPointerUp, true);
    document.addEventListener("pointercancel", this.onSelectionPointerUp, true);
  };

  private readonly onBodyPointerOver = (event: PointerEvent): void => {
    const pending = this.pendingSelection;
    if (!this.eventsEnabled || !pending || event.pointerId !== pending.event.pointerId) return;
    // WebKit may report no buttons when a scroll moves a new cell under the held pointer.
    if (event.buttons !== 1 && (event.buttons !== 0 || (!this.selectingCells && pending.scrollTop === this.verticalOffset()))) return;
    const cell = this.eventCell(event, this.body, "hgx__cell");
    if (!cell || (event.relatedTarget instanceof Node && cell.contains(event.relatedTarget))) return;
    if (!this.selectingCells) {
      if (pending.row === Number(cell.parentElement?.dataset.rowIndex) && pending.col === Number(cell.dataset.columnIndex)) return;
      this.selectingCells = true;
      this.selectionClickPending = true;
      this.handleCellSelection(pending.row, pending.col, pending.event as unknown as MouseEvent, pending.scrollTop === this.verticalOffset());
      if (this.selectionDragBase) this.selectionAnchor = {row: pending.row, col: pending.col};
    }
    if (this.destroyed || !this.eventsEnabled || !this.selectingCells || !this.selectionAnchor) return;
    this.selectCellArea(this.selectionAnchor.row, Number(cell.parentElement?.dataset.rowIndex), this.selectionAnchor.col,
      Number(cell.dataset.columnIndex), event, this.pendingSelection?.scrollTop === this.verticalOffset(), !!this.selectionDragBase);
  };

  private handleBodyClick(event: MouseEvent, type: "cellClick" | "cellDblClick"): void {
    if (!this.eventsEnabled) return;
    const cell = this.eventCell(event, this.body, "hgx__cell");
    if (!cell) return;
    const row = Number(cell.parentElement?.dataset.rowIndex), col = Number(cell.dataset.columnIndex);
    this.flush();
    if (this.destroyed || !this.eventsEnabled) return;
    if (!this.isVisibleColumn(col) || row < 0 || row >= this.dataStore.getRowCount() || !this.findRenderedCell(row, col)) return;
    if (type === "cellClick") {
      this.gridRoot?.focus({preventScroll: true});
      const selectedByDrag = this.selectionClickPending && event.isTrusted && event.detail > 0;
      this.selectionClickPending = false;
      if (!selectedByDrag) this.handleCellSelection(row, col, event);
    }
    this.flush();
    if (this.destroyed || !this.eventsEnabled || !this.isVisibleColumn(col) || row >= this.dataStore.getRowCount()) return;
    const column = this.columnModels[col].column;
    const element = this.findRenderedCell(row, col);
    if (!element) return;
    const bind = fieldBind(column);
    const evaluationEpoch = this.cellEvaluationEpoch;
    let value: unknown;
    try { value = this.resolveCellValue(column, row, col); }
    catch (error) { if (!this.destroyed) this.emitError(error, "bind"); return; }
    if (this.destroyed || !this.eventsEnabled || evaluationEpoch !== this.cellEvaluationEpoch) return;
    const editEpoch = this.editEpoch;
    this.emitEvent(type, {row, col, value, bind, element, originalEvent: event});
    if (this.destroyed || editEpoch !== this.editEpoch) return;
    if (type === "cellDblClick") {
      const config = this.resolveCellEdit(row, col);
      if (!this.destroyed && editEpoch === this.editEpoch && config && config.type !== "checkbox") this.startCellEdit(row, col, undefined, config);
    }
    else if (bind && event.target instanceof HTMLElement && event.target.tagName === "INPUT" && (event.target as HTMLInputElement).type === "checkbox") {
      if (this.resolveCellEdit(row, col)?.type === "checkbox") this.startEdit(row, col);
      (event.target as HTMLInputElement).checked = this.resolveCellEdit(row, col)?.type === "checkbox"
        ? checkboxChecked(this.dataStore.getValue(row, bind)) : Boolean(this.dataStore.getValue(row, bind));
    }
  }

  private readonly onBodyClick = (event: MouseEvent): void => this.handleBodyClick(event, "cellClick");
  private readonly onBodyDoubleClick = (event: MouseEvent): void => this.handleBodyClick(event, "cellDblClick");

  private handleHeaderClick(event: MouseEvent, type: "headerClick" | "headerDblClick"): void {
    if (this.isHeaderCheckboxEvent(event)) return;
    this.flush();
    if (!this.eventsEnabled) return;
    const cell = this.eventCell(event, this.head, "hgx__header-cell");
    if (!cell) return;
    const col = Number(cell.dataset.columnStart), row = Number(cell.dataset.headerRowIndex);
    const text = cell.dataset.headerText ?? "";
    this.emitEvent(type, {row, col, value: text, bind: fieldBind(this.columnModels[col]?.column), text, element: cell, originalEvent: event});
  }

  private readonly onHeaderClick = (event: MouseEvent): void => this.handleHeaderClick(event, "headerClick");
  private readonly onHeaderDoubleClick = (event: MouseEvent): void => this.handleHeaderClick(event, "headerDblClick");
  private suppressedHeaderDrag: {cell: HTMLElement; draggable: boolean} | null = null;
  private headerCheckboxPointer: number | null = null;

  private isHeaderCheckboxEvent(event: Event): boolean {
    const target = event.target;
    return target instanceof HTMLElement && target.tagName === "INPUT" && (target as HTMLInputElement).type === "checkbox" &&
      this.eventCell(event, this.head, "hgx__header-text") !== null;
  }

  private restoreHeaderHandleDrag(): void {
    if (!this.suppressedHeaderDrag) return;
    const {cell, draggable} = this.suppressedHeaderDrag;
    cell.draggable = draggable;
    this.suppressedHeaderDrag = null;
  }

  private readonly endHeaderCheckboxPointer = (event?: PointerEvent): void => {
    if (this.headerCheckboxPointer === null || (event && event.pointerId !== this.headerCheckboxPointer)) return;
    this.headerCheckboxPointer = null;
    document.removeEventListener("pointerup", this.endHeaderCheckboxPointer, true);
    document.removeEventListener("pointercancel", this.endHeaderCheckboxPointer, true);
    this.restoreHeaderHandleDrag();
  };

  private updateHeaderHandleDrag(event: Event): void {
    if (this.headerCheckboxPointer !== null) return;
    const control = this.isHeaderCheckboxEvent(event) || this.eventCell(event, this.head, "hgx__column-resizer") ||
      this.eventCell(event, this.head, "hgx__column-reopen");
    const cell = control ? this.eventCell(event, this.head, "hgx__header-cell") : null;
    if (cell === this.suppressedHeaderDrag?.cell) return;
    this.restoreHeaderHandleDrag();
    if (!cell || !this.eventsEnabled || this.destroyed) return;
    this.suppressedHeaderDrag = {cell, draggable: cell.draggable};
    cell.draggable = false;
  }

  private readonly onHeaderPointerOver = (event: PointerEvent): void => this.updateHeaderHandleDrag(event);
  private readonly onHeaderPointerOut = (event: PointerEvent): void => {
    this.updateHeaderHandleDrag({target: event.relatedTarget} as Event);
  };

  private readonly onHeaderDragStart = (event: DragEvent): void => {
    const cell = this.eventCell(event, this.head, "hgx__header-cell");
    const handle = this.eventCell(event, this.head, "hgx__column-resizer") ??
      this.eventCell(event, this.head, "hgx__column-reopen");
    if (handle || this.activeResize || this.headerCheckboxPointer !== null || this.isHeaderCheckboxEvent(event)) {
      event.preventDefault();
      return;
    }
    if (!cell || !this.columnDraggable || !cell.draggable) return;
    if (!this.eventsEnabled || this.destroyed) { event.preventDefault(); return; }
    this.clearDragIndicator();
    const start = Number(cell.dataset.columnStart), end = Number(cell.dataset.columnEnd) + 1;
    this.dragRange = {start, count: end - start};
    event.dataTransfer?.setData("text/plain", "hgx-column");
    cell.classList.add("hgx__header-cell--dragging");
  };
  private readonly onHeaderDragEnd = (): void => this.cancelHeaderDrag();
  private readonly onHeaderDragOver = (event: DragEvent): void => {
    if (!this.eventsEnabled || this.destroyed || !this.dragRange) return;
    const cell = this.eventCell(event, this.head, "hgx__header-cell");
    if (!cell) return;
    const insertion = this.getColumnDropInsertion(this.dragRange, Number(cell.dataset.columnStart),
      Number(cell.dataset.columnEnd) + 1, event.clientX, cell.getBoundingClientRect());
    if (!insertion) { this.clearDragIndicator(); return; }
    event.preventDefault();
    this.showDragIndicator(insertion.boundary, Number(cell.dataset.headerRowIndex));
  };
  private readonly onHeaderDragLeave = (event: DragEvent): void => {
    const cell = this.eventCell(event, this.head, "hgx__header-cell");
    if (!cell || (event.relatedTarget instanceof Node && cell.contains(event.relatedTarget))) return;
    this.clearDragIndicator();
  };
  private readonly onHeaderDrop = (event: DragEvent): void => {
    if (!this.eventsEnabled || this.destroyed) return;
    const cell = this.eventCell(event, this.head, "hgx__header-cell");
    if (!cell) return;
    const range = this.dragRange;
    const insertion = range ? this.getColumnDropInsertion(range, Number(cell.dataset.columnStart),
      Number(cell.dataset.columnEnd) + 1, event.clientX, cell.getBoundingClientRect()) : null;
    this.clearDragIndicator();
    this.dragRange = null;
    if (!range || !insertion) return;
    event.preventDefault();
    this.moveColumnRange(range, insertion.boundary);
  };
  private readonly onHeaderResizeStart = (event: PointerEvent): void => {
    if (!this.eventsEnabled || this.destroyed || event.button !== 0) return;
    if (this.columnDraggable && this.isHeaderCheckboxEvent(event)) {
      this.endHeaderCheckboxPointer();
      this.updateHeaderHandleDrag(event);
      this.headerCheckboxPointer = event.pointerId;
      document.addEventListener("pointerup", this.endHeaderCheckboxPointer, true);
      document.addEventListener("pointercancel", this.endHeaderCheckboxPointer, true);
      return;
    }
    const handle = this.eventCell(event, this.head, "hgx__column-resizer") ??
      this.eventCell(event, this.head, "hgx__column-reopen");
    const cell = handle && this.eventCell(event, this.head, "hgx__header-cell");
    if (!handle || !cell) return;
    this.updateHeaderHandleDrag(event);
    const columnIndex = Number(handle.dataset.resizeColumnIndex);
    const model = this.columnModels[columnIndex];
    if (!model) return;
    event.preventDefault();
    const reopen = handle.classList.contains("hgx__column-reopen");
    const rect = cell.getBoundingClientRect();
    const startWidth = this.columnWidth(model.column.width);
    this.activeResize = {columnIndex, startX: event.clientX, guideStartX: reopen ? rect.left : rect.right,
      startWidth, pendingWidth: reopen ? 0 : startWidth, reopen};
    this.updateResizeGuide(this.activeResize.guideStartX);
    if (this.resizeGuide) this.resizeGuide.style.display = "block";
    document.addEventListener("pointermove", this.onResizeMove);
    document.addEventListener("pointerup", this.onResizeEnd);
    document.addEventListener("pointercancel", this.onResizeEnd);
  };
  private readonly eventOriginalHandlers = new Map<(event: any) => unknown, (event: any) => unknown>();
  private readonly eventHandlers = new Map<string, Array<(event: Readonly<Record<string, unknown>>) => unknown>>();
  private eventsEnabled = true;
  private pendingSelection: {row: number; col: number; x: number; y: number; event: PointerEvent; scrollTop: number} | null = null;
  private readonly onSelectionPointerMove = (event: PointerEvent): void => {
    if (!this.eventsEnabled) return;
    const pending = this.pendingSelection;
    if (!pending || event.pointerId !== pending.event.pointerId || this.selectingCells) return;
    if (Math.hypot(event.clientX - pending.x, event.clientY - pending.y) < 4) return;
    this.selectingCells = true;
    this.selectionClickPending = true;
    this.handleCellSelection(pending.row, pending.col, pending.event as unknown as MouseEvent, pending.scrollTop === this.verticalOffset());
    if (this.selectionDragBase) this.selectionAnchor = {row: pending.row, col: pending.col};
    if (this.destroyed || !this.eventsEnabled || !this.selectingCells || !this.selectionAnchor) return;
    const cell = this.eventCell(event, this.body, "hgx__cell");
    if (cell && (pending.row !== Number(cell.parentElement?.dataset.rowIndex) || pending.col !== Number(cell.dataset.columnIndex))) {
      this.selectCellArea(this.selectionAnchor.row, Number(cell.parentElement?.dataset.rowIndex), this.selectionAnchor.col,
        Number(cell.dataset.columnIndex), event, pending.scrollTop === this.verticalOffset(), !!this.selectionDragBase);
    }
  };
  private readonly onGridKeyDown = (event: KeyboardEvent): void => {
    if (!this.eventsEnabled || this.editSession) return;
    const target = event.target;
    if (target instanceof HTMLElement) {
      let element: HTMLElement | null = target;
      while (element && element !== this.gridRoot) {
        if (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(element.tagName.toUpperCase()) || element.isContentEditable) return;
        element = element.parentElement;
      }
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
      event.preventDefault();
      this.selectAllCells(event);
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.keyCode === 229 || !this.activeCell) return;
      const {row, col} = this.activeCell;
      const epoch = this.editEpoch;
      if (this.isSelectableColumn(col) && this.resolveCellEdit(row, col) &&
          !this.destroyed && !this.editSession && this.editEpoch === epoch) {
        this.moveEditOnTab(row, col, event.shiftKey ? -1 : 1);
      }
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") {
      event.preventDefault();
      void this.copySelectedCells().catch(() => undefined);
      return;
    }
    // Selection mode never starts editing from text or IME composition.
    if (event.isComposing || event.keyCode === 229 || event.key === "Process") return;
    if (!this.activeCell) return;
    if (!event.ctrlKey && !event.metaKey && !event.altKey && ["Enter", "F2", " "].includes(event.key)) {
      const {row, col} = this.activeCell;
      const config = this.resolveCellEdit(row, col);
      const open = config && (config.type === "checkbox" ? event.key === " " : ["Enter", "F2"].includes(event.key));
      if (open) {
        if (this.startEdit(row, col)) event.preventDefault();
        return;
      }
    }
    const maxRow = Math.max(0, this.dataStore.getRowCount() - 1);
    const visible = this.columnModels.map((_, index) => this.isSelectableColumn(index) ? index : -1).filter(index => index >= 0);
    if (!visible.length) return;
    const currentVisible = Math.max(0, visible.indexOf(this.activeCell.col));
    let nextRow = this.activeCell.row, nextVisible = currentVisible;
    const moveToBoundary = event.ctrlKey || event.metaKey;
    if (event.key === "ArrowUp") nextRow = moveToBoundary ? 0 : nextRow - 1;
    else if (event.key === "ArrowDown") nextRow = moveToBoundary ? maxRow : nextRow + 1;
    else if (event.key === "ArrowLeft") nextVisible = moveToBoundary ? 0 : nextVisible - 1;
    else if (event.key === "ArrowRight") nextVisible = moveToBoundary ? visible.length - 1 : nextVisible + 1;
    else if (event.key === "Home") {
      nextVisible = 0;
      if (event.ctrlKey || event.metaKey) nextRow = 0;
    }
    else if (event.key === "End") {
      nextVisible = visible.length - 1;
      if (event.ctrlKey || event.metaKey) nextRow = maxRow;
    }
    else if (event.key === "PageUp") nextRow -= this.getKeyboardPageSize();
    else if (event.key === "PageDown") nextRow += this.getKeyboardPageSize();
    else return;
    event.preventDefault();
    nextRow = Math.min(maxRow, Math.max(0, nextRow));
    nextVisible = Math.min(visible.length - 1, Math.max(0, nextVisible));
    const nextCol = visible[nextVisible];
    if (event.key === "Home") this.setHorizontalScrollPosition(0);
    if (event.shiftKey && this.selectionAnchor) this.selectCellArea(this.selectionAnchor.row, nextRow, this.selectionAnchor.col, nextCol, event, true);
    else this.selectCellArea(nextRow, nextRow, nextCol, nextCol, event, true);
  };

  private getKeyboardPageSize(): number {
    const viewportHeight = Math.max(0, (this.wrapper?.clientHeight ?? 0) - this.getHeaderHeight());
    return Math.max(1, Math.floor(viewportHeight / this.heightOptions.rowHeight));
  }
  private readonly onSelectionPointerUp = (event?: PointerEvent): void => {
    if (event && event.pointerId !== this.pendingSelection?.event.pointerId) return;
    if (this.selectionClickTimer !== null) clearTimeout(this.selectionClickTimer);
    this.selectionClickTimer = null;
    if (!event || event.type === "pointercancel") this.selectionClickPending = false;
    else if (this.selectionClickPending) this.selectionClickTimer = setTimeout(() => {
      this.selectionClickTimer = null;
      this.selectionClickPending = false;
    }, 0);
    this.selectingCells = false;
    this.selectionDragBase = null;
    this.pendingSelection = null;
    if (typeof document.removeEventListener === "function") {
      document.removeEventListener("pointermove", this.onSelectionPointerMove);
      document.removeEventListener("pointerup", this.onSelectionPointerUp, true);
      document.removeEventListener("pointercancel", this.onSelectionPointerUp, true);
    }
  };
  private dragHeaders: {
    cell: HTMLElement; content: HTMLElement; row: number; rowEnd: number; start: number; end: number;
  }[] = [];
  private optionMenu: HTMLElement | null = null;
  private optionMenuMousePosition: {left: number; top: number} | null = null;
  private filterPopup: HTMLElement | null = null;
  private filterPopupList: HTMLElement | null = null;
  private cancelFilterPopupResize: (() => void) | null = null;
  private dimmedOverlay: HTMLElement | null = null;
  private toastPosition: HGridXToastPosition = "top-center";
  private toastElement: HTMLElement | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private toastHandler: HGridXToastHandler | null = null;
  private lang = "en";
  private readonly messages = createMessageCatalog();
  private readonly messageBindings = new WeakMap<HTMLElement, Array<() => void>>();
  private readonly messageListeners = new Set<() => void>();
  private toastMessageKey: string | undefined;
  private optionColumnIndex: number | null = null;
  private headerOptionOpened = true;
  private appliedHeaderFilterSignature: string | null = "[]";
  private appliedFilterDescriptions = new Map<number, () => string>();
  private applyingHeaderFilter = false;
  private filterPopupVersion = 0;
  private filterPopupWrapperSize: [number, number] | null = null;
  private readonly closeOptionMenu = (event?: Event): void => {
    if (event && !this.eventsEnabled) return;
    const target = event?.target as Node | null;
    if (event?.type === "click" && target &&
        (this.optionMenu?.contains(target) || this.filterPopup?.contains(target))) return;

    if (this.optionMenu && this.optionMenu.style.display !== "none") {
      this.optionMenu.style.display = "none";
      this.optionColumnIndex = null;
    }
    this.closeFilterPopup();
  };
  private readonly onOptionKeyDown = (event: KeyboardEvent): void => {
    if (!this.eventsEnabled) return;
    if (event.key === "Escape") this.closeOptionMenu();
  };
  private unsubscribe: (() => void) | null = null;
  private unsubscribeAppend: (() => void) | null = null;
  private viewportSignature: string | undefined;
  private destroyed = false;
  private activeResize: {columnIndex: number; startX: number; guideStartX: number; startWidth: number; pendingWidth: number; reopen: boolean} | null = null;
  private columnResizeCallbackFrame: number | null = null;
  private readonly pendingColumnResizes = new Map<number, number>();
  private readonly onResizeMove = (event: PointerEvent): void => {
    const active = this.activeResize;
    if (!active || this.destroyed || !this.eventsEnabled) return;
    const scale = this.layoutScale(this.gridRoot).x;
    let deltaX = (event.clientX - active.startX) / scale;
    if (active.reopen) deltaX = Math.max(0, deltaX);
    else deltaX = Math.max(-active.startWidth, deltaX);
    active.pendingWidth = active.reopen ? deltaX : active.startWidth + deltaX;
    this.updateResizeGuide(active.guideStartX + deltaX * scale);
  };
  private readonly onResizeEnd = (event?: PointerEvent): void => {
    const active = this.activeResize;
    if (!active) return;
    this.activeResize = null;
    if (this.resizeGuide) this.resizeGuide.style.display = "none";
    document.removeEventListener("pointermove", this.onResizeMove);
    document.removeEventListener("pointerup", this.onResizeEnd);
    document.removeEventListener("pointercancel", this.onResizeEnd);
    if (event?.type !== "pointerup" || this.destroyed || !this.eventsEnabled) return;
    this.setColumnWidth(active.columnIndex, active.pendingWidth);
  };

  private readonly storeReader: HGridXStoreReader<T>;
  private readonly initialOptions: HGridXInitialOptions;

  /**
   * Creates a Grid from column definitions and an external Store. Rendering begins on mount.
   * @example const grid = new HGridX([{bind: "name"}], store);
   */
  constructor(
    columns: readonly HGridXColumn<T>[],
    private readonly dataStore: HGridXStore<T>,
    options: HGridXOptions = {}
  ) {
    validateGridOptions(options);
    if (!(dataStore instanceof HGridXStore)) {
      throw new TypeError("HGridX requires an HGridXStore instance.");
    }
    this.initialOptions = snapshotGridOptions(options);
    this.storeReader = dataStore.createDisplayReader();
    const theme = resolveGridTheme(options.theme);
    this.themeOptions = theme.options;
    this.themeVariables = theme.theme.variables;
    for (const [name, factory] of Object.entries(options.editors ?? {})) validateEditor(name, factory);
    this.editors = {...options.editors};
    this.heightOptions = normalizeGridHeightOptions(options);
    this.initialColumnModels = columns.map((column, id) => {
      validateComboOptions(column.comboOptions);
      return {id, initial: cloneColumn(column), column: cloneColumn(column), filter: {}};
    });
    this.columnModels = [...this.initialColumnModels];
    this.setNoDataMessage(options.noDataMessage);
    for (const [language, messages] of Object.entries(options.messages ?? {})) this.setLocaleMessages(language, messages);
    this.setLanguage(options.language);
    this.defaultCellWidth = Number.isFinite(options.defaultCellWidth) && options.defaultCellWidth! >= 0
      ? options.defaultCellWidth!
      : 80;
    this.showFixedHeaderIndicator = options.showFixedHeaderIndicator ?? true;
    this.columnDraggable = options.columnDraggable ?? false;
    this.columnVirtualScroll = options.columnVirtualScroll ?? false;
    this.allowScrollChaining = options.allowScrollChaining === true;
    this.filterSeparator = options.filterSeparator || ";";
    this.setToastPosition(options.toastPosition ?? this.toastPosition);
    this.toastDurationMs = Number.isFinite(options.toastDurationMs) && options.toastDurationMs! >= 0 ? options.toastDurationMs! : 2500;
    this.selectionBackgroundColor = options.selectionBackgroundColor ?? "var(--hgx-selection-background-color, var(--hgx-theme-selection-background-color, #2563eb))";
    this.selectionTextColor = options.selectionTextColor ?? "var(--hgx-selection-text-color, var(--hgx-theme-selection-text-color, #ffffff))";
  }

  /** Returns the same frozen snapshot of the supplied constructor options, even after destroy. Defaults and later setters do not change it. */
  getInitialOptions(): HGridXInitialOptions { return this.initialOptions; }

  /** Returns normalized theme options, including before mount. CSS overrides are excluded. Returns an empty snapshot after destroy. */
  getTheme(): Readonly<HGridXThemeOptions> {
    return Object.freeze(this.destroyed ? {} : {...this.themeOptions});
  }

  /** Replaces the entire theme; omitted fields are cleared. undefined resets generated values. Public CSS overrides take precedence. */
  setTheme(options?: HGridXThemeOptions): void {
    if (this.destroyed) return;
    const resolved = resolveGridTheme(options);
    const next = resolved.theme.variables;
    const scope = (this.wrapper && themeScopes.get(this.wrapper)) ?? this.gridRoot;
    if (scope) {
      for (const key of Object.keys(this.themeVariables)) {
        if (!(key in next)) scope.style.removeProperty(key);
      }
      for (const [key, value] of Object.entries(next)) scope.style.setProperty(key, value);
    }
    this.themeVariables = next;
    this.themeOptions = resolved.options;
  }

  /** Returns the total column count, including hidden columns. */
  getColumnCount(): number { return this.columnModels.length; }

  /** Registers a global editor by name. An instance can override it with the editors option. */
  static registerEditor = registerEditor;
  /** Removes the named editor from the global registry. */
  static unregisterEditor = unregisterEditor;
  private readonly editors: Record<string, HGridXEditorFactory<any>>;
  private editSession: EditSession<T> | null = null;
  private editEpoch = 0;
  private startingEdit = false;
  private suspendingEditing = false;
  private committingEdit = false;
  private positioningEdit = false;
  private editRestoreFocus = true;
  private blockedEditPointer = false;
  private readonly unknownEditors = new Set<string>();

  /** Returns whether an edit session is active. */
  isEditing(): boolean { return this.editSession !== null; }
  /** Returns the display coordinates and bind of the edited cell, or null if no edit is active. */
  getEditingCell(): {row: number; col: number; bind: string} | null {
    const s = this.editSession;
    return s ? {row: s.row, col: s.col, bind: s.bind} : null;
  }
  private resolveCellEdit(row: number, col: number): ResolvedEditType<T> | null {
    const column = this.columnModels[col]?.column;
    const bind = fieldBind(column);
    if (!bind || !column?.editType) return null;
    try {
      const config = resolveEditType(typeof column.editType === "function"
        ? column.editType({store: this.storeReader, row, col, bind}) : column.editType);
      if (!config) return null;
      if (config.type !== "checkbox" && !config.editor && !Object.hasOwn(this.editors, config.type) && !registeredEditor(config.type) && !Object.hasOwn(defaultEditors, config.type)) {
        if (config.type === "combo") return column.comboOptions?.length ? config : null;
        if (!this.unknownEditors.has(config.type)) {
          this.unknownEditors.add(config.type);
          this.emitError(new Error(`Unknown editor: ${config.type}`), "editType");
        }
        return null;
      }
      return config;
    } catch (error) { this.emitError(error, "editType"); return null; }
  }
  private sameEditConfig(a: ResolvedEditType<T>, b: ResolvedEditType<T> | null): boolean {
    return !!b && a.type === b.type && a.editor === b.editor && Object.keys(a.options).length === Object.keys(b.options).length &&
      Object.keys(a.options).every(key => {
        if (!Object.hasOwn(b.options, key)) return false;
        const left = a.options[key], right = b.options[key];
        return left === right || left instanceof RegExp && right instanceof RegExp && left.source === right.source && left.flags === right.flags;
      });
  }
  /** Starts editing at display row/column indexes. Returns false when unavailable or vetoed. initialInput explicitly replaces the initial input. */
  startEdit(row: number, col: number, initialInput?: string): boolean {
    return this.startCellEdit(row, col, initialInput);
  }
  private startCellEdit(row: number, col: number, initialInput?: string, resolvedConfig?: ResolvedEditType<T>): boolean {
    if (this.destroyed || !this.eventsEnabled || !this.content || this.startingEdit || this.committingEdit || this.suspendingEditing ||
        !Number.isInteger(row) || row < 0 || row >= this.dataStore.getRowCount() || !this.isVisibleColumn(col)) return false;
    if (this.editSession?.row === row && this.editSession.col === col) return true;
    if (this.editSession && !this.commitEdit()) return false;
    if (this.editSession || this.destroyed) return false;
    this.startingEdit = true;
    const epoch = this.editEpoch;
    const valid = () => !this.destroyed && this.eventsEnabled && epoch === this.editEpoch;
    try {
      const config = resolvedConfig ?? this.resolveCellEdit(row, col), column = this.columnModels[col]?.column;
      const bind = fieldBind(column);
      if (!config || !column || !bind || !valid()) return false;
      let value = this.dataStore.getValue(row, bind);
      if (!valid()) return false;
      const snapshot = this.eventSnapshot("beforeEditStart", {row, col, bind, value});
      for (const handler of [...(this.eventHandlers.get("beforeEditStart") ?? [])]) {
        try { if (handler(snapshot) === false) return false; }
        catch (error) { this.emitError(error, "beforeEditStart"); return false; }
        if (!valid()) return false;
      }
      value = this.dataStore.getValue(row, bind);
      if (!valid()) return false;
      this.ensureCellVisible(row, col);
      if (!valid()) return false;
      const s: EditSession<T> = {row, col, bind, value, config, editor: null, overlay: null,
        modelId: this.columnModels[col].id, columns: this.columnModels.map(model => model.column), started: false, writing: false, committedWrite: false};
      this.editSession = s;
      if (config.type !== "checkbox") {
        const factory = config.editor ?? (Object.hasOwn(this.editors, config.type) ? this.editors[config.type] : undefined) ?? registeredEditor(config.type) ?? defaultEditors[config.type];
        const rowData = Object.freeze({...this.dataStore.getRowData(row)!});
        if (this.editSession !== s || !valid()) return false;
        const align = this.resolveCellAlign(column, row, col);
        if (this.editSession !== s || !valid()) return false;
        const editor = factory ? factory({row, col, bind, type: config.type, options: config.options, value,
          rowData, store: this.dataStore, initialInput, align,
          commit: () => this.editSession === s && this.commitEdit(), cancel: () => { if (this.editSession === s) this.cancelEdit(); },
          showMessage: key => { if (this.editSession === s) this.emitToast(key); }})
          : config.type === "combo" ? createComboEditor(column.comboOptions, value) : null;
        if (this.editSession !== s || !valid()) {
          try { editor?.destroy?.(); } catch (error) { this.emitError(error, "editor"); }
          return false;
        }
        if (!editor) { this.editSession = null; return false; }
        s.editor = editor;
        if (!(editor.element instanceof HTMLElement) || typeof editor.getValue !== "function") throw new TypeError("Invalid cell editor");
        if (!editor.element.hasAttribute("aria-label")) editor.element.setAttribute("aria-label", typeof column.text === "string" ? column.text : bind);
        const overlay = document.createElement("div"); overlay.className = "hgx__editor";
        overlay.style.textAlign = align;
        overlay.append(editor.element); s.overlay = overlay; this.content!.append(overlay);
        this.gridRoot?.classList.add("hgx--editing");
        document.addEventListener("pointerdown", this.onEditOutside, true);
        document.addEventListener("mousedown", this.onEditBlockedMouse, true);
        document.addEventListener("click", this.onEditBlockedMouse, true);
        document.addEventListener("keydown", this.onEditorKeyDown);
        this.positionEditor();
        if (this.editSession !== s) return false;
      }
      s.started = true;
      this.emitEvent("editStart", {row, col, bind, value});
      if (this.editSession !== s || !valid()) return false;
      if (config.type === "checkbox") return this.commitCheckbox(s);
      if (s.editor?.focus) s.editor.focus();
      else s.editor?.element.focus({preventScroll: true});
      return this.editSession === s;
    } catch (error) {
      this.emitError(error, "editor"); this.cancelEdit(); return false;
    } finally { this.startingEdit = false; }
  }
  private commitCheckbox(s: EditSession<T>): boolean {
    return this.writeEdit(s, toggleCheckboxValue(s.value));
  }
  /** True for a successful commit or unchanged value; false for rejection, interruption or no editor. */
  commitEdit(): boolean {
    const s = this.editSession;
    if (!s || this.destroyed || this.committingEdit || this.startingEdit || !s.editor) return false;
    this.committingEdit = true;
    try {
      let verdict: boolean | string | undefined, value: unknown;
      try { verdict = s.editor.validate?.(); }
      catch (error) { this.emitError(error, "editor"); return this.rejectEdit(s, "invalid"); }
      if (this.editSession !== s) return false;
      if (verdict === false || typeof verdict === "string") {
        if (typeof verdict === "string") this.emitToast(verdict);
        return this.rejectEdit(s, "invalid");
      }
      try { value = s.editor.getValue(); }
      catch (error) { this.emitError(error, "editor"); return this.rejectEdit(s, "invalid"); }
      if (this.editSession !== s) return false;
      if (!equalEditValues(value, s.value)) {
        const message = editRuleMessage(s.config.type, value, s.config.options);
        if (message) { this.emitToast(message); return this.rejectEdit(s, "invalid"); }
        if (s.config.type === "number") value = numberEditValue(value);
      }
      return this.writeEdit(s, value);
    } catch (error) {
      this.emitError(error, "editor");
      return this.rejectEdit(s, "invalid");
    } finally { this.committingEdit = false; }
  }
  private writeEdit(s: EditSession<T>, value: unknown): boolean {
    if (this.editSession !== s || this.destroyed) return false;
    const oldValue = this.dataStore.getValue(s.row, s.bind);
    if (this.editSession !== s) return false;
    const equal = s.config.type === "combo" ? equalComboValues : equalEditValues;
    if (equal(value, oldValue)) { this.endEdit(s, "commit", false, oldValue, oldValue); return true; }
    let expected: unknown;
    try { expected = storedEditValue(value, this.dataStore.getColumnDataType(s.bind)); }
    catch (error) { this.emitError(error, "setValue"); return this.rejectEdit(s, "rejected"); }
    if (this.editSession !== s || this.destroyed) return false;
    if (equal(expected, oldValue)) { this.endEdit(s, "commit", false, oldValue, oldValue); return true; }
    s.writing = true;
    let accepted: boolean | null = false;
    try { accepted = this.dataStore.setValue(s.row, s.bind, expected); }
    catch (error) { this.emitError(error, "setValue"); }
    finally { s.writing = false; }
    if (this.editSession !== s || this.destroyed) return false;
    const actual = this.dataStore.getValue(s.row, s.bind);
    if (this.editSession !== s) return false;
    if (accepted === true || s.committedWrite || !equal(oldValue, actual) || equal(expected, actual)) {
      this.invalidate("values", false); this.flush();
      if (this.editSession !== s) return false;
      this.endEdit(s, "commit", !equal(oldValue, actual), oldValue, actual); return true;
    }
    return this.rejectEdit(s, "rejected");
  }
  private rejectEdit(s: EditSession<T>, reason: "invalid" | "rejected"): false {
    if (this.editSession !== s) return false;
    this.emitEvent("editReject", {row: s.row, col: s.col, bind: s.bind, reason});
    if (this.editSession === s && s.config.type === "checkbox") this.endEdit(s, "cancel", false, s.value, s.value);
    if (this.editSession === s && s.editor) {
      try { if (s.editor.focus) s.editor.focus(); else s.editor.element.focus({preventScroll: true}); }
      catch (error) { this.emitError(error, "editor"); }
    }
    return false;
  }
  /** Cancels without writing to Store; preserves external focus. */
  cancelEdit(): void {
    this.editEpoch++;
    const s = this.editSession;
    if (s) this.endEdit(s, "cancel", false, s.value, s.value);
  }
  private endEdit(s: EditSession<T>, reason: "commit" | "cancel", changed: boolean, oldValue: unknown, newValue: unknown): void {
    if (this.editSession !== s) return;
    this.editSession = null;
    this.editEpoch++;
    let focusInside = !!s.overlay?.contains(document.activeElement);
    if (!this.destroyed && this.editRestoreFocus && document.activeElement && s.editor?.containsTarget) {
      try { focusInside ||= s.editor.containsTarget(document.activeElement); } catch (error) { this.emitError(error, "editor"); }
    }
    if (!this.destroyed && this.editRestoreFocus && (focusInside || s.config.type === "checkbox")) {
      this.gridRoot?.focus({preventScroll: true});
    }
    document.removeEventListener("pointerdown", this.onEditOutside, true);
    document.removeEventListener("mousedown", this.onEditBlockedMouse, true);
    document.removeEventListener("click", this.onEditBlockedMouse, true);
    document.removeEventListener("keydown", this.onEditorKeyDown);
    this.blockedEditPointer = false;
    this.gridRoot?.classList.remove("hgx--editing");
    for (const part of ["x", "y", "width", "height"]) this.gridRoot?.style.removeProperty(`--hgx-edit-dim-${part}`);
    try { s.editor?.destroy?.(); } catch (error) { if (!this.destroyed) this.emitError(error, "editor"); }
    s.overlay?.remove();
    if (s.started && !this.destroyed) this.emitEvent("editEnd", {row: s.row, col: s.col, bind: s.bind, reason, changed, oldValue, newValue});
  }
  private readonly onEditorKeyDown = (event: KeyboardEvent): void => {
    const session = this.editSession, target = event.target;
    if (!session || !(target instanceof Node) || event.isComposing || event.keyCode === 229) return;
    // The key that opens an editor still bubbles from the Grid to document.
    // Only keys originating inside this session may commit or cancel it.
    try {
      if (!session.overlay?.contains(target) && !session.editor?.containsTarget?.(target)) return;
    } catch (error) { this.emitError(error, "editor"); return; }
    if (this.editSession !== session) return;
    if (event.key === "Tab") {
      event.preventDefault();
      const epoch = this.editEpoch + 1;
      if (this.commitEdit() && !this.destroyed && this.editEpoch === epoch && !this.editSession) {
        this.moveEditOnTab(session.row, session.col, event.shiftKey ? -1 : 1);
      }
      return;
    }
    if (event.key === "Enter" || event.key === "Escape") {
      event.preventDefault();
      if (event.key === "Enter") this.commitEdit(); else this.cancelEdit();
    }
  };
  private moveEditOnTab(startRow: number, startCol: number, direction: -1 | 1): void {
    const epoch = this.editEpoch;
    const columnCount = this.columnModels.length;
    const cellCount = this.dataStore.getRowCount() * columnCount;
    const start = startRow * columnCount + startCol;
    for (let index = start + direction; index >= 0 && index < cellCount; index += direction) {
      const row = Math.floor(index / columnCount), col = index % columnCount;
      if (!this.isSelectableColumn(col)) continue;
      const config = this.resolveCellEdit(row, col);
      if (this.destroyed || this.editEpoch !== epoch || this.editSession) return;
      // Checkbox editing toggles immediately. Traversal must never toggle a value.
      if (!config || config.type === "checkbox") continue;
      if (this.startCellEdit(row, col, undefined, config)) this.selectCell(row, col);
      return;
    }
  }
  private readonly onEditBlockedMouse = (event: Event): void => {
    if (this.blockedEditPointer) { event.preventDefault(); event.stopImmediatePropagation(); if (event.type === "click") this.blockedEditPointer = false; }
  };
  private readonly onEditOutside = (event: PointerEvent): void => {
    this.blockedEditPointer = false;
    const s = this.editSession, target = event.target;
    if (!s || !(target instanceof Node) || s.overlay?.contains(target)) return;
    if (target === this.scrollContainer) {
      const viewport = this.scrollContainer, rect = viewport.getBoundingClientRect();
      // Client bounds exclude native scrollbar gutters (including left-side bars).
      const scale = this.layoutScale(viewport);
      const x = (event.clientX - rect.left) / scale.x;
      const y = (event.clientY - rect.top) / scale.y;
      if (x < viewport.clientLeft || x >= viewport.clientLeft + viewport.clientWidth ||
          y < viewport.clientTop || y >= viewport.clientTop + viewport.clientHeight) return;
    }
    try { if (s.editor?.containsTarget?.(target)) return; }
    catch (error) {
      this.emitError(error, "editor"); this.blockedEditPointer = true; event.preventDefault(); event.stopImmediatePropagation(); return;
    }
    if (this.editSession !== s) return;
    this.editRestoreFocus = !!this.gridRoot?.contains(target);
    try {
      if (!this.commitEdit() && this.editSession === s) {
        this.blockedEditPointer = true; event.preventDefault(); event.stopImmediatePropagation();
      }
    } finally { this.editRestoreFocus = true; }
  };
  private positionEditor(): void {
    const s = this.editSession, viewport = this.scrollContainer;
    if (!s?.overlay || !viewport || this.positioningEdit || s.writing || this.committingEdit) return;
    if (this.columnModels[s.col]?.id !== s.modelId || this.columnModels[s.col]?.column.bind !== s.bind || !this.isVisibleColumn(s.col) ||
        this.columnModels.length !== s.columns.length || this.columnModels.some((model, index) => model.column !== s.columns[index])) { this.cancelEdit(); return; }
    this.positioningEdit = true;
    try {
      const layout = this.getColumnLayout(), fixed = this.getFixedColumnIndex();
      const width = this.columnWidth(this.columnModels[s.col].column.width);
      const fixedWidth = fixed < 0 ? 0 : layout.offsets[fixed] + this.columnWidth(this.columnModels[fixed].column.width);
      const y = s.row * this.heightOptions.rowHeight, x = layout.offsets[s.col];
      const scrollTop = this.largeScroll ? this.verticalOffset() : viewport.scrollTop;
      if (viewport.clientHeight > 0 && viewport.clientWidth > 0 &&
          (y + this.heightOptions.rowHeight <= scrollTop || y >= scrollTop + viewport.clientHeight - this.getHeaderHeight() ||
          s.col > fixed && (x + width <= viewport.scrollLeft + fixedWidth || x >= viewport.scrollLeft + viewport.clientWidth))) {
        if (this.commitEdit() || this.editSession !== s) return;
        this.ensureCellVisible(s.row, s.col);
      }
      if (this.editSession !== s) return;
      Object.assign(s.overlay.style, {left: `${x + (s.col <= fixed ? viewport.scrollLeft : 0)}px`,
        top: `${this.getHeaderHeight() + (this.largeScroll ? viewport.scrollTop + (y - this.verticalOffset()) : y)}px`, width: `${width}px`, height: `${this.heightOptions.rowHeight}px`,
        zIndex: s.col <= fixed ? "3" : "1"});
      if (this.gridRoot) {
        const rootRect = this.gridRoot.getBoundingClientRect(), viewportRect = viewport.getBoundingClientRect();
        const editorRect = s.overlay.getBoundingClientRect();
        const scale = this.layoutScale(this.gridRoot);
        const left = Math.max(editorRect.left, viewportRect.left + (viewport.clientLeft + (s.col <= fixed ? 0 : fixedWidth)) * scale.x);
        const top = Math.max(editorRect.top, viewportRect.top + (viewport.clientTop + this.getHeaderHeight()) * scale.y);
        const right = Math.min(editorRect.right, viewportRect.left + (viewport.clientLeft + viewport.clientWidth) * scale.x);
        const bottom = Math.min(editorRect.bottom, viewportRect.top + (viewport.clientTop + viewport.clientHeight) * scale.y);
        const hole = {x: (left - rootRect.left) / scale.x, y: (top - rootRect.top) / scale.y,
          width: Math.max(0, right - left) / scale.x, height: Math.max(0, bottom - top) / scale.y};
        for (const [part, value] of Object.entries(hole)) this.gridRoot.style.setProperty(`--hgx-edit-dim-${part}`, `${value}px`);
      }
    } finally { this.positioningEdit = false; }
  }

  /** Registers a typed event callback. beforeEditStart/filterRow may return false to veto. */
  on<K extends HGridXEventName>(eventName: K, handler: HGridXEventListener<K, T>): () => void;
  on(eventName: string, handler: (event: any) => unknown): () => void {
    if (this.destroyed || typeof eventName !== "string" || !eventName || typeof handler !== "function") return () => {};
    const handlers = this.eventHandlers.get(eventName) ?? [];
    const registration = (event: any) => handler(event);
    handlers.push(registration);
    this.eventHandlers.set(eventName, handlers);
    this.eventOriginalHandlers.set(registration, handler);
    return () => {
      const current = this.eventHandlers.get(eventName);
      if (current) this.eventHandlers.set(eventName, current.filter(entry => entry !== registration));
      this.eventOriginalHandlers.delete(registration);
    };
  }

  /** Removes all registrations of the same handler; retain the original function reference. */
  off<K extends HGridXEventName>(eventName: K, handler: HGridXEventListener<K, T>): void;
  off(eventName: string, handler: (event: any) => unknown): void {
    const handlers = this.eventHandlers.get(eventName);
    if (!handlers) return;
    this.eventHandlers.set(eventName, handlers.filter(current => {
      if (this.eventOriginalHandlers.get(current) !== handler) return true;
      this.eventOriginalHandlers.delete(current);
      return false;
    }));
  }

  private emitEvent(type: string, payload: Record<string, unknown>): void {
    if (this.destroyed || !this.eventsEnabled) return;
    const handlers = [...(this.eventHandlers.get(type) ?? [])];
    if (!handlers.length) return;
    const snapshot = this.eventSnapshot(type, payload);
    for (const handler of handlers) {
      if (this.destroyed || !this.eventsEnabled) break;
      try { handler(snapshot); }
      catch (error) { this.emitError(error, type); }
    }
  }

  private eventSnapshot(type: string, payload: Record<string, unknown>): Readonly<Record<string, unknown>> {
    const snapshot: Record<string, unknown> = {type, grid: this, ...payload};
    // These arrays and records are newly created Grid metadata. Live objects
    // (Grid, DOM, original event, Store row/value and errors) keep their identity.
    for (const key of ["selectedCells", "headerCells"]) {
      const entries = snapshot[key];
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) Object.freeze(entry);
      Object.freeze(entries);
    }
    return Object.freeze(snapshot);
  }

  /** Reports whether Grid events and interaction are enabled. Defaults to true before mount and is false after destroy. */
  isEnabled(): boolean { return !this.destroyed && this.eventsEnabled; }

  /** Controls interaction and callbacks. Disabling cancels editing and scroll rendering; enabling redraws. */
  setEnabled(enabled: boolean): void {
    if (this.destroyed) return;
    this.suspendingEditing = !enabled;
    if (!enabled) this.cancelEdit();
    this.eventsEnabled = Boolean(enabled);
    this.suspendingEditing = false;
    if (this.eventsEnabled) {
      this.redrawAll();
      this.syncScrollCallbackPosition();
    }
    else {
      for (const checkbox of Array.from(this.body?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? [])) checkbox.disabled = true;
      this.onSelectionPointerUp();
      this.onResizeEnd();
      this.cancelHeaderDrag();
      this.closeOptionMenu();
      this.cancelScrollFrame();
      this.cancelColumnResizeCallbacks();
    }
  }

  /**
   * Routes Widget listener failures to the Grid error channel.
   * @internal
   */
  reportWidgetError(error: unknown, source: string): void {this.emitError(error, "widget:" + source, true);}

  private emitError(error: unknown, source: string, fromWidget = false): void {
    if (this.destroyed || (!this.eventsEnabled && !fromWidget)) return;
    const snapshot = this.eventSnapshot("error", {error, source});
    for (const handler of [...(this.eventHandlers.get("error") ?? [])]) {
      if (this.destroyed || (!this.eventsEnabled && !fromWidget)) break;
      try { handler(snapshot); } catch { /* isolate error handlers */ }
    }
  }

  /** Selects display coordinates without scrolling; use ensureCellVisible to reveal. */
  selectCell(rowIndex: number, colIndex: number): void { this.selectRange(rowIndex, rowIndex, colIndex, colIndex); }

  /** Inclusive display ranges, ordered startRow, endRow, startColumn, endColumn. Does not scroll. */
  selectRange(startRowIndex: number, endRowIndex: number, startColIndex: number, endColIndex: number): void {
    this.selectCellArea(startRowIndex, endRowIndex, startColIndex, endColIndex);
  }

  private selectCellArea(startRowIndex: number, endRowIndex: number, startColIndex: number, endColIndex: number,
    originalEvent?: Event, reveal = false, additive = false): void {
    this.flush();
    if (this.destroyed || !this.isValidSelectionCell(startRowIndex, startColIndex) ||
        !this.isValidSelectionCell(endRowIndex, endColIndex)) return;
    this.allSelected = false;
    this.pendingSelectionCells = null;
    this.selectedCells.clear();
    if (additive && this.selectionDragBase) {
      for (const batch of this.selectionDragBase) for (const band of batch) this.selectedCells.add(band);
    }
    const rowStart = Math.min(startRowIndex, endRowIndex), rowEnd = Math.max(startRowIndex, endRowIndex);
    const colStart = Math.min(startColIndex, endColIndex), colEnd = Math.max(startColIndex, endColIndex);
    const cols = this.selectableColumnRuns(colStart, colEnd);
    if (cols.length) this.selectedCells.add({r0: rowStart, r1: rowEnd, cols});
    this.selectionAnchor = {row: startRowIndex, col: startColIndex};
    this.activeCell = {row: endRowIndex, col: endColIndex};
    this.commitSelection(originalEvent, reveal);
  }

  /** Returns a new array of display [row, column] pairs; cost is proportional to selection size. */
  getSelectedCells(): Array<[number, number]> {
    if (this.allSelected) {
      const cells: Array<[number, number]> = [];
      const columns = [...this.selectedColumnIndexes()];
      for (let row = 0; row < this.dataStore.getRowCount(); row++) {
        for (const col of columns) cells.push([row, col]);
      }
      return cells;
    }
    return this.selectedCells instanceof RowBandSelectionModel
      ? this.selectedCells.getSelectedCells()
      : [...this.selectedCells as unknown as Set<string>].map(key => key.split(":").map(Number) as [number, number]);
  }

  /** Clears selection and keyboard focus coordinates, including before mount. Leaves scroll, the Store row position and editing intact. */
  clearSelection(): void {
    if (this.destroyed || !(this.allSelected || this.selectedCells.count || this.activeCell || this.selectionAnchor)) return;
    const previous = this.activeCell;
    if (this.selectingCells) this.onSelectionPointerUp();
    this.allSelected = false;
    this.selectedCells.clear();
    this.activeCell = this.selectionAnchor = null;
    this.pendingSelectionCells = null;
    this.updateSelectionDom();
    this.emitEvent("cellSelectionChange", {
      row: previous?.row ?? -1, col: previous?.col ?? -1, selectedCells: [], element: null
    });
  }

  /** Returns a frozen copy of the active display cell, or null before any selection or after destroy. */
  getActiveCell(): Readonly<{row: number; col: number}> | null {
    const active = this.activeCell;
    return !this.destroyed && active && this.isValidSelectionCell(active.row, active.col) ? Object.freeze({...active}) : null;
  }

  /** Returns frozen inclusive display ranges in row and column order, including before mount. Hidden and unselectable columns are excluded. */
  getSelectedRanges(): readonly Readonly<{startRow: number; endRow: number; startCol: number; endCol: number}>[] {
    const endRow = this.dataStore.getRowCount() - 1;
    if (this.destroyed || endRow < 0) return Object.freeze([]);
    const bands = this.allSelected
      ? [{r0: 0, r1: endRow, cols: this.selectableColumnRuns(0, this.columnModels.length - 1)}]
      : this.selectedCells.getBands();
    const ranges: Array<Readonly<{startRow: number; endRow: number; startCol: number; endCol: number}>> = [];
    for (const {r0, r1, cols} of bands) {
      if (r0 > endRow) break;
      for (const [start, end] of cols) {
        const runs = this.wrapper || this.allSelected ? [[start, end]] : this.selectableColumnRuns(start, end);
        for (const [startCol, endCol] of runs) ranges.push(Object.freeze({startRow: r0, endRow: Math.min(r1, endRow), startCol, endCol}));
      }
    }
    return Object.freeze(ranges);
  }

  private selectableColumnRuns(start: number, end: number): Array<[number, number]> {
    const runs: Array<[number, number]> = [];
    for (let col = start; col <= end; col++) {
      if (!this.isSelectableColumn(col)) continue;
      const last = runs.at(-1);
      if (last && last[1] + 1 === col) last[1] = col;
      else runs.push([col, col]);
    }
    return runs;
  }

  private selectAllCells(originalEvent: KeyboardEvent): void {
    this.flush();
    if (this.destroyed) return;
    const firstCol = this.columnModels.findIndex((_, index) => this.isSelectableColumn(index));
    if (this.dataStore.getRowCount() === 0 || firstCol < 0) return;
    this.allSelected = true;
    this.selectedCells.clear();
    if (!this.activeCell || !this.isValidSelectionCell(this.activeCell.row, this.activeCell.col)) this.activeCell = {row: 0, col: firstCol};
    this.selectionAnchor = {...this.activeCell};
    this.commitSelection(originalEvent);
  }

  private isCellSelected(row: number, col: number): boolean {
    return this.allSelected ? this.isValidSelectionCell(row, col) : this.selectedCells instanceof RowBandSelectionModel
      ? this.selectedCells.contains(row, col)
      : (this.selectedCells as unknown as Set<string>).has(`${row}:${col}`);
  }

  private selectedColumnIndexes(): Set<number> {
    return this.allSelected
      ? new Set(this.columnModels.map((_, index) => index).filter(index => this.isSelectableColumn(index)))
      : this.selectedCells instanceof RowBandSelectionModel
        ? new Set(this.selectedCells.getBands().flatMap(b => b.cols.flatMap(([a, z]) => Array.from({length: z - a + 1}, (_, i) => a + i))))
        : new Set(Array.from(this.selectedCells as unknown as Set<string>).map(key => Number(key.split(":")[1])));
  }

  private isValidSelectionCell(row: number, col: number): boolean {
    return Number.isInteger(row) && row >= 0 && row < this.dataStore.getRowCount() && this.isSelectableColumn(col);
  }

  private isSelectableColumn(col: number): boolean {
    return this.isVisibleColumn(col) && !this.columnModels[col].column.noSelect;
  }

  private reconcileSelection(updateDom = true): void {
    if (this.allSelected) {
      const firstCol = this.columnModels.findIndex((_, index) => this.isSelectableColumn(index));
      if (this.dataStore.getRowCount() === 0 || firstCol < 0) {
        this.allSelected = false;
        this.activeCell = null;
        this.selectionAnchor = null;
      } else {
        if (!this.activeCell || !this.isValidSelectionCell(this.activeCell.row, this.activeCell.col)) this.activeCell = {row: 0, col: firstCol};
        if (!this.selectionAnchor || !this.isValidSelectionCell(this.selectionAnchor.row, this.selectionAnchor.col)) this.selectionAnchor = {...this.activeCell};
      }
      if (updateDom) this.updateSelectionDom();
      return;
    }
    let changed = false;
    const beforeCount = this.selectedCells.count;
    this.selectedCells.reconcile(this.dataStore.getRowCount(), this.columnModels
      .map((_, index) => index)
      .filter(index => this.isSelectableColumn(index))
      .map(index => [index, index] as [number, number]));
    changed = beforeCount !== this.selectedCells.count;
    const fallback = (cell: [number, number] | undefined) => cell ? {row: cell[0], col: cell[1]} : null;
    if (this.activeCell && (!this.selectedCells.count || !this.isValidSelectionCell(this.activeCell.row, this.activeCell.col))) {
      this.activeCell = fallback(this.selectedCells.getLastCell());
      changed = true;
    }
    if (this.selectionAnchor && (!this.selectedCells.count || !this.isValidSelectionCell(this.selectionAnchor.row, this.selectionAnchor.col))) {
      this.selectionAnchor = fallback(this.selectedCells.getFirstCell());
      changed = true;
    }
    if (changed && updateDom) this.updateSelectionDom();
  }

  private handleCellSelection(row: number, col: number, event: MouseEvent, reveal = true): void {
    this.flush();
    if (this.destroyed || !this.isValidSelectionCell(row, col)) return;
    const wasAllSelected = this.allSelected;
    this.allSelected = false;
    if (event.shiftKey && this.selectionAnchor) {
      this.selectCellArea(this.selectionAnchor.row, row, this.selectionAnchor.col, col, event, reveal);
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      this.pendingSelectionCells = wasAllSelected ? null : new Set([`${row}:${col}`]);
      const key = `${row}:${col}`;
      if (this.selectedCells.contains(row, col)) this.selectedCells.toggle(row, col);
      else {
        this.selectedCells.toggle(row, col);
        this.selectionAnchor = {row, col};
      }
      this.activeCell = {row, col};
      this.selectionAnchor ??= {row, col};
      this.commitSelection(event, reveal);
      return;
    }
    this.selectCellArea(row, row, col, col, event, reveal);
  }

  private commitSelection(originalEvent?: Event, reveal = false): void {
    this.flush();
    if (!this.activeCell) return;
    const {row, col} = this.activeCell;
    this.dataStore.setRowPosition(row);
    if (reveal) this.ensureCellVisible(row, col);
    this.updateSelectionDom();
    this.emitSelectionEvent(row, col, originalEvent);
  }

  private emitSelectionEvent(row: number, col: number, originalEvent?: Event): void {
    this.flush();
    if (!this.eventsEnabled || !(this.eventHandlers.get("cellSelectionChange")?.length)) return;
    const element = this.body && typeof this.body.querySelector === "function"
      ? this.body.querySelector(`[data-row-index="${row}"] [data-column-index="${col}"]`)
      : null;
    this.emitEvent("cellSelectionChange", {row, col, selectedCells: this.getSelectedCells(), element, originalEvent});
  }

  private updateSelectionDom(): void {
    if (!this.body) return;
    const selectedColumns = this.selectedColumnIndexes();
    if (this.head && typeof this.head.querySelectorAll === "function") {
      for (const header of Array.from(this.head.querySelectorAll(".hgx__header-cell"))) {
        const element = header as HTMLElement;
        const start = Number(element.dataset.columnStart);
        const end = Number(element.dataset.columnEnd);
        let selected = false;
        if (Number.isInteger(start) && Number.isInteger(end)) {
          // Header ranges are usually one leaf wide. Walk the range itself
          // instead of scanning every selected column for every header.
          for (let column = start; column <= end; column++) {
            if (selectedColumns.has(column)) {
              selected = true;
              break;
            }
          }
        }
        element.classList.toggle("hgx__header-cell--selected", selected);
      }
    }
    if (!(this.selectedCells instanceof RowBandSelectionModel)) {
      const selectedCellKeys = this.selectedCells as unknown as Set<string>;
      const changed = new Set<string>([
        ...[...this.renderedSelectedCells].filter(key => !selectedCellKeys.has(key)),
        ...[...selectedCellKeys].filter(key => !this.renderedSelectedCells.has(key))
      ]);
      for (const key of changed) {
        const [row, col] = key.split(":").map(Number);
        const cell = this.findRenderedCell(row, col);
        if (cell) this.updateRenderedCellSelection(cell, row, col);
      }
      this.pendingSelectionCells = new Set();
    }
    const changedKeys = this.pendingSelectionCells;
    if (changedKeys) {
      for (const key of changedKeys) {
        const [row, col] = key.split(":").map(Number);
        const cell = this.findRenderedCell(row, col);
        if (cell) this.updateRenderedCellSelection(cell, row, col);
      }
    } else {
      for (const [row, cells] of this.renderedCellRows) cells.forEach((cell, col) => {
        if (cell) this.updateRenderedCellSelection(cell, row, col);
      });
    }
    this.pendingSelectionCells = null;
    if (this.renderedActiveCell && (this.renderedActiveCell.row !== this.activeCell?.row || this.renderedActiveCell.col !== this.activeCell?.col)) {
      const range = this.renderedRange;
      const previous = !range || (this.renderedActiveCell.row >= range.start && this.renderedActiveCell.row < range.end)
        ? this.findRenderedCell(this.renderedActiveCell.row, this.renderedActiveCell.col) : null;
      if (previous) previous.classList.remove("hgx__cell--active");
    }
    const active = this.activeCell ? this.findRenderedCell(this.activeCell.row, this.activeCell.col) : null;
    if (active) active.classList.add("hgx__cell--active");
    if (this.selectedCells instanceof RowBandSelectionModel) this.renderedSelectedCells.clear();
    else this.renderedSelectedCells = new Set(this.selectedCells as unknown as Set<string>);
    this.renderedAllSelected = this.allSelected;
    this.renderedActiveCell = this.activeCell ? {...this.activeCell} : null;
    this.updateActiveDescendant(active);
  }

  private findRenderedCell(rowIndex: number, columnIndex: number): HTMLElement | null {
    return this.renderedCellRows.get(rowIndex)?.[columnIndex] ?? null;
  }

  private syncHeaderSortIndicators(): void {
    const info = this.dataStore.getSort();
    if (!this.head || typeof this.head.querySelectorAll !== "function") return;
    for (const option of Array.from(this.head.querySelectorAll(".hgx__header-option"))) {
      const element = option as HTMLElement;
      const model = this.columnModels[Number(element.dataset.columnIndex)];
      const bind = fieldBind(model?.column);
      const filterDescription = model && this.appliedFilterDescriptions.get(model.id)?.();
      const direction = info.find(descriptor => descriptor.bind === bind)?.direction;
      const text = direction === "asc" ? "↑⋮" : direction === "desc" ? "↓⋮" : "⋮";
      const title = [this.getMessage(direction === "asc" ? "sortedAsc" : direction === "desc" ? "sortedDesc" : "columnOptions"), filterDescription].filter(Boolean).join("; ");
      if (element.textContent !== text || filterDescription || element.classList.contains("hgx__header-option--filtered")) element.textContent = text;
      if (element.title !== title) element.title = title;
      element.setAttribute("aria-label", title);
      element.classList.toggle("hgx__header-option--filtered", Boolean(filterDescription));
      element.parentElement?.classList.toggle("hgx__filter-cell--filtered", Boolean(filterDescription));
      if (filterDescription) {
        const icon = document.createElement("span");
        icon.className = "hgx__filter-indicator";
        icon.setAttribute("aria-hidden", "true");
        element.append(icon);
      }
    }
    this.syncSortMenu();
  }

  private syncSortMenu(): void {
    if (!this.optionMenu || this.optionColumnIndex === null) return;
    const info = this.dataStore.getSort();
    const bind = fieldBind(this.columnModels[this.optionColumnIndex]?.column);
    const direction = info.find(descriptor => descriptor.bind === bind)?.direction;
    this.optionMenu.querySelectorAll<HTMLButtonElement>("button[data-action]").forEach(item => {
      const action = item.dataset.action;
      if (action === "sort-asc" || action === "sort-desc") {
        item.setAttribute("aria-pressed", String(direction === (action === "sort-asc" ? "asc" : "desc")));
      }
      if (action === "sort-clear") item.disabled = info.length === 0;
    });
  }

  private updateRenderedCellSelection(cell: HTMLElement, rowIndex = Number(cell.parentElement?.dataset.rowIndex),
    columnIndex = Number(cell.dataset.columnIndex)): void {
    if (!Number.isInteger(rowIndex) || !Number.isInteger(columnIndex)) return;
    const selected = this.isCellSelected(rowIndex, columnIndex);
    const states = this.renderedCellSelections.get(rowIndex);
    if (states) states[columnIndex] = selected;
    if (cell.classList.contains("hgx__cell--selected") !== selected) cell.classList.toggle("hgx__cell--selected", selected);
    if (cell.getAttribute("aria-selected") !== String(selected)) cell.setAttribute("aria-selected", String(selected));
  }

  private clearActiveDescendant(): void {
    if (this.gridRoot?.getAttribute("aria-activedescendant") !== null) {
      this.gridRoot?.removeAttribute("aria-activedescendant");
    }
    this.activeDescendantCell?.removeAttribute("id");
    this.activeDescendantCell = null;
  }

  private updateActiveDescendant(renderedCell?: HTMLElement | null): void {
    const active = this.activeCell;
    const cached = this.activeDescendantCell;
    const cachedMatches = active && cached?.parentElement?.parentElement === this.body &&
      cached?.parentElement?.dataset.rowIndex === String(active.row) && cached?.dataset.columnIndex === String(active.col);
    const range = this.renderedRange;
    const candidate = renderedCell !== undefined ? renderedCell : cachedMatches ? cached :
      active && range && active.row >= range.start && active.row < range.end ? this.findRenderedCell(active.row, active.col) : null;
    // A style callback can select a cell while a row is only partly built.
    // Only expose processed cells already attached to this Grid's Body.
    const cell = candidate?.parentElement?.parentElement === this.body &&
      candidate?.parentElement?.dataset.rowIndex === String(active?.row) &&
      candidate?.dataset.columnIndex === String(active?.col) ? candidate : null;
    if (this.activeDescendantCell !== cell) this.clearActiveDescendant();
    if (cell && active) {
      const id = `${this.cellIdPrefix}-${active.row}-${active.col}`;
      if (cell.id !== id) cell.id = id;
      this.activeDescendantCell = cell;
      if (this.gridRoot?.getAttribute("aria-activedescendant") !== id) this.gridRoot?.setAttribute("aria-activedescendant", id);
    } else this.clearActiveDescendant();
  }

  private async copySelectedCells(): Promise<void> {
    if (typeof navigator === "undefined") return;
    let text: string;
    if (this.allSelected) {
      const columns = [...this.selectedColumnIndexes()].map(col => ({col, column: this.columnModels[col].column}))
        .filter(({column}) => column.bind);
      if (!columns.length || this.dataStore.getRowCount() === 0) return;
      const lines: string[] = [];
      for (let row = 0; row < this.dataStore.getRowCount(); row++) {
        lines.push(columns.map(({col, column}) => this.copyCellText(row, col, column)).join("\t"));
      }
      text = lines.join("\n");
    } else {
      const cells = this.getSelectedCells();
      if (!cells.length) return;
      const rows = new Map<number, Map<number, string>>();
      for (const [row, col] of cells) {
        const column = this.columnModels[col]?.column;
        if (!column || !column.bind || this.columnWidth(column.width) === 0) continue;
        if (!rows.has(row)) rows.set(row, new Map());
        rows.get(row)!.set(col, this.copyCellText(row, col, column));
      }
      if (!rows.size) return;
      text = [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, columns]) =>
        [...columns.entries()].sort((a, b) => a[0] - b[0]).map(([, value]) => value).join("\t")
      ).join("\n");
    }
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(text);
      else {
        const focused = document.activeElement;
        const textarea = document.createElement("textarea");
        textarea.value = text;
        try {
          document.body.append(textarea);
          textarea.select();
          if (!document.execCommand?.("copy")) throw new Error("Clipboard copy failed");
        } finally {
          textarea.remove();
          if (focused instanceof HTMLElement && focused.isConnected) focused.focus({preventScroll: true});
        }
      }
      this.emitToast("clipboardCopied");
    } catch {
      this.emitToast("clipboardCopyFailed");
    }
  }

  private copyCellText(row: number, col: number, column: HGridXColumn<T>): string {
    const value = this.resolveCellValue(column, row, col);
    const label = column.comboOptions && isComboDisplay(this.resolveDisplayType(row, col))
      ? comboLabel(column.comboOptions, value) : undefined;
    return label ?? String(value ?? "");
  }

  /** Returns a cloned definition or null for an invalid display column index. */
  getColumnDefinition(colIndex: number): HGridXColumn<T> | null {
    if (!Number.isInteger(colIndex) || colIndex < 0 || colIndex >= this.columnModels.length) return null;
    const column = this.columnModels[colIndex].column;
    return cloneColumn(column);
  }

  /** Returns the Store field name, or an empty string when there is no field binding. */
  getColumnBind(colIndex: number): string {
    return fieldBind(this.columnModels[colIndex]?.column) ?? "";
  }

  /** Finds the first string binding in display order, including hidden columns. Works before mount and returns -1 when absent or destroyed. */
  getColumnIndex(bind: string): number {
    return this.destroyed || typeof bind !== "string" ? -1 : this.columnModels.findIndex(({column}) => column.bind === bind);
  }

  /**
   * Returns the current lowest Header cell's content element for a display column.
   * Merged columns can share the element. Query again after each headerRender.
   * Returns null for invalid or hidden columns, before mount, or after destroy.
   */
  getHeaderContentElement(colIndex: number): HTMLElement | null {
    if (this.destroyed || !this.head || !Number.isInteger(colIndex) || !this.isVisibleColumn(colIndex)) return null;
    for (let index = this.dragHeaders.length - 1; index >= 0; index--) {
      const {start, end, content} = this.dragHeaders[index];
      if (start <= colIndex && colIndex < end) return content;
    }
    return null;
  }

  /**
   * Reads the formatted display value before or after mount, including hidden columns.
   * Uses CSV display formatting before escaping and ignores DOM rendering and repeated-value suppression.
   * Returns null for an invalid coordinate or after destroy.
   */
  getDisplayValue(rowIndex: number, colIndex: number): string | null {
    const model = Number.isInteger(colIndex) && colIndex >= 0 ? this.columnModels[colIndex] : undefined;
    if (this.destroyed || !model || !Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= this.dataStore.getRowCount()) return null;
    const {column} = model;
    const value = this.resolveCellValue(column, rowIndex, colIndex);
    if (this.destroyed || this.columnModels[colIndex] !== model) return null;
    return this.formattedCellValue(column, value, rowIndex, colIndex).text;
  }

  /** Returns frozen layout entries in display order, including hidden columns. Works before mount and returns [] after destroy. */
  getColumnState(): readonly HGridXColumnState[] {
    const fixedBoundary = this.getFixedColumnIndex();
    return Object.freeze(this.destroyed ? [] : this.columnModels.map(({id, column}, col) => Object.freeze({
      index: id, bind: fieldBind(column) ?? null, width: this.columnWidth(column.width), fixed: col <= fixedBoundary
    })));
  }

  /**
   * Restores valid entries in the supplied order and appends omitted columns in their current relative order.
   * The rightmost entry with fixed: true makes its entire prefix fixed. Omitted columns are outside that prefix.
   * Works before mount and is inert after destroy.
   */
  applyColumnState(state: readonly HGridXColumnState[]): void {
    if (this.destroyed || !Array.isArray(state)) return;
    const previousOrder = this.columnModels;
    const next: ColumnModel<T>[] = [];
    const saved = new Map<ColumnModel<T>, HGridXColumnState>();
    for (const entry of state) {
      const model = this.findStateColumn(entry);
      if (!model || saved.has(model) || !Number.isFinite(entry.width) || entry.width < 0 || typeof entry.fixed !== "boolean") continue;
      saved.set(model, entry);
      next.push(model);
    }
    if (!saved.size) return;
    next.push(...this.columnModels.filter(model => !saved.has(model)));

    const oldFixedBoundary = this.getFixedColumnIndex();
    const wasFixed = new Set(this.columnModels.slice(0, oldFixedBoundary + 1));
    const fixedBoundary = next.reduce((boundary, model, index) => saved.get(model)?.fixed ? index : boundary, -1);
    const changed = next.some((model, index) => this.columnModels[index] !== model ||
      (index <= fixedBoundary) !== wasFixed.has(model) ||
      (saved.get(model)?.width ?? this.columnWidth(model.column.width)) !== this.columnWidth(model.column.width));
    if (!changed) return;

    this.cancelEdit();
    if (this.destroyed || this.columnModels !== previousOrder) return;
    this.cancelHeaderDrag();
    this.closeFilterPopup();
    const resizes: Array<{id: number; oldWidth: number}> = [];
    next.forEach((model, index) => {
      const oldWidth = this.columnWidth(model.column.width);
      const width = saved.get(model)?.width ?? oldWidth;
      if (width !== oldWidth) resizes.push({id: model.id, oldWidth});
      model.column = {...model.column, ...(width === oldWidth ? {} : {width}), fixed: index <= fixedBoundary};
    });
    this.columnModels = next;
    this.columnLayoutCache = null;
    if (this.wrapper) for (const {id, oldWidth} of resizes) this.queueColumnResize(id, oldWidth);
    if (!this.wrapper) this.reconcileSelection(false);
    try { this.refreshOwnedHeaderFilters(); }
    finally { this.redrawAll(); }
  }

  private findStateColumn(entry: {index: number; bind: string | null}): ColumnModel<T> | undefined {
    if (!entry || !Number.isInteger(entry.index) || entry.index < 0) return undefined;
    const model = this.initialColumnModels[entry.index];
    return model && (fieldBind(model.column) ?? null) === entry.bind ? model : undefined;
  }

  /** Returns frozen committed Header conditions before or after mount. Store filters are excluded. Returns [] after destroy. */
  getFilterState(): readonly HGridXFilterState[] {
    return Object.freeze(this.destroyed ? [] : this.columnModels.flatMap(({id, column, filter}) => {
      const text = filter.text?.split(this.filterSeparator).some(part => part.trim()) ? filter.text : undefined;
      if (!text && !filter.values?.size) return [];
      return [Object.freeze({
        index: id, bind: fieldBind(column) ?? null,
        ...(text ? {text} : {}),
        ...(filter.values?.size ? {values: Object.freeze([...filter.values])} : {})
      })];
    }));
  }

  /**
   * Replaces Header conditions before or after mount without opening the Header controls.
   * Applying conditions replaces the Store's current filter. Clearing resets only a filter owned by this Grid.
   * Invalid entries are ignored. This method is inert after destroy.
   */
  setFilterState(state: readonly HGridXFilterState[]): void {
    if (this.destroyed || !Array.isArray(state)) return;
    const next = new Map<ColumnModel<T>, ColumnModel<T>["filter"]>();
    for (const entry of state) {
      const model = this.findStateColumn(entry);
      if (!model || next.has(model) || model.column.noFilter || !filterBinding(model.column)) continue;
      const {text, values}: HGridXFilterState = entry;
      if (text !== undefined && typeof text !== "string") continue;
      const combo = usesComboFilter(model.column);
      if (values !== undefined && (!Array.isArray(values) || Array.from(values).some(value =>
        typeof value !== "string" || !(value === "blank:" || value.startsWith("label:") ||
          combo && (value.startsWith("string:") || value.startsWith("number:")))))) continue;
      next.set(model, {
        text: text?.split(this.filterSeparator).some(part => part.trim()) ? text : undefined,
        values: values?.length ? new Set(values) : undefined
      });
    }
    const previous = this.columnModels.map(model => ({
      model, filter: model.filter, input: model.filterInputValue, selected: model.filterSelectedValues
    }));
    for (const {model} of previous) {
      const filter = next.get(model) ?? {};
      model.filter = filter;
      model.filterInputValue = filter.text;
      model.filterSelectedValues = filter.values ? new Set(filter.values) : undefined;
    }

    const revision = this.headerFilterRevision + 1;
    let applied = false;
    try {
      applied = this.applyGridFilters(true, true);
    } finally {
      if (!this.destroyed && revision === this.headerFilterRevision) {
        if (!applied) for (const {model, filter, input, selected} of previous) {
          model.filter = filter;
          model.filterInputValue = input;
          model.filterSelectedValues = selected;
        }
        this.closeFilterPopup();
        for (const input of Array.from(this.head?.querySelectorAll<HTMLInputElement>(".hgx__filter-input") ?? [])) {
          input.value = this.columnModels[Number(input.dataset.columnIndex)]?.filterInputValue ?? "";
        }
        this.flush();
      }
    }
  }

  /** Sets the column width in CSS pixels. Zero or less hides the column. */
  setColumnWidth(colIndex: number, newWidth: number): void {
    this.cancelEdit();
    if (this.destroyed || !Number.isInteger(colIndex) || colIndex < 0 || colIndex >= this.columnModels.length || !Number.isFinite(newWidth)) return;
    const oldWidth = this.columnWidth(this.columnModels[colIndex].column.width);
    this.columnModels[colIndex].column = {...this.columnModels[colIndex].column, width: Math.max(0, newWidth)};
    this.columnLayoutCache = null;
    this.queueColumnResize(this.columnModels[colIndex].id, oldWidth);
    this.redrawAll();
  }

  private queueColumnResize(id: number, oldWidth: number): void {
    if (!this.eventsEnabled || !this.eventHandlers.get("columnResize")?.length) return;
    if (!this.pendingColumnResizes.has(id)) this.pendingColumnResizes.set(id, oldWidth);
    if (this.columnResizeCallbackFrame !== null) return;
    this.columnResizeCallbackFrame = requestAnimationFrame(() => {
      this.columnResizeCallbackFrame = null;
      const pending = [...this.pendingColumnResizes];
      this.pendingColumnResizes.clear();
      if (this.destroyed || !this.eventsEnabled) return;
      for (const [identity, oldWidth] of pending) {
        const col = this.columnModels.findIndex(model => model.id === identity);
        if (col >= 0) this.emitEvent("columnResize", {col, oldWidth, newWidth: this.columnWidth(this.columnModels[col].column.width)});
      }
    });
  }

  private cancelColumnResizeCallbacks(): void {
    if (this.columnResizeCallbackFrame !== null) cancelAnimationFrame(this.columnResizeCallbackFrame);
    this.columnResizeCallbackFrame = null;
    this.pendingColumnResizes.clear();
  }

  /** Merges a partial column definition; changing bind or structure may cancel editing. */
  updateColumnDefinition(colIndex: number, obj: HGridXColumn<T>): void {
    this.cancelEdit();
    if (this.destroyed) return;
    if (!Number.isInteger(colIndex) || colIndex < 0 || colIndex >= this.columnModels.length || !obj || typeof obj !== "object") return;
    if (Object.hasOwn(obj, "comboOptions")) validateComboOptions(obj.comboOptions);
    const next = cloneColumn({...this.columnModels[colIndex].column, ...obj});
    const model = this.columnModels[colIndex];
    const fieldChanged = fieldBind(model.column) !== fieldBind(next);
    const bindingChanged = filterBinding(model.column) !== filterBinding(next);
    const filterDisabled = !model.column.noFilter && next.noFilter;
    const hadFilter = Boolean(model.filter.text || model.filter.values?.size);
    const comboFilterChanged = usesComboFilter(model.column) !== usesComboFilter(next);
    model.column = next;
    this.registerColumnBinds();
    if (bindingChanged || filterDisabled) {
      this.clearFilterState(model);
      if (fieldChanged || hadFilter) this.applyGridFilters(true);
    } else if (comboFilterChanged) {
      const hadValueFilter = model.filter.values?.size;
      delete model.filterSelectedValues;
      delete model.filter.values;
      this.closeFilterPopup();
      if (hadValueFilter) this.applyGridFilters();
    } else if (usesComboFilter(next) && Object.hasOwn(obj, "comboOptions") && this.filterPopup?.style.display === "flex") {
      this.closeFilterPopup();
    }
    this.columnLayoutCache = null;
    this.redrawAll();
  }

  /** Restores initial definitions and resets associated column/filter state. */
  resetColumnDefinitions(): void {
    this.cancelEdit();
    if (this.destroyed) return;
    this.clearFilterState();
    this.restoreColumnModels();
    this.columnLayoutCache = null;
    this.applyGridFilters(true);
    this.redrawAll();
  }

  private restoreColumnModels(): void {
    this.cancelEdit();
    this.columnModels = [...this.initialColumnModels];
    for (const model of this.columnModels) model.column = cloneColumn(model.initial);
    this.registerColumnBinds();
  }

  private registerColumnBinds(): void {
    this.dataStore.registerBinds(this.columnModels.flatMap(({column}) => {
      const bind = fieldBind(column);
      return bind ? [bind] : [];
    }));
  }

  /** Exports the current committed view in display order, including rows outside the viewport. */
  exportCsv(options: HGridXCsvOptions = {}): string {
    if (this.destroyed) throw new Error("Cannot export a destroyed HGridX.");
    const {values = "raw", header = true, bom = true, delimiter = ",",
      lineEnding = "\r\n", sanitizeFormula = true} = options;
    if ((values !== "raw" && values !== "display") || (lineEnding !== "\r\n" && lineEnding !== "\n") ||
        typeof delimiter !== "string" || [...delimiter].length !== 1 || /["\r\n\0]/.test(delimiter)) {
      throw new TypeError("Invalid CSV options.");
    }
    const columns = this.columnModels.flatMap(({column}, col) =>
      this.isVisibleColumn(col) && column.bind ? [{column, col}] : []);
    const field = (text: string, numeric = false): string => {
      const safe = sanitizeFormula && !numeric && /^(?:\s*[=+\-@]|[ \t\r\n]*[\t\r\n])/.test(text) ? "'" + text : text;
      return safe.includes(delimiter) || /["\r\n]|^\s|\s$/.test(safe)
        ? '"' + safe.replaceAll('"', '""') + '"' : safe;
    };
    const lines: string[] = [];
    if (columns.length) {
      if (header) lines.push(columns.map(({column}) =>
        field((typeof column.text === "string" ? column.text : column.text?.at(-1)) ?? fieldBind(column) ?? "")).join(delimiter));
      const rowCount = this.dataStore.getRowCount();
      for (let row = 0; row < rowCount; row++) {
        lines.push(columns.map(({col, column}) => {
          const value = this.resolveCellValue(column, row, col);
          if (values === "display") {
            const {text, numeric} = this.formattedCellValue(column, value, row, col);
            return field(text, numeric);
          }
          const text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) ?? "" : String(value);
          return field(text, typeof value === "number");
        }).join(delimiter));
      }
    }
    return (bom ? "\uFEFF" : "") + lines.join(lineEnding);
  }

  /** Sets the toast position within the Grid. Throws TypeError for an unsupported position. */
  setToastPosition(position: HGridXToastPosition): void {
    if (!toastPositions.includes(position)) throw new TypeError("Invalid toastPosition.");
    this.toastPosition = position;
    if (this.toastElement) {
      this.toastElement.dataset.position = position;
      this.syncToastHeaderOffset();
    }
  }

  private syncToastHeaderOffset(): void {
    if (this.toastPosition.startsWith("top-")) {
      this.toastElement?.style.setProperty("--hgx-toast-header-offset", `${this.getHeaderHeight()}px`);
    }
  }

  private hideToast(): void {
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = null;
    const toast = this.toastElement;
    if (!toast) return;
    const restoreFocus = !this.destroyed && toast.ownerDocument?.activeElement === toast;
    toast.style.display = "none";
    this.toastMessageKey = undefined;
    if (restoreFocus) this.gridRoot?.focus({preventScroll: true});
  }

  private readonly onToastPointerDown = (event: PointerEvent): void => {event.preventDefault();};

  private readonly onToastClick = (event: MouseEvent): void => {
    event.stopPropagation();
    this.hideToast();
  };

  /** Shows a message for durationMs milliseconds; defaults to options.toastDurationMs. */
  showToastMessage(message: string, durationMs = this.toastDurationMs): void {
    if (!this.gridRoot) return;
    if (!this.toastElement) {
      const toast = document.createElement("button");
      toast.type = "button";
      toast.className = "hgx__toast";
      toast.dataset.position = this.toastPosition;
      this.bindMessage(toast, "close", "title");
      toast.addEventListener("pointerdown", this.onToastPointerDown);
      toast.addEventListener("click", this.onToastClick);
      this.toastElement = toast;
      this.gridRoot.append(toast);
    }
    this.syncToastHeaderOffset();
    this.toastMessageKey = undefined;
    this.toastElement.textContent = message;
    this.toastElement.style.display = "block";
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    const delay = Math.min(2147483647, Math.max(0, Number.isFinite(durationMs) ? durationMs : this.toastDurationMs));
    this.toastTimer = setTimeout(() => this.hideToast(), delay);
  }

  /** Overrides toast display. Pass null to restore default behavior. */
  setToastMessageHandler(handler: HGridXToastHandler | null): void { this.toastHandler = handler; }

  /** Shows the header options and the sort and filter controls. */
  openHeaderOption(): void {
    this.headerOptionOpened = true;
    this.redrawAll();
  }

  /** Closes the header options while preserving the current sort and filters. */
  closeHeaderOption(): void {
    this.headerOptionOpened = false;
    this.closeOptionMenu();
    if (this.dimmedOverlay) this.dimmedOverlay.style.display = "none";
    if (this.filterPopup) this.filterPopup.style.display = "none";
    this.redrawAll();
  }

  /** Closes the header options and clears sorting and the Grid's header filters. */
  resetHeaderOption(): void {
    if (this.destroyed) return;
    this.clearFilterState();
    this.applyGridFilters(true);
    this.dataStore.resetSort();
    this.closeHeaderOption();
  }



  /** Returns whether the header options are open. */
  isHeaderOptionOpen(): boolean { return this.headerOptionOpened; }

  /** Returns the current UI language code in lowercase. */
  getLanguage(): HGridXLanguage { return this.lang; }

  /** Looks up text in the current language and substitutes named placeholders. Falls back to en and then to the key. */
  getMessage(key: HGridXMessageKey | (string & {}), params: Readonly<Record<string, string | number>> = {}): string {
    const current = this.messages[this.lang];
    const fallback = this.messages.en;
    const text = (Object.hasOwn(current, key) ? current[key] : undefined) ??
      (Object.hasOwn(fallback, key) ? fallback[key] : undefined) ?? key;
    return text.replace(/\{(\w+)\}/g, (placeholder, name: string) => Object.hasOwn(params, name) ? String(params[name]) : placeholder);
  }

  /** Subscribes to language and catalog changes, including changes to fallback messages. */
  onMessagesChanged(listener: () => void): () => void {
    if (this.destroyed) return () => {};
    this.messageListeners.add(listener);
    return () => { this.messageListeners.delete(listener); };
  }

  /** Selects the UI language. Codes are case-insensitive and normalized to lowercase. Unknown codes fall back to en. */
  setLanguage(lang: HGridXLanguage = "en"): void {
    const code = lang.toLowerCase();
    const next = Object.hasOwn(this.messages, code) ? code : "en";
    if (next === this.lang || this.destroyed) return;
    this.lang = next;
    this.refreshMessages();
  }

  /** Registers or overrides messages for a case-insensitive language code. Use setLanguage to select the language. */
  setLocaleMessages(lang: HGridXLanguage, messageMap: HGridXMessages): void {
    if (this.destroyed) return;
    const code = lang.toLowerCase();
    this.messages[code] = {...this.messages[code], ...Object.fromEntries(Object.entries(messageMap).filter((entry): entry is [string, string] => typeof entry[1] === "string"))};
    if (code === this.lang || code === "en") this.refreshMessages();
  }

  private bindMessage(node: HTMLElement, key: HGridXMessageKey, attribute?: string,
    params?: () => Readonly<Record<string, string | number>>): void {
    const update = () => {
      const text = this.getMessage(key, params?.());
      if (attribute === "placeholder") (node as HTMLInputElement).placeholder = text;
      else if (attribute) node.setAttribute(attribute, text);
      else if (node.textContent !== text) node.textContent = text;
    };
    const bindings = this.messageBindings.get(node) ?? [];
    bindings.push(update);
    this.messageBindings.set(node, bindings);
    node.dataset.hgxMessage = "";
    update();
  }

  private refreshMessages(): void {
    if (this.gridRoot) {
      this.messageBindings.get(this.gridRoot)?.forEach(update => update());
      for (const node of this.gridRoot.querySelectorAll<HTMLElement>("[data-hgx-message]")) {
        this.messageBindings.get(node)?.forEach(update => update());
      }
      this.syncHeaderSortIndicators();
      this.syncOptionFilterLabel();
      this.updateNoDataText();
      if (this.toastMessageKey && this.toastElement) this.toastElement.textContent = this.getMessage(this.toastMessageKey);
    }
    for (const listener of [...this.messageListeners]) {
      if (this.destroyed) break;
      try { listener(); } catch (error) { this.emitError(error, "messagesChanged"); }
    }
  }

  private noDataText(): string {
    return (typeof this.noDataMessage === "string" ? this.noDataMessage : this.noDataMessage?.[this.lang]) ?? this.getMessage("noData");
  }

  private updateNoDataText(): void {
    if (!this.body || this.dataStore.getRowCount() !== 0) return;
    const empty = this.body?.querySelector(".hgx__empty-cell");
    if (empty) empty.textContent = this.noDataText();
  }

  /** Mounts once into a wrapper with nonzero height. A destroyed Grid cannot be reused. */
  mount(wrapperElement: HTMLElement): void {
    if (this.destroyed) throw new Error("Destroyed HGridX instances cannot be rebuilt.");
    if (this.wrapper) throw new Error("HGridX instances can only be built once.");
    if (typeof HTMLElement === "undefined" || !(wrapperElement instanceof HTMLElement)) {
      throw new TypeError("HGridX.mount() requires an HTMLElement wrapper.");
    }

    this.registerColumnBinds();
    const root = document.createElement("div");
    root.className = "hgx";
    root.style.setProperty?.("--hgx-option-selection-background-color", this.selectionBackgroundColor);
    root.style.setProperty?.("--hgx-option-selection-text-color", this.selectionTextColor);
    root.tabIndex = 0;
    root.setAttribute("role", "grid");
    this.bindMessage(root, "grid", "aria-label");
    root.setAttribute("aria-rowcount", `${this.dataStore.getRowCount()}`);
    root.setAttribute("aria-colcount", `${this.columnModels.length}`);
    root.addEventListener("keydown", this.onGridKeyDown);
    root.style.setProperty("--hgx-row-height", `${this.heightOptions.rowHeight}px`);
    const table = document.createElement("div");
    table.className = "hgx__table";
    const head = document.createElement("div");
    head.className = "hgx__head";
    head.setAttribute("role", "rowgroup");
    const body = document.createElement("div");
    body.className = "hgx__body";
    body.setAttribute("role", "rowgroup");
    const row = document.createElement("div");
    row.className = "hgx__empty-row";
    const cell = document.createElement("div");
    cell.className = "hgx__empty-cell";
    cell.style.width = "100%";
    cell.textContent = this.noDataText();
    row.append(cell);
    body.append(row);
    const scrollContainer = document.createElement("div");
    scrollContainer.className = this.allowScrollChaining ? "hgx__viewport hgx__viewport--chain-scroll" : "hgx__viewport";
    // Chromium's native containment keeps normal scrolling off the blocking wheel path.
    const nativeContainment = /\b(?:Chrome|HeadlessChrome|Chromium)\//.test(globalThis.navigator?.userAgent ?? "") &&
      globalThis.CSS?.supports("overscroll-behavior", "contain");
    this.wheelContainmentFallback = !nativeContainment;
    if (this.wheelContainmentFallback) scrollContainer.addEventListener("wheel", this.onViewportWheel, {passive: false});
    const topSpacer = document.createElement("div");
    topSpacer.className = "hgx__virtual-top";
    topSpacer.setAttribute("aria-hidden", "true");
    const bottomSpacer = document.createElement("div");
    bottomSpacer.className = "hgx__virtual-bottom";
    bottomSpacer.setAttribute("aria-hidden", "true");
    table.append(head, topSpacer, body, bottomSpacer);
    scrollContainer.append(table);
    root.append(scrollContainer);
    const resizeGuide = document.createElement("div");
    resizeGuide.className = "hgx__resize-guide";
    resizeGuide.setAttribute("aria-hidden", "true");
    resizeGuide.style.display = "none";
    root.append(resizeGuide);
    const dimmedOverlay = document.createElement("div");
    dimmedOverlay.className = "hgx__dimmed";
    dimmedOverlay.style.display = "none";
    dimmedOverlay.addEventListener("click", this.closeOptionMenu);
    if (this.wheelContainmentFallback) dimmedOverlay.addEventListener("wheel", this.onOverlayWheel, {passive: false});
    root.append(dimmedOverlay);
    wrapperElement.replaceChildren(root);

    this.wrapper = wrapperElement;
    this.gridRoot = root;
    const scope = themeScopes.get(wrapperElement) ?? root;
    for (const [key, value] of Object.entries(this.themeVariables)) scope.style.setProperty(key, value);
    this.scrollContainer = scrollContainer;
    this.topSpacer = topSpacer;
    this.bottomSpacer = bottomSpacer;
    this.content = table;
    this.head = head;
    this.body = body;
    head.addEventListener("click", this.onHeaderClick);
    head.addEventListener("dblclick", this.onHeaderDoubleClick);
    head.addEventListener("dragstart", this.onHeaderDragStart);
    head.addEventListener("dragend", this.onHeaderDragEnd);
    head.addEventListener("dragover", this.onHeaderDragOver);
    head.addEventListener("dragleave", this.onHeaderDragLeave);
    head.addEventListener("drop", this.onHeaderDrop);
    head.addEventListener("pointerdown", this.onHeaderResizeStart);
    head.addEventListener("pointerover", this.onHeaderPointerOver);
    head.addEventListener("pointerout", this.onHeaderPointerOut);
    body.addEventListener("pointerdown", this.onBodyPointerDown);
    body.addEventListener("pointerover", this.onBodyPointerOver);
    body.addEventListener("click", this.onBodyClick);
    body.addEventListener("dblclick", this.onBodyDoubleClick);
    this.resizeGuide = resizeGuide;
    this.dimmedOverlay = dimmedOverlay;
    this.unsubscribeAppend = this.dataStore.on("beforeAppend", () => !this.isEditing());
    this.unsubscribe = this.dataStore.subscribe((_store, event) => {
      const mapping = event.type === "appendChanged" || event.type === "batchChanged" ? event.rowMapping : undefined;
      const priorTop = mapping ? this.pendingRenderScrollTop ?? this.deferredScrollTop ?? this.verticalOffset() : 0;
      this.cellEvaluationEpoch++;
      if (event.type !== "valueChange") this.syncVerticalMode(this.dataStore.getRowCount());
      const hadActiveCell = this.activeCell !== null;
      const session = this.editSession;
      if (event.type !== "valueChange") this.cancelEdit();
      else if (session) {
        if (event.row === session.row && event.bind === session.bind) {
          if (session.writing) session.committedWrite = true;
          else this.cancelEdit();
        } else if (!session.writing) {
          const config = this.resolveCellEdit(session.row, session.col);
          if (this.editSession === session && !this.sameEditConfig(session.config, config)) this.cancelEdit();
        }
      }
      if (this.destroyed) return;
      let requestedScrollTop: number | undefined;
      const loaded = event.type === "load" || (event.type === "batchChanged" && event.loaded === true);
      if (event.type === "viewChanged" || event.type === "batchChanged") {
        this.pendingSortIndicators = true;
        if (!this.applyingHeaderFilter) this.appliedHeaderFilterSignature = null;
      }
      if (loaded) {
        this.registerColumnBinds();
        this.appliedFilterDescriptions.clear();
        this.appliedHeaderFilterSignature = null;
        this.pendingSortIndicators = true;
        this.allSelected = false;
        this.selectedCells.clear();
        this.selectionAnchor = null;
        this.activeCell = null;
        requestedScrollTop = 0;
        this.structuralRange = null;
        this.pendingScrollCallbackSync = true;
        this.pendingSelectionDom = true;
      } else if (mapping) {
        if (this.allSelected) {
          this.selectedCells.replace({r0: 0, r1: mapping.length - 1,
            cols: [...this.selectedColumnIndexes()].map(col => [col, col])});
          this.allSelected = false;
        }
        this.selectedCells.remapRows(mapping);
        const remap = (cell: {row: number; col: number} | null) => cell && (mapping[cell.row] ?? -1) >= 0
          ? {row: mapping[cell.row], col: cell.col} : null;
        const hadAnchor = this.selectionAnchor !== null;
        this.activeCell = remap(this.activeCell); this.selectionAnchor = remap(this.selectionAnchor);
        const last = this.selectedCells.getLastCell(), first = this.selectedCells.getFirstCell();
        if (!this.activeCell && hadActiveCell && last) this.activeCell = {row: last[0], col: last[1]};
        if (!this.selectionAnchor && hadAnchor && first) this.selectionAnchor = {row: first[0], col: first[1]};
        this.onSelectionPointerUp();
        const anchor = Math.floor(priorTop / this.heightOptions.rowHeight);
        const target = mapping[anchor];
        requestedScrollTop = target !== undefined && target >= 0
          ? target * this.heightOptions.rowHeight + priorTop % this.heightOptions.rowHeight : priorTop;
        this.pendingScrollCallbackSync = true;
      } else if (event.type === "viewChanged" || event.type === "batchChanged") {
        const previous = this.structuralRange;
        const inRenderedRange = previous && event.row >= previous.start && event.row < previous.end;
        const target = Math.max(0, event.row);
        const count = this.dataStore.getRowCount();
        if (!inRenderedRange && (target < count || count === 0) && this.scrollContainer) {
          requestedScrollTop = target * this.heightOptions.rowHeight;
        }
      } else if (event.type === "valueChange") {
        this.invalidate("values");
        return;
      }
      // Store notifications change the data view, not the column/header definition.
      this.reconcileSelection(false);
      this.pendingSelectionDom = true;
      if (this.activeCell || hadActiveCell) this.dataStore.setRowPosition(this.activeCell?.row ?? -1);
      if (requestedScrollTop !== undefined) {
        this.pendingRenderScrollTop = requestedScrollTop;
        this.storeTargetPhysicalTop = this.scrollContainer?.scrollTop;
        this.failedRenderPosition = null;
      }
      // Subsequent notifications use the pending viewport, just as they used
      // the preceding synchronous render before Store DOM work was batched.
      const headerHeight = this.renderedRange?.headerHeight ?? 0;
      this.structuralRange = structuralHitTestRowRange(this.dataStore.getRowCount(), this.heightOptions.rowHeight,
        Math.max(0, (this.wrapper?.clientHeight ?? 0) - headerHeight),
        this.pendingRenderScrollTop ?? this.verticalOffset(), this.heightOptions.overscanRows);
      this.invalidate("body");
    });
    scrollContainer.addEventListener("scroll", this.onScroll, {passive: true});
    this.syncVerticalMode(this.dataStore.getRowCount());
    try {
      this.redrawAll();
      if (!this.destroyed) this.syncScrollCallbackPosition();
    } finally {
      // A mounted Grid keeps its platform subscriptions even if its first
      // render throws. The failure snapshot suppresses initial observer retry.
      if (!this.destroyed) {
        if (typeof ResizeObserver === "function") {
          this.resizeObserver = new ResizeObserver(this.onResize);
          this.resizeObserver.observe(wrapperElement);
          this.resizeObserver.observe(head);
        }
        this.pixelAlignment = installGridPixelAlignment(root, wrapperElement);
      }
    }
  }

  /** Changes the empty-state message. Omit it to use the default for each language. */
  setNoDataMessage(message?: HGridXNoDataMessage): void {
    this.noDataMessage = typeof message === "object" && message !== null
      ? Object.assign(Object.create(null), Object.fromEntries(Object.entries(message).map(([code, text]) => [code.toLowerCase(), text])))
      : message;
    this.updateNoDataText();
  }

  /** Flushes pending updates and rebuilds Header and Body synchronously. */
  redrawAll(): void {
    if (!this.head || !this.body) return;
    this.invalidate("header", false);
    this.flush();
  }

  /** Flushes Body updates synchronously; Store notifications normally update DOM on the next frame. */
  redrawBody(): void {
    if (!this.body) return;
    this.renderBody();
  }

  private hasPendingRender(): boolean {
    return this.pendingHeader || this.pendingBody || this.pendingValues || this.pendingSortIndicators;
  }

  private invalidate(kind: "header" | "body" | "values", defer = true): void {
    if (this.destroyed || !this.body) return;
    this.cellEvaluationEpoch++;
    // A value-only refresh must also restore the full window after a fast scroll.
    if (this.overscanRestoreFrame !== null) {
      this.cancelOverscanRestore();
      this.pendingBody = true;
    }
    if (kind === "header") this.pendingHeader = true;
    if (kind !== "values") {
      this.pendingBody = true;
      this.pendingForceBody = true;
    } else this.pendingValues = true;
    if (defer) this.scheduleRender();
  }

  private scheduleRender(): void {
    if (this.destroyed || this.renderFrame !== null || !this.hasPendingRender()) return;
    const version = ++this.renderFrameVersion;
    this.renderFrame = requestAnimationFrame(() => {
      if (this.destroyed || version !== this.renderFrameVersion) return;
      this.renderFrame = null;
      this.flush();
    });
  }

  private cancelRenderFrame(): void {
    if (this.renderFrame !== null) cancelAnimationFrame(this.renderFrame);
    this.renderFrame = null;
    this.renderFrameVersion++;
  }

  private flush(): void {
    if (this.destroyed || this.flushingRender || !this.body || !this.hasPendingRender()) return;
    // A new DOM position supersedes the target retained by a failed attempt,
    // including synchronous redraw before the browser delivers its scroll event.
    const failedPosition = this.failedRenderPosition;
    if (failedPosition && this.scrollContainer && this.pendingRenderScrollTop === failedPosition.target) {
      const resized = failedPosition.height !== this.wrapper?.clientHeight || failedPosition.width !== this.wrapper?.clientWidth;
      const clamped = Math.min(failedPosition.top, Math.max(0, this.scrollContainer.scrollHeight - this.scrollContainer.clientHeight));
      if (failedPosition.top !== this.scrollContainer.scrollTop &&
          !(resized && Math.abs(clamped - this.scrollContainer.scrollTop) <= 0.5)) this.pendingRenderScrollTop = undefined;
    }
    if (this.storeTargetPhysicalTop !== undefined && this.scrollContainer &&
        this.scrollContainer.scrollTop !== this.storeTargetPhysicalTop &&
        this.wrapper?.clientHeight && this.wrapper.clientWidth) this.pendingRenderScrollTop = undefined;
    this.storeTargetPhysicalTop = undefined;
    this.failedRenderPosition = null;
    this.cancelRenderFrame();
    const header = this.pendingHeader, body = this.pendingBody, values = this.pendingValues;
    const force = this.pendingForceBody, sortIndicators = this.pendingSortIndicators;
    const scrollTop = this.pendingRenderScrollTop, syncScroll = this.pendingScrollCallbackSync;
    const selectionDom = this.pendingSelectionDom;
    this.pendingHeader = this.pendingBody = this.pendingValues = this.pendingForceBody = this.pendingSortIndicators = false;
    this.pendingRenderScrollTop = undefined;
    this.pendingScrollCallbackSync = false;
    this.pendingSelectionDom = false;
    this.flushingRender = true;
    this.cellDisplayTypes.clear();
    this.computedCellValues.clear();
    this.suppressionEditTypes.clear();
    let failed = false;
    try {
      // Viewport-only and value-only work cannot change selectable coordinates.
      // Store view notifications reconcile synchronously; their forced Body work,
      // column/Header changes and explicit redraw still preserve the redraw contract.
      if (header || force || sortIndicators || selectionDom) {
        const previousActiveRow = this.activeCell?.row ?? -1;
        this.reconcileSelection();
        const activeRow = this.activeCell?.row ?? -1;
        if (activeRow !== previousActiveRow) this.dataStore.setRowPosition(activeRow);
      }
      // load may leave an already-empty selection unchanged in reconciliation,
      // but its previous rendered snapshot still has to be cleared.
      if (selectionDom) this.updateSelectionDom();
      if (header) this.renderHeader();
      else if (sortIndicators) this.syncHeaderSortIndicators();
      if (this.destroyed) return;
      if (body) this.renderBodyNow(force || values, scrollTop);
      else if (values) this.refreshRenderedRows();
      if (this.destroyed) return;
      if (body && this.head && this.scrollContainer) {
        const minWidth = `${this.scrollContainer.clientWidth}px`;
        if (this.head.style.minWidth !== minWidth) this.head.style.minWidth = minWidth;
      }
      this.positionEditor();
      if (this.destroyed) return;
      if (syncScroll) this.syncScrollCallbackPosition();
      if (header || force || values) this.pixelAlignment?.request();
    } catch (error) {
      if (error === obsoleteCellRender) {
        if (!this.destroyed) this.pendingBody = this.pendingForceBody = true;
        return;
      }
      failed = true;
      this.cancelRenderFrame();
      if (!this.destroyed) {
        this.pendingHeader ||= header;
        this.pendingBody = this.pendingForceBody = true;
        this.pendingSortIndicators ||= sortIndicators;
        this.pendingSelectionDom ||= selectionDom;
        this.pendingScrollCallbackSync ||= syncScroll;
        this.pendingRenderScrollTop ??= scrollTop;
        this.cancelScrollFrame();
        if (this.scrollContainer && this.wrapper) this.failedRenderPosition = {
          top: this.scrollContainer.scrollTop, left: this.scrollContainer.scrollLeft,
          width: this.wrapper.clientWidth, height: this.wrapper.clientHeight,
          headerHeight: this.head?.getBoundingClientRect().height ?? 0, target: this.pendingRenderScrollTop
        };
      }
      throw error;
    } finally {
      this.cellDisplayTypes.clear();
      this.computedCellValues.clear();
      this.suppressionEditTypes.clear();
      this.flushingRender = false;
      if (!failed) this.scheduleRender();
    }
    const created = this.pendingHeaderCreated;
    this.pendingHeaderCreated = null;
    if (created) this.emitEvent("headerRender", created);
    this.notifyViewport();
  }

  /** Returns the visible logical range; null before mount, after destroy or while hidden. */
  getViewportInfo(): Readonly<HGridXViewportInfo> | null {
    if (this.destroyed || !this.scrollContainer || !this.wrapper?.clientHeight || !this.wrapper.clientWidth) return null;
    const height = Math.max(0, this.scrollContainer.clientHeight - this.getHeaderHeight());
    if (!height) return null;
    const count = this.dataStore.getRowCount(), top = Math.max(0, this.verticalOffset());
    return Object.freeze({visibleStartRow: count ? Math.min(count - 1, Math.floor(top / this.heightOptions.rowHeight)) : 0,
      visibleEndRowExclusive: Math.min(count, Math.ceil((top + height) / this.heightOptions.rowHeight)), viewRowCount: count});
  }

  private notifyViewport(): void {
    if (this.destroyed || !this.eventsEnabled || !this.eventHandlers.get("viewportChange")?.length) return;
    const viewport = this.getViewportInfo();
    const signature = viewport ? `${viewport.visibleStartRow}/${viewport.visibleEndRowExclusive}/${viewport.viewRowCount}` : "hidden";
    if (signature === this.viewportSignature) return;
    this.viewportSignature = signature;
    this.emitEvent("viewportChange", {viewport});
  }

  /** Reveals display row/column coordinates without selecting. */
  ensureCellVisible(rowIndex: number, colIndex: number): void {
    if (!this.canNavigate() || !Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= this.dataStore.getRowCount() ||
        !this.isVisibleColumn(colIndex)) return;
    const root = this.scrollContainer!;
    const viewport = Math.max(0, root.clientHeight - this.getHeaderHeight());
    const target = revealScrollOffset(rowIndex * this.heightOptions.rowHeight, this.heightOptions.rowHeight, viewport, this.largeScroll ? this.verticalOffset() : root.scrollTop);
    this.cancelScrollFrame();
    this.renderBody(false, target);
    this.ensureColumnVisible(colIndex);
  }

  /** Scrolls horizontally as far as needed to bring a display column into view. */
  ensureColumnVisible(colIndex: number): void {
    this.flush();
    if (!this.canNavigate() || !this.isVisibleColumn(colIndex)) return;
    const fixedBoundary = this.getFixedColumnIndex();
    if (colIndex <= fixedBoundary) return;
    const root = this.scrollContainer!;
    const layout = this.getColumnLayout();
    const fixedWidth = fixedBoundary >= 0
      ? layout.offsets[fixedBoundary] + this.columnWidth(this.columnModels[fixedBoundary].column.width)
      : 0;
    const start = layout.offsets[colIndex];
    this.setHorizontalScrollPosition(revealScrollOffset(start - fixedWidth, this.columnWidth(this.columnModels[colIndex].column.width),
      Math.max(0, root.clientWidth - fixedWidth), root.scrollLeft));
  }

  /** Sets the horizontal scroll position in CSS pixels, clamped to the scrollable range. */
  setHorizontalScrollPosition(scrollLeft: number): void {
    this.flush();
    if (!this.canNavigate() || typeof scrollLeft !== "number" || !Number.isFinite(scrollLeft)) return;
    const width = this.getColumnLayout().total;
    const root = this.scrollContainer!;
    root.scrollLeft = Math.min(Math.max(0, scrollLeft), Math.max(0, (root.scrollWidth ?? width) - root.clientWidth));
    this.retainedScrollLeft = root.scrollLeft;
    if (this.columnVirtualScroll && !this.flushingRender) {
      const columns = this.bodyColumnIndexes(root.scrollLeft);
      if (columns.length !== this.renderedBodyColumns.length || columns.some((column, index) => column !== this.renderedBodyColumns[index])) {
        this.renderBody(false);
      }
    }
  }

  /** Restores the saved vertical scroll position at a row boundary within the current display range. */
  restoreScroll(): void {
    if (!this.canNavigate()) return;
    const visibleRows = Math.floor(Math.max(0, this.wrapper!.clientHeight - this.getHeaderHeight()) / this.heightOptions.rowHeight);
    const maximumRestoreScrollTop = Math.max(0, (Math.max(this.dataStore.getRowCount() - visibleRows, 0) - 1) * this.heightOptions.rowHeight);
    const target = Math.min(Math.floor((this.pendingRenderScrollTop ?? this.renderedScrollTop) / this.heightOptions.rowHeight) * this.heightOptions.rowHeight, maximumRestoreScrollTop);
    this.cancelScrollFrame();
    this.renderBody(true, target);
  }

  private canNavigate(): boolean {
    return !this.destroyed && this.scrollContainer !== null && this.wrapper !== null &&
      this.wrapper.clientHeight > 0 && this.wrapper.clientWidth > 0;
  }

  private isVisibleColumn(index: number): boolean {
    return Number.isInteger(index) && index >= 0 && index < this.columnModels.length && this.columnWidth(this.columnModels[index].column.width) > 0;
  }

  private cancelScrollFrame(): void {
    if (this.scrollFrame !== null) cancelAnimationFrame(this.scrollFrame);
    this.scrollFrame = null;
    this.cancelOverscanRestore();
  }

  private cancelOverscanRestore(): void {
    if (this.overscanRestoreFrame !== null) cancelAnimationFrame(this.overscanRestoreFrame);
    this.overscanRestoreFrame = null;
  }

  private scheduleOverscanRestore(): void {
    this.overscanRestoreFrame = requestAnimationFrame(() => {
      this.overscanRestoreFrame = null;
      if (!this.eventsEnabled || !this.canNavigate() || this.verticalOffset() !== this.renderedScrollTop) return;
      // Restore DOM coverage only; this is not another scroll input/callback.
      this.renderBody(false);
    });
  }

  private syncScrollCallbackPosition(): void {
    this.callbackScrollTop = this.verticalOffset();
    this.callbackScrollLeft = this.scrollContainer?.scrollLeft ?? 0;
  }

  private notifyScrollPosition(): void {
    if (!this.eventsEnabled || !this.canNavigate()) return;
    const scrollTop = this.verticalOffset(), scrollLeft = this.scrollContainer!.scrollLeft;
    const verticalChanged = scrollTop !== this.callbackScrollTop;
    const horizontalChanged = scrollLeft !== this.callbackScrollLeft;
    this.positionEditor();
    if (!this.eventsEnabled || !this.canNavigate()) return;
    this.syncScrollCallbackPosition();
    if (verticalChanged) this.emitEvent("verticalScroll", {scrollTop, scrollLeft});
    if (horizontalChanged) this.emitEvent("horizontalScroll", {scrollTop, scrollLeft});
  }

  private getHeaderHeight(): number {
    return this.headerHeight;
  }

  private measureHeaderHeight(): void {
    const measured = this.head?.getBoundingClientRect?.().height;
    this.headerHeight = measured !== undefined ? measured / this.layoutScale(this.gridRoot).y :
      Array.from({length: this.normalizedHeaderLabels().depth}, (_, index) => headerRowHeight(this.heightOptions.headerHeight, index))
        .reduce((sum, height) => sum + height, 0);
    this.syncToastHeaderOffset();
  }

  private layoutScale(element: HTMLElement | null): {x: number; y: number} {
    const rect = element?.getBoundingClientRect?.();
    if (!element || !rect || typeof getComputedStyle !== "function") return {x: 1, y: 1};
    const css = getComputedStyle(element);
    const size = (axis: "width" | "height", edges: string[]) => {
      let value = parseFloat(css[axis]);
      if (css.boxSizing !== "border-box") for (const edge of edges) value += parseFloat(css.getPropertyValue(edge)) || 0;
      return value;
    };
    const width = size("width", ["padding-left", "padding-right", "border-left-width", "border-right-width"]);
    const height = size("height", ["padding-top", "padding-bottom", "border-top-width", "border-bottom-width"]);
    return {x: rect.width > 0 && width > 0 ? rect.width / width : 1,
      y: rect.height > 0 && height > 0 ? rect.height / height : 1};
  }

  /** Releases Grid DOM, subscriptions, listeners and editors. Does not dispose the external Store. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.cleanupRenderedCells();
    this.cancelEdit();
    this.cancelRenderFrame();
    this.pendingHeader = this.pendingBody = this.pendingValues = this.pendingForceBody = this.pendingSortIndicators = false;
    this.pendingRenderScrollTop = undefined;
    this.pendingScrollCallbackSync = false;
    this.pendingSelectionDom = false;
    this.pendingHeaderCreated = null;
    this.failedRenderPosition = null;
    this.onSelectionPointerUp();
    this.pixelAlignment?.dispose();
    this.pixelAlignment = null;
    this.closeOptionMenu();
    this.optionMenu?.remove();
    this.optionMenu = null;
    this.optionMenuMousePosition = null;
    this.filterPopup?.removeEventListener("wheel", this.onFilterPopupWheel);
    this.filterPopup?.remove();
    this.filterPopup = null;
    this.filterPopupList = null;
    this.optionColumnIndex = null;
    this.hideToast();
    this.toastElement?.removeEventListener("pointerdown", this.onToastPointerDown);
    this.toastElement?.removeEventListener("click", this.onToastClick);
    this.onResizeEnd();
    this.cancelHeaderDrag();
    this.scrollContainer?.removeEventListener("scroll", this.onScroll);
    this.scrollContainer?.removeEventListener("wheel", this.onLargeWheel);
    this.scrollContainer?.removeEventListener("wheel", this.onViewportWheel);
    this.largeScroll = null;
    this.cancelScrollFrame();
    this.cancelColumnResizeCallbacks();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.hiddenObservationArmed = false;
    this.storeTargetPhysicalTop = undefined;
    this.headerHeight = 0;
    if (this.resizeFrame !== null) cancelAnimationFrame(this.resizeFrame);
    this.resizeFrame = null;
    this.deferredScrollTop = null;
    this.deferredStoreTarget = false;
    this.deferredPhysicalTop = null;
    this.deferredScrollLeft = null;
    this.renderedRange = null;
    this.structuralRange = null;
    this.renderedBodyColumns = [];
    this.unsubscribeAppend?.(); this.unsubscribeAppend = null;
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.clearActiveDescendant();
    this.dimmedOverlay?.removeEventListener("click", this.closeOptionMenu);
    this.dimmedOverlay?.removeEventListener("wheel", this.onOverlayWheel);
    this.wrapper?.replaceChildren();
    this.gridRoot?.removeEventListener("keydown", this.onGridKeyDown);
    this.head?.removeEventListener("click", this.onHeaderClick);
    this.head?.removeEventListener("dblclick", this.onHeaderDoubleClick);
    this.head?.removeEventListener("dragstart", this.onHeaderDragStart);
    this.head?.removeEventListener("dragend", this.onHeaderDragEnd);
    this.head?.removeEventListener("dragover", this.onHeaderDragOver);
    this.head?.removeEventListener("dragleave", this.onHeaderDragLeave);
    this.head?.removeEventListener("drop", this.onHeaderDrop);
    this.head?.removeEventListener("pointerdown", this.onHeaderResizeStart);
    this.head?.removeEventListener("pointerover", this.onHeaderPointerOver);
    this.head?.removeEventListener("pointerout", this.onHeaderPointerOut);
    this.body?.removeEventListener("pointerdown", this.onBodyPointerDown);
    this.body?.removeEventListener("pointerover", this.onBodyPointerOver);
    this.body?.removeEventListener("click", this.onBodyClick);
    this.body?.removeEventListener("dblclick", this.onBodyDoubleClick);
    this.wrapper = null;
    this.gridRoot = null;
    this.scrollContainer = null;
    this.topSpacer = null;
    this.bottomSpacer = null;
    this.content = null;
    this.head = null;
    this.body = null;
    this.noDataCell = null;
    this.resizeGuide = null;
    this.toastElement = null;
    this.messageListeners.clear();
    this.dimmedOverlay = null;
    this.dragRange = null;
    this.selectedCells.clear();
    this.renderedCellRows.clear();
    this.renderedCellSelections.clear();
    this.renderedSelectedCells.clear();
    this.renderedActiveCell = null;
    this.renderedAllSelected = false;
    this.selectionAnchor = null;
    this.activeCell = null;
    this.allSelected = false;
    this.eventHandlers.clear();
    this.eventOriginalHandlers.clear();
    this.dragHeaders = [];
    if (typeof document.removeEventListener === "function") {
      document.removeEventListener("click", this.closeOptionMenu, true);
      document.removeEventListener("keydown", this.onOptionKeyDown);
    }
  }

  private renderHeader(): void {
    if (!this.head) return;
    this.cancelHeaderDrag();
    this.dragHeaders = [];
    this.head.replaceChildren();
    const labels = this.normalizedHeaderLabels();
    const selectedColumns = this.selectedColumnIndexes();
    const visibleColumns = this.columnModels
      .map((_column, index) => index)
      .filter(index => this.columnWidth(this.columnModels[index].column.width) > 0);
    const columnLayout = this.getColumnLayout();
    const fixedColumnIndex = this.getFixedColumnIndex();
    const lastVisibleFixedColumn = visibleColumns.filter(index => index <= fixedColumnIndex).at(-1);
    const fixedWidth = visibleColumns
      .filter(index => index <= fixedColumnIndex)
      .reduce((sum, index) => sum + this.columnWidth(this.columnModels[index].column.width), 0);
    if (this.content) this.content.style.width = visibleColumns.length
      ? `${visibleColumns.reduce((sum, index) => sum + this.columnWidth(this.columnModels[index].column.width), 0)}px`
      : "100%";
    const coveredUntil = new Map<number, number>();
    let headerTop = 0;

    for (let rowIndex = 0; rowIndex < labels.depth; rowIndex++) {
      let rowFlowEnd = 0;
      const row = document.createElement("div");
      row.className = "hgx__header-row";
      row.setAttribute("role", "row");
      row.style.height = `${headerRowHeight(this.heightOptions.headerHeight, rowIndex)}px`;
      for (let position = 0; position < visibleColumns.length;) {
        const startColumn = visibleColumns[position];
        if ((coveredUntil.get(startColumn) ?? -1) >= rowIndex) {
          position++;
          continue;
        }

        const title = labels.columns[startColumn][rowIndex];
        let colSpan = 1;
        while (position + colSpan < visibleColumns.length) {
          const nextColumn = visibleColumns[position + colSpan];
          if ((coveredUntil.get(nextColumn) ?? -1) >= rowIndex ||
              labels.columns[nextColumn][rowIndex] !== title) break;
          colSpan++;
        }

        let rowSpan = 1;
        while (rowIndex + rowSpan < labels.depth) {
          let matches = true;
          for (let offset = 0; offset < colSpan; offset++) {
            const columnIndex = visibleColumns[position + offset];
            if ((coveredUntil.get(columnIndex) ?? -1) >= rowIndex + rowSpan ||
                labels.columns[columnIndex][rowIndex + rowSpan] !== title) {
              matches = false;
              break;
            }
          }
          if (!matches) break;
          rowSpan++;
        }

        const cell = document.createElement("div");
        cell.className = "hgx__header-cell";
        cell.setAttribute("role", "columnheader");
        cell.setAttribute("aria-colindex", `${startColumn + 1}`);

        const lineCount = title.split("\n").length;
        const text = document.createElement("span");
        text.className = "hgx__header-text";
        if (lineCount > 1) text.classList.add("hgx__header-text--multiline");
        text.textContent = title;
        cell.append(text);
        cell.setAttribute("aria-colspan", `${colSpan}`);
        cell.setAttribute("aria-rowspan", `${rowSpan}`);
        let height = 0;
        for (let offset = 0; offset < rowSpan; offset++) {
          height += headerRowHeight(this.heightOptions.headerHeight, rowIndex + offset);
        }
        cell.style.height = `${height}px`;
        cell.style.top = `${headerTop}px`;
        // Two lines and the bottom border fit in the default 32px header.
        const lineHeight = Math.max(0, Math.min(lineCount > 1 ? 15 : 16, height - 1));
        cell.style.lineHeight = `${lineHeight}px`;
        cell.style.paddingTop = `${Math.max(0, (height - 1 - lineHeight * lineCount) / 2)}px`;
        const headerAlign = this.sharedHeaderAlign(visibleColumns.slice(position, position + colSpan));
        if (headerAlign) cell.style.textAlign = headerAlign;
        this.initializeCellWidth(cell, visibleColumns
          .slice(position, position + colSpan)
          .reduce((width, columnIndex) => width + this.columnWidth(this.columnModels[columnIndex].column.width), 0));
        if (Number.parseFloat(cell.style.width) < 1) cell.classList.add("hgx__header-cell--subpixel");
        const headerColumns = visibleColumns.slice(position, position + colSpan);
        const firstHeaderColumn = headerColumns[0];
        const lastHeaderColumn = headerColumns.at(-1)!;
        // Native rowspan used to reserve these slots in the following rows.
        // Keep that space explicitly while sticky offsets remain viewport-based.
        const columnStart = columnLayout.offsets[firstHeaderColumn];
        if (columnStart > rowFlowEnd) cell.style.marginLeft = `${columnStart - rowFlowEnd}px`;
        rowFlowEnd = columnLayout.offsets[lastHeaderColumn] + this.columnWidth(this.columnModels[lastHeaderColumn].column.width);
        cell.dataset.columnStart = `${firstHeaderColumn}`;
        cell.dataset.columnEnd = `${lastHeaderColumn}`;
        cell.dataset.headerRowIndex = `${rowIndex}`;
        cell.dataset.headerText = title;
        if (headerColumns.some(index => selectedColumns.has(index))) {
          cell.classList.add("hgx__header-cell--selected");
        }
        this.dragHeaders.push({
          cell, content: text, row: rowIndex, rowEnd: rowIndex + rowSpan,
          start: firstHeaderColumn, end: lastHeaderColumn + 1
        });
        if (this.columnDraggable && rowIndex === 0) {
          const canDrag = !this.columnModels[firstHeaderColumn].column.noDrag && firstHeaderColumn > fixedColumnIndex;
          cell.draggable = canDrag;
          if (canDrag) cell.classList.add("hgx__header-cell--draggable");
        }
        if (firstHeaderColumn <= fixedColumnIndex) {
          cell.style.position = "sticky";
          const headerWidth = headerColumns.reduce(
            (width, columnIndex) => width + this.columnWidth(this.columnModels[columnIndex].column.width), 0
          );
          const fixedLeft = lastHeaderColumn <= fixedColumnIndex
            ? visibleColumns
              .filter(columnIndex => columnIndex < firstHeaderColumn)
              .reduce((width, columnIndex) => width + this.columnWidth(this.columnModels[columnIndex].column.width), 0)
            : fixedWidth - headerWidth;
          cell.style.left = `${fixedLeft}px`;
          cell.style.zIndex = "3";
          if (this.showFixedHeaderIndicator) {
            cell.classList.add("hgx__header-cell--fixed");
            if (lastHeaderColumn === lastVisibleFixedColumn) cell.classList.add("hgx__header-cell--fixed-end");
          }
        }
        {
          const hiddenBefore = firstHeaderColumn > 0 && this.columnWidth(this.columnModels[firstHeaderColumn - 1].column.width) === 0
            ? firstHeaderColumn - 1 : null;
          const attachResize = (handle: HTMLElement, targetIndex: number): void => {
            handle.setAttribute("aria-hidden", "true");
            handle.dataset.resizeColumnIndex = `${targetIndex}`;
            cell.append(handle);
          };
          const handle = document.createElement("span");
          handle.className = "hgx__column-resizer";
          attachResize(handle, lastHeaderColumn);
          if (hiddenBefore !== null) {
            const reopenHandle = document.createElement("span");
            reopenHandle.className = "hgx__column-reopen";
            attachResize(reopenHandle, hiddenBefore);
          }
        }
        row.append(cell);

        if (rowSpan > 1) {
          for (let offset = 0; offset < colSpan; offset++) {
            coveredUntil.set(visibleColumns[position + offset], rowIndex + rowSpan - 1);
          }
        }
        position += colSpan;
      }
      this.head.append(row);
      headerTop += headerRowHeight(this.heightOptions.headerHeight, rowIndex);
    }
    if (typeof this.head.querySelectorAll === "function" && this.eventHandlers.get("headerRender")?.length) {
      const headerRows = Array.from(this.head.querySelectorAll(".hgx__header-row"));
      const headerCells = Array.from(this.head.querySelectorAll(".hgx__header-cell")).map(element => {
        const header = element as HTMLElement;
        const col = Number(header.dataset.columnStart);
        return {
          element,
          row: header.parentElement ? headerRows.indexOf(header.parentElement) : -1,
          col,
          bind: fieldBind(this.columnModels[col]?.column),
          text: header.textContent ?? ""
        };
      });
      this.pendingHeaderCreated = {headerCells};
    }
    if (this.destroyed || !this.head) return;
    if (!this.headerOptionOpened) {
      this.measureHeaderHeight();
      return;
    }
    const filterRow = document.createElement("div");
    filterRow.className = "hgx__filter-row";
    filterRow.setAttribute("role", "row");
    filterRow.style.height = "28px";
    for (const [position, index] of visibleColumns.entries()) {
      const filterCell = document.createElement("div");
      filterCell.className = "hgx__filter-cell";
      filterCell.setAttribute("role", "gridcell");
      filterCell.setAttribute("aria-colindex", `${index + 1}`);
      filterCell.style.top = `${headerTop}px`;
      this.initializeCellWidth(filterCell, this.columnWidth(this.columnModels[index].column.width), 4);
      if (index <= fixedColumnIndex) {
        filterCell.style.position = "sticky";
        filterCell.style.left = `${visibleColumns
          .slice(0, position)
          .reduce((width, columnIndex) => width + this.columnWidth(this.columnModels[columnIndex].column.width), 0)}px`;
        filterCell.style.zIndex = "4";
        filterCell.classList.add("hgx__filter-cell--fixed");
      }
      const model = this.columnModels[index];
      const hasFilter = Boolean(filterBinding(model.column)) && !model.column.noFilter;
      if (hasFilter) {
        const input = document.createElement("input");
        input.type = "text";
        input.className = "hgx__filter-input";
        input.dataset.columnIndex = `${index}`;
        input.value = model.filterInputValue ?? "";
        this.bindMessage(input, "columnFilter", "aria-label", () => {
          const {text} = model.column;
          return {column: fieldBind(model.column) ?? (typeof text === "string" ? text : text?.at(-1)) ?? this.getMessage("column")};
        });
        let composing = false;
        input.addEventListener("input", () => {
          if (!this.eventsEnabled || this.destroyed || !this.head?.contains(input)) return;
          model.filterInputValue = input.value;
        });
        const commit = (): void => {
          if (!this.eventsEnabled || this.destroyed || !this.headerOptionOpened || !this.head?.contains(input)) return;
          model.filterInputValue = input.value;
          this.applyHeaderInputFilter();
        };
        input.addEventListener("compositionstart", () => { composing = true; });
        input.addEventListener("compositionend", () => { composing = false; });
        input.addEventListener("keydown", (event: KeyboardEvent) => {
          event.stopPropagation();
          if (event.key !== "Enter" || composing || event.isComposing || event.keyCode === 229) return;
          event.preventDefault();
          commit();
        });
        input.addEventListener("blur", commit);
        filterCell.append(input);
      }
      if (hasFilter) {
        const option = document.createElement("button");
        option.className = "hgx__header-option";
        option.dataset.columnIndex = `${index}`;
        option.type = "button";
        option.addEventListener("click", (event: MouseEvent) => {
          event.stopPropagation();
          this.openOptionMenu(index, option, event);
        });
        filterCell.append(option);
      }
      filterRow.append(filterCell);
    }
    this.head.append(filterRow);
    this.syncHeaderSortIndicators();
    this.measureHeaderHeight();
  }

  private applyHeaderInputFilter(): void {
    if (!this.eventsEnabled || this.destroyed) return;
    for (const model of this.columnModels) {
      const {column} = model;
      if (filterBinding(column) && !column.noFilter && this.columnWidth(column.width) > 0) {
        model.filter.text = model.filterInputValue ?? "";
      }
    }
    this.applyGridFilters();
  }

  private clearFilterState(model?: ColumnModel<T>): void {
    for (const target of model ? [model] : this.columnModels) {
      target.filter = {};
      delete target.filterInputValue;
      delete target.filterSelectedValues;
    }
    for (const input of Array.from(this.head?.querySelectorAll<HTMLInputElement>(".hgx__filter-input") ?? [])) {
      if (!model || this.columnModels[Number(input.dataset.columnIndex)]?.id === model.id) input.value = "";
    }
    this.appliedHeaderFilterSignature = null;
    this.closeFilterPopup();
  }

  private refreshOwnedHeaderFilters(): void {
    if (this.dataStore.hasFilterPredicate(this.headerFilterPredicates)) this.applyGridFilters();
  }

  private applyGridFilters(force = false, ownedClear = false): boolean {
    const conditions = this.columnModels
      .flatMap(({id, column, filter}, col) => {
        const bind = filterBinding(column);
        return bind && !column.noFilter ? [{
          id,
          bind,
          col,
          parts: this.columnWidth(column.width) > 0
            ? (filter.text ?? "").split(this.filterSeparator).map(value => value.trim()).filter(Boolean)
            : [],
          values: filter.values ? new Set(filter.values) : undefined,
          combo: usesComboFilter(column)
        }] : [];
      })
      .filter(condition => condition.parts.length > 0 || condition.values?.size);
    const signature = JSON.stringify(conditions.map(({id, bind, col, parts, values, combo}) => ({
      id, bind: typeof bind === "string" ? bind : undefined, col: typeof bind === "function" ? col : undefined, parts, combo,
      values: values ? [...values].sort() : undefined})));
    if (!force && signature === this.appliedHeaderFilterSignature) return true;
    const revision = ++this.headerFilterRevision;
    const wasApplying = this.applyingHeaderFilter;
    this.applyingHeaderFilter = true;
    try {
      let applied = true;
      if (!conditions.length) {
        if (!ownedClear || this.dataStore.hasFilterPredicate(this.headerFilterPredicates)) {
          applied = this.dataStore.resetFilter();
        }
      } else {
        const owner = new WeakRef(this);
        let evaluating = true;
        const predicate: Parameters<HGridXStore<T>["filterData"]>[0] = function(row, rowIndex, view) {
          const matched = conditions.every(({bind, col, parts, values, combo}) => {
            const value = typeof bind === "function"
              ? bind({store: view, row: rowIndex, col, bind: undefined, purpose: "filter"})
              : Object.hasOwn(row, bind) ? (row as Record<string, unknown>)[bind] : undefined;
            return (!parts.length || parts.some(part => String(value).includes(part))) &&
              (!values || values.has(filterValueKey(value, combo)));
          });
          const grid = owner.deref();
          const accepted = matched && (!grid || grid.matchesHeaderFilterCallbacks(row, rowIndex));
          if (evaluating && grid && (grid.destroyed || revision !== grid.headerFilterRevision)) throw supersededHeaderFilter;
          return accepted;
        };
        this.headerFilterPredicates.add(predicate);
        try { applied = this.dataStore.filterData(predicate); }
        finally { evaluating = false; }
      }
      if (revision !== this.headerFilterRevision || this.destroyed) return false;
      this.appliedHeaderFilterSignature = applied ? signature : null;
      if (applied) {
        this.appliedFilterDescriptions = new Map(conditions.map(({id, parts, values, combo}) => [id, () => {
          const descriptions: string[] = [];
          if (parts.length) descriptions.push(this.getMessage("filterText", {values: parts.join(this.getMessage("filterOr"))}));
          if (values?.size) {
            const options = combo ? this.columnModels.find(model => model.id === id)?.column.comboOptions : undefined;
            descriptions.push(this.getMessage("filterValues", {
              values: [...values].map(key => this.filterValueLabel(key, options)).join(", ")
            }));
          }
          return this.getMessage("filterAppliedSummary", {conditions: descriptions.join(this.getMessage("filterAnd"))});
        }]));
        this.syncHeaderSortIndicators();
      }
      return applied;
    } catch (error) {
      if (error === supersededHeaderFilter) return false;
      if (revision === this.headerFilterRevision) this.appliedHeaderFilterSignature = null;
      throw error;
    } finally {
      this.applyingHeaderFilter = wasApplying;
    }
  }

  private matchesHeaderFilterCallbacks(rowData: T, rowIndex: number): boolean {
    const handlers = [...(this.eventHandlers.get("filterRow") ?? [])];
    if (this.destroyed || !this.eventsEnabled || !handlers.length) return true;
    const snapshot = this.eventSnapshot("filterRow", {rowData, rowIndex});
    for (const handler of handlers) {
      if (this.destroyed || !this.eventsEnabled) break;
      try { if (handler(snapshot) === false) return false; }
      catch (error) { this.emitError(error, "filterRow"); }
    }
    return true;
  }

  private syncOptionFilterLabel(): void {
    const button = this.optionMenu?.querySelector('[data-action="filter"]');
    if (button) button.textContent = this.getMessage(this.dataStore.isFiltered() || this.appliedFilterDescriptions.size ? "filterActive" : "filterAction");
  }

  private openOptionMenu(columnIndex: number, anchor: HTMLElement, event?: MouseEvent): void {
    if (!this.eventsEnabled || this.destroyed) return;
    if (!this.dimmedOverlay) return;
    if (!this.optionMenu) {
      const menu = document.createElement("div");
      menu.className = "hgx__option-menu";
      menu.style.display = "none";
      const closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.className = "hgx__option-menu-close";
      this.bindMessage(closeButton, "closeMenu", "aria-label");
      closeButton.textContent = "×";
      closeButton.addEventListener("click", () => this.closeOptionMenu());
      menu.append(closeButton);
      const menuItems = document.createElement("div");
      menuItems.className = "hgx__option-menu-items";

      const groups = [
        [["sortAsc", "sort-asc"], ["sortDesc", "sort-desc"], ["clear", "sort-clear"]],
        [["filterAction", "filter"], ["clear", "filter-clear"]],
        [["fixColumn", "column-fix"], ["unfixColumn", "column-release"], ["restoreLayout", "column-init-fix"]],
        [["resetColumn", "column-default"], ["resetAll", "column-default-all"]],
      ] as const;
      groups.forEach((group, groupIndex) => {
        const groupElement = document.createElement("div");
        groupElement.className = "hgx__option-menu-group";
        const groupKey = (["sortGroup", "filterGroup", "fixedGroup", "defaultGroup"] as const)[groupIndex];
        this.bindMessage(groupElement, groupKey, "data-label");
        groupElement.dataset.group = ["sort", "filter", "fixed", "default"][groupIndex];
        groupElement.setAttribute("role", "group");
        this.bindMessage(groupElement, groupKey, "aria-label");
        for (const [label, action] of group) {
          const item = document.createElement("button");
          item.type = "button";
          item.dataset.action = action;
          this.bindMessage(item, label);
          if (action === "sort-clear") {
            this.bindMessage(item, "clearSort", "title");
            this.bindMessage(item, "clearSort", "aria-label");
          }
          if (action === "sort-asc") this.bindMessage(item, "sortAscTitle", "title");
          if (action === "sort-desc") this.bindMessage(item, "sortDescTitle", "title");
          if (action === "column-init-fix") this.bindMessage(item, "restoreLayoutTitle", "title");
          if (action === "column-default-all") this.bindMessage(item, "resetAllTitle", "title");
          if (action === "column-default") this.bindMessage(item, "resetColumnTitle", "title");
          item.addEventListener("click", (event: MouseEvent) => {
            if (this.optionColumnIndex === null) return;
            this.handleOptionAction(action, this.optionColumnIndex, event);
          });
          groupElement.append(item);
        }
        menuItems.append(groupElement);
        if (groupIndex < groups.length - 1) {
          const separator = document.createElement("div");
          separator.className = "hgx__option-menu-separator";
          separator.setAttribute("role", "separator");
          menuItems.append(separator);
        }
      });
      menu.append(menuItems);
      const heading = document.createElement("div");
      heading.className = "hgx__option-menu-heading";
      const headingLabel = document.createElement("span");
      headingLabel.className = "hgx__option-menu-heading-label";
      this.bindMessage(headingLabel, "columnOptions");
      const headingSeparator = document.createElement("span");
      headingSeparator.className = "hgx__option-menu-heading-separator";
      headingSeparator.textContent = "›";
      headingSeparator.setAttribute("aria-hidden", "true");
      const columnName = document.createElement("strong");
      columnName.className = "hgx__option-menu-column-name";
      heading.append(headingLabel, headingSeparator, columnName);
      menu.append(heading);
      this.dimmedOverlay.append(menu);
      this.optionMenu = menu;
      this.bindMessage(menu, "columnOptionsFor", "aria-label", () => ({column: columnName.textContent || this.getMessage("column")}));
      document.addEventListener("click", this.closeOptionMenu, true);
      document.addEventListener("keydown", this.onOptionKeyDown);
    }
    this.optionColumnIndex = columnIndex;
    const column = this.columnModels[columnIndex].column;
    const columnLabel = typeof column.text === "string" ? column.text : column.text?.at(-1) ?? fieldBind(column) ?? this.getMessage("column");
    const columnName = this.optionMenu.querySelector<HTMLElement>(".hgx__option-menu-column-name");
    if (columnName) {
      columnName.textContent = columnLabel;
      columnName.title = columnLabel;
    }
    this.messageBindings.get(this.optionMenu)?.forEach(update => update());
    const filtered = this.dataStore.isFiltered() || this.appliedFilterDescriptions.size > 0;
    this.optionMenu.querySelectorAll<HTMLButtonElement>("button[data-action]").forEach(item => {
      if (item.dataset.action === "sort-clear") item.disabled = this.dataStore.getSort().length === 0;
      if (item.dataset.action === "filter-clear") item.disabled = !filtered;
      if (item.dataset.action === "filter") this.syncOptionFilterLabel();
    });
    this.optionMenuMousePosition = event && event.detail > 0
      ? {left: event.clientX, top: event.clientY}
      : null;
    const filterAction = this.optionMenu.querySelector<HTMLButtonElement>('[data-action="filter"]');
    if (filterAction) filterAction.style.display = this.columnModels[columnIndex].column.noFilter ? "none" : "block";
    const fixedIndex = this.getFixedColumnIndex();
    const show = (action: string, visible: boolean): void => {
      const item = this.optionMenu?.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
      if (item) item.style.display = visible ? "block" : "none";
    };
    show("sort-asc", Boolean(fieldBind(column)));
    show("sort-desc", Boolean(fieldBind(column)));
    show("sort-clear", Boolean(fieldBind(column)));
    show("column-fix", columnIndex > fixedIndex);
    show("column-release", columnIndex <= fixedIndex);
    show("column-init-fix", fixedIndex >= 0);
    this.dimmedOverlay.style.display = "block";
    const overlayRect = this.dimmedOverlay.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();
    const scale = this.layoutScale(this.dimmedOverlay);
    this.optionMenu.style.height = "";
    this.optionMenu.style.paddingTop = "";
    this.optionMenu.style.display = "flex";
    const measuredMenu = this.optionMenu.getBoundingClientRect();
    const menuRect = {width: measuredMenu.width / scale.x, height: measuredMenu.height / scale.y};
    const clickLeft = this.optionMenuMousePosition
      ? (this.optionMenuMousePosition.left - overlayRect.left) / scale.x
      : (anchorRect.left - overlayRect.left) / scale.x;
    const clickTop = this.optionMenuMousePosition
      ? (this.optionMenuMousePosition.top - overlayRect.top) / scale.y
      : (anchorRect.bottom - overlayRect.top) / scale.y;
    const overlayHeight = overlayRect.height / scale.y;
    const maxLeft = Math.max(0, overlayRect.width / scale.x - menuRect.width - 16);
    this.optionMenu.style.left = `${Math.min(Math.max(0, clickLeft), maxLeft)}px`;
    const topInset = Math.min(8, Math.max(0, (overlayHeight - 28) / 2));
    const bottomBoundary = Math.max(topInset, overlayHeight - topInset);
    const anchorTop = Math.min(Math.max(clickTop, topInset), bottomBoundary);
    const spaceAbove = Math.max(0, anchorTop - topInset);
    const spaceBelow = Math.max(0, bottomBoundary - anchorTop);
    let menuTop = anchorTop;
    if (menuRect.height <= spaceBelow) {
      menuTop = anchorTop;
    } else if (menuRect.height <= spaceAbove) {
      menuTop = anchorTop - menuRect.height;
    } else {
      const fitBelow = spaceBelow >= spaceAbove;
      const availableHeight = fitBelow ? spaceBelow : spaceAbove;
      const maxMenuHeight = Math.max(0, overlayHeight - topInset * 2);
      const constrainedHeight = Math.min(maxMenuHeight, Math.max(28, availableHeight));
      this.optionMenu.style.height = `${constrainedHeight}px`;
      this.optionMenu.style.paddingTop = `${Math.min(30, Math.max(0, constrainedHeight - 6))}px`;
      menuTop = fitBelow ? anchorTop : anchorTop - constrainedHeight;
      menuTop = Math.max(topInset, Math.min(menuTop, bottomBoundary - constrainedHeight));
    }
    this.optionMenu.style.top = `${menuTop}px`;
    this.syncSortMenu();
  }

  private handleOptionAction(action: string, columnIndex: number, event?: MouseEvent): void {
    if (!this.eventsEnabled || this.destroyed) return;
    if (!Number.isInteger(columnIndex) || !this.columnModels[columnIndex]) return;
    const column = this.columnModels[columnIndex].column;
    const bind = fieldBind(column);
    if (action.startsWith("sort-") && !bind) return;
    if (action.startsWith("filter") && (!filterBinding(column) || column.noFilter)) return;
    if (action === "sort-asc" || action === "sort-desc") {
      const direction = action === "sort-asc" ? "asc" : "desc";
      if (!bind || bind.trim() !== bind || bind.includes(" ")) { this.closeOptionMenu(); return; }
      this.dataStore.setSort([{bind, direction}]);
      this.flush();
      const applied = this.dataStore.getSort()[0];
      if (applied?.bind === bind && applied.direction === direction) this.emitToast(direction === "asc" ? "sortAscApplied" : "sortDescApplied");
    } else if (action === "sort-clear") {
      this.dataStore.resetSort();
      this.flush();
      this.emitToast("sortCleared");
    } else if (action === "filter") {
      this.openFilterPopup(columnIndex, event);
    } else if (action === "filter-clear") {
      const filtered = this.dataStore.isFiltered() || this.appliedFilterDescriptions.size > 0;
      this.clearFilterState();
      this.applyGridFilters(true);
      this.emitToast(filtered ? "filterCleared" : "noFilterToClear");
    } else if (action === "column-fix") {
      this.setFixedColumn(columnIndex);
      this.emitToast("columnFixed");
    } else if (action === "column-release") {
      this.releaseFixedColumn(columnIndex);
      this.emitToast("columnUnfixed");
    } else if (action === "column-init-fix") {
      this.restoreColumnModels();
      this.columnLayoutCache = null;
      this.redrawAll();
      this.emitToast("layoutRestored");
    } else if (action === "column-default") {
      if (this.dataStore.getSort().some(descriptor => descriptor.bind === bind)) {
        this.dataStore.resetSort();
      }
      const initial = this.columnModels[columnIndex].initial;
      this.columnModels[columnIndex].column = cloneColumn(initial);
      this.clearFilterState(this.columnModels[columnIndex]);
      this.applyGridFilters(true);
      this.columnLayoutCache = null;
      this.redrawAll();
      this.emitToast("columnReset");
    } else if (action === "column-default-all") {
      this.dataStore.resetSort();
      this.resetColumnDefinitions();
      this.emitToast("allColumnsReset");
    }
    if (action.startsWith("sort-") || action === "filter-clear" || action.startsWith("column-")) this.closeOptionMenu();
  }

  private setFixedColumn(columnIndex: number): void {
    this.cancelEdit();
    this.columnModels.forEach((model, index) => { model.column = {...model.column, fixed: index <= columnIndex}; });
    this.redrawAll();
  }

  private releaseFixedColumn(columnIndex: number): void {
    this.cancelEdit();
    this.columnModels.forEach((model, index) => { model.column = {...model.column, fixed: index < columnIndex}; });
    this.redrawAll();
  }

  private emitToast(key: string): void {
    this.flush();
    if (this.destroyed || !this.eventsEnabled) return;
    const text = this.getMessage(key);
    let result;
    try { result = this.toastHandler?.({key, text, durationMs: this.toastDurationMs, lang: this.lang}); }
    catch (error) { this.emitError(error, "toast"); return; }
    if (this.destroyed || !this.eventsEnabled) return;
    if (result === false) return;
    if (typeof result === "string") return this.showToastMessage(result);
    if (result && typeof result === "object" && result.message !== undefined) return this.showToastMessage(result.message, result.durationMs);
    this.showToastMessage(text, result && typeof result === "object" ? result.durationMs : undefined);
    this.toastMessageKey = key;
  }

  private filterValueLabel(key: string, options: readonly HGridXComboOption[] | undefined): string {
    if (key === "blank:") return this.getMessage("blank");
    const separator = key.indexOf(":");
    const type = key.slice(0, separator);
    const code = key.slice(separator + 1);
    if (type === "label") return code;
    return comboLabel(options, type === "number" ? Number(code) : code) ?? (code || this.getMessage("blank"));
  }

  private openFilterPopup(columnIndex: number, event?: MouseEvent): void {
    if (!this.eventsEnabled || this.destroyed) return;
    const model = this.columnModels[columnIndex];
    if (!model || model.column.noFilter) return;
    const {column, id} = model;
    const bind = filterBinding(column);
    if (!bind) return;
    this.cancelFilterPopupResize?.();
    const menuRect = this.optionMenu?.getBoundingClientRect();
    const popupAnchorClient = this.optionMenu?.style.display === "flex" && menuRect ? menuRect : event && event.detail > 0
      ? {left: event.clientX, top: event.clientY}
      : this.optionMenuMousePosition ?? menuRect ?? {left: 0, top: 0};
    this.closeOptionMenu();
    const popupVersion = ++this.filterPopupVersion;
    const matchesColumn = (): boolean => !this.destroyed && this.eventsEnabled &&
      popupVersion === this.filterPopupVersion && this.columnModels[columnIndex]?.id === id &&
      model.column.bind === bind && !model.column.noFilter;
    const combo = usesComboFilter(column);
    const options = combo ? column.comboOptions : undefined;
    const values = new Map<string, unknown>();
    if (typeof bind === "string") {
      for (const value of this.dataStore.getDistinctValues(bind, true)) {
        const key = filterValueKey(value, combo);
        if (!values.has(key)) values.set(key, value);
      }
    } else {
      const epoch = this.cellEvaluationEpoch;
      const view = this.dataStore.getSourceView();
      const rowCount = view.getRowCount();
      const distinct = new Set<unknown>();
      try {
        for (let row = 0; row < rowCount; row++) {
          distinct.add(bind({store: view, row, col: columnIndex, bind: undefined, purpose: "filter"}));
          if (!matchesColumn() || epoch !== this.cellEvaluationEpoch) return;
        }
        for (const value of sortFilterValues(distinct)) {
          const key = filterValueKey(value, false);
          if (!values.has(key)) values.set(key, value);
        }
      } catch (error) {
        if (matchesColumn()) this.emitError(error, "bind");
        return;
      }
      if (epoch !== this.cellEvaluationEpoch) return;
    }
    if (!matchesColumn() || !this.dimmedOverlay) return;
    if (!this.filterPopup) {
      this.filterPopup = document.createElement("div");
      this.filterPopup.className = "hgx__filter-popup";
      if (this.wheelContainmentFallback) this.filterPopup.addEventListener("wheel", this.onFilterPopupWheel, {passive: false});
    }
    this.dimmedOverlay.append(this.filterPopup);
    this.filterPopup.replaceChildren();
    const keys = [...values.keys()];
    const labelCounts = new Map<string, number>();
    if (combo) for (const key of keys) {
      const label = this.filterValueLabel(key, options);
      labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
    }
    const selected = new Set(model.filterSelectedValues ?? keys);
    const isCurrentPopup = (): boolean => matchesColumn() && this.filterPopup?.style.display !== "none";
    const header = document.createElement("div");
    header.className = "hgx__filter-popup-header";
    const title = document.createElement("div");
    title.className = "hgx__filter-popup-title";
    const columnLabel = (typeof column.text === "string" ? column.text : column.text?.at(-1)) ??
      fieldBind(column) ?? this.getMessage("column");
    this.bindMessage(title, "filterFor", "aria-label", () => ({column: columnLabel}));
    const titleLabel = document.createElement("span");
    titleLabel.className = "hgx__option-menu-heading-label";
    this.bindMessage(titleLabel, "filterLabel");
    const separator = document.createElement("span");
    separator.className = "hgx__option-menu-heading-separator";
    separator.textContent = "›";
    separator.setAttribute("aria-hidden", "true");
    const columnName = document.createElement("strong");
    columnName.className = "hgx__option-menu-column-name";
    columnName.textContent = columnLabel;
    columnName.title = columnLabel;
    title.append(titleLabel, separator, columnName);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "hgx__filter-popup-close";
    close.textContent = "×";
    this.bindMessage(close, "close", "title");
    this.bindMessage(close, "closeFilter", "aria-label");
    close.addEventListener("click", () => { if (isCurrentPopup()) this.closeFilterPopup(); });
    header.append(title, close);

    const searchRow = document.createElement("div");
    searchRow.className = "hgx__filter-popup-search-row";
    const search = document.createElement("input");
    search.type = "search";
    this.bindMessage(search, "searchValues", "placeholder");
    this.bindMessage(search, "searchValues", "aria-label");
    search.className = "hgx__filter-search";
    searchRow.append(search);

    const controls = document.createElement("div");
    controls.className = "hgx__filter-popup-controls";
    const selectAll = document.createElement("button");
    selectAll.type = "button";
    this.bindMessage(selectAll, "selectAll");
    const clearAll = document.createElement("button");
    clearAll.type = "button";
    this.bindMessage(clearAll, "clearAll");
    controls.append(selectAll, clearAll);

    const list = document.createElement("div");
    list.className = "hgx__filter-popup-list";
    this.filterPopupList = list;
    const footer = document.createElement("div");
    footer.className = "hgx__filter-popup-footer";
    const applyButton = document.createElement("button");
    applyButton.type = "button";
    applyButton.className = "hgx__filter-popup-apply";
    this.bindMessage(applyButton, "apply");
    applyButton.addEventListener("click", () => {
      if (!isCurrentPopup()) return;
      const wasFiltered = this.dataStore.isFiltered();
      applyFilter();
      const messageKey = selected.size || this.dataStore.isFiltered() ? "filterApplied" : wasFiltered ? "filterCleared" : "noFilterToClear";
      if (isCurrentPopup()) this.closeFilterPopup();
      if (this.eventsEnabled) this.emitToast(messageKey);
    });
    footer.append(applyButton);
    this.filterPopup.append(header, searchRow, controls, list, footer);
    const inputs: HTMLInputElement[] = [];
    const applyFilter = (): void => {
      if (!isCurrentPopup()) return;
      model.filterSelectedValues = new Set(selected);
      if (selected.size) model.filter.values = new Set(selected);
      else delete model.filter.values;
      this.applyGridFilters(true);
    };
    selectAll.addEventListener("click", () => {
      if (!isCurrentPopup()) return;
      keys.forEach(key => selected.add(key));
      inputs.forEach(input => { input.checked = true; });
    });
    clearAll.addEventListener("click", () => {
      if (!isCurrentPopup()) return;
      selected.clear();
      inputs.forEach(input => { input.checked = false; });
    });
    let matchingKeys = keys;
    let renderedCount = 0;
    const more = document.createElement("button");
    more.type = "button";
    this.bindMessage(more, "more");
    more.className = "hgx__filter-popup-more";
    list.append(more);
    const appendPage = (): void => {
      const end = Math.min(matchingKeys.length, renderedCount + 20);
      for (let index = renderedCount; index < end; index++) {
        const valueKey = matchingKeys[index];
        const value = values.get(valueKey);
        const label = document.createElement("label");
        label.style.display = "block";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = selected.has(valueKey);
        if (valueKey === "blank:") this.bindMessage(input, "blank", "data-value");
        else input.dataset.value = String(value);
        inputs.push(input);
        input.addEventListener("change", () => {
          if (!isCurrentPopup()) return;
          if (input.checked) selected.add(valueKey);
          else selected.delete(valueKey);
        });
        label.append(input);
        if (valueKey === "blank:") {
          const valueLabel = document.createElement("span");
          this.bindMessage(valueLabel, "blank");
          label.append(valueLabel);
        } else {
          const text = this.filterValueLabel(valueKey, options);
          label.append(document.createTextNode((labelCounts.get(text) ?? 0) > 1 ? labelWithComboCode(text, value) : text));
        }
        list.insertBefore(label, more);
      }
      renderedCount = end;
      more.style.display = renderedCount < matchingKeys.length ? "block" : "none";
    };
    more.addEventListener("click", () => {
      if (!isCurrentPopup()) return;
      appendPage();
    });
    appendPage();
    search.addEventListener("input", () => {
      if (!isCurrentPopup()) return;
      const query = search.value.toLowerCase();
      matchingKeys = keys.filter(key => this.filterValueLabel(key, options).toLowerCase().includes(query));
      renderedCount = 0;
      inputs.length = 0;
      list.replaceChildren(more);
      appendPage();
    });
    const resize = document.createElement("span");
    resize.className = "hgx__filter-popup-resizer";
    resize.addEventListener("pointerdown", (event: PointerEvent) => {
      if (!isCurrentPopup() || !this.filterPopup) return;
      event.preventDefault();
      this.cancelFilterPopupResize?.();
      const popup = this.filterPopup;
      const startX = event.clientX;
      const startY = event.clientY;
      const rect = popup.getBoundingClientRect();
      const scale = this.layoutScale(popup);
      const move = (current: PointerEvent) => {
        popup.style.width = `${Math.max(120, (rect.width + current.clientX - startX) / scale.x)}px`;
        const minimumHeight = Math.min(228, Math.max(0, (this.dimmedOverlay?.clientHeight ?? 228) - 16));
        popup.style.height = `${Math.max(minimumHeight, (rect.height + current.clientY - startY) / scale.y)}px`;
      };
      let ended = false;
      const end = () => {
        if (ended) return;
        ended = true;
        resize.removeEventListener("lostpointercapture", end);
        document.removeEventListener("dragstart", end);
        if (resize.hasPointerCapture?.(event.pointerId)) resize.releasePointerCapture(event.pointerId);
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", end);
        document.removeEventListener("pointercancel", end);
        this.cancelFilterPopupResize = null;
      };
      this.cancelFilterPopupResize = end;
      resize.addEventListener("lostpointercapture", end);
      document.addEventListener("dragstart", end);
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", end);
      document.addEventListener("pointercancel", end);
      // Synthetic pointer events have no active browser pointer to capture.
      try { resize.setPointerCapture?.(event.pointerId); }
      catch (error) {
        if (!(error instanceof DOMException) || error.name !== "NotFoundError") { end(); throw error; }
      }
    });
    this.filterPopup.append(resize);
    if (this.dimmedOverlay) this.dimmedOverlay.style.display = "block";
    this.filterPopup.style.display = "flex";
    this.filterPopupWrapperSize = [this.wrapper?.clientWidth ?? 0, this.wrapper?.clientHeight ?? 0];
    this.positionFilterPopup(popupAnchorClient);
  }

  private positionFilterPopup(anchor: Pick<DOMRect, "left" | "top">): void {
    if (!this.filterPopup || !this.dimmedOverlay) return;
    const popupRect = this.filterPopup.getBoundingClientRect();
    const overlayRect = this.dimmedOverlay.getBoundingClientRect();
    const scale = this.layoutScale(this.dimmedOverlay);
    const localLeft = (anchor.left - overlayRect.left) / scale.x;
    const localTop = (anchor.top - overlayRect.top) / scale.y;
    const maxLeft = Math.max(0, this.dimmedOverlay.clientWidth - popupRect.width / scale.x);
    const maxTop = Math.max(0, this.dimmedOverlay.clientHeight - popupRect.height / scale.y);
    this.filterPopup.style.left = `${Math.min(Math.max(0, localLeft), maxLeft)}px`;
    this.filterPopup.style.top = `${Math.min(Math.max(0, localTop), maxTop)}px`;
  }

  private closeFilterPopup(): void {
    this.filterPopupVersion++;
    this.filterPopupWrapperSize = null;
    this.cancelFilterPopupResize?.();
    if (this.filterPopup) this.filterPopup.style.display = "none";
    if (this.dimmedOverlay) this.dimmedOverlay.style.display = "none";
  }

  private updateResizeGuide(clientX: number): void {
    const root = this.gridRoot;
    if (!this.resizeGuide || !root) return;
    const rect = root.getBoundingClientRect?.();
    if (!rect) return;
    this.resizeGuide.style.left = `${Math.round((clientX - rect.left) / this.layoutScale(root).x - root.clientLeft) - 2}px`;
  }

  private getColumnDropInsertion(
    range: {start: number; count: number},
    targetStart: number,
    targetEnd: number,
    clientX: number,
    rect: Pick<DOMRect, "left" | "width">
  ): {boundary: number} | null {
    const sourceEnd = range.start + range.count;
    if (!Number.isInteger(range.start) || !Number.isInteger(range.count) || range.count <= 0 ||
        range.start < 0 || sourceEnd > this.columnModels.length ||
        !Number.isInteger(targetStart) || !Number.isInteger(targetEnd) ||
        targetStart < 0 || targetEnd > this.columnModels.length || targetStart >= targetEnd ||
        !Number.isFinite(clientX) || !Number.isFinite(rect.left) ||
        !Number.isFinite(rect.width) || rect.width <= 0) return null;

    if (targetStart < sourceEnd && targetEnd > range.start) return null;
    const midpoint = rect.left + rect.width / 2;
    if (!Number.isFinite(midpoint)) return null;
    const boundary = clientX < midpoint ? targetStart : targetEnd;

    const insertion = boundary > range.start ? boundary - range.count : boundary;
    const fixedBoundary = this.getFixedColumnIndex();
    if (range.start <= fixedBoundary || insertion <= fixedBoundary || insertion === range.start) return null;
    return {boundary};
  }

  private showDragIndicator(boundary: number, row: number): void {
    this.clearDragIndicator();
    // Include row-spanning cells, but never shade a group across its interior.
    const headers = this.dragHeaders.filter(header => header.row <= row && row < header.rowEnd);
    const left = headers.filter(header => header.end <= boundary)
      .sort((a, b) => b.end - a.end)[0];
    const right = headers.filter(header => header.start >= boundary)
      .sort((a, b) => a.start - b.start)[0];
    left?.cell.classList.add("hgx__header-cell--drop-right");
    right?.cell.classList.add("hgx__header-cell--drop-left");
  }

  private clearDragIndicator(): void {
    for (const {cell} of this.dragHeaders) {
      cell.classList.remove("hgx__header-cell--drop-left", "hgx__header-cell--drop-right");
    }
  }

  private cancelHeaderDrag(): void {
    this.endHeaderCheckboxPointer();
    this.restoreHeaderHandleDrag();
    this.clearDragIndicator();
    this.dragRange = null;
    for (const {cell} of this.dragHeaders) {
      cell.classList.remove("hgx__header-cell--dragging");
    }
  }

  private moveColumnRange(range: {start: number; count: number} | null, insertionBoundary: number): void {
    this.cancelEdit();
    if (!range || !Number.isInteger(range.start) || !Number.isInteger(range.count) ||
        !Number.isInteger(insertionBoundary) || range.count <= 0 || range.start < 0 ||
        range.start + range.count > this.columnModels.length || insertionBoundary < 0 ||
        insertionBoundary > this.columnModels.length) return;
    const insertion = insertionBoundary > range.start
      ? insertionBoundary - range.count
      : insertionBoundary;
    if (insertionBoundary > range.start && insertionBoundary < range.start + range.count) return;
    const fixedBoundary = this.getFixedColumnIndex();
    if (range.start <= fixedBoundary || insertion <= fixedBoundary || insertion === range.start) return;
    const moved = this.columnModels.splice(range.start, range.count);
    this.columnModels.splice(insertion, 0, ...moved);
    this.columnLayoutCache = null;
    this.redrawAll();
  }

  private normalizedHeaderLabels(): {columns: string[][]; depth: number} {
    const depth = Math.max(1, ...this.columnModels.map(({column}) =>
      Array.isArray(column.text) ? column.text.length : 1
    ));
    const columns = this.columnModels.map(({column}) => {
      const source = Array.isArray(column.text)
        ? column.text.map(label => label ?? "")
        : [column.text ?? fieldBind(column) ?? ""];
      if (source.length === 0) source.push(fieldBind(column) ?? "");
      const labels = source.map(label => String(label));
      while (labels.length < depth) labels.push(labels.at(-1) ?? "");
      return labels;
    });
    return {columns, depth};
  }

  private getFixedColumnIndex(): number {
    let fixedColumnIndex = -1;
    this.columnModels.forEach(({column}, index) => {
      if (column.fixed) fixedColumnIndex = index;
    });
    return fixedColumnIndex;
  }

  private sharedHeaderAlign(columnIndexes: readonly number[]): HGridXColumn<T>["headerAlign"] {
    const firstAlign = this.columnModels[columnIndexes[0]]?.column.headerAlign;
    if (!firstAlign || !columnIndexes.every(index => this.columnModels[index].column.headerAlign === firstAlign)) return undefined;
    return firstAlign;
  }

  private bodyColumnIndexes(scrollLeft: number): number[] {
    const indexes = this.columnModels.map((_model, index) => index).filter(index => this.isVisibleColumn(index));
    if (!this.columnVirtualScroll) return indexes;
    const layout = this.getColumnLayout();
    const fixed = this.getFixedColumnIndex();
    const fixedWidth = fixed < 0 ? 0 : layout.offsets[fixed] + this.columnWidth(this.columnModels[fixed].column.width);
    const viewport = this.scrollContainer?.clientWidth ?? 0;
    const general = indexes.filter(index => index > fixed);
    const left = scrollLeft + fixedWidth, right = scrollLeft + viewport;
    let start = general.findIndex(index => layout.offsets[index] + this.columnWidth(this.columnModels[index].column.width) > left);
    if (start < 0) start = general.length;
    let end = start;
    while (end < general.length && layout.offsets[general[end]] < right) end++;
    const visibleStart = start, visibleEnd = end;
    // Whole-column buffers cover half a viewport, including one neighbour.
    while (start > 0 && (start === visibleStart || layout.offsets[general[start]] > left - viewport / 2)) start--;
    while (end < general.length && (end === visibleEnd || layout.offsets[general[end]] < right + viewport / 2)) end++;
    return [...indexes.filter(index => index <= fixed), ...general.slice(start, end)];
  }

  private renderBody(force = true, requestedScrollTop?: number): void {
    if (this.destroyed || !this.body) return;
    this.cellEvaluationEpoch++;
    this.pendingBody = true;
    this.pendingForceBody ||= force;
    if (requestedScrollTop !== undefined) {
      this.pendingRenderScrollTop = requestedScrollTop;
      this.storeTargetPhysicalTop = undefined;
      // This is a new explicit command, even when its numeric target matches
      // the failed attempt. Do not discard it as an old native position.
      this.failedRenderPosition = null;
    }
    this.flush();
  }

  private externalResizeScroll(): number | undefined {
    if (!this.largeScroll || !this.scrollContainer) return undefined;
    const viewportHeight = Math.max(0, this.scrollContainer.clientHeight - this.getHeaderHeight());
    const geometry = this.largeScroll.geometry;
    if (viewportHeight === geometry.viewportHeight) return undefined;
    const maximum = Math.max(0, MAX_SCROLL_HEIGHT - this.scrollContainer.clientHeight);
    // A resize alone can only clamp the previous physical position. Any other
    // position is new native input, interpreted using the previous geometry.
    const clamped = Math.min(this.retainedPhysicalScrollTop, maximum);
    if (Math.abs(this.scrollContainer.scrollTop - clamped) <= 0.5) return undefined;
    if (maximum > 0 && this.scrollContainer.scrollTop >= maximum - 0.5) {
      return Math.max(0, geometry.logicalHeight - viewportHeight);
    }
    return this.verticalOffset();
  }

  private renderBodyNow(force = true, requestedScrollTop?: number): void {
    if (!this.body) return;
    this.cancelOverscanRestore();
    const initialScrollLeft = this.scrollContainer?.scrollLeft ?? 0;
    const ariaRowCount = String(this.dataStore.getRowCount());
    if (this.gridRoot?.getAttribute("aria-rowcount") !== ariaRowCount) this.gridRoot?.setAttribute("aria-rowcount", ariaRowCount);
    if (this.wrapper?.clientHeight === 0 || this.wrapper?.clientWidth === 0) {
      const firstHiddenRender = this.deferredScrollTop === null;
      this.observeHiddenWrapper();
      this.deferredPhysicalTop ??= this.retainedPhysicalScrollTop;
      const nativeTop = this.scrollContainer && this.scrollContainer.scrollTop > 0 &&
        this.scrollContainer.scrollTop !== this.retainedPhysicalScrollTop ? this.verticalOffset() : this.retainedScrollTop;
      if (requestedScrollTop !== undefined) this.deferredStoreTarget = true;
      this.deferredScrollTop = requestedScrollTop ?? this.deferredScrollTop ?? nativeTop;
      this.deferredScrollLeft ??= this.retainedScrollLeft;
      this.renderedRange = null;
      this.clearActiveDescendant();
      // Keep layout extents while hidden without retaining stale data cells.
      // Collapsing them would destroy the browser's saved native position.
      if (this.body.children.length) this.body.style.height = `${this.body.children.length * this.heightOptions.rowHeight}px`;
      this.cleanupRenderedCells();
      if (this.destroyed) return;
      this.body.replaceChildren();
      this.renderedCellRows.clear();
      this.renderedCellSelections.clear();
      this.updateActiveDescendant();
      if (firstHiddenRender && typeof ResizeObserver === "function") this.onResize();
      return;
    }
    this.hiddenObservationArmed = false;
    const restoring = this.deferredScrollTop !== null;
    const initialScrollTop = this.verticalOffset();
    const initialPhysicalTop = this.scrollContainer?.scrollTop ?? 0;
    this.body.style.height = "";
    const rowCount = this.dataStore.getRowCount();
    if (this.verticalModeCount !== rowCount) {
      this.syncVerticalMode(rowCount, false);
      requestedScrollTop ??= initialScrollTop;
    }
    const restoredNative = restoring && !this.deferredStoreTarget &&
      initialPhysicalTop > 0 && initialPhysicalTop !== this.deferredPhysicalTop;
    let scrollTop = requestedScrollTop ?? (restoredNative ? initialScrollTop : this.deferredScrollTop) ?? initialScrollTop;
    const scrollLeft = this.deferredScrollLeft;
    this.deferredScrollTop = null;
    this.deferredStoreTarget = false;
    this.deferredPhysicalTop = null;
    this.deferredScrollLeft = null;
    const headerHeight = this.getHeaderHeight();
    const viewportHeight = Math.max(0, (this.scrollContainer?.clientHeight ?? 0) - headerHeight);
    const structuralViewportHeight = Math.max(0, (this.wrapper?.clientHeight ?? 0) - headerHeight);
    let largeMoved = false;
    if (this.largeScroll && this.content) {
      const g = this.largeScroll.geometry;
      const changed = g.viewportHeight !== viewportHeight || g.headerHeight !== headerHeight;
      if (changed && requestedScrollTop === undefined && !restoring) {
        // Native resize can clamp the physical position before ResizeObserver runs.
        const external = this.externalResizeScroll();
        const previous = this.retainedScrollTop;
        const atEnd = previous >= g.logicalMax - 0.5;
        scrollTop = external ?? (atEnd ? Math.max(0, rowCount * this.heightOptions.rowHeight - viewportHeight) : previous);
      }
      if (changed) this.largeScroll.geometry = scrollGeometry(rowCount, this.heightOptions.rowHeight, viewportHeight, headerHeight);
      const height = `${MAX_SCROLL_HEIGHT}px`;
      if (this.content.style.height !== height) this.content.style.height = height;
      if (this.content.style.overflowY !== "clip") this.content.style.overflowY = "clip";
      if (changed || requestedScrollTop !== undefined || restoring) { this.moveLargeScroll(scrollTop); largeMoved = true; }
    }
    const padding = this.heightOptions.overscanRows;
    const delta = scrollTop - this.renderedScrollTop;
    const directional = this.renderingScroll && !force && requestedScrollTop === undefined && !restoring &&
      this.renderedRange?.count === rowCount && viewportHeight > 0 && Math.abs(delta) >= viewportHeight && padding > 2;
    let range = virtualRowRange(rowCount, this.heightOptions.rowHeight,
      viewportHeight, scrollTop, directional && delta > 0 ? 2 : padding, directional && delta < 0 ? 2 : padding);
    if (this.largeScroll) {
      const projected = projectRowRange(this.largeScroll.geometry, range, this.scrollContainer!.scrollTop);
      range = projected;
      this.body.style.marginTop = `${projected.marginTop}px`;
      this.body.style.marginBottom = `${projected.marginBottom}px`;
    }
    const previous = this.renderedRange;
    const bodyColumns = this.bodyColumnIndexes(scrollLeft ?? initialScrollLeft);
    const columnsChanged = bodyColumns.length !== this.renderedBodyColumns.length ||
      bodyColumns.some((column, index) => column !== this.renderedBodyColumns[index]);
    force ||= columnsChanged || (rowCount === 0 && (
      previous?.viewportHeight !== viewportHeight ||
      this.noDataCell?.style.width !== `${this.scrollContainer?.clientWidth ?? 0}px`
    ));
    this.renderedBodyColumns = bodyColumns;
    if (!force && this.wrapper?.clientHeight !== 0 && this.wrapper?.clientWidth !== 0 &&
        previous && previous.start === range.start && previous.end === range.end &&
        previous.count === rowCount &&
        Math.floor(this.renderedScrollTop / this.heightOptions.rowHeight) === Math.floor(range.scrollTop / this.heightOptions.rowHeight)) {
      this.renderedRange = {start: range.start, end: range.end, count: rowCount, viewportHeight, headerHeight};
      this.structuralRange = structuralHitTestRowRange(rowCount, this.heightOptions.rowHeight, structuralViewportHeight, range.scrollTop, this.heightOptions.overscanRows);
      if (this.largeScroll) {
        this.renderSpacer(this.bottomSpacer, 0);
        this.renderSpacer(this.topSpacer, range.top); this.renderSpacer(this.bottomSpacer, range.bottom);
      } else if ((requestedScrollTop !== undefined || restoring) && this.scrollContainer) this.scrollContainer.scrollTop = range.scrollTop;
      this.renderedScrollTop = this.largeScroll ? range.scrollTop : this.scrollContainer?.scrollTop ?? range.scrollTop;
      this.retainedScrollTop = this.renderedScrollTop;
      this.retainedPhysicalScrollTop = this.scrollContainer?.scrollTop ?? 0;
      if (scrollLeft !== null) this.setHorizontalScrollPosition(scrollLeft);
      else this.retainedScrollLeft = this.scrollContainer?.scrollLeft ?? 0;
      this.updateActiveDescendant();
      if (largeMoved) this.onScroll();
      return;
    }
    if (this.largeScroll) { this.renderSpacer(this.topSpacer, 0); this.renderSpacer(this.bottomSpacer, 0); }
    this.renderedRange = null;
    this.structuralRange = null;
    const retainedRows = new Set<number>();
    const recycleInPlace = !force && previous?.count === rowCount && rowCount > 0 &&
      (previous.end <= range.start || range.end <= previous.start) &&
      previous.end - previous.start === range.end - range.start;
    // Recycle only within this non-forced render. Column/Store invalidations
    // still discard the old structure, and no detached pool survives a frame.
    const recycledRows: Array<{row: HTMLElement; cells: Array<HTMLElement | undefined>; selected: boolean[]}> = [];
    if (!force && previous && previous.count === rowCount && rowCount > 0) {
      for (const child of Array.from(this.body.children)) {
        const row = child as HTMLElement;
        const index = Number(row.dataset.rowIndex);
        if (index >= range.start && index < range.end) retainedRows.add(index);
        else {
          for (const cell of this.renderedCellRows.get(index) ?? []) if (cell) this.cleanupRenderedCell(cell);
          if (this.destroyed) return;
          if (this.activeDescendantCell?.parentElement === row) this.clearActiveDescendant();
          const cells = this.renderedCellRows.get(index);
          if (cells) recycledRows.push({row, cells, selected: this.renderedCellSelections.get(index) ?? []});
          this.renderedCellRows.delete(index);
          this.renderedCellSelections.delete(index);
          if (!recycleInPlace) row.remove();
        }
      }
    } else {
      this.clearActiveDescendant();
      this.cleanupRenderedCells();
      if (this.destroyed) return;
      this.body.replaceChildren();
      this.renderedCellRows.clear();
      this.renderedCellSelections.clear();
    }
    // A full-window jump can update existing slots without detaching/reordering
    // the rendered rows. Preserve their physical order when popping from the pool.
    if (recycleInPlace) recycledRows.reverse();
    if (rowCount === 0) {
      this.renderSpacer(this.topSpacer, 0);
      this.renderSpacer(this.bottomSpacer, 0);
      const row = document.createElement("div");
      row.className = "hgx__empty-row";
      const cell = document.createElement("div");
      cell.className = "hgx__empty-cell";
      cell.textContent = this.noDataText();
      // Measure after clearing the data rows and spacers so a previous
      // vertical scrollbar does not narrow the empty body's visible area.
      const width = this.scrollContainer?.clientWidth ?? 0;
      const height = Math.max(0, (this.scrollContainer?.clientHeight ?? 0) - headerHeight);
      row.style.minWidth = `${width}px`;
      row.style.height = `${height}px`;
      this.initializeCellWidth(cell, width, 12);
      cell.style.lineHeight = `${height}px`;
      row.append(cell);
      this.body.append(row);
      this.noDataCell = cell;
      if ((requestedScrollTop !== undefined || restoring) && this.scrollContainer) this.scrollContainer.scrollTop = 0;
      this.renderedScrollTop = this.scrollContainer?.scrollTop ?? 0;
      this.retainedScrollTop = this.renderedScrollTop;
      this.retainedPhysicalScrollTop = this.scrollContainer?.scrollTop ?? 0;
      if (scrollLeft !== null) this.setHorizontalScrollPosition(scrollLeft);
      else this.retainedScrollLeft = this.scrollContainer?.scrollLeft ?? 0;
      this.renderedRange = {start: 0, end: 0, count: 0, viewportHeight, headerHeight};
      this.updateActiveDescendant();
      return;
    }

    this.noDataCell = null;
    this.renderSpacer(this.topSpacer, range.top);
    this.renderSpacer(this.bottomSpacer, range.bottom);
    const firstVisibleRow = Math.min(rowCount - 1, Math.floor(range.scrollTop / this.heightOptions.rowHeight));
    const hasSuppression = this.columnModels.some(({column}) => Number.isFinite(Number(column.suppress)) &&
      Number(column.suppress) > 0 && !this.isCheckboxColumn(column) && Boolean(column.bind) && this.columnWidth(column.width) > 0);
    const suppressedCells = hasSuppression ? this.findSuppressedCells(range.start, range.end, firstVisibleRow) : null;
    const fixedColumnIndex = this.getFixedColumnIndex();
    const hasCellStyles = this.columnModels.some(({column}, index) => index <= fixedColumnIndex ||
      column.color !== undefined || column.backgroundColor !== undefined ||
      column.fontStyle !== undefined || column.textDecoration !== undefined);
    const recycledStyleProbe = recycledRows.length && hasCellStyles ? document.createElement("span").style : undefined;
    for (let rowIndex = range.start; rowIndex < range.end; rowIndex++) {
      if (retainedRows.has(rowIndex)) continue;
      const recycled = recycledRows.pop();
      const row = recycled?.row ?? document.createElement("div");
      if (!recycled) {
        row.className = "hgx__data-row";
        row.setAttribute("role", "row");
        row.style.height = `${this.heightOptions.rowHeight}px`;
      }
      row.setAttribute("aria-rowindex", `${rowIndex + 1}`);
      row.dataset.rowIndex = `${rowIndex}`;
      const cells: Array<HTMLElement | undefined> = [];
      this.renderedCellRows.set(rowIndex, cells);
      const selectionStates = recycled?.selected ?? [];
      this.renderedCellSelections.set(rowIndex, selectionStates);
      let fixedLeft = 0;
      let generalStarted = false;
      const selectedInRow = !this.allSelected && this.selectedCells instanceof RowBandSelectionModel
        ? this.selectedCells.getRowSelector(rowIndex) : null;
      for (const columnIndex of this.renderedBodyColumns) {
        const column = this.columnModels[columnIndex].column;
        const width = this.columnWidth(column.width);
        if (width === 0) continue;
        const cell = recycled?.cells[columnIndex] as HTMLElement | undefined ?? document.createElement("div");
        if (!recycled) {
          cell.className = "hgx__cell";
          cell.setAttribute("role", "gridcell");
          cell.setAttribute("aria-colindex", `${columnIndex + 1}`);
          cell.dataset.columnIndex = `${columnIndex}`;
          this.initializeCellWidth(cell, width);
          if (columnIndex > fixedColumnIndex && !generalStarted) {
            const gap = this.getColumnLayout().offsets[columnIndex] - fixedLeft;
            if (gap > 0) cell.style.marginLeft = `${gap}px`;
          }
        }
        if (columnIndex > fixedColumnIndex) generalStarted = true;
        cells[columnIndex] = cell;
        this.cleanupRenderedCell(cell);
        if (this.destroyed) return;
        const align = this.resolveCellAlign(column, rowIndex, columnIndex);
        if (cell.style.textAlign !== align) cell.style.textAlign = align;
        if (this.destroyed) return;
        const selected = this.allSelected || !selectedInRow
          ? this.isCellSelected(rowIndex, columnIndex) : selectedInRow(columnIndex);
        if (selectionStates[columnIndex] !== selected) {
          cell.classList.toggle("hgx__cell--selected", selected);
          cell.setAttribute("aria-selected", String(selected));
          selectionStates[columnIndex] = selected;
        }
        cell.classList.toggle("hgx__cell--active", this.activeCell?.row === rowIndex && this.activeCell.col === columnIndex);
        if (hasCellStyles && (columnIndex <= fixedColumnIndex || column.color !== undefined ||
            column.backgroundColor !== undefined ||
            column.fontStyle !== undefined || column.textDecoration !== undefined)) {
          this.applyCellStyles(cell, column, rowIndex, columnIndex, recycled ? recycledStyleProbe : undefined, columnIndex <= fixedColumnIndex);
          if (this.destroyed) return;
        }
        if (!recycled && columnIndex <= fixedColumnIndex) {
          cell.classList.add("hgx__cell--fixed");
          cell.style.left = `${fixedLeft}px`;
          cell.style.zIndex = "1";
        }
        const value = this.resolveCellValue(column, rowIndex, columnIndex);
        const label = typeof column.text === "string"
          ? column.text
          : column.text?.at(-1) ?? fieldBind(column) ?? "";
        const suppressed = suppressedCells?.[rowIndex - range.start][columnIndex] ?? false;
        if (suppressedCells) cell.classList.toggle("hgx__cell--suppressed", suppressed);
        this.renderCellValue(cell, suppressed ? "" : value, column.displayType, label, Boolean(recycled), rowIndex, columnIndex, suppressed);
        if (this.destroyed) return;
        if (!recycled) row.append(cell);
        if (columnIndex <= fixedColumnIndex) fixedLeft += width;
      }
      const followingRow = this.body.children[rowIndex - range.start];
      if (followingRow !== row) {
        if (followingRow) this.body.insertBefore(row, followingRow);
        else this.body.append(row);
      }
    }
    if (suppressedCells) {
      // Retained rows keep their DOM identity, but suppression depends on
      // the current virtual window. Refresh their displayed suppression state
      // when the window moves across a group boundary.
      for (let rowIndex = range.start; rowIndex < range.end; rowIndex++) {
        if (!retainedRows.has(rowIndex)) continue;
        const cells = this.renderedCellRows.get(rowIndex)!;
        for (const columnIndex of this.renderedBodyColumns) {
          const column = this.columnModels[columnIndex].column;
          if (this.columnWidth(column.width) === 0) continue;
          const cell = cells[columnIndex] as HTMLElement;
          if (!Number.isFinite(Number(column.suppress)) || Number(column.suppress) <= 0 || this.isCheckboxColumn(column)) continue;
          const suppressed = suppressedCells[rowIndex - range.start][columnIndex];
          cell.className = cell.className.replace(/ ?hgx__cell--suppressed/g, "");
          if (suppressed) {
            this.renderCellValue(cell, "", column.displayType, typeof column.text === "string" ? column.text : column.text?.at(-1) ?? fieldBind(column) ?? "", false, rowIndex, columnIndex, true);
            cell.className += " hgx__cell--suppressed";
          } else {
            this.renderCellValue(cell, this.resolveCellValue(column, rowIndex, columnIndex), column.displayType,
              typeof column.text === "string" ? column.text : column.text?.at(-1) ?? fieldBind(column) ?? "", false, rowIndex, columnIndex);
          }
          if (this.destroyed) return;
        }
      }
      // Suppression compares absolute rows, while the final visible row keeps its border.
      // Reconcile borders separately so a retained former end row can join a new row.
      for (let rowIndex = range.start; rowIndex < range.end; rowIndex++) {
        const cells = this.renderedCellRows.get(rowIndex)!;
        for (const columnIndex of this.renderedBodyColumns) {
          if (this.columnWidth(this.columnModels[columnIndex].column.width) === 0) continue;
          const cell = cells[columnIndex] as HTMLElement;
          const border = rowIndex + 1 < range.end &&
            suppressedCells[rowIndex + 1 - range.start][columnIndex] ? "none" : "";
          if (cell.style.borderBottomStyle !== border) cell.style.borderBottomStyle = border;
        }
      }
    }
    // Forced refreshes and user style callbacks may measure an intermediate DOM
    // and let the browser clamp the offset before all rows have been restored.
    const verifyScrollTop = force || requestedScrollTop !== undefined || restoring || this.columnModels.some(({column}) =>
      typeof column.color === "function" || typeof column.backgroundColor === "function" ||
      typeof column.fontStyle === "function" || typeof column.textDecoration === "function" ||
      typeof column.align === "function" || typeof column.bind === "function" || typeof column.displayType === "function" || Boolean(column.cellRenderCallback));
    const appliedScrollTop = verifyScrollTop ? this.scrollContainer?.scrollTop ?? initialScrollTop : initialScrollTop;
    if (this.largeScroll) this.renderedScrollTop = range.scrollTop;
    else if (this.scrollContainer && appliedScrollTop !== range.scrollTop) {
      this.scrollContainer.scrollTop = range.scrollTop;
      // Requested/clamped positions still use the browser's applied value.
      this.renderedScrollTop = this.scrollContainer.scrollTop;
    } else this.renderedScrollTop = range.scrollTop;
    this.retainedScrollTop = this.renderedScrollTop;
    this.retainedPhysicalScrollTop = this.scrollContainer?.scrollTop ?? 0;
    if (scrollLeft !== null) this.setHorizontalScrollPosition(scrollLeft);
    else this.retainedScrollLeft = verifyScrollTop ? this.scrollContainer?.scrollLeft ?? 0 : initialScrollLeft;
    this.renderedRange = {start: range.start, end: range.end, count: rowCount, viewportHeight, headerHeight};
    this.structuralRange = structuralHitTestRowRange(rowCount, this.heightOptions.rowHeight, structuralViewportHeight, range.scrollTop, this.heightOptions.overscanRows);
    this.updateActiveDescendant();
    if (largeMoved) this.onScroll();
    if (directional && !this.destroyed) this.scheduleOverscanRestore();
  }

  private refreshRenderedRows(): void {
    if (!this.body || !this.renderedRange || this.renderedRange.count === 0) return;
    const {start, end} = this.renderedRange;
    // Style callbacks may depend on any Store row. Reevaluate the visible window.
    const refreshStart = start;
    const fixedColumnIndex = this.getFixedColumnIndex();
    // CSSOM serializes hex and rgba values. Normalize on a detached element so
    // equivalent styles do not cause writes to the rendered cells.
    const styleProbe = document.createElement("span").style;
    const firstVisibleRow = Math.min(end - 1, Math.floor(this.verticalOffset() / this.heightOptions.rowHeight));
    const suppressedCells = this.findSuppressedCells(start, end, firstVisibleRow);
    for (const row of Array.from(this.body.children)) {
      const rowIndex = Number((row as HTMLElement).dataset.rowIndex);
      if (!Number.isInteger(rowIndex) || rowIndex < refreshStart || rowIndex >= end) continue;
      for (const columnIndex of this.renderedBodyColumns) {
        const column = this.columnModels[columnIndex].column;
        if (this.columnWidth(column.width) === 0) continue;
        const cell = this.renderedCellRows.get(rowIndex)?.[columnIndex];
        if (!cell) continue;
        this.cleanupRenderedCell(cell);
        if (this.destroyed) return;
        const align = this.resolveCellAlign(column, rowIndex, columnIndex);
        if (cell.style.textAlign !== align) cell.style.textAlign = align;
        if (this.destroyed) return;
        const label = typeof column.text === "string" ? column.text : column.text?.at(-1) ?? fieldBind(column) ?? "";
        this.applyCellStyles(cell, column, rowIndex, columnIndex, styleProbe, columnIndex <= fixedColumnIndex);
        if (this.destroyed) return;
        const suppressed = suppressedCells[rowIndex - start][columnIndex];
        const value = this.resolveCellValue(column, rowIndex, columnIndex);
        if (cell.classList.contains("hgx__cell--suppressed") !== suppressed) cell.classList.toggle("hgx__cell--suppressed", suppressed);
        this.renderCellValue(cell, suppressed ? "" : value, column.displayType, label, false, rowIndex, columnIndex, suppressed);
        if (this.destroyed) return;
        this.updateRenderedCellSelection(cell, rowIndex, columnIndex);
        const active = this.activeCell?.row === rowIndex && this.activeCell.col === columnIndex;
        if (cell.classList.contains("hgx__cell--active") !== active) cell.classList.toggle("hgx__cell--active", active);
      }
    }
    for (let rowIndex = refreshStart; rowIndex < end; rowIndex++) {
      const row = this.body.children[rowIndex - start];
      if (!row) continue;
      for (const columnIndex of this.renderedBodyColumns) {
        if (this.columnWidth(this.columnModels[columnIndex].column.width) === 0) continue;
        const cell = this.renderedCellRows.get(rowIndex)?.[columnIndex];
        if (!cell) continue;
        const border = rowIndex + 1 < end && suppressedCells[rowIndex + 1 - start][columnIndex] ? "none" : "";
        if (cell.style.borderBottomStyle !== border) cell.style.borderBottomStyle = border;
      }
    }
    this.updateActiveDescendant();
  }

  private renderSpacer(section: HTMLElement | null, height: number): void {
    if (!section) return;
    // A zero-height section after the last row can acquire a fractional position
    // beyond the fixed budget in Firefox. Remove that empty box from large flow.
    if (this.largeScroll) section.style.display = height === 0 ? "none" : "";
    let row = section.children[0] as HTMLElement | undefined;
    if (!row) {
      row = document.createElement("div");
      row.className = "hgx__spacer-row";
      row.append(document.createElement("div"));
      section.append(row);
    }
    const cell = row.children[0] as HTMLElement;
    const size = `${height}px`;
    const display = height === 0 ? "none" : "";
    if (row.style.height !== size) row.style.height = size;
    if (row.style.display !== display) row.style.display = display;
    if (cell.style.height !== size) cell.style.height = size;
    if (cell.style.width !== "100%") cell.style.width = "100%";
  }

  private findSuppressedCells(start: number, end: number, firstVisibleRow = start): boolean[][] {
    const suppressed = Array.from({length: end - start}, () => this.columnModels.map(() => false));
    const suppressLevels = this.columnModels.map(({column}) => Number(column.suppress));
    const eligible = this.columnModels.map(({column}, columnIndex) =>
      !this.isCheckboxColumn(column) && Boolean(column.bind) && this.columnWidth(column.width) > 0);
    const valueCache = new Map<number, unknown[]>();
    const valuesFor = (columnIndex: number): unknown[] => {
      const cached = valueCache.get(columnIndex);
      if (cached) return cached;
      const column = this.columnModels[columnIndex].column;
      const values = Array.from({length: end - start}, (_, offset) =>
        this.resolveCellValue(column, start + offset, columnIndex)
      );
      valueCache.set(columnIndex, values);
      return values;
    };
    for (let columnIndex = 0; columnIndex < this.columnModels.length; columnIndex++) {
      const column = this.columnModels[columnIndex].column;
      const level = suppressLevels[columnIndex];
      if (!eligible[columnIndex] || !Number.isFinite(level) || level <= 0) continue;
      const keyColumns = this.columnModels.reduce<number[]>((indexes, _candidate, candidateIndex) => {
        const candidateLevel = suppressLevels[candidateIndex];
        if (eligible[candidateIndex] && (candidateIndex === columnIndex || (candidateLevel > 0 && candidateLevel < level))) {
          indexes.push(candidateIndex);
        }
        return indexes;
      }, []);
      const keyValues = keyColumns.map(valuesFor);

      // A virtual window starts a new visible group. The first rendered row
      // must remain visible even when it matches the preceding off-screen row.
      for (let rowIndex = Math.max(1, start + 1); rowIndex < end; rowIndex++) {
        if (this.isCheckboxCell(rowIndex, columnIndex) || this.isCheckboxCell(rowIndex - 1, columnIndex)) continue;
        const currentOffset = rowIndex - start;
        const previousOffset = currentOffset - 1;
        const matchesPrevious = keyValues.every((values, key) => {
          const index = keyColumns[key];
          // Checkbox keys never hide another cell's value. For a mixed-type
          // boundary, exclude that key on both sides of this comparison.
          return index !== columnIndex && (this.isCheckboxCell(rowIndex, index) || this.isCheckboxCell(rowIndex - 1, index)) ||
            Object.is(values[currentOffset], values[previousOffset]);
        });
        suppressed[rowIndex - start][columnIndex] = rowIndex === firstVisibleRow ? false : matchesPrevious;
      }
    }
    return suppressed;
  }

  private isCheckboxColumn(column: HGridXColumn<T>): boolean {
    const displayType = typeof column.displayType === "string"
      ? column.displayType
      : typeof column.displayType === "object" ? column.displayType?.type : undefined;
    return displayType === "checkbox" || Boolean(fieldBind(column) &&
      (column.editType === "checkbox" || typeof column.editType === "object" && column.editType?.type === "checkbox"));
  }

  private resolveCellAlign(column: HGridXColumn<T>, row: number, col: number): HGridXCellAlign {
    const epoch = this.cellEvaluationEpoch;
    const align = typeof column.align === "function"
      ? column.align({store: this.storeReader, row, col, bind: fieldBind(column)}) : column.align;
    this.checkCellEvaluation(epoch);
    return align === "right" || align === "center" ? align : "left";
  }

  private checkCellEvaluation(epoch: number): void {
    if (this.flushingRender && (this.destroyed || epoch !== this.cellEvaluationEpoch)) throw obsoleteCellRender;
  }

  private resolveCellValue(column: HGridXColumn<T>, row: number, col: number): unknown {
    const {bind} = column;
    if (typeof bind !== "function") {
      if (!bind) return null;
      if (this.wrapper) return this.dataStore.getValue(row, bind);
      const data = this.dataStore.getRowData(row);
      return data && Object.hasOwn(data, bind) ? (data as Record<string, unknown>)[bind] : undefined;
    }
    const key = `${row}:${col}`;
    if (this.flushingRender && this.computedCellValues.has(key)) return this.computedCellValues.get(key);
    const epoch = this.cellEvaluationEpoch;
    const value = bind({store: this.storeReader, row, col, bind: undefined, purpose: "render"});
    this.checkCellEvaluation(epoch);
    if (this.flushingRender) this.computedCellValues.set(key, value);
    return value;
  }

  private resolveDisplayType(row: number, col: number): HGridXDisplayType | undefined {
    const column = this.columnModels[col].column;
    if (typeof column.displayType !== "function") return column.displayType;
    const key = `${row}:${col}`;
    if (this.flushingRender && this.cellDisplayTypes.has(key)) return this.cellDisplayTypes.get(key);
    const epoch = this.cellEvaluationEpoch;
    const result = column.displayType({store: this.storeReader, row, col, bind: fieldBind(column)});
    this.checkCellEvaluation(epoch);
    const value = typeof result === "string" ? result : result && typeof result === "object" && typeof result.type === "string"
      ? {type: result.type, format: typeof result.format === "string" ? result.format : undefined} : undefined;
    if (this.flushingRender) this.cellDisplayTypes.set(key, value);
    return value;
  }

  private isCheckboxCell(row: number, col: number): boolean {
    const column = this.columnModels[col].column;
    if (this.isCheckboxColumn(column)) return true;
    if (typeof column.editType === "function") {
      const key = `${row}:${col}`;
      if (!this.suppressionEditTypes.has(key)) {
        const epoch = this.cellEvaluationEpoch;
        const edit = this.resolveCellEdit(row, col);
        this.checkCellEvaluation(epoch);
        this.suppressionEditTypes.set(key, edit);
      }
      if (this.suppressionEditTypes.get(key)?.type === "checkbox") return true;
    }
    if (typeof column.displayType !== "function") return false;
    const type = this.resolveDisplayType(row, col);
    return (typeof type === "string" ? type : type?.type) === "checkbox";
  }

  private applyCellStyles(cell: HTMLElement, column: HGridXColumn<T>, row: number, col: number,
    styleProbe?: CSSStyleDeclaration, fixed = false): void {
    const background = column.backgroundColor;
    const params = typeof column.color === "function" || typeof background === "function"
      ? {store: this.storeReader, row, col, bind: fieldBind(column)} : undefined;
    const color = (typeof column.color === "function" ? column.color(params!) : column.color) ?? "";
    if (this.destroyed) return;
    const backgroundColor = (typeof background === "function" ? background(params!) : background) ?? "";
    if (this.destroyed) return;
    for (const property of ["color", "backgroundColor"] as const) {
      let value = property === "color" ? color : backgroundColor;
      if (styleProbe && value) {
        styleProbe[property] = "";
        styleProbe[property] = value;
        value = styleProbe[property];
      }
      if (cell.style[property] !== value) cell.style[property] = value;
    }
    if (column.fontStyle !== undefined || column.textDecoration !== undefined) {
      this.applyCellTextStyles(cell, column, row, col);
    }
  }

  private applyCellTextStyles(cell: HTMLElement, column: HGridXColumn<T>, row: number, col: number): void {
    const {fontStyle, textDecoration} = column;
    const epoch = this.cellEvaluationEpoch;
    const params = typeof fontStyle === "function" || typeof textDecoration === "function"
      ? {store: this.storeReader, row, col, bind: fieldBind(column)} : undefined;
    if (fontStyle !== undefined) {
      const result = typeof fontStyle === "function" ? fontStyle(params!) : fontStyle;
      this.checkCellEvaluation(epoch);
      const value = result === "normal" || result === "italic" || result === "oblique" ? result : "";
      if (cell.style.fontStyle !== value) cell.style.fontStyle = value;
    }
    if (textDecoration !== undefined) {
      const result = typeof textDecoration === "function" ? textDecoration(params!) : textDecoration;
      this.checkCellEvaluation(epoch);
      const value = result === "none" || result === "underline" || result === "line-through" || result === "overline" ? result : "";
      if (cell.style.textDecorationLine !== value) cell.style.textDecorationLine = value;
    }
  }

  private columnWidth(value: number | undefined): number {
    if (value === undefined || value === null || !Number.isFinite(value)) return this.defaultCellWidth;
    return Math.max(0, value);
  }

  private getColumnLayout(): {offsets: number[]; total: number} {
    if (this.columnLayoutCache) return this.columnLayoutCache;
    const offsets: number[] = [];
    let total = 0;
    for (const {column} of this.columnModels) {
      offsets.push(total);
      total += this.columnWidth(column.width);
    }
    this.columnLayoutCache = {offsets, total};
    return this.columnLayoutCache;
  }

  private initializeCellWidth(cell: HTMLElement, width: number, padding = 8): void {
    cell.style.width = `${width}px`;
    // Fresh cells keep the configured width even below their normal padding/border.
    if (width < padding * 2 + 1) {
      const inset = `${Math.max(0, (width - 1) / 2)}px`;
      cell.style.paddingLeft = inset;
      cell.style.paddingRight = inset;
      if (width < 1) cell.style.borderRightWidth = "0px";
    }
  }

  private cleanupRenderedCell(cell: HTMLElement): void {
    const cleanup = this.cellRenderCleanups.get(cell);
    if (!cleanup) return;
    this.cellRenderCleanups.delete(cell);
    const epoch = this.cellEvaluationEpoch;
    try { cleanup(); }
    catch (error) { if (!this.destroyed) this.emitError(error, "cellRenderCleanup"); }
    if (!this.destroyed) this.checkCellEvaluation(epoch);
  }

  private cleanupRenderedCells(): void {
    for (const cell of [...this.cellRenderCleanups.keys()]) this.cleanupRenderedCell(cell);
  }

  private renderCellValue(cell: HTMLElement, value: unknown, displayType: HGridXColumn<T>["displayType"],
    label: string, reuseText = false, rowIndex?: number, columnIndex?: number, suppressed = false): void {
    this.cleanupRenderedCell(cell);
    if (this.destroyed) return;
    this.renderBaseCellValue(cell, value, displayType, label, reuseText, rowIndex, columnIndex, suppressed);
    if (this.destroyed || suppressed || rowIndex === undefined || columnIndex === undefined) return;
    const column = this.columnModels[columnIndex].column;
    const callback = column.cellRenderCallback;
    if (!callback) return;
    const epoch = this.cellEvaluationEpoch;
    let cleanup: void | (() => void);
    try {
      cleanup = callback({cellElement: cell, store: this.storeReader, row: rowIndex, col: columnIndex,
        bind: fieldBind(column), value});
    } catch (error) {
      this.checkCellEvaluation(epoch);
      this.renderBaseCellValue(cell, value, displayType, label, false, rowIndex, columnIndex);
      this.emitError(error, "cellRenderCallback");
      this.checkCellEvaluation(epoch);
      return;
    }
    if (typeof cleanup === "function") this.cellRenderCleanups.set(cell, cleanup);
    if (this.destroyed || epoch !== this.cellEvaluationEpoch) this.cleanupRenderedCell(cell);
    this.checkCellEvaluation(epoch);
  }

  private renderBaseCellValue(
    cell: HTMLElement,
    value: unknown,
    displayType: HGridXColumn<T>["displayType"],
    label: string,
    reuseText = false, rowIndex?: number, columnIndex?: number, suppressed = false
  ): void {
    const resolvedDisplay = rowIndex !== undefined && columnIndex !== undefined
      ? this.resolveDisplayType(rowIndex, columnIndex) : typeof displayType === "function" ? undefined : displayType;
    const info: DisplayTypeInfo = typeof resolvedDisplay === "string"
      ? {type: resolvedDisplay}
      : resolvedDisplay ?? {type: ""};

    const key = `${rowIndex}:${columnIndex}`;
    const edit = rowIndex !== undefined && columnIndex !== undefined
      ? this.suppressionEditTypes.has(key) ? this.suppressionEditTypes.get(key) : this.resolveCellEdit(rowIndex, columnIndex) : null;
    if (this.destroyed) return;
    if (info.type === "checkbox" || edit?.type === "checkbox") {
      let checkbox = cell.children[0] as HTMLInputElement | undefined;
      if (!checkbox || checkbox.tagName.toLowerCase() !== "input") {
        cell.replaceChildren();
        checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.disabled = true;
        checkbox.setAttribute("aria-label", label);
        cell.append(checkbox);
      }
      if (cell.children.length > 1 || (cell.childNodes?.length ?? 0) > 1) cell.replaceChildren(checkbox);
      const editable = edit?.type === "checkbox";
      checkbox.disabled = !editable || !this.eventsEnabled;
      checkbox.tabIndex = -1;
      const checked = editable ? checkboxChecked(value) : Boolean(value);
      if (checkbox.checked !== checked) checkbox.checked = checked;
      return;
    }

    const text = info.type === "combo"
      ? suppressed ? "" : comboLabel(columnIndex === undefined ? undefined : this.columnModels[columnIndex].column.comboOptions, value) ?? String(value ?? "")
      : this.formatDisplayValue(value, info);
    const textNode = reuseText && cell.childNodes?.length === 1 && cell.firstChild?.nodeType === 3 ? cell.firstChild : null;
    if (textNode) {
      if (textNode.nodeValue !== text) textNode.nodeValue = text;
    } else if (cell.textContent !== text || cell.children.length) cell.textContent = text;
  }

  private formattedCellValue(column: HGridXColumn<T>, value: unknown, row: number, col: number): {text: string; numeric: boolean} {
    const display = this.resolveDisplayType(row, col);
    const info = typeof display === "string" ? {type: display} : display ?? {type: ""};
    const editableCheckbox = this.resolveCellEdit(row, col)?.type === "checkbox";
    const mapped = info.type === "combo" ? comboLabel(column.comboOptions, value) : undefined;
    const text = editableCheckbox || info.type === "checkbox"
      ? String(editableCheckbox ? checkboxChecked(value) : Boolean(value))
      : mapped ?? this.formatDisplayValue(value, info);
    return {text, numeric: mapped === undefined && typeof value === "number"};
  }

  private formatDisplayValue(value: unknown, info: DisplayTypeInfo): string {
    if (info.type === "number") {
      const number = Number.parseFloat(String(value));
      return !numericDisplayInput(value) || Number.isNaN(Number(value)) || Number.isNaN(number)
        ? "" : number.toLocaleString();
    }
    if (info.type === "stringFormat") return !value ? "" : this.formatString(value, info.format ?? "");
    if (info.type === "numberFormat") return numericDisplayInput(value) ? this.formatNumber(value, info.format ?? "") : "";
    return value == null ? "" : String(value);
  }


  private formatString(value: unknown, format: string): string {
    const text = String(value);
    let valueIndex = 0;
    let result = "";
    for (const character of format) {
      if (character === "@") {
        result += valueIndex < text.length ? text[valueIndex++] : "_";
      } else {
        result += character;
      }
    }
    return result;
  }

  private formatNumber(value: unknown, format: string): string {
    if (value == null || value === "") return "";
    const number = Number(value);
    if (!Number.isFinite(number)) return String(value);

    // Expand the Number's decimal representation before rounding, avoiding
    // binary multiplication errors at ties such as 1.005 or -1.235.
    const [coefficient, exponent = "0"] = String(Math.abs(number)).split("e");
    const [whole, fraction = ""] = coefficient.split(".");
    const digits = whole + fraction;
    const point = whole.length + Number(exponent);
    let integerPart = point <= 0 ? "0" : digits.slice(0, point).padEnd(point, "0");
    let decimalPart = point <= 0 ? "0".repeat(-point) + digits : digits.slice(point);
    const [integerFormat, decimalFormat = ""] = format.split(".");
    if (format) {
      const precision = decimalFormat.length;
      const kept = decimalPart.slice(0, precision).padEnd(precision, "0");
      let rounded = BigInt(integerPart + kept);
      if ((decimalPart[precision] ?? "0") >= "5") rounded++;
      const result = rounded.toString().padStart(precision + 1, "0");
      integerPart = precision ? result.slice(0, -precision) : result;
      decimalPart = precision ? result.slice(-precision) : "";
    }
    const negative = number < 0 && /[1-9]/.test(integerPart + decimalPart);
    if (integerFormat.includes(",")) integerPart = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return `${negative ? "-" : ""}${integerPart}${decimalPart ? `.${decimalPart}` : ""}`;
  }
}
