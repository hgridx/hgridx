import {apiSections, type ApiEntry} from "./api-reference-content.js";

export const scenarioApis = {
  create: {
    "api-grid": ["new HGridX", "mount", "destroy", "getInitialOptions"],
    "api-options": ["rowHeight", "headerHeight", "defaultCellWidth"],
    "api-store": ["new HGridXStore"]
  },
  theme: {
    "api-grid": ["getTheme / setTheme"],
    "api-options": ["theme", "selectionBackgroundColor", "selectionTextColor"],
    "api-theme": ["HGridXThemeOptions", "HGridXThemePreset", "HGridXThemeColors", "Public CSS variables", "preset", "primaryColor", "fontFamily",
      "headerFontWeight / cellFontWeight", "createHGridXTheme", "getHGridXColorContrast", "HGRIDX_THEME_PRESETS / HGRIDX_THEME_COLOR_VARIABLES"]
  },
  messages: {
    "api-grid": ["getLanguage / setLanguage", "openHeaderOption / closeHeaderOption / isHeaderOptionOpen"],
    "api-options": ["language"]
  },
  messagetext: {
    "api-grid": ["getLanguage / setLanguage", "setLocaleMessages / onMessagesChanged", "setNoDataMessage", "openHeaderOption / closeHeaderOption / isHeaderOptionOpen"],
    "api-store": ["loadData / appendData"]
  },
  toast: {
    "api-grid": ["showToastMessage / setToastPosition / setToastMessageHandler"],
    "api-options": ["toastPosition", "toastDurationMs"]
  },
  release: {
    "api-grid": ["destroy", "new HGridX", "mount"],
    "api-store": ["new HGridXStore", "dispose"]
  },
  columns: {
    "api-grid": ["getColumnCount", "getColumnIndex", "setColumnWidth / updateColumnDefinition", "resetColumnDefinitions",
      "ensureCellVisible / ensureColumnVisible", "setHorizontalScrollPosition"],
    "api-options": ["columnDraggable", "showFixedHeaderIndicator"],
    "api-columns": ["bind", "text", "width", "fixed", "noDrag"]
  },
  reorder: {
    "api-grid": ["resetColumnDefinitions"],
    "api-options": ["columnDraggable"],
    "api-columns": ["noDrag"]
  },
  columnhide: {
    "api-grid": ["new HGridX", "mount", "getColumnIndex", "getColumnBind / getColumnDefinition", "setColumnWidth / updateColumnDefinition"],
    "api-columns": ["width"]
  },
  format: {
    "api-grid": ["getColumnIndex", "setColumnWidth / updateColumnDefinition", "resetColumnDefinitions"],
    "api-columns": ["align", "headerAlign", "suppress", "displayType", "comboOptions"],
    "api-formats": ["HGridXDisplayType", "HGridXComboOption"]
  },
  headercheckbox: {
    "api-grid": ["getHeaderContentElement"],
    "api-events": ["headerRender"]
  },
  style: {
    "api-columns": ["color", "backgroundColor", "fontStyle", "textDecoration"],
    "api-formats": ["HGridXCellStyleParams<T>", "HGridXCellStyle<T>"]
  },
  render: {
    "api-grid": ["redrawAll / redrawBody"],
    "api-columns": ["cellRenderCallback"],
    "api-formats": ["HGridXCellRenderParams<T>"]
  },
  load: {
    "api-store": ["loadData / appendData", "getRowCount / getTotalRowCount"],
    "api-store-events": ["load", "rowCountChange", "beforeAppend"]
  },
  change: {
    "api-store": ["setValue", "addRow / insertRow", "deleteRow / deleteRows / deleteAll", "reset", "batch", "suspendEvents / resumeEvents"]
  },
  read: {
    "api-grid": ["resetHeaderOption", "selectCell / selectRange / clearSelection"],
    "api-store": ["getData", "getRowData / getSourceIndex", "getValue / getOriginalValue", "setValue", "setSort / resetSort / isSorted / getSort"]
  },
  filter: {
    "api-grid": ["openHeaderOption / closeHeaderOption / isHeaderOptionOpen", "resetHeaderOption"],
    "api-options": ["filterSeparator"],
    "api-columns": ["noFilter"],
    "api-store": ["setSort / resetSort / isSorted / getSort", "filterData / resetFilter / isFiltered"],
    "api-events": ["filterRow"]
  },
  csv: {
    "api-grid": ["exportCsv"],
    "api-csv": ["values", "header", "bom", "delimiter", "lineEnding", "sanitizeFormula", "downloadCsv"]
  },
  selection: {
    "api-grid": ["selectCell / selectRange / clearSelection", "getSelectedCells / getSelectedRanges"],
    "api-columns": ["noSelect"],
    "api-store": ["getRowPosition / setRowPosition"]
  },
  events: {
    "api-grid": ["on / off"],
    "api-events": ["cellClick / cellDblClick", "headerClick / headerDblClick", "cellSelectionChange", "error"]
  },
  edit: {
    "api-grid": ["startEdit / commitEdit / cancelEdit", "isEditing / getEditingCell", "HGridX.registerEditor / HGridX.unregisterEditor"],
    "api-options": ["editors"],
    "api-columns": ["editType"],
    "api-formats": ["HGridXEditType<T> / HGridXEditConfig<T>", "HGridXEditorFactory<T>", "HGridXCellEditor", "createTextEditor / createNumberEditor / createDateEditor", "parseEditorDate / formatEditorDate"]
  },
  storeevents: {
    "api-store": ["on / off", "setValue", "reset"],
    "api-store-events": ["beforeValueChange / valueChange", "load", "rowCountChange", "beforeAppend"]
  },
  save: {
    "api-grid": ["startEdit / commitEdit / cancelEdit", "isEditing / getEditingCell"],
    "api-store": ["getRowType / hasChanges", "getUpdatedDataObject", "reset"]
  },
  virtual: {
    "api-grid": ["getInitialOptions"],
    "api-options": ["overscanRows", "columnVirtualScroll"]
  },
  scroll: {
    "api-grid": ["getViewportInfo"],
    "api-events": ["verticalScroll / horizontalScroll", "viewportChange"]
  },
  navigation: {
    "api-grid": ["ensureCellVisible / ensureColumnVisible", "getColumnCount", "setHorizontalScrollPosition"]
  },
  chaining: {
    "api-grid": ["getInitialOptions"],
    "api-options": ["allowScrollChaining"]
  },
  widget: {
    "api-widgets": ["new HGridXWidget", "grid", "setFilterOpen", "redraw"],
    "api-widget-options": ["HGridXWidgetOptions<T>", "gridOptions", "toolbar", "footer", "filterButton",
      "csvButton", "csvFilename", "summary", "HGridXWidgetSummary", "fractionDigits", "slots"]
  },
  paging: {
    "api-widgets": ["new HGridXPagingWidget"],
    "api-paging-widget": ["page", "pageSize", "pageSizeOptions", "setPage / setPageSize", "setData", "getState", "pageChange"]
  },
  remotepaging: {
    "api-paging-widget": ["HGridXPagingWidgetOptions<T> / HGridXRemotePagingWidgetOptions<T>", "loader", "reset", "reload / retry", "on / off", "loadError",
      "HGridXPagingState", "HGridXPagingLoadRequest", "HGridXPagingLoadResult<T>", "HGridXPagingWidgetEventMap<T> / HGridXPagingWidgetEventListener<K, T>"]
  },
  custompagination: {
    "api-widgets": ["new HGridXPagingWidget"],
    "api-paging-widget": ["slots.pagination", "getState", "setPage / setPageSize", "pageChange"]
  },
  infinite: {
    "api-grid": ["getViewportInfo", "ensureCellVisible / ensureColumnVisible"],
    "api-options": ["allowScrollChaining"],
    "api-widgets": ["new HGridXInfiniteWidget"],
    "api-widget-options": ["slots", "summary"],
    "api-infinite-widget": ["HGridXInfiniteWidgetOptions<T, C>", "loader", "initialCursor", "limit", "threshold", "getState", "loadMore / retry",
      "reset", "on / off", "HGridXInfiniteState", "HGridXInfiniteLoadRequest<C>", "HGridXInfiniteLoadResult<T, C>",
      "HGridXInfiniteWidgetEventMap<T, C> / HGridXInfiniteWidgetEventListener<K, T, C>", "load", "loadError"]
  }
};

export type GuideScenario = keyof typeof scenarioApis;

export function entriesForScenario(scenario: GuideScenario): ApiEntry[] {
  const itemNames: Record<string, readonly string[]> = scenarioApis[scenario];
  return apiSections.flatMap(({id, entries}) => entries.filter(([name]) => itemNames[id]?.includes(name)));
}
