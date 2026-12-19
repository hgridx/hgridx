import type {Copy} from "./i18n.js";
import {widgetApiSections} from "./api-widget-reference.js";
import {columnType, csvType, eventTypes, formatTypes, gridTypes, optionType, storeEventTypes, storeTypes, themeTypes} from "./api-reference-types.js";

export type ApiKind = "constructor" | "function" | "property" | "type" | "event";
export type ApiEntry = readonly [name: string, signature: string, description: Copy, usage: string, kind?: ApiKind, table?: ApiFieldTable];
export type ApiFieldTable = {headings: readonly Copy[]; rows: readonly (readonly (string | Copy)[])[]};
export const apiEntryNames = (name: string): string[] => name.split(" / ");

export type ApiSection = {
  id: string;
  title: Copy;
  summary: Copy;
  kind: ApiKind;
  entries: readonly ApiEntry[];
  example?: string;
  docs?: readonly [label: Copy, path: string];
};

const sections: ApiSection[] = [
  {
    id: "api-grid", title: ["HGridX", "HGridX", "HGridX", "HGridX"],
    kind: "function",
    summary: [
      "The class that renders column definitions and store data as a grid and handles cell selection and editing.",
      "열 정의와 Store 데이터를 화면에 표시하고 셀 선택과 편집을 처리하는 클래스입니다.",
      "根据列定义和 Store 数据渲染表格，并处理单元格选择和编辑的类。",
      "列定義と Store のデータからグリッドを描画し、セルの選択や編集を処理するクラスです。"
    ],
    entries: [
      ["new HGridX", "constructor(columns: readonly HGridXColumn<T>[], dataStore: HGridXStore<T>, options: HGridXOptions = {})", ["Pass columns in display order, an HGridXStore instance, and optionally an HGridXOptions object. Call mount to attach the instance to the page.", "표시 순서대로 열 정의 배열을 전달하고, 이어서 HGridXStore 인스턴스와 선택 사항인 HGridXOptions 객체를 전달합니다. mount를 호출해 화면에 연결합니다.", "依次传入按显示顺序排列的列定义、HGridXStore 实例和可选的 HGridXOptions 对象。调用 mount 挂载到页面。", "表示順の列定義、HGridXStore インスタンス、任意の HGridXOptions オブジェクトを渡します。mount でページに取り付けます。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", rowHeight: 32});\ngrid.mount(container);", "constructor"],
      ["getInitialOptions", "getInitialOptions(): HGridXInitialOptions", [
        "Returns the same deeply readonly snapshot of the supplied constructor options, including after destroy. Defaults and later setters are excluded.",
        "생성자에 전달한 옵션의 읽기 전용 스냅샷을 반환합니다. 하위 객체와 배열도 읽기 전용이며, 기본값과 이후 setter 변경은 반영하지 않습니다. 종료 후에도 같은 값을 반환합니다.",
        "返回构造时传入选项的深度只读快照。销毁后仍可读取同一份快照。默认值和之后通过 setter 设置的值均不包含在内。",
        "コンストラクターに渡したオプションの深い読み取り専用スナップショットを返します。破棄後も同じ値を返し、既定値や後から setter で変更した値は含みません。"
      ], "if (grid.getInitialOptions().theme === undefined) grid.setTheme({preset: \"teal\"});"],
      ["mount", "mount(wrapperElement: HTMLElement): void", ["Mounts the grid in a container with a visible height.", "높이가 있는 컨테이너에 그리드를 연결합니다.", "将表格挂载到有可见高度的容器。", "高さのあるコンテナーにグリッドを取り付けます。"],
        "grid.mount(container);"],
      ["destroy", "destroy(): void", ["Releases the grid and its subscriptions. The store stays usable.", "그리드와 구독을 해제합니다. Store는 계속 사용할 수 있습니다.", "释放表格和订阅，Store 仍可使用。", "グリッドと購読を解放します。Store は引き続き使えます。"],
        "grid.destroy();"],
      ["getColumnCount", "getColumnCount(): number", [
        "Returns the current number of columns, including hidden columns.",
        "숨긴 열을 포함해 현재 열 개수를 반환합니다.",
        "返回当前列数，包括隐藏列。",
        "非表示列を含む現在の列数を返します。"
      ], "const columnCount = grid.getColumnCount();"],
      ["getColumnBind / getColumnDefinition", "getColumnBind(colIndex: number): string\ngetColumnDefinition(colIndex: number): HGridXColumn<T> | null", [
        "Reads the binding or definition for a column at the given display index.",
        "지정한 표시 열의 바인딩 또는 열 정의를 조회합니다.",
        "读取指定显示列的绑定字段或列定义。",
        "指定した表示列のバインド先または列定義を取得します。"
      ], "const field = grid.getColumnBind(0);\nconst column = grid.getColumnDefinition(0);"],
      ["getColumnIndex", "getColumnIndex(bind: string): number", [
        "Finds the first column with the given string binding, including hidden columns. Returns -1 if there is no match.",
        "숨긴 열을 포함해 지정한 필드명에 처음으로 연결된 열의 인덱스를 반환합니다. 일치하는 열이 없으면 -1을 반환합니다.",
        "查找第一个使用指定字符串绑定的列，包括隐藏列。未找到时返回 -1。",
        "非表示列を含め、指定の文字列バインディングに最初に一致する列番号を返します。一致しない場合は -1 を返します。"
      ], "const quantityColumn = grid.getColumnIndex(\"quantity\");"],
      ["getDisplayValue", "getDisplayValue(rowIndex: number, colIndex: number): string | null", [
        "Returns formatted display text using the CSV display format before escaping. Returns null for invalid coordinates.",
        "CSV 이스케이프 전의 표시 형식으로 셀 텍스트를 반환합니다. 좌표가 잘못되면 null을 반환합니다.",
        "按 CSV 转义前的显示格式返回单元格文本。坐标无效时返回 null。",
        "CSV エスケープ前の表示形式でセルのテキストを返します。座標が無効な場合は null を返します。"
      ], "const text = grid.getDisplayValue(0, 1);"],
      ["getHeaderContentElement", "getHeaderContentElement(colIndex: number): HTMLElement | null", [
        "Returns the innermost content area of the lowest header cell for a zero-based display column. Merged columns can share the element. Query it again in headerRender after a rebuild. Hidden or invalid columns and unmounted or destroyed grids return null.",
        "0부터 시작하는 표시 열 인덱스로 최하위 헤더 셀의 안쪽 내용 요소를 조회합니다. 병합된 열은 요소를 공유할 수 있습니다. 헤더가 재생성되면 headerRender에서 다시 조회합니다. 숨김 열, 잘못된 인덱스, mount 전 또는 destroy 후에는 null을 반환합니다.",
        "按从 0 开始的显示列索引返回最下层表头单元格的内部内容元素。合并的列可共享此元素。表头重新创建后，请在 headerRender 中重新查询。隐藏列、无效列、挂载前或销毁后返回 null。",
        "0 から始まる表示列番号で最下層の見出しセルの内容要素を取得します。結合された列では要素を共有する場合があります。見出しの再生成後は headerRender で再取得してください。非表示列、無効な列、マウント前、破棄後は null を返します。"
      ], "grid.on(\"headerRender\", () => {\n  const content = grid.getHeaderContentElement(grid.getColumnIndex(\"checked\"));\n  if (!content) return;\n  const checkbox = document.createElement(\"input\");\n  checkbox.type = \"checkbox\";\n  checkbox.setAttribute(\"aria-label\", \"Select rows\");\n  content.replaceChildren(checkbox);\n});"],
      ["getColumnState / applyColumnState", "getColumnState(): readonly HGridXColumnState[]\napplyColumnState(state: readonly HGridXColumnState[]): void", [
        "Saves or restores column order, width and the fixed prefix by original index and current binding. Zero width means hidden. Only explicit fixed: true entries set the fixed prefix. Omitted columns follow the saved entries and are unfixed.",
        "생성 시 인덱스와 현재 바인딩을 기준으로 열 순서·폭·고정 구간을 저장하거나 복원합니다. 폭이 0이면 숨김 상태입니다. 입력에서 fixed: true로 명시한 열만 고정 구간을 결정합니다. 생략한 열은 뒤에 배치하고 고정을 해제합니다.",
        "按原始索引和当前绑定保存或恢复列顺序、宽度和固定区间。宽度为 0 表示隐藏。只有显式指定 fixed: true 的条目决定固定区间。省略的列排在末尾且解除固定。",
        "作成時のインデックスと現在のバインドを照合して、列順・幅・固定範囲を保存または復元します。幅が 0 の列は非表示です。固定範囲は fixed: true を明示した項目で決まり、省略した列は末尾に移して固定を解除します。"
      ], "const state = JSON.stringify(grid.getColumnState());\nnextGrid.applyColumnState(JSON.parse(state));"],
      ["getFilterState / setFilterState", "getFilterState(): readonly HGridXFilterState[]\nsetFilterState(state: readonly HGridXFilterState[]): void", [
        "Saves or replaces Header filters. Applying conditions replaces the current Store filter. An empty state clears only a filter owned by this Grid.",
        "Header 필터를 저장하거나 교체합니다. 조건을 적용하면 현재 Store 필터를 교체하고, 빈 배열은 이 Grid가 적용한 필터만 해제합니다.",
        "保存或替换表头筛选。应用条件时替换 Store 当前筛选，空数组只清除由此表格应用的筛选。",
        "ヘッダーフィルターを保存または置換します。条件を適用すると現在の Store フィルターを置き換え、空配列はこのグリッドが適用したフィルターだけを解除します。"
      ], "const state = JSON.stringify(grid.getFilterState());\nnextGrid.setFilterState(JSON.parse(state));"],
      ["setColumnWidth / updateColumnDefinition", "setColumnWidth(colIndex: number, newWidth: number): void\nupdateColumnDefinition(colIndex: number, obj: HGridXColumn<T>): void", [
        "Changes a column's width or updates its definition with the supplied properties.",
        "열 너비를 바꾸거나 지정한 속성으로 열 정의를 갱신합니다.",
        "更改列宽或使用给定属性更新列定义。",
        "列幅を変更するか、指定したプロパティで列定義を更新します。"
      ], "grid.setColumnWidth(0, 160);\ngrid.updateColumnDefinition(0, {text: \"Order no.\"});"],
      ["resetColumnDefinitions", "resetColumnDefinitions(): void", [
        "Restores the column definitions supplied when creating the grid.",
        "그리드를 생성할 때 전달한 열 정의로 복원합니다.",
        "恢复创建表格时传入的列定义。",
        "グリッドの作成時に渡した列定義に戻します。"
      ], "grid.resetColumnDefinitions();"],
      ["selectCell / selectRange / clearSelection", "selectCell(rowIndex: number, colIndex: number): void\nselectRange(startRowIndex: number, endRowIndex: number, startColIndex: number, endColIndex: number): void\nclearSelection(): void", [
        "Selects a cell or a range at display indexes, or clears the current selection.",
        "표시 인덱스로 셀이나 범위를 선택하거나 현재 선택을 해제합니다.",
        "按显示索引选择单元格或区域，或清除当前选区。",
        "表示インデックスでセルや範囲を選択したり、現在の選択を解除したりできます。"
      ], "grid.selectCell(0, 0);\ngrid.selectRange(0, 2, 0, 1);\n// grid.clearSelection();"],
      ["getSelectedCells / getSelectedRanges", "getSelectedCells(): Array<[number, number]>\ngetSelectedRanges(): readonly Readonly<{ startRow: number; endRow: number; startCol: number; endCol: number; }>[]", [
        "Returns individual selected coordinates or inclusive ranges without enumerating each cell.",
        "선택된 셀의 좌표를 하나씩 반환하거나, 셀을 개별 열거하지 않고 양 끝 좌표를 포함한 범위로 반환합니다.",
        "返回每个选中单元格的坐标，或返回包含端点的选区范围而无需逐个枚举。",
        "選択したセルの個別座標、またはセルを列挙せず両端を含む選択範囲を返します。"
      ], "const cells = grid.getSelectedCells();\nconst ranges = grid.getSelectedRanges();"],
      ["getActiveCell", "getActiveCell(): Readonly<{ row: number; col: number; }> | null", [
        "Returns the active cell's display coordinates, or null when there is no active cell.",
        "활성 셀의 표시 좌표를 반환합니다. 활성 셀이 없으면 null을 반환합니다.",
        "返回活动单元格的显示坐标。没有活动单元格时返回 null。",
        "アクティブセルの表示座標を返します。アクティブセルがない場合は null を返します。"
      ], "const active = grid.getActiveCell();"],
      ["ensureCellVisible / ensureColumnVisible", "ensureCellVisible(rowIndex: number, colIndex: number): void\nensureColumnVisible(colIndex: number): void", ["Scrolls a cell or column into view.", "셀이나 열이 보이는 곳으로 스크롤합니다.", "滚动到指定单元格或列。", "指定したセルや列が見える位置までスクロールします。"],
        "grid.ensureCellVisible(25, 2);\ngrid.ensureColumnVisible(4);"],
      ["getViewportInfo", "getViewportInfo(): Readonly<HGridXViewportInfo> | null", [
        "Returns the visible row range and viewport measurements. The visible range excludes buffered rows.",
        "화면에 보이는 행 범위와 뷰포트 정보를 반환합니다. 화면 밖의 여유 행은 표시 범위에 포함하지 않습니다.",
        "返回可见行范围和视口信息。可见范围不包含缓冲行。",
        "表示行範囲とビューポート情報を返します。表示範囲に余裕行は含まれません。"
      ], "const viewport = grid.getViewportInfo();"],
      ["setHorizontalScrollPosition", "setHorizontalScrollPosition(scrollLeft: number): void", [
        "Sets the horizontal offset in pixels, clamped to the scrollable range.",
        "가로 스크롤 위치를 픽셀로 지정합니다. 입력값은 스크롤 가능한 범위로 제한됩니다.",
        "以像素设置横向滚动位置，位置会限制在可滚动范围内。",
        "横スクロール位置をピクセルで指定します。値はスクロール可能な範囲に制限されます。"
      ], "grid.setHorizontalScrollPosition(240);"],
      ["restoreScroll", "restoreScroll(): void", [
        "Re-renders the body at a valid row boundary near the current vertical scroll position.",
        "현재 세로 스크롤 위치에 가까운 유효한 행 경계에서 본문을 다시 그립니다.",
        "在靠近当前纵向滚动位置的有效行边界重新绘制表体。",
        "現在の縦スクロール位置に近い有効な行境界で本文を再描画します。"
      ], "grid.restoreScroll();"],
      ["redrawAll / redrawBody", "redrawAll(): void\nredrawBody(): void", ["Refreshes the whole grid or only its body immediately.", "그리드 전체 또는 본문만 즉시 다시 그립니다.", "立即重绘整个表格或仅重绘表体。", "グリッド全体または本文をすぐに再描画します。"],
        "grid.redrawBody();\n// grid.redrawAll();"],
      ["openHeaderOption / closeHeaderOption / isHeaderOptionOpen", "openHeaderOption(): void\ncloseHeaderOption(): void\nisHeaderOptionOpen(): boolean", [
        "Opens, closes, or checks the visibility of the header controls.",
        "헤더 옵션을 열고 닫거나 현재 열려 있는지 확인합니다.",
        "打开、关闭或检查表头选项是否可见。",
        "ヘッダーオプションを開閉したり、現在開いているかを確認したりできます。"
      ], "if (!grid.isHeaderOptionOpen()) grid.openHeaderOption();\n// grid.closeHeaderOption();"],
      ["resetHeaderOption", "resetHeaderOption(): void", [
        "Clears header filters and sorting, then closes the header controls.",
        "헤더 필터와 정렬을 초기화하고 헤더 옵션을 닫습니다.",
        "清除表头筛选与排序，并关闭表头选项。",
        "ヘッダーの絞り込みと並べ替えを解除し、ヘッダーオプションを閉じます。"
      ], "grid.resetHeaderOption();"],
      ["startEdit / commitEdit / cancelEdit", "startEdit(row: number, col: number, initialInput?: string): boolean\ncommitEdit(): boolean\ncancelEdit(): void", ["Starts, commits, or cancels cell editing.", "셀 편집을 시작하거나 저장하고 취소합니다.", "开始、提交或取消单元格编辑。", "セル編集を開始、確定、または取り消します。"],
        "if (grid.startEdit(0, 1, \"5\")) grid.commitEdit();\n// grid.cancelEdit();"],
      ["isEditing / getEditingCell", "isEditing(): boolean\ngetEditingCell(): { row: number; col: number; bind: string; } | null", ["Checks editing state and reads the active editor's cell coordinates.", "편집 중인지 확인하고 편집 중인 셀의 좌표와 필드를 조회합니다.", "检查编辑状态并读取正在编辑的单元格坐标和字段。", "編集中か確認し、編集中のセルの座標とフィールドを取得します。"],
        "if (grid.isEditing()) console.log(grid.getEditingCell());"],
      ["HGridX.registerEditor / HGridX.unregisterEditor", "HGridX.registerEditor<T extends object>(name: string, factory: HGridXEditorFactory<T>): void\nHGridX.unregisterEditor(name: string): boolean", ["Adds or removes a shared editor factory.", "공용 편집기 팩토리를 등록하거나 해제합니다.", "注册或移除共享编辑器工厂。", "共有のエディターファクトリーを登録または解除します。"],
        "HGridX.registerEditor(\"note\", createTextEditor);\n// HGridX.unregisterEditor(\"note\");"],
      ["on / off", "on<K extends HGridXEventName>(eventName: K, handler: HGridXEventListener<K, T>): () => void\noff<K extends HGridXEventName>(eventName: K, handler: HGridXEventListener<K, T>): void", ["Subscribes to or removes an HGridXEventMap listener.", "HGridXEventMap에 정의된 이벤트를 구독하거나 해제합니다.", "订阅或移除 HGridXEventMap 中的事件监听。", "HGridXEventMap のイベントを購読または解除します。"],
        "const logClick = ({value}) => console.log(value);\ngrid.on(\"cellClick\", logClick);\n// grid.off(\"cellClick\", logClick);"],
      ["setEnabled / isEnabled", "setEnabled(enabled: boolean): void\nisEnabled(): boolean", [
        "Changes or checks whether Grid interaction is enabled. Disabling it suspends user input, editing, and scroll rendering.",
        "그리드 조작을 켜거나 끄고 현재 활성 여부를 확인합니다. 비활성화하면 사용자 입력, 편집, 스크롤 렌더링이 중지됩니다.",
        "设置或检查表格交互是否启用。禁用后会暂停用户输入、编辑和滚动渲染。",
        "グリッド操作の有効状態を設定または確認します。無効にするとユーザー入力・編集・スクロール描画が停止します。"
      ], "if (grid.isEnabled()) grid.setEnabled(false);"],
      ["getTheme / setTheme", "getTheme(): Readonly<HGridXThemeOptions>\nsetTheme(options?: HGridXThemeOptions): void", [
        "Reads normalized theme options or replaces the current theme. CSS overrides are not included in the returned options.",
        "정규화된 테마 옵션을 조회하거나 현재 테마를 교체합니다. 조회 결과에는 CSS로 덮어쓴 값이 포함되지 않습니다.",
        "读取规范化主题选项或替换当前主题。返回的选项不包含 CSS 覆盖值。",
        "正規化済みのテーマ設定を取得するか、現在のテーマを置き換えます。取得結果には CSS の上書きが含まれません。"
      ], "grid.setTheme({...grid.getTheme(), primaryColor: undefined, preset: \"teal\"});"],
      ["setNoDataMessage", "setNoDataMessage(message?: HGridXNoDataMessage): void", [
        "Changes the message shown when there are no rows to display.",
        "표시할 행이 없을 때 나오는 문구를 변경합니다.",
        "更改没有可显示行时的提示文字。",
        "表示する行がないときに表示するメッセージを変更します。"
      ], "grid.setNoDataMessage({en: \"No orders\", ko: \"주문이 없습니다.\"});"],
      ["getLanguage / setLanguage", "getLanguage(): HGridXLanguage\nsetLanguage(lang: HGridXLanguage = \"en\"): void", [
        "Reads or changes the Grid UI language.",
        "그리드 UI의 현재 언어를 조회하거나 바꿉니다.",
        "读取或更改表格界面语言。",
        "グリッド UI の現在の言語を取得または変更します。"
      ], "grid.setLanguage(\"en\");\nconsole.log(grid.getLanguage());"],
      ["getMessage", "getMessage(key: HGridXMessageKey | (string & {}), params: Readonly<Record<string, string | number>> = {}): string", [
        "Reads a localized message by key and substitutes any supplied parameters.",
        "메시지 키로 현재 언어의 문구를 읽고 전달한 매개변수를 적용합니다.",
        "按键读取当前语言的消息，并代入提供的参数。",
        "キーで現在の言語のメッセージを取得し、渡されたパラメーターを適用します。"
      ], "const message = grid.getMessage(\"sortAscApplied\");"],
      ["setLocaleMessages / onMessagesChanged", "setLocaleMessages(lang: HGridXLanguage, messageMap: HGridXMessages): void\nonMessagesChanged(listener: () => void): () => void", ["Updates a message catalog or observes catalog/language changes.", "언어별 메시지를 갱신하거나 메시지·언어 변경을 구독합니다.", "更新语言消息，或订阅消息与语言的变化。", "言語別メッセージを更新し、メッセージや言語の変更を購読できます。"],
        "const stop = grid.onMessagesChanged(() => console.log(grid.getLanguage()));\ngrid.setLocaleMessages(\"en\", {sortAscApplied: \"Sorted\"});"],
      ["showToastMessage / setToastPosition / setToastMessageHandler", "showToastMessage(message: string, durationMs?: number): void  // defaults to toastDurationMs\nsetToastPosition(position: HGridXToastPosition): void\nsetToastMessageHandler(handler: HGridXToastHandler | null): void", ["Displays a toast or configures its position and handling.", "토스트를 표시하거나 위치와 처리 함수를 지정합니다.", "显示提示，或设置提示的位置和处理函数。", "トーストを表示し、位置や処理関数を設定できます。"],
        "grid.setToastPosition(\"bottom-right\");\ngrid.setToastMessageHandler(() => ({durationMs: 1500}));\ngrid.showToastMessage(\"Saved\");"],
      ["exportCsv", "exportCsv(options: HGridXCsvOptions = {}): string", ["Returns CSV text using the chosen export options.", "지정한 내보내기 옵션으로 CSV 문자열을 반환합니다.", "按导出选项返回 CSV 字符串。", "指定した出力オプションで CSV 文字列を返します。"],
        "const csv = grid.exportCsv({values: \"display\"});\ndownloadCsv(csv, \"orders.csv\");"],
      ...gridTypes
    ]
  },
  {
    id: "api-options", title: ["HGridXOptions", "HGridXOptions", "HGridXOptions", "HGridXOptions"],
    kind: "property",
    summary: [
      "The optional third argument to new HGridX. Pass an object. An unknown key with a value other than undefined throws TypeError.",
      "new HGridX의 세 번째 인수입니다. 객체로 전달하며, 값이 undefined가 아닌 알 수 없는 키는 TypeError를 발생시킵니다.",
      "new HGridX 的可选第三个参数。请传入对象。值不是 undefined 的未知键会触发 TypeError。",
      "new HGridX の任意の第3引数です。オブジェクトを渡します。値が undefined 以外の未知のキーは TypeError になります。"
    ],
    example: `const grid = new HGridX(columns, store, {
  rowHeight: 32,
  headerHeight: [28, 36],
  language: "$gridLanguage",
  theme: {preset: "teal"},
  columnDraggable: true
});
grid.mount(container);`,
    entries: [
      optionType,
      ["rowHeight", "rowHeight?: number  // default: 24", ["Body row height in pixels. Use a positive value.", "본문 행 높이(px)입니다. 양수를 지정합니다.", "表体行高度（像素），请使用正数。", "本文の行の高さ（px）です。正の値を指定します。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", rowHeight: 32});"],
      ["headerHeight", "headerHeight?: number | readonly number[]  // default: 32", ["Header height in pixels. A number applies to every level, or pass an array in top-to-bottom order.", "헤더 높이(px)입니다. 숫자 하나를 모든 단계에 적용하거나, 위에서 아래 순서로 배열을 전달합니다.", "表头高度（像素）。数字应用于所有层级，也可从上到下传入数组。", "ヘッダーの高さ（px）です。単一値を全段に適用するか、上から順に配列で指定します。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", headerHeight: [28, 36]});"],
      ["overscanRows", "overscanRows?: number  // default: 10", ["Additional rows rendered around the viewport. Use a nonnegative integer.", "화면 위아래에 미리 렌더링할 행 수입니다. 0 이상의 정수를 지정합니다.", "视口周围额外渲染的行数，使用非负整数。", "表示範囲の前後に描画する行数です。0 以上の整数を指定します。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", overscanRows: 4});"],
      ["defaultCellWidth", "defaultCellWidth?: number  // default: 80", ["Fallback column width in pixels when the column has no width setting.", "열에 width를 지정하지 않았을 때 적용하는 기본 너비(px)입니다.", "列未设置 width 时使用的默认宽度（像素）。", "列に width がない場合の既定幅（px）です。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", defaultCellWidth: 120});"],
      ["columnDraggable", "columnDraggable?: boolean  // default: false", ["Allows users to reorder columns by dragging headers.", "헤더를 드래그해 열 순서를 바꿀 수 있게 합니다.", "允许拖动表头调整列顺序。", "見出しのドラッグで列の順序を変更できます。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", columnDraggable: true});"],
      ["showFixedHeaderIndicator", "showFixedHeaderIndicator?: boolean  // default: true", ["Shows the marker for fixed columns in the header.", "헤더에서 고정 열 표시를 보여줍니다.", "在表头显示固定列标记。", "ヘッダーに固定列のマークを表示します。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", showFixedHeaderIndicator: false});"],
      ["columnVirtualScroll", "columnVirtualScroll?: boolean  // default: false", ["Enables horizontal virtualization of body columns.", "본문 열의 가로 방향 가상화를 켭니다.", "启用表体列的横向虚拟化。", "本文の列の横方向仮想化を有効にします。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", columnVirtualScroll: true});"],
      ["allowScrollChaining", "allowScrollChaining?: boolean  // default: false", ["Set true to let scrolling continue in an ancestor when the grid viewport reaches its edge. The --hgx-overscroll-behavior CSS variable takes precedence.", "true를 지정하면 그리드 본문 끝에서 상위 영역으로 스크롤이 이어집니다. --hgx-overscroll-behavior CSS 변수가 우선합니다.", "设为 true 时，表格视口到达边界后可继续滚动外层区域。CSS 变量 --hgx-overscroll-behavior 优先。", "true にするとグリッドの表示領域の端から親側へスクロールが連鎖します。CSS 変数 --hgx-overscroll-behavior が優先されます。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", allowScrollChaining: true});"],
      ["theme", "theme?: HGridXThemeOptions", ["Sets a color preset, custom primary color, or typography.", "색상 프리셋, 사용자 지정 기본 색상, 글꼴을 설정합니다.", "设置预设配色、自定义主色或字体。", "配色プリセット、独自のメインカラー、フォントを設定します。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", theme: {preset: \"teal\"}});"],
      ["selectionBackgroundColor", "selectionBackgroundColor?: string", ["Overrides the selected-cell background with a CSS color. The default comes from the theme or CSS.", "선택한 셀의 배경색을 CSS 색상으로 덮어씁니다. 생략하면 테마나 CSS 설정을 따릅니다.", "使用 CSS 颜色覆盖选中单元格背景，默认取自主题或 CSS。", "選択セルの背景を CSS の色で上書きします。既定値はテーマまたは CSS に従います。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", selectionBackgroundColor: \"#cfe8ff\"});"],
      ["selectionTextColor", "selectionTextColor?: string", ["Overrides the selected-cell text color. The default comes from the theme or CSS.", "선택한 셀의 글자색을 덮어씁니다. 생략하면 테마나 CSS 설정을 따릅니다.", "覆盖选中单元格文字颜色，默认取自主题或 CSS。", "選択セルの文字色を上書きします。既定値はテーマまたは CSS に従います。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", selectionTextColor: \"#16304f\"});"],
      ["language", "language?: HGridXLanguage  // default: 'en'", ["Selects ko, en, zh, ja, or a registered language code. Codes are case-insensitive.", "ko, en, zh, ja 또는 등록한 언어 코드를 선택합니다. 대소문자를 구분하지 않습니다.", "选择 ko、en、zh、ja 或已注册语言代码，不区分大小写。", "ko、en、zh、ja または登録済みコードを選びます。大文字と小文字は区別しません。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\"});"],
      ["messages", "messages?: Record<string, HGridXMessages>", ["Registers message overrides by language, for example {en: {sortAscApplied: 'Sorted'}}.", "언어별 메시지를 등록하거나 덮어씁니다. 예를 들어 {en: {sortAscApplied: 'Sorted'}}를 전달합니다.", "按语言注册或覆盖消息，例如 {en: {sortAscApplied: 'Sorted'}}。", "言語ごとのメッセージを登録・上書きします。例は {en: {sortAscApplied: 'Sorted'}} です。"],
        "const grid = new HGridX(columns, store, {\n  language: \"$gridLanguage\", messages: {\"$gridLanguage\": {sortAscApplied: \"Sorted\"}}\n});"],
      ["noDataMessage", "noDataMessage?: HGridXNoDataMessage", ["Overrides the localized empty-state message with a string or a map keyed by language.", "데이터가 없을 때의 기본 문구를 문자열 하나 또는 언어 코드별 객체로 재정의합니다.", "用字符串或按语言代码索引的对象覆盖空数据提示。", "空データ時の文言を文字列または言語コード別のオブジェクトで上書きします。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", noDataMessage: \"No orders\"});"],
      ["filterSeparator", "filterSeparator?: string  // default: ';'", ["Separates terms in the header text filter.", "헤더의 텍스트 필터에서 검색어를 나누는 구분자입니다.", "用于分隔表头文本筛选中的搜索词。", "ヘッダーのテキスト絞り込みで検索語を区切ります。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", filterSeparator: \"|\"});"],
      ["toastDurationMs", "toastDurationMs?: number  // default: 2500", ["Default toast duration in milliseconds.", "토스트의 기본 표시 시간(ms)입니다.", "提示的默认显示时长（毫秒）。", "トーストの既定表示時間（ms）です。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", toastDurationMs: 4000});"],
      ["toastPosition", "toastPosition?: HGridXToastPosition  // default: 'top-center'", ["Choose top-left, top-center, top-right, bottom-left, bottom-center, or bottom-right.", "top-left, top-center, top-right, bottom-left, bottom-center, bottom-right 중 하나를 지정합니다.", "可选 top-left、top-center、top-right、bottom-left、bottom-center、bottom-right。", "top-left、top-center、top-right、bottom-left、bottom-center、bottom-right から選びます。"],
        "const grid = new HGridX(columns, store, {language: \"$gridLanguage\", toastPosition: \"bottom-right\"});"],
      ["editors", "editors?: Record<string, HGridXEditorFactory<any>>", ["Registers named editor factories for this grid. Reference a name from a column's editType.", "이 그리드에서 사용할 편집기 팩토리를 이름별로 등록합니다. 열의 editType에서 해당 이름을 사용합니다.", "为当前表格注册命名编辑器工厂，在列的 editType 中引用名称。", "グリッド専用のエディターファクトリーを名前で登録し、列の editType で指定します。"],
        "const columns = [{bind: \"note\", editType: \"noteEditor\"}];\nconst grid = new HGridX(columns, store, {language: \"$gridLanguage\", editors: {noteEditor: createTextEditor}});"]
    ]
  },
  {
    id: "api-columns", title: ["HGridXColumn", "HGridXColumn", "HGridXColumn", "HGridXColumn"],
    kind: "property",
    summary: [
      "The TypeScript type for a single column. Configure its field or calculated value, display format, and editing behavior.",
      "열 하나를 정의하는 TypeScript 타입입니다. 연결할 필드나 계산값, 표시 형식과 편집 방식을 지정합니다.",
      "定义单个列的 TypeScript 类型，用于设置绑定字段或计算值、显示格式和编辑方式。",
      "列を一つ定義する TypeScript 型です。対応するフィールドや計算値、表示形式、編集方法を指定します。"
    ],
    entries: [
      columnType,
      ["bind", "bind?: string | ((params: HGridXBindParams<T>) => unknown)", [
        "Pass a JSON field name or a function that computes a value for display and header filtering. The read-only store and row use display order for purpose: 'render' and base order for purpose: 'filter'. Calculated columns are read-only and have no header sorting.",
        "JSON 필드명이나 표시·헤더 필터 값을 계산하는 함수를 지정합니다. 읽기 전용 store와 row는 purpose: 'render'에서 표시 순서, purpose: 'filter'에서 기본 순서를 사용합니다. 계산 열은 읽기 전용이며 헤더 정렬을 제공하지 않습니다.",
        "传入 JSON 字段名，或计算显示和表头筛选值的函数。只读 store 和 row 在 purpose: 'render' 时按显示顺序，在 purpose: 'filter' 时按基础顺序。计算列为只读列，且不提供表头排序。",
        "JSON フィールド名、または表示・ヘッダーフィルター用の値を計算する関数を指定します。読み取り専用の store と row は purpose: 'render' で表示順、purpose: 'filter' で基本順を使います。計算列は読み取り専用で、ヘッダーの並べ替えは使えません。"
      ],
        "const fieldColumn = {bind: \"quantity\"};\nconst labelColumn = {bind: ({store, row}) =>\n  String(store.getValue(row, \"product\") ?? \"\").toUpperCase()};"
      ],
      ["text", "text?: string | readonly string[]", ["Sets the header label or the labels for grouped header levels.", "헤더 제목 하나 또는 다단 헤더의 단계별 제목을 지정합니다.", "设置表头标题或多级表头各层标题。", "見出し名または多段ヘッダーの各段の名前を指定します。"],
        "const column = {bind: \"quantity\", text: [\"Order\", \"Quantity\"]};"],
      ["width", "width?: number", ["Width in pixels. Omit for defaultCellWidth, or use 0 to hide the column.", "픽셀 단위 너비입니다. 생략하면 defaultCellWidth, 0이면 숨김입니다.", "以像素为单位。省略时用 defaultCellWidth，0 表示隐藏。", "ピクセル単位の幅。省略時は defaultCellWidth、0 で非表示です。"],
        "const column = {bind: \"quantity\", width: 120};"],
      ["fixed", "fixed?: boolean", ["Pins this column and leading columns to the left during horizontal scrolling.", "가로 스크롤 시 이 열과 그 앞의 열을 왼쪽에 고정합니다.", "横向滚动时将该列及之前的列固定在左侧。", "横スクロール中、この列と左側の列を固定します。"],
        "const column = {bind: \"orderId\", fixed: true};"],
      ["align", "align?: HGridXCellAlign | ((params: HGridXCellStyleParams<T>) => HGridXCellAlign | null | undefined)", [
        "Set a fixed body cell alignment or choose per cell using {store, row, col, bind}. Return left, center, or right. null or undefined uses left.",
        "본문 셀 정렬을 고정하거나 함수에서 {store, row, col, bind}를 받아 셀마다 정할 수 있습니다. left, center, right 중 하나를 반환합니다. null이나 undefined를 반환하면 left가 적용됩니다.",
        "为表体单元格设置固定对齐方式，或使用 {store, row, col, bind} 逐格决定。返回 left、center 或 right，返回 null 或 undefined 时使用 left。",
        "本文セルの揃え方を固定するか、{store, row, col, bind} を受け取る関数でセルごとに決めます。left、center、right のいずれかを返し、null または undefined の場合は left が適用されます。"
      ],
        "const column = {bind: \"quantity\", align: ({store, row}) =>\n  store.getValue(row, \"quantity\") == null ? \"center\" : \"right\"\n};"
      ],
      ["headerAlign", "headerAlign?: \"left\" | \"center\" | \"right\"", ["Aligns the header label.", "헤더 제목의 정렬을 지정합니다.", "设置表头标题的对齐方式。", "見出しの揃え方を指定します。"],
        "const column = {bind: \"quantity\", headerAlign: \"center\"};"],
      ["noDrag", "noDrag?: boolean", ["Prevents dragging the header of this column.", "이 열의 헤더 드래그를 막습니다.", "禁止拖动此列表头。", "この列の見出しのドラッグを禁止します。"],
        "const column = {bind: \"orderId\", noDrag: true};"],
      ["noSelect", "noSelect?: boolean", ["Prevents selection of cells in this column.", "이 열의 셀 선택을 막습니다.", "禁止选择此列的单元格。", "この列のセルの選択を禁止します。"],
        "const column = {bind: \"rowStatus\", noSelect: true};"],
      ["noFilter", "noFilter?: boolean", ["Disables filter controls for this column.", "이 열의 필터 조작을 비활성화합니다.", "禁用此列的筛选控件。", "この列の絞り込み操作を無効にします。"],
        "const column = {bind: \"note\", noFilter: true};"],
      ["suppress", "suppress?: number", ["A positive priority suppresses repeated values in consecutive rows.", "양수로 우선순위를 지정해 연속된 반복 값을 숨깁니다.", "用正数优先级隐藏连续行中的重复值。", "正の優先順位を指定して連続行の重複値を非表示にします。"],
        "const column = {bind: \"product\", suppress: 1};"],
      ["color", "color?: HGridXCellStyle<T>", [
        "Set a CSS text color for the whole column or return a CSS color per cell. The function receives {store, row, col, bind}. For a linked field, store.getValue(row, bind) reads the current value. Return null or undefined to use the default color.",
        "열 전체에 CSS 글자색을 지정하거나 함수에서 셀마다 적용할 CSS 색상을 반환합니다. 함수는 {store, row, col, bind}를 받습니다. 연결된 필드가 있으면 store.getValue(row, bind)로 현재 값을 읽을 수 있습니다. null이나 undefined를 반환하면 기본 글자색을 사용합니다.",
        "为整列设置 CSS 文字颜色，或由函数逐格返回 CSS 颜色。函数接收 {store, row, col, bind}。有关联字段时，可通过 store.getValue(row, bind) 读取当前值。返回 null 或 undefined 时使用默认文字颜色。",
        "列全体に CSS の文字色を指定するか、関数でセルごとに CSS の色を返します。関数は {store, row, col, bind} を受け取ります。対応するフィールドがあれば store.getValue(row, bind) で現在値を取得できます。null または undefined を返すと既定の文字色が適用されます。"
      ],
        "const column = {bind: \"quantity\", color: ({store, row, bind}) => {\n  const quantity = bind === undefined ? null : store.getValue(row, bind);\n  return typeof quantity === \"number\" && quantity < 3 ? \"crimson\" : null;\n}};"
      ],
      ["backgroundColor", "backgroundColor?: HGridXCellStyle<T>", [
        "Sets a CSS background color or computes it from the zero-based display row.",
        "CSS 배경색을 지정하거나 0부터 시작하는 표시 행을 기준으로 계산합니다.",
        "设置 CSS 背景色，或按从 0 开始的显示行计算。",
        "CSS の背景色を指定するか、0 始まりの表示行から計算します。"
      ],
        "const column = {bind: \"quantity\", backgroundColor: ({row}) => row % 2 === 0 ? \"#fff\" : \"#f8fafc\"};"
      ],
      ["fontStyle", "fontStyle?: HGridXCellStyle<T, HGridXCellFontStyle>", [
        "Set normal, italic, or oblique directly, or return one per cell using {store, row, col, bind}. Return null or undefined to clear the override.",
        "normal, italic, oblique를 직접 지정하거나 {store, row, col, bind}를 받는 함수에서 셀별로 하나를 반환합니다. null이나 undefined를 반환하면 셀에 지정된 글꼴 스타일을 해제합니다.",
        "直接设置 normal、italic 或 oblique，或通过接收 {store, row, col, bind} 的函数逐格返回其中之一。返回 null 或 undefined 可清除设置。",
        "normal、italic、oblique を直接指定するか、{store, row, col, bind} を受け取る関数でセルごとに返します。null または undefined を返すとセルの指定が解除されます。"
      ],
        "const column = {bind: \"note\", fontStyle: ({store, row}) =>\n  store.getRowType(row) === \"U\" ? \"italic\" : null\n};"
      ],
      ["textDecoration", "textDecoration?: HGridXCellStyle<T, HGridXCellTextDecoration>", [
        "Set none, underline, line-through, or overline directly, or return one per cell using {store, row, col, bind}. Return null or undefined to clear the override.",
        "none, underline, line-through, overline을 직접 지정하거나 {store, row, col, bind}를 받는 함수에서 셀별로 하나를 반환합니다. null이나 undefined를 반환하면 셀에 지정된 글자 장식을 해제합니다.",
        "直接设置 none、underline、line-through 或 overline，或通过接收 {store, row, col, bind} 的函数逐格返回其中之一。返回 null 或 undefined 可清除设置。",
        "none、underline、line-through、overline を直接指定するか、{store, row, col, bind} を受け取る関数でセルごとに返します。null または undefined を返すとセルの指定が解除されます。"
      ],
        "const column = {bind: \"product\", textDecoration: ({store, row}) =>\n  store.getValue(row, \"status\") === \"archived\" ? \"line-through\" : null\n};"
      ],
      ["displayType", "displayType?: HGridXDisplayType | ((params: HGridXCellStyleParams<T>) => HGridXDisplayType | null | undefined)", [
        "Set a format name or an object such as {type: 'numberFormat', format: '#,##0'}. For per-cell formatting, return either form from a function that receives {store, row, col, bind}. null or undefined uses plain text.",
        "표시 형식 이름이나 {type: 'numberFormat', format: '#,##0'} 같은 객체를 지정합니다. 셀마다 형식이 다르면 {store, row, col, bind}를 받는 함수에서 이름이나 객체를 반환합니다. null이나 undefined를 반환하면 일반 텍스트로 표시합니다.",
        "设置格式名称或 {type: 'numberFormat', format: '#,##0'} 等对象。若要逐格设置，可在接收 {store, row, col, bind} 的函数中返回名称或对象。返回 null 或 undefined 时显示纯文本。",
        "表示形式名、または {type: 'numberFormat', format: '#,##0'} のようなオブジェクトを指定します。セルごとに変える場合は {store, row, col, bind} を受け取る関数から名前またはオブジェクトを返します。null または undefined の場合は通常のテキスト表示になります。"
      ],
        "const column = {bind: \"price\", displayType: ({store, row}) =>\n  store.getValue(row, \"price\") == null ? null : {type: \"numberFormat\", format: \"#,##0.00\"}\n};"
      ],
      ["editType", "editType?: HGridXEditType<T>", [
        "Set an editor name or configuration. To choose per cell, return either from a function that receives {store, row, col, bind}. Editing requires a linked field, so bind contains its name. Return null to make the cell read-only.",
        "편집기 이름이나 설정 객체를 지정합니다. 셀마다 편집기를 선택하려면 {store, row, col, bind}를 받는 함수에서 이름이나 설정 객체를 반환합니다. 편집에는 연결된 필드가 필요하므로 bind에는 해당 필드명이 들어갑니다. null을 반환하면 읽기 전용 셀이 됩니다.",
        "设置编辑器名称或配置对象。若要逐格选择，可在接收 {store, row, col, bind} 的函数中返回名称或配置对象。编辑需要关联字段，因此 bind 为该字段名。返回 null 可使单元格只读。",
        "エディター名または設定オブジェクトを指定します。セルごとに選ぶ場合は {store, row, col, bind} を受け取る関数から名前または設定を返します。編集には対応するフィールドが必要なため、bind にはその名前が入ります。null を返すと読み取り専用になります。"
      ],
        "const column = {bind: \"quantity\", editType: ({store, row}) =>\n  store.getRowType(row) === \"C\" ? {type: \"number\", min: 1} : null\n};"
      ],
      ["comboOptions", "comboOptions?: readonly HGridXComboOption[]", ["Maps stored codes to labels for combo display or editing.", "combo 표시 또는 편집에 사용할 코드와 이름을 지정합니다.", "设置 combo 显示或编辑使用的代码与标签。", "combo の表示や編集に使うコードと表示名を指定します。"],
        "const column = {bind: \"status\", displayType: \"combo\", editType: \"combo\",\n  comboOptions: [{code: \"paid\", label: \"Paid\"}, {code: \"open\", label: \"Open\"}]\n};"],
      ["cellRenderCallback", "cellRenderCallback?: (params: HGridXCellRenderParams<T>) => void | (() => void)", [
        "Customize the cell contents after the default rendering. In addition to {store, row, col, bind}, the callback receives cellElement (the cell DOM element) and value (the cell value before formatting). Return a cleanup function to release resources before the cell is redrawn, reused, or removed.",
        "기본 표시가 끝난 뒤 셀 내부를 직접 구성합니다. 함수는 {store, row, col, bind}와 함께 셀 DOM 요소인 cellElement, 표시 형식을 적용하기 전의 셀 값인 value를 받습니다. 정리 함수를 반환하면 셀을 다시 그리거나 재사용·제거하기 전에 실행됩니다.",
        "在默认渲染后自定义单元格内容。除 {store, row, col, bind} 外，函数还接收单元格 DOM 元素 cellElement 和格式化前的单元格值 value。返回的清理函数会在单元格重绘、复用或移除前执行。",
        "既定の描画後にセルの内容を組み立てます。{store, row, col, bind} に加え、セルの DOM 要素 cellElement と表示形式の適用前の値 value を受け取ります。クリーンアップ関数を返すと、セルの再描画・再利用・削除の前に実行されます。"
      ],
        "const column = {bind: \"product\", cellRenderCallback({cellElement, value}) {\n  cellElement.textContent = String(value ?? \"\").toUpperCase();\n}};"
      ]
    ]
  },
  {
    id: "api-store", title: ["HGridXStore", "HGridXStore", "HGridXStore", "HGridXStore"],
    kind: "function",
    docs: [["Store behavior and return values", "Store 동작과 반환값 상세", "Store 行为与返回值", "Store の動作と戻り値"], "docs/usage.md#hgridxstore"],
    summary: [
      "The class that holds JSON rows in memory and manages row changes, sorting, and filtering.",
      "JSON 행을 메모리에 보관하고 행 추가·수정·삭제, 정렬, 필터링을 관리하는 클래스입니다.",
      "在内存中保存 JSON 行，并管理行的增删改、排序和筛选的类。",
      "JSON の行をメモリに保持し、行の追加・更新・削除、並べ替え、絞り込みを管理するクラスです。"
    ],
    entries: [
      ["new HGridXStore", "constructor(rows: T[] = [], columnDataType: HGridXStoreDataTypeMap = {})", ["Creates a store from JSON rows and optional field types: number, string, or boolean.", "JSON 행으로 Store를 만듭니다. 필드별 타입이 필요하면 number, string, boolean 중 하나를 지정합니다.", "从 JSON 行创建 Store，可选择为各字段指定 number、string 或 boolean。", "JSON の行から Store を作り、必要に応じてフィールドに number、string、boolean を指定します。"],
        "const rows = [{product: \"Mug\", quantity: 2}];\nconst store = new HGridXStore(rows, {quantity: \"number\"});", "constructor"],
      ["dispose", "dispose(): void", [
        "Permanently releases the Store and its subscriptions. Call it when the owner has finished using the Store.",
        "Store와 구독을 영구적으로 정리합니다. Store 소유자가 사용을 마쳤을 때 호출합니다.",
        "永久释放 Store 及其订阅。由拥有者在用完 Store 时调用。",
        "Store とその購読を完全に解放します。所有者が Store を使い終えたときに呼び出します。"
      ], "store.dispose();"],
      ["loadData / appendData", "loadData(rows: T[]): void\nappendData(rows: readonly T[]): void", ["Replaces the data or adds more source rows.", "데이터를 교체하거나 새 원본 행을 이어 붙입니다.", "替换数据或追加新的源行。", "データを置き換えるか、新しい元データの行を追加します。"],
        "store.loadData([{product: \"Mug\", quantity: 2}]);\nstore.appendData([{product: \"Notebook\", quantity: 4}]);"],
      ["registerBinds", "registerBinds(binds: readonly string[]): void", [
        "Registers field names with the Store so values can be read and written through bound columns.",
        "필드명을 Store에 등록해 바인딩된 열에서 값을 읽고 쓸 수 있게 합니다.",
        "在 Store 中注册字段名，以便通过绑定列读写值。",
        "Store にフィールド名を登録し、バインドした列から値を読み書きできるようにします。"
      ], "store.registerBinds([\"product\", \"quantity\"]);"],
      ["setDataTypeColumns / getColumnDataType", "setDataTypeColumns(columnDataType: HGridXStoreDataTypeMap): void\ngetColumnDataType(bind: string): HGridXStoreDataType | undefined", [
        "Configures or reads the field types used for value conversion, sorting, and distinct values.",
        "값 변환, 정렬, 고유 값 조회에 쓰는 필드 자료형을 지정하거나 조회합니다.",
        "设置或读取用于值转换、排序和查询非重复值的字段类型。",
        "値の変換、並べ替え、重複しない値の取得に使うフィールド型を設定または取得します。"
      ], "store.setDataTypeColumns({quantity: \"number\"});\nconst type = store.getColumnDataType(\"quantity\");"],
      ["getRowPosition / setRowPosition", "getRowPosition(): number\nsetRowPosition(rowIndex: number): void", ["Reads or sets the current display row position.", "현재 표시 행 위치를 조회하거나 지정합니다.", "读取或设置当前显示行的位置。", "現在の表示行位置を取得または指定します。"],
        "store.setRowPosition(0);\nconst activeRow = store.getRowPosition();"],
      ["getRowCount / getTotalRowCount", "getRowCount(): number\ngetTotalRowCount(): number", ["Counts displayed rows or all current rows before filtering.", "표시 행 수 또는 필터 적용 전 현재 전체 행 수를 반환합니다.", "返回显示行数或筛选前的当前总行数。", "表示行数または絞り込み前の現在の総行数を返します。"],
        "const visibleCount = store.getRowCount();\nconst totalCount = store.getTotalRowCount();"],
      ["getData", "getData(ignoreFilter: boolean = false): T[]", ["Returns rows in display order. Pass true for the unfiltered base order.", "표시 순서로 행을 조회합니다. true면 정렬·필터 적용 전 기본 순서입니다.", "按显示顺序返回行。传 true 使用排序和筛选前的顺序。", "表示順で行を取得します。true なら並べ替え・絞り込み前の順序です。"],
        "const shownRows = store.getData();\nconst allRows = store.getData(true);"],
      ["[Symbol.iterator]", "[Symbol.iterator](): IterableIterator<T | null>", ["Use for (const row of store) to iterate in display order.", "for (const row of store)로 현재 표시 순서대로 행을 순회합니다.", "使用 for (const row of store) 按当前显示顺序遍历行。", "for (const row of store) で現在の表示順に行を走査します。"],
        "for (const row of store) console.log(row?.product);"],
      ["getRowData / getSourceIndex", "getRowData(rowIndex: number): T | null\ngetSourceIndex(rowIndex: number): number", ["Reads a displayed row or maps it to its source index.", "표시 행 객체 또는 원본 배열 인덱스를 조회합니다.", "读取显示行对象，或将其映射为原数组索引。", "表示行のオブジェクトまたは元配列のインデックスを取得します。"],
        "const row = store.getRowData(0);\nconst sourceIndex = store.getSourceIndex(0);"],
      ["getValue / getOriginalValue", "getValue(rowIndex: number, bind: string): unknown\ngetOriginalValue(rowIndex: number, bind: string): unknown", ["Reads the current value or its original source value.", "필드의 현재 값 또는 원본 값을 조회합니다.", "读取字段的当前值或原始值。", "フィールドの現在値または元の値を取得します。"],
        "const quantity = store.getValue(0, \"quantity\");\nconst original = store.getOriginalValue(0, \"quantity\");"],
      ["setValue", "setValue(rowIndex: number, bind: string, newValue: unknown): boolean | null", ["Writes a value. true means changed, false no write, null invalid row or bind.", "값을 수정합니다. true는 변경, false는 미반영, null은 잘못된 행이나 필드입니다.", "写入值。true 表示已修改，false 表示未写入，null 表示行或字段无效。", "値を更新します。true は変更、false は未反映、null は無効な行またはフィールドです。"],
        "const changed = store.setValue(0, \"quantity\", 5);"],
      ["addRow / insertRow", "addRow(): number\ninsertRow(rowIndex: number): number", ["Adds or inserts an empty row and returns its display index.", "빈 행을 추가하거나 삽입하고 표시 인덱스를 반환합니다.", "追加或插入空行，并返回其显示索引。", "空行を追加または挿入し、表示インデックスを返します。"],
        "const lastRow = store.addRow();\nstore.setValue(lastRow, \"quantity\", 1);\nconst firstRow = store.insertRow(0);"],
      ["deleteRow / deleteRows / deleteAll", "deleteRow(rowIndex: number): boolean\ndeleteRows(indices: number[]): number\ndeleteAll(): void", ["Deletes one row, several display rows, or all rows.", "행 하나, 지정한 여러 표시 행, 또는 전체 행을 삭제합니다.", "删除单行、多个显示行或所有行。", "1 行、指定した複数の表示行、または全行を削除します。"],
        "store.deleteRow(0);\n// store.deleteRows([0, 2]);\n// store.deleteAll();"],
      ["reset", "reset(): void", [
        "Discards tracked changes and clears the current sorting and filtering.",
        "추적 중인 변경을 취소하고 현재 정렬과 필터를 해제합니다.",
        "撤销跟踪中的变更，并清除当前排序和筛选。",
        "追跡中の変更を破棄し、現在の並べ替えと絞り込みを解除します。"
      ], "store.reset();"],
      ["getRowType / hasChanges", "getRowType(rowIndex: number): HGridXStoreRowType\nhasChanges(): boolean", ["Reads the row state (O original, C created, U updated, D deleted) or checks for tracked changes.", "행 상태(O 원본, C 추가, U 수정, D 삭제) 또는 추적 중인 변경 내역이 있는지 확인합니다.", "读取行状态（O 原始、C 新增、U 更新、D 删除）或检查是否有跟踪的变更。", "行の状態（O 元データ、C 追加、U 更新、D 削除）または追跡中の変更の有無を確認します。"],
        "const status = store.getRowType(0);\nconst dirty = store.hasChanges();"],
      ["getUpdatedDataObject", "getUpdatedDataObject(): HGridXStoreUpdatedData<T>", ["Returns addedData, updatedData, and deletedData arrays.", "addedData, updatedData, deletedData 배열을 반환합니다.", "返回 addedData、updatedData 和 deletedData 数组。", "addedData、updatedData、deletedData の配列を返します。"],
        "const {addedData, updatedData, deletedData} = store.getUpdatedDataObject();"],
      ["getChangedColumns / getChangedIndexes", "getChangedColumns(rowIndex: number): string[]\ngetChangedIndexes(): { updated: number[]; deleted: number[]; }", ["Reads changed field names or the source indexes of updated and deleted rows.", "수정된 필드명 또는 수정·삭제된 행의 원본 인덱스를 조회합니다.", "读取已修改字段名或更新、删除行的源索引。", "変更したフィールド名、または更新・削除行の元インデックスを取得します。"],
        "const fields = store.getChangedColumns(0);\nconst {updated, deleted} = store.getChangedIndexes();"],
      ["setSort / resetSort / isSorted / getSort", "setSort(sort: readonly HGridXStoreSortInput[]): void\nresetSort(): void\nisSorted(): boolean\ngetSort(): readonly HGridXStoreSortInfo[]", ["Applies, clears, or inspects the active sort.", "정렬 조건을 적용하거나 해제하고 현재 조건을 조회합니다.", "应用、清除或读取当前排序条件。", "並べ替え条件を適用、解除、または取得します。"],
        "store.setSort([{bind: \"quantity\", direction: \"desc\"}]);\nif (store.isSorted()) console.log(store.getSort());\n// store.resetSort();"],
      ["filterData / resetFilter / isFiltered", "filterData(callback: (row: T, rowIndex: number, view: HGridXStoreReader<T>) => unknown): boolean\nresetFilter(): boolean\nisFiltered(): boolean", ["Applies, clears, or checks the active filter. The predicate receives each row, its base index, and the evaluation view, including pending rows during append.", "필터 조건을 적용하거나 해제하고 적용 여부를 확인합니다. 조건 함수는 행, 기본 인덱스, 평가 뷰를 받으며 append 중에는 추가될 행도 읽을 수 있습니다.", "应用、清除或检查当前筛选条件。条件函数接收行、基础索引和求值视图，追加时也可读取待加入的行。", "絞り込み条件を適用、解除、または適用状態を確認します。条件関数は行、基本インデックス、評価ビューを受け取り、追加処理中は追加予定の行も読み取れます。"],
        "store.filterData(row => row.quantity >= 3);\nconsole.log(store.isFiltered());\n// store.resetFilter();"],
      ["getSourceView", "getSourceView(): HGridXStoreReader<T>", ["Reads live rows in base order without sorting or filtering. Use the view synchronously.", "정렬·필터를 무시한 기본 순서에서 현재 행을 읽습니다. 뷰는 동기적으로 사용하세요.", "按基础顺序读取当前行，不受排序或筛选影响。请同步使用视图。", "並べ替えや絞り込みを適用せず、基本順で現在の行を読み取ります。ビューは同期的に使用してください。"],
        "const source = store.getSourceView();\nconsole.log(source.getRowCount(), source.getRowData(0));"],
      ["getDistinctValues", "getDistinctValues(bind: string, ignoreFilter: boolean = false): unknown[]", ["Returns distinct values in the field from the display or base rows.", "표시 행 또는 기본 행에서 필드의 고유 값을 조회합니다.", "读取显示行或基准行中字段的不重复值。", "表示行または基本行にあるフィールドの重複しない値を取得します。"],
        "const shownStatuses = store.getDistinctValues(\"status\");\nconst allStatuses = store.getDistinctValues(\"status\", true);"],
      ["on / off", "on<K extends keyof HGridXStoreEventMap>(name: K, listener: HGridXStoreEventListener<K, T>): () => void\noff<K extends keyof HGridXStoreEventMap>(name: K, listener: HGridXStoreEventListener<K, T>): void", ["Adds or removes a named event listener.", "이름으로 이벤트를 구독·해제합니다.", "按事件名称订阅或解除监听。", "名前付きイベントを購読・解除します。"],
        "const logCount = s => console.log(s.getRowCount());\nstore.on(\"rowCountChange\", logCount);\n// store.off(\"rowCountChange\", logCount);"],
      ["suspendEvents / resumeEvents", "suspendEvents(): void\nresumeEvents(): void", [
        "Pause Store notifications and beforeValueChange validation while updating. beforeAppend stays active. Call resumeEvents in finally to deliver pending notifications even if an update throws.",
        "변경 작업 중 Store 알림과 beforeValueChange 검증을 일시 중지합니다. beforeAppend는 계속 실행됩니다. 오류가 나더라도 밀린 알림을 전달할 수 있도록 finally에서 resumeEvents를 호출합니다.",
        "更新时暂停 Store 通知与 beforeValueChange 校验，beforeAppend 仍然执行。在 finally 中调用 resumeEvents，确保更新出错时也能发送待处理通知。",
        "更新中は Store 通知と beforeValueChange の検証を一時停止します。beforeAppend は引き続き実行されます。例外が発生しても保留中の通知を送れるよう、finally で resumeEvents を呼び出します。"
      ], "store.suspendEvents();\ntry {\n  store.setValue(0, \"quantity\", 5);\n} finally {\n  store.resumeEvents();\n}"],
      ["batch", "batch<R>(fn: (store: this) => R): R", [
        "Runs synchronous updates together, groups their notifications, and returns the callback result.",
        "여러 동기 변경을 묶어 알림을 보내고 콜백의 반환값을 돌려줍니다.",
        "集中执行同步更新，合并通知并返回回调结果。",
        "同期更新をまとめて実行し、通知をまとめてコールバックの戻り値を返します。"
      ], "store.batch(s => {\n  s.setValue(0, \"quantity\", 5);\n  s.setValue(1, \"quantity\", 6);\n});"],
      ...storeTypes
    ]
  },
  {
    id: "api-events", title: ["Grid events", "Grid 이벤트", "表格事件", "グリッドイベント"],
    kind: "event",
    summary: ["Use grid.on to subscribe to Grid events. Each call returns an unsubscribe function.", "Grid 이벤트는 grid.on으로 구독합니다. 반환된 함수를 호출하면 해당 구독이 해제됩니다.", "使用 grid.on 订阅表格事件。调用返回的函数可取消订阅。", "グリッドイベントは grid.on で購読します。戻り値の関数を呼ぶと購読を解除できます。"],
    example: `const unsubscribe = grid.on("cellClick", ({row, col}) => console.log(row, col));
// unsubscribe();`,
    docs: [["Payload types and signatures", "이벤트 페이로드와 시그니처", "事件载荷及签名", "イベントのペイロードとシグネチャ"], "src/events.ts"],
    entries: [
      ...eventTypes,
      ["cellClick / cellDblClick", "cellClick: {row: number; col: number; bind?: string; value: unknown; element: HTMLElement; originalEvent: MouseEvent}\ncellDblClick: {row: number; col: number; bind?: string; value: unknown; element: HTMLElement; originalEvent: MouseEvent}", ["Body click or double-click. The payload includes row, col, bind, value, element, and originalEvent.", "본문 셀 클릭 또는 더블클릭입니다. row, col, bind, value, element, originalEvent를 받습니다.", "点击或双击表体单元格，包含 row、col、bind、value、element 和 originalEvent。", "本文セルのクリックまたはダブルクリックです。row、col、bind、value、element、originalEvent を受け取ります。"],
        "grid.on(\"cellClick\", ({row, col}) => console.log(row, col));\ngrid.on(\"cellDblClick\", ({value}) => console.log(value));"],
      ["headerClick / headerDblClick", "headerClick: {row: number; col: number; bind?: string; value: unknown; element: HTMLElement; originalEvent: MouseEvent; text: string}\nheaderDblClick: {row: number; col: number; bind?: string; value: unknown; element: HTMLElement; originalEvent: MouseEvent; text: string}", ["Header click or double-click. The cell payload also includes the header text.", "헤더 클릭 또는 더블클릭입니다. 셀 이벤트 정보에 헤더 text가 추가됩니다.", "点击或双击表头，在单元格事件载荷中附加表头 text。", "ヘッダーのクリックまたはダブルクリックです。セルイベントの情報に見出しの text が加わります。"],
        "grid.on(\"headerClick\", ({text}) => console.log(text));\ngrid.on(\"headerDblClick\", ({col}) => console.log(col));"],
      ["cellSelectionChange", "cellSelectionChange: {row: number; col: number; selectedCells: readonly (readonly [number, number])[]; element: HTMLElement | null; originalEvent?: globalThis.Event}", [
        "Provides the selected display row and column coordinates in selectedCells.",
        "selectedCells로 선택한 셀들의 표시 행·열 좌표를 전달합니다.",
        "通过 selectedCells 提供所选单元格的显示行列坐标。",
        "selectedCells で選択したセルの表示行・列座標を渡します。"
      ], "grid.on(\"cellSelectionChange\", ({selectedCells}) => console.log(selectedCells));"],
      ["columnResize", "columnResize: {col: number; oldWidth: number; newWidth: number}", [
        "Reports a column width change with the column index and the previous and new widths.",
        "열 너비가 바뀌면 열 인덱스와 변경 전후 너비를 전달합니다.",
        "列宽变化时提供列索引和变更前后的宽度。",
        "列幅が変わると、列番号と変更前後の幅を渡します。"
      ], "grid.on(\"columnResize\", ({col, oldWidth, newWidth}) => console.log(col, oldWidth, newWidth));"],
      ["verticalScroll / horizontalScroll", "verticalScroll: {scrollTop: number; scrollLeft: number}\nhorizontalScroll: {scrollTop: number; scrollLeft: number}", [
        "Reports vertical or horizontal scrolling with the current scrollTop and scrollLeft.",
        "세로 또는 가로로 스크롤할 때 현재 scrollTop과 scrollLeft를 전달합니다.",
        "纵向或横向滚动时提供当前 scrollTop 和 scrollLeft。",
        "縦または横スクロール時に現在の scrollTop と scrollLeft を渡します。"
      ], "grid.on(\"verticalScroll\", ({scrollTop}) => console.log(scrollTop));\ngrid.on(\"horizontalScroll\", ({scrollLeft}) => console.log(scrollLeft));"],
      ["viewportChange", "viewportChange: {viewport: Readonly<HGridXViewportInfo> | null}", [
        "Reports changes to the visible row range, excluding buffered rows.",
        "화면에 보이는 행 범위가 바뀌면 알립니다. 화면 밖의 여유 행은 포함하지 않습니다.",
        "可见行范围变化时触发，不包含缓冲行。",
        "表示行範囲が変わると通知します。余裕行は含まれません。"
      ], "grid.on(\"viewportChange\", ({viewport}) => console.log(viewport));"],
      ["headerRender", "headerRender: {headerCells: readonly Readonly<{ element: Element; row: number; col: number; bind?: string; text: string; }>[]}", [
        "Provides the generated header cells in headerCells when the header renders.",
        "헤더를 그릴 때 생성된 헤더 셀을 headerCells로 전달합니다.",
        "表头渲染时通过 headerCells 提供生成的表头单元格。",
        "ヘッダーの描画時に生成された見出しセルを headerCells で渡します。"
      ], "grid.on(\"headerRender\", ({headerCells}) => console.log(headerCells));"],
      ["filterRow", "filterRow: {rowData: T; rowIndex: number}", [
        "Passes rowData and rowIndex for filter evaluation. Return false to exclude the row.",
        "필터를 적용할 때 rowData와 rowIndex를 전달합니다. false를 반환하면 해당 행이 제외됩니다.",
        "筛选评估时提供 rowData 和 rowIndex。返回 false 可排除此行。",
        "絞り込み時に rowData と rowIndex を渡します。false を返すとその行を除外します。"
      ], "grid.on(\"filterRow\", ({rowData}) => rowData.status !== \"archived\");"],
      ["beforeEditStart / editStart / editReject / editEnd", "beforeEditStart: {row: number; col: number; bind: string; value: unknown}\neditStart: {row: number; col: number; bind: string; value: unknown}\neditReject: {row: number; col: number; bind: string; reason: \"invalid\" | \"rejected\"}\neditEnd: {row: number; col: number; bind: string; reason: \"commit\" | \"cancel\"; changed: boolean; oldValue: unknown; newValue: unknown}", ["Observe the edit lifecycle. Return false from beforeEditStart to block entry. editReject and editEnd include a reason.", "편집 세션의 시작 전·시작·거부·종료를 관찰합니다. beforeEditStart에서 false를 반환하면 시작을 막고, editReject와 editEnd는 reason을 전달합니다.", "观察编辑的开始前、开始、拒绝与结束。beforeEditStart 返回 false 可阻止进入，editReject 和 editEnd 提供 reason。", "編集前・開始・拒否・終了を監視します。beforeEditStart で false を返すと開始を防ぎ、editReject と editEnd は reason を渡します。"],
        "grid.on(\"beforeEditStart\", ({bind}) => bind !== \"orderId\");\ngrid.on(\"editStart\", ({row, col}) => console.log(row, col));\ngrid.on(\"editReject\", ({reason}) => console.warn(reason));\ngrid.on(\"editEnd\", ({changed, newValue}) => console.log(changed, newValue));"],
      ["error", "error: {error: unknown; source: string}", ["Reports a grid error with error and source.", "그리드 오류와 발생 위치를 error와 source로 전달합니다.", "通过 error 和 source 报告表格错误。", "グリッドのエラーと発生箇所を error と source で通知します。"],
        "grid.on(\"error\", ({error, source}) => console.error(source, error));"]
    ]
  },
  {
    id: "api-store-events", title: ["Store events", "Store 이벤트", "数据存储事件", "Store イベント"],
    kind: "event",
    summary: ["Use store.on to subscribe to Store events. Each call returns an unsubscribe function.", "Store 이벤트는 store.on으로 구독합니다. 반환된 함수를 호출하면 해당 구독이 해제됩니다.", "使用 store.on 订阅数据存储事件。调用返回的函数可取消订阅。", "Store イベントは store.on で購読します。戻り値の関数を呼ぶと購読を解除できます。"],
    example: `const unsubscribe = store.on("beforeValueChange", (_, event) => {
  if (event.bind === "quantity" && Number(event.newValue) < 0) return false;
});
// unsubscribe();`,
    docs: [["Store event details", "Store 이벤트 상세", "数据存储事件详情", "Store イベントの詳細"], "docs/usage.md#store-이벤트"],
    entries: [
      ...storeEventTypes,
      ["load", "load: void", [
        "Fires after loadData replaces the dataset. The listener receives the Store.",
        "loadData가 데이터를 교체한 뒤 호출됩니다. 리스너는 Store를 받습니다.",
        "loadData 替换数据后触发。监听器接收 Store。",
        "loadData でデータを差し替えた後に呼び出されます。リスナーは Store を受け取ります。"
      ], "store.on(\"load\", s => console.log(s.getTotalRowCount()));"],
      ["rowCountChange", "rowCountChange: void", [
        "Fires when the displayed row count changes. The listener receives the Store.",
        "표시 행 수가 바뀌면 호출됩니다. 리스너는 Store를 받습니다.",
        "显示行数变化时触发。监听器接收 Store。",
        "表示行数が変わったときに呼び出されます。リスナーは Store を受け取ります。"
      ], "store.on(\"rowCountChange\", s => console.log(s.getRowCount()));"],
      ["beforeValueChange / valueChange", "beforeValueChange: HGridXStoreValueChangeEvent\nvalueChange: HGridXStoreValueChangeEvent", ["Before and after a field value changes. Read row, bind, oldValue, and newValue. Return false from beforeValueChange to veto the write.", "필드 값 변경 전과 이후에 row, bind, oldValue, newValue를 전달합니다. beforeValueChange에서 false를 반환하면 쓰기를 막습니다.", "字段值变更前后提供 row、bind、oldValue、newValue。beforeValueChange 返回 false 可阻止写入。", "フィールド値の変更前後に row、bind、oldValue、newValue を渡します。beforeValueChange で false を返すと書き込みを拒否できます。"],
        "store.on(\"beforeValueChange\", (_, {bind, newValue}) =>\n  bind !== \"quantity\" || Number(newValue) >= 0);\nstore.on(\"valueChange\", (_, {row, bind}) => console.log(row, bind));"],
      ["beforeAppend", "beforeAppend: void", ["Return false to prevent appendData from appending rows.", "false를 반환하면 appendData의 행 추가를 막습니다.", "返回 false 可阻止 appendData 追加行。", "false を返すと appendData の行追加を拒否できます。"],
        "store.on(\"beforeAppend\", () => !grid.isEditing());"]
    ]
  },
  {
    id: "api-formats", title: ["Cell formats and editors", "셀 표시와 편집기", "单元格格式与编辑器", "セルの表示形式とエディター"],
    kind: "type",
    summary: ["Use these types to customize how a column displays or edits values.", "열의 값이 어떻게 표시되고 편집되는지 설정할 때 사용하는 타입입니다.", "使用这些类型配置列值的显示与编辑方式。", "列の値の表示・編集方法を設定する型です。"],
    docs: [["Editor configuration and custom editor examples", "편집 설정과 커스텀 편집기 예제", "编辑设置与自定义编辑器示例", "編集設定とカスタムエディターの例"], "docs/cell-editing.md"],
    entries: [
      ["HGridXCellStyleParams<T>", "{store: HGridXStoreReader<T>; row: number; col: number; bind?: string}", [
        "Read current values and row status through a read-only Store view scoped to the callback.",
        "콜백에서만 읽기 전용 Store 뷰로 현재 값과 행 상태를 조회합니다.",
        "在回调内通过只读 Store 视图读取当前值和行状态。",
        "コールバック内で読み取り専用の Store ビューから値と行状態を取得します。"
      ],
        "const color = ({store, row, bind}: HGridXCellStyleParams) =>\n  bind && store.getValue(row, bind) === \"paid\" ? \"green\" : null;"
      ],
      ["HGridXCellStyle<T>", "HGridXCellStyle<T extends object = Record<string, unknown>, Value extends string = string>\nValue | ((params: HGridXCellStyleParams<T>) => Value | null | undefined)", ["Pass a fixed style value or return a style per cell using HGridXCellStyleParams. Return null or undefined to clear the grid's style override.", "스타일을 고정값으로 지정하거나 함수에서 HGridXCellStyleParams를 받아 셀마다 적용할 값을 반환합니다. null이나 undefined를 반환하면 그리드가 셀에 지정한 스타일을 해제합니다.", "设置固定样式值，或通过接收 HGridXCellStyleParams 的函数逐格返回样式。返回 null 或 undefined 可清除表格的样式覆盖。", "スタイルを固定値で指定するか、HGridXCellStyleParams を受け取る関数からセルごとの値を返します。null または undefined を返すとグリッドが設定したスタイルが解除されます。"],
        "const color: HGridXCellStyle = ({row}) => row === 0 ? \"royalblue\" : null;"],
      ["HGridXCellRenderParams<T>", "HGridXCellStyleParams<T> & {cellElement: HTMLElement; value: unknown}", ["Use cellElement and value to draw custom content. Return a cleanup function when adding external resources or listeners.", "cellElement와 value로 셀 내용을 구성합니다. 외부 자원이나 리스너를 붙이는 경우 정리 함수를 반환합니다.", "使用 cellElement 和 value 渲染自定义内容。添加外部资源或监听器时返回清理函数。", "cellElement と value でセルの内容を描画します。外部リソースやリスナーを追加する場合はクリーンアップ関数を返します。"],
        "function render({cellElement, value}: HGridXCellRenderParams) {\n  cellElement.textContent = String(value ?? \"\");\n}"],
      ["HGridXDisplayType", "string | {type: string; format?: string}", ["Use number, numberFormat, stringFormat, checkbox, or combo. For example {type: 'numberFormat', format: '#,##0.00'} adds grouping and two decimal places.", "number, numberFormat, stringFormat, checkbox, combo를 사용할 수 있습니다. 예를 들어 {type: 'numberFormat', format: '#,##0.00'}은 천 단위 구분과 소수 두 자리를 적용합니다.", "可使用 number、numberFormat、stringFormat、checkbox 或 combo。例如 {type: 'numberFormat', format: '#,##0.00'} 添加千位分隔并显示两位小数。", "number、numberFormat、stringFormat、checkbox、combo を使えます。たとえば {type: 'numberFormat', format: '#,##0.00'} は桁区切りと小数2桁を指定します。"],
        "const priceFormat: HGridXDisplayType = {type: \"numberFormat\", format: \"#,##0.00\"};"],
      ["HGridXComboOption", "{readonly code: string | number; readonly label: string}", ["Maps a string or finite number to a label for combo display and editing. Codes must be unique within a column's options.", "문자열 또는 유한한 숫자 코드를 표시 이름에 연결합니다. 한 열의 comboOptions 안에서 코드는 고유해야 합니다.", "将字符串或有限数值代码映射到 combo 的显示标签。同一列的选项代码必须唯一。", "文字列または有限の数値コードを combo の表示名に対応付けます。同じ列の選択肢内でコードは重複できません。"],
        "const paid: HGridXComboOption = {code: \"paid\", label: \"Paid\"};\nconst column = {bind: \"status\", displayType: \"combo\", comboOptions: [paid]};"],
      ["HGridXEditType<T> / HGridXEditConfig<T>", "HGridXEditType<T>: HGridXEditConfig<T> | ((params: {store: HGridXStoreReader<T>; row: number; col: number; bind: string}) => HGridXEditConfig<T> | null)\nHGridXEditConfig<T>: string | {type: string; editor?: HGridXEditorFactory<T>; maxLength?: number; pattern?: RegExp; min?: number; max?: number; dateFormat?: string; [option: string]: unknown}", [
        "Choose an editor or compute its configuration using the read-only Store view. Return null to prevent editing.",
        "편집기를 고르거나 읽기 전용 Store 뷰로 편집 설정을 계산합니다. null을 반환하면 편집을 막습니다.",
        "选择编辑器或通过只读 Store 视图计算配置，返回 null 以禁止编辑。",
        "エディターを選ぶか、読み取り専用の Store ビューから設定を計算します。null を返すと編集を無効にします。"
      ],
        "const config: HGridXEditConfig<Order> = {type: \"number\", min: 1};\nconst editType: HGridXEditType<Order> = ({store, row}) =>\n  store.getRowType(row) === \"C\" ? config : null;"],
      ["HGridXEditorFactory<T>", "(params: HGridXEditorParams<T>) => HGridXCellEditor | null", ["Creates an editor or returns null to decline. The params expose the cell, value, row data, options, store, and commit, cancel, and showMessage callbacks.", "편집기를 만들거나 null을 반환해 편집을 시작하지 않습니다. 매개변수에서 셀 좌표, 값, 행 데이터, 옵션, Store, commit·cancel·showMessage를 사용합니다.", "创建编辑器，或返回 null 取消进入。参数包含单元格坐标、值、行数据、选项、Store 以及 commit、cancel、showMessage。", "エディターを作るか、null を返して編集開始を取りやめます。引数からセル座標、値、行データ、設定、Store、commit・cancel・showMessage を利用できます。"],
        "const noteEditor: HGridXEditorFactory<Order> = params =>\n  createTextEditor(params);\nHGridX.registerEditor(\"note\", noteEditor);"],
      ["HGridXCellEditor", "{element: HTMLElement; getValue(): unknown; focus?; validate?; containsTarget?; destroy?}", ["Provide the DOM element and value reader. An optional validate callback may return false or a message to reject the edit.", "DOM 엘리먼트와 값 조회 함수를 제공합니다. 선택 사항인 validate에서 false나 메시지를 반환하면 편집을 거부합니다.", "提供 DOM 元素和读取值的函数。可选的 validate 返回 false 或消息可拒绝编辑。", "DOM 要素と値を取得する関数を渡します。任意の validate が false またはメッセージを返すと編集を拒否します。"],
        "const input = document.createElement(\"input\");\nconst editor: HGridXCellEditor = {element: input, getValue: () => input.value};"],
      ["createTextEditor / createNumberEditor / createDateEditor", "createTextEditor<T extends object>(params: HGridXEditorParams<T>): HGridXCellEditor\ncreateNumberEditor<T extends object>(params: HGridXEditorParams<T>): HGridXCellEditor\ncreateDateEditor<T extends object>(params: HGridXEditorParams<T>): HGridXCellEditor | null", ["Imports the same editor factories used for the built-in text, number, and date edit types.", "기본 text, number, date 편집에 쓰이는 팩토리를 패키지에서 가져와 재사용할 수 있습니다.", "可导入并复用内置 text、number、date 编辑类型使用的工厂。", "組み込みの text、number、date の編集で使うファクトリーをインポートして再利用できます。"],
        "import {createTextEditor, createNumberEditor, createDateEditor} from \"@hgridx/core\";\nconst editors = {note: createTextEditor, amount: createNumberEditor, dueDate: createDateEditor};\nconst grid = new HGridX(columns, store, {language: \"$gridLanguage\", editors});", "function"],
      ["parseEditorDate / formatEditorDate", "parseEditorDate(value: unknown, format: string = 'YYYY-MM-DD'): string | null\nformatEditorDate(iso: string, format: string = 'YYYY-MM-DD'): string | null", ["Converts dates to and from YYYY-MM-DD. Invalid inputs return null.", "날짜를 YYYY-MM-DD와 지정한 형식 사이에서 변환합니다. 유효하지 않은 입력은 null을 반환합니다.", "在 YYYY-MM-DD 与指定格式之间转换日期，无效输入返回 null。", "YYYY-MM-DD と指定形式の間で日付を変換します。無効な入力は null を返します。"],
        "const iso = parseEditorDate(\"02/12/2026\", \"DD/MM/YYYY\");\nconst label = iso === null ? \"\" : formatEditorDate(iso, \"DD/MM/YYYY\");", "function"],
      ...formatTypes
    ]
  },
  {
    id: "api-theme", title: ["HGridXThemeOptions", "HGridXThemeOptions", "HGridXThemeOptions", "HGridXThemeOptions"],
    kind: "property",
    summary: ["Pass these optional properties to options.theme or grid.setTheme.", "options.theme이나 grid.setTheme에 전달하는 선택 프로퍼티입니다.", "这些可选属性可传入 options.theme 或 grid.setTheme。", "options.theme または grid.setTheme に渡す任意のプロパティです。"],
    docs: [["Theme settings and CSS precedence", "테마 설정과 CSS 우선순위", "主题设置与 CSS 优先级", "テーマの設定と CSS の優先順位"], "docs/theme.md"],
    entries: [
      ...themeTypes,
      ["preset", "preset?: HGridXThemePreset", ["Selects a built-in color palette.", "기본 제공 색상 팔레트를 선택합니다.", "选择内置调色板。", "組み込みの配色を選びます。"],
        "grid.setTheme({preset: \"teal\"});"],
      ["primaryColor", "primaryColor?: string", ["Sets a custom primary color using #RGB or #RRGGBB.", "#RGB 또는 #RRGGBB로 기본 색상을 지정합니다.", "使用 #RGB 或 #RRGGBB 设置自定义主色。", "#RGB または #RRGGBB でメインカラーを指定します。"],
        "grid.setTheme({primaryColor: \"#2563eb\"});"],
      ["fontFamily", "fontFamily?: string", ["Sets the CSS font-family list. The public --hgx-font-family variable takes priority. Without either setting the grid inherits the parent font.", "CSS font-family 목록입니다. 공개 변수 --hgx-font-family가 우선하며 둘 다 생략하면 상위 요소의 글꼴을 따릅니다.", "设置 CSS font-family 列表。公开变量 --hgx-font-family 优先，两者均未设置时继承父元素字体。", "CSS の font-family を指定します。公開変数 --hgx-font-family が優先され、どちらも未指定なら親要素のフォントを継承します。"],
        "grid.setTheme({fontFamily: \"Inter, sans-serif\"});"],
      ["headerFontWeight / cellFontWeight", "headerFontWeight?: number\ncellFontWeight?: number", ["Finite values from 1 to 1000 including fractions. The Header defaults to 600; body cells inherit by default.", "1~1000의 유한한 값이며 소수도 허용합니다. 헤더 기본값은 600이고 본문 셀은 기본적으로 상속합니다.", "接受 1 到 1000 的有限值，包括小数。表头默认 600，表体单元格默认继承。", "小数を含む 1〜1000 の有限値です。ヘッダーは既定で 600、本文セルは既定で継承します。"],
        "grid.setTheme({headerFontWeight: 700, cellFontWeight: 400});"],
      ["createHGridXTheme", "createHGridXTheme(options: HGridXThemeOptions = {}): {primaryColor?: string; colors: Partial<HGridXThemeColors>; variables: Record<string, string>}", ["Generates theme colors and CSS variables from settings.", "설정에 따라 테마 색상과 CSS 변수 값을 생성합니다.", "根据设置生成主题颜色和 CSS 变量。", "設定からテーマの色と CSS 変数を生成します。"],
        "const {variables} = createHGridXTheme({preset: \"teal\"});\nfor (const [name, value] of Object.entries(variables)) container.style.setProperty(name, value);", "function"],
      ["getHGridXColorContrast", "getHGridXColorContrast(first: string, second: string): number", ["Returns the contrast ratio for two opaque hex colors.", "불투명한 두 16진수 색상의 명암비를 반환합니다.", "返回两个不透明十六进制颜色的对比度。", "不透明な二つの16進数カラーのコントラスト比を返します。"],
        "const ratio = getHGridXColorContrast(\"#ffffff\", \"#16304f\");", "function"],
      ["HGRIDX_THEME_PRESETS / HGRIDX_THEME_COLOR_VARIABLES", "HGRIDX_THEME_PRESETS: Readonly<Record<HGridXThemePreset, string>>\nHGRIDX_THEME_COLOR_VARIABLES: Readonly<Record<keyof HGridXThemeColors, string>>", ["Maps preset names to primaryColor colors and color keys to CSS variable suffixes.", "프리셋 이름을 기본 색상에, 테마 색상 키를 CSS 변수 이름의 접미사에 연결합니다.", "将预设名映射到主色，将颜色键映射到 CSS 变量后缀。", "プリセット名をメインカラーに、テーマ色のキーを CSS 変数名の接尾辞に対応付けます。"],
        "const primaryColor = HGRIDX_THEME_PRESETS.teal;\nconst colorKeys = Object.keys(HGRIDX_THEME_COLOR_VARIABLES);", "property"]
    ]
  },
  {
    id: "api-csv", title: ["CSV export", "CSV 내보내기", "CSV 导出", "CSV の出力"],
    kind: "property",
    summary: ["Pass HGridXCsvOptions to grid.exportCsv to export committed values from the current sorted and filtered view.", "grid.exportCsv에 HGridXCsvOptions를 전달하면 현재 정렬·필터 결과에 반영된 값을 내보냅니다.", "将 HGridXCsvOptions 传给 grid.exportCsv，以导出当前排序和筛选视图中的已提交值。", "grid.exportCsv に HGridXCsvOptions を渡して、現在の並べ替え・絞り込み結果の確定済みの値を出力します。"],
    example: `downloadCsv(grid.exportCsv({values: "display"}), "orders.csv");`,
    entries: [
      csvType,
      ["values", "values?: \"raw\" | \"display\"  // default: 'raw'", ["Chooses stored values or formatted display values.", "원본 저장값 또는 화면 표시 형식이 적용된 값을 선택합니다.", "选择存储值或格式化后的显示值。", "保存値または表示形式を適用した値を選びます。"],
        "const csv = grid.exportCsv({values: \"display\"});"],
      ["header", "header?: boolean  // default: true", ["Includes a header row.", "헤더 행을 포함합니다.", "包含表头行。", "見出し行を含めます。"],
        "const csv = grid.exportCsv({header: false});"],
      ["bom", "bom?: boolean  // default: true", ["Prefixes the CSV with a UTF-8 byte order mark.", "CSV 앞에 UTF-8 BOM을 붙입니다.", "在 CSV 开头添加 UTF-8 BOM。", "CSV の先頭に UTF-8 BOM を付けます。"],
        "const csv = grid.exportCsv({bom: false});"],
      ["delimiter", "delimiter?: string  // default: ','", ["Uses a single character to separate fields. Quotes, newlines, and NUL are invalid.", "필드를 구분하는 문자 하나입니다. 큰따옴표, 줄바꿈, NUL은 사용할 수 없습니다.", "使用单个字符分隔字段，不能使用双引号、换行或 NUL。", "フィールドを区切る一文字です。二重引用符、改行、NUL は使えません。"],
        "const csv = grid.exportCsv({delimiter: \";\"});"],
      ["lineEnding", "lineEnding?: \"\\r\\n\" | \"\\n\"  // default: '\\r\\n'", ["Chooses the newline between CSV rows.", "CSV 행 사이의 줄바꿈을 지정합니다.", "设置 CSV 行之间的换行符。", "CSV の行間の改行を指定します。"],
        "const csv = grid.exportCsv({lineEnding: \"\\n\"});"],
      ["sanitizeFormula", "sanitizeFormula?: boolean  // default: true", ["Prefixes potentially formula-like strings with an apostrophe.", "수식으로 해석될 수 있는 문자열 앞에 작은따옴표를 붙입니다.", "在可能被识别为公式的字符串前加上单引号。", "数式と解釈されうる文字列の先頭にアポストロフィを付けます。"],
        "const csv = grid.exportCsv({sanitizeFormula: true});"],
      ["downloadCsv", "downloadCsv(csv: string, filename: string): void", ["Import this package function to download a CSV string in the browser.", "패키지에서 이 함수를 가져와 CSV 문자열을 브라우저에서 다운로드합니다.", "从软件包导入此函数，在浏览器中下载 CSV 字符串。", "この関数をパッケージからインポートし、ブラウザーで CSV 文字列をダウンロードします。"],
        "import {downloadCsv} from \"@hgridx/core\";\ndownloadCsv(grid.exportCsv(), \"orders.csv\");", "function"]
    ]
  }
];

const sectionsById = new Map(sections.map(section => [section.id, section]));
const groupSections = (...ids: string[]) => ids.map(id => sectionsById.get(id)!);

export const apiGroups: readonly {id: string; title: Copy; sections: readonly ApiSection[]}[] = [
  {
    id: "api-owner-grid", title: ["HGridX", "HGridX", "HGridX", "HGridX"],
    sections: groupSections("api-grid", "api-options", "api-columns", "api-formats", "api-theme", "api-csv", "api-events")
  },
  {
    id: "api-owner-store", title: ["HGridXStore", "HGridXStore", "HGridXStore", "HGridXStore"],
    sections: groupSections("api-store", "api-store-events")
  },
  {
    id: "api-owner-widget", title: ["Widget", "Widget", "组件", "ウィジェット"],
    sections: widgetApiSections
  }
];

export const apiSections = apiGroups.flatMap(group => group.sections);
