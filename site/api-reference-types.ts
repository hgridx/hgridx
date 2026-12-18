import {HGRIDX_THEME_COLOR_VARIABLES, HGRIDX_THEME_PRESETS} from "../src/HGridXTheme.js";
import {messageTranslations} from "../src/messages.js";
import type {ApiEntry} from "./api-reference-content.js";
import type {Copy} from "./i18n.js";

const colorRoles = {
  backgroundColor: ["Grid and panel backgrounds", "Grid·패널 배경", "表格与面板背景", "グリッドとパネルの背景"],
  textColor: ["Main text", "기본 글자", "主要文字", "本文の文字"],
  mutedTextColor: ["Secondary text and notices", "보조 문구와 안내", "辅助文字与提示", "補助文字と案内"],
  headerTextColor: ["Header labels", "헤더 글자", "表头文字", "ヘッダーの文字"],
  inverseTextColor: ["Text on accent backgrounds", "강조 배경 위 글자", "强调背景上的文字", "強調背景上の文字"],
  headerBackgroundColor: ["Header cells", "헤더 셀 배경", "表头单元格背景", "ヘッダーセルの背景"],
  summaryBackgroundColor: ["Widget summary area", "Widget 집계 배경", "组件汇总背景", "ウィジェット集計の背景"],
  surfaceBackgroundColor: ["Controls and fallback header surface", "컨트롤 배경과 헤더의 대체 배경", "控件背景与表头后备背景", "操作部の背景とヘッダーの代替背景"],
  hoverBackgroundColor: ["Hovered controls and rows", "가리킨 컨트롤과 행의 배경", "控件与行的悬停背景", "ホバー中の操作部と行の背景"],
  pressedBackgroundColor: ["Pressed controls", "누른 컨트롤의 배경", "按下时的控件背景", "押下中の操作部の背景"],
  borderColor: ["Standard gridlines and borders", "기본 격자선과 테두리", "常规网格线与边框", "通常の罫線と境界"],
  strongBorderColor: ["Strong boundaries, including fixed edges", "고정 열 끝 등 굵은 경계", "固定列边缘等醒目边界", "固定列端などの強い境界"],
  controlBorderColor: ["Controls and input borders", "컨트롤과 입력란 테두리", "控件与输入框边框", "操作部と入力欄の境界"],
  iconColor: ["Control icons", "컨트롤 아이콘", "控件图标", "操作部のアイコン"],
  accentColor: ["Primary accents", "주요 강조색", "主要强调色", "主な強調色"],
  strongAccentColor: ["Strong actions and emphasized accents", "주요 동작과 강한 강조색", "主要操作与高强度强调色", "主要操作と強い強調色"],
  softAccentColor: ["Tinted accents and summary fallback", "옅은 강조색과 집계 대체 배경", "浅强调色与汇总后备背景", "淡い強調色と集計の代替背景"],
  accentBorderColor: ["Accent outlines and separators", "강조 윤곽선과 구분선", "强调轮廓与分隔线", "強調する輪郭と区切り線"],
  selectionBackgroundColor: ["Selected body cell background", "선택된 본문 셀 배경", "选中正文单元格背景", "選択した本文セルの背景"],
  selectionTextColor: ["Selected body cell text", "선택된 본문 셀 글자", "选中正文单元格文字", "選択した本文セルの文字"],
  selectionHeaderBackgroundColor: ["Selected header background", "선택된 헤더 배경", "选中表头背景", "選択したヘッダーの背景"],
  selectionHeaderTextColor: ["Selected header text", "선택된 헤더 글자", "选中表头文字", "選択したヘッダーの文字"],
  focusColor: ["Focus edges and rings", "포커스 테두리와 표시", "焦点边缘与环形提示", "フォーカスの境界とリング"],
  toastBackgroundColor: ["Toast background", "토스트 배경", "提示消息背景", "トーストの背景"],
  disabledTextColor: ["Disabled controls and states", "비활성 컨트롤과 상태", "禁用控件与状态", "無効な操作部と状態"],
  scrollbarThumbColor: ["Scrollbar thumb", "스크롤바 손잡이", "滚动条滑块", "スクロールバーのつまみ"],
  scrollbarTrackColor: ["Scrollbar track", "스크롤바 트랙", "滚动条轨道", "スクロールバーの軌道"]
} satisfies Record<keyof typeof HGRIDX_THEME_COLOR_VARIABLES, Copy>;

export const gridTypes: readonly ApiEntry[] = [
  ["HGridXViewportInfo", "{visibleStartRow: number; visibleEndRowExclusive: number; viewRowCount: number}", [
    "First visible display row, first row after the visible range, and total displayed row count. Overscan is excluded.",
    "첫 가시 표시 행, 가시 범위 직후 행, 전체 표시 행 수입니다. 여유 렌더링 행은 제외합니다.",
    "首个可见显示行、可见范围之后的第一行以及显示行总数。不计缓冲行。",
    "最初に見える表示行、可視範囲直後の行、表示行の総数です。余裕行は含みません。"
  ], 'const viewport: Readonly<HGridXViewportInfo> | null = grid.getViewportInfo();', "type"],
  ["HGridXToastMessage", "{key: string; text: string; durationMs: number; lang: HGridXLanguage}", ["Toast callback data: catalog key, localized text, milliseconds and current language.", "토스트 콜백에 전달하는 카탈로그 키, 번역 문구, 표시 시간(ms), 현재 언어입니다.", "提示回调数据：消息键、本地化文字、毫秒和当前语言。", "トーストのコールバックに渡すキー、翻訳文言、時間（ミリ秒）、現在の言語です。"], 'grid.setToastMessageHandler(({key, text}) => { console.log(key, text); });', "type"],
  ["HGridXToastHandler", "(message: HGridXToastMessage) => string | boolean | {message?: string; durationMs?: number} | void", ["Return false to suppress the toast, a string to replace its text, or an object to change text or duration.", "false로 숨기고 문자열로 문구를 바꾸거나 객체로 문구·시간을 설정합니다.", "返回 false 隐藏提示、字符串替换文字，或用对象修改文字或持续时间。", "false で非表示、文字列で文言を変更し、オブジェクトで文言や表示時間を指定します。"], 'grid.setToastMessageHandler(() => ({durationMs: 1500}));', "type"],
  ["HGridXToastPosition", '"top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"', ["Toast alignment within the Grid. Defaults to top-center.", "Grid 안에서의 토스트 위치입니다. 기본값은 top-center입니다.", "提示在表格中的位置，默认为 top-center。", "グリッド内の表示位置です。既定値は top-center です。"], 'grid.setToastPosition("bottom-right");', "type"],
  ["HGridXLanguage", '"ko" | "en" | "zh" | "ja" | "KO" | "EN" | "ZH" | "JA" | (string & {})', ["Codes are case-insensitive. Built-in languages are Korean, English, Simplified Chinese and Japanese. Defaults and unknown-code fallback are Korean; custom catalogs can add codes.", "대소문자를 구분하지 않습니다. 기본 제공 언어는 한국어·영어·중국어 간체·일본어이며, 생략하거나 알 수 없는 코드면 한국어를 사용합니다. 사용자 카탈로그로 코드를 추가할 수 있습니다.", "语言代码不区分大小写。内置韩语、英语、简体中文和日语；默认和未知代码回退到韩语。可用自定义消息增加代码。", "大文字と小文字を区別しません。韓国語、英語、簡体字中国語、日本語を内蔵し、既定値と未知コードのフォールバックは韓国語です。独自のコードも追加できます。"], 'grid.setLanguage("JA");', "type"],
  ["HGridXMessages", "Partial<Record<HGridXMessageKey | (string & {}), string>>", ["Partial message overrides or additional string keys for one language.", "한 언어에서 일부 기본 문구를 바꾸거나 새 문자열 키를 넣습니다.", "覆盖一种语言的部分消息或新增字符串键。", "1 言語の文言の一部を上書きしたり、文字列キーを追加したりできます。"], 'grid.setLocaleMessages("en", {noData: "No orders"});', "type"],
  ["HGridXMessageKey", "keyof typeof messageTranslations", ["Built-in catalog keys and their default English text. Placeholders such as {column} are replaced by getMessage().", "기본 카탈로그의 키와 영어 문구입니다. getMessage()가 {column} 같은 자리표시자를 치환합니다.", "内置目录各键及其默认英文文本。getMessage() 替换 {column} 等占位符。", "組み込みカタログのキーと既定の英語文言です。{column} などは getMessage() が置き換えます。"], 'const message = grid.getMessage("columnOptionsFor", {column: "Orders"});', "type", {
    headings: [["Key", "키", "键", "キー"], ["Default English text", "기본 영어 문구", "默认英文文本", "既定の英語文言"]],
    rows: Object.entries(messageTranslations).map(([key, translations]) => [key, translations[1]])
  }],
  ["HGridXNoDataMessage", "string | Partial<Record<HGridXLanguage, string>>", ["One empty-state message or overrides by language. Omit to use the message catalog.", "빈 화면 공통 문구나 언어별 문구입니다. 생략하면 카탈로그 문구를 사용합니다.", "空状态通用文案或按语言覆盖。省略时使用消息目录。", "空状態の共通文言、または言語別の上書きです。省略時はカタログを使います。"], 'grid.setNoDataMessage({en: "No orders", ko: "주문이 없습니다."});', "type"],
  ["HGridXColumnState", "{readonly index: number; readonly bind: string | null; readonly width: number; readonly fixed: boolean}", ["Layout state: original column index, current string binding, effective width and fixed status. Width 0 means hidden.", "열 배치 상태입니다. 생성 인덱스, 현재 문자열 bind, 실제 폭과 고정 여부를 담습니다. 폭 0은 숨김입니다.", "列布局状态：原始索引、当前字符串绑定、实际宽度和固定状态。宽度 0 表示隐藏。", "列の作成時番号、現在の文字列バインド、実際の幅、固定状態です。幅 0 は非表示です。"], 'const state: readonly HGridXColumnState[] = grid.getColumnState();', "type"],
  ["HGridXInitialOptions", "HGridXInitialOptions", [
    "Deeply readonly snapshot of the options supplied to the Grid constructor.",
    "Grid 생성자에 전달한 옵션의 읽기 전용 스냅샷입니다. 하위 객체와 배열도 읽기 전용입니다.",
    "传给表格构造函数的选项快照，嵌套对象和数组也为只读。",
    "グリッドのコンストラクターに渡したオプションのスナップショットです。ネストされたオブジェクトや配列も読み取り専用です。"
  ], "const options: HGridXInitialOptions = grid.getInitialOptions();", "type"],
  ["HGridXFilterState", "{readonly index: number; readonly bind: string | null; readonly text?: string; readonly values?: readonly string[]}", ["Saved Header criteria: column identity, committed filter text and encoded checkbox values for JSON round-trips.", "저장할 Header 조건입니다. 열 식별자, 적용한 입력 텍스트, JSON 복원용 체크박스 키를 담습니다.", "保存的表头条件：列标识、已应用的文本和用于 JSON 往返的复选框键。", "保存するヘッダー条件です。列の識別子、確定した入力、JSON 復元用のチェックボックスのキーを含みます。"], 'const state: readonly HGridXFilterState[] = grid.getFilterState();', "type"]
];

export const storeTypes: readonly ApiEntry[] = [
  ["HGridXStoreDataType / HGridXStoreDataTypeMap", '"number" | "string" | "boolean"\nRecord<string, HGridXStoreDataType>', ["Types used to sort, order distinct values and convert edited values. Map field names to their data types.", "정렬·고유 값 순서·값 변경 시 변환에 쓰는 타입입니다. 필드명별로 타입을 연결합니다.", "用于排序、排列去重值与转换编辑值。把字段名映射到数据类型。", "並べ替え、重複のない値の順序、編集値の変換に使う型です。フィールド名ごとに指定します。"], 'const types: HGridXStoreDataTypeMap = {quantity: "number"};', "type"],
  ["HGridXStoreRowType", '"O" | "C" | "U" | "D"', ["Change tracking status of a row. Use getUpdatedDataObject() to read deleted rows.", "행의 변경 추적 상태입니다. 삭제된 행은 getUpdatedDataObject()에서 읽습니다.", "行变更跟踪状态。用 getUpdatedDataObject() 读取已删除行。", "行の変更状態です。削除した行は getUpdatedDataObject() で取得します。"], 'const status: HGridXStoreRowType = store.getRowType(0);', "type", {
    headings: [["Value", "값", "值", "値"], ["Status", "상태", "状态", "状態"]],
    rows: [["O", ["Original", "원본", "原始", "元の行"]], ["C", ["Created", "추가", "已新增", "追加"]],
      ["U", ["Updated", "수정", "已更新", "更新"]], ["D", ["Deleted", "삭제", "已删除", "削除"]]]
  }],
  ["HGridXStoreSortInput / HGridXStoreSortInfo", 'HGridXStoreSortInput: {bind: string; direction?: "asc" | "desc" | "ASC" | "DESC"}\nHGridXStoreSortInfo: {readonly bind: string; readonly direction: "asc" | "desc"}', ["Input direction defaults to asc and accepts upper- and lowercase literals. Output directions are lowercase.", "입력 방향을 생략하면 asc입니다. 대문자와 소문자 리터럴을 모두 허용하며 반환 방향은 소문자입니다.", "输入默认 asc，支持大写和小写字面量。返回的方向为小写。", "入力の既定値は asc です。大文字と小文字の指定を受け取り、結果は小文字を返します。"], 'const sort: HGridXStoreSortInput = {bind: "quantity", direction: "DESC"};\nstore.setSort([sort]);\nconst result: readonly HGridXStoreSortInfo[] = store.getSort();', "type"],
  ["HGridXStoreUpdatedData<T>", "{addedData: T[]; updatedData: T[]; deletedData: T[]}", ["Shallow copies of new rows still present, changed current rows and original values of deleted rows.", "남아 있는 추가 행, 변경된 현재 행, 삭제 행의 원본 값을 얕게 복사한 배열입니다.", "仍存在的新增行、变更后的当前行和已删除行原始值的浅拷贝。", "残っている追加行、変更後の現在行、削除行の元の値を浅くコピーした配列です。"], 'const {addedData, updatedData, deletedData} = store.getUpdatedDataObject();', "type"],
  ["HGridXStoreReader<T>", "getRowCount(): number\ngetRowData(rowIndex: number): T | null\ngetValue(rowIndex: number, bind: string): unknown\ngetRowType(rowIndex: number): HGridXStoreRowType\ngetOriginalValue(rowIndex: number, bind: string): unknown", ["Read-only view. Index order follows the view, such as source order when obtained with getSourceView(). Keep callback-provided views within the callback and do not mutate returned rows.", "읽기 전용 뷰입니다. 인덱스 순서는 뷰에 따르며 getSourceView()는 원본 순서입니다. 콜백으로 받은 뷰는 콜백 안에서 쓰고 반환 행을 직접 수정하지 않습니다.", "只读视图，索引顺序取决于视图，例如 getSourceView() 使用源顺序。回调提供的视图仅在该回调中使用，不要直接修改返回的行。", "読み取り専用ビューです。インデックス順はビューに従い、getSourceView() は元の順序です。コールバックで受け取ったビューはその中で使い、返された行を変更しないでください。"], 'const source: HGridXStoreReader<Order> = store.getSourceView();\nconst original = source.getOriginalValue(0, "quantity");', "type"]
];

export const storeEventTypes: readonly ApiEntry[] = [
  ["HGridXStoreValueChangeEvent", "{row: number; bind: string; oldValue: unknown; newValue: unknown}", ["Zero-based display row, field, previous value and proposed or saved value.", "0부터 시작하는 표시 행 번호, 필드, 변경 전 값, 제안하거나 저장한 값입니다.", "从 0 开始的显示行号、字段、旧值及建议值或已保存的值。", "0 始まりの表示行、フィールド、変更前の値、提案または保存した値です。"], 'store.on("valueChange", (_, {bind, oldValue, newValue}) => console.log(bind, oldValue, newValue));', "type"],
  ["HGridXStoreEventMap / HGridXStoreEventListener<K, T>", '{load: void; rowCountChange: void; beforeAppend: void; beforeValueChange: HGridXStoreValueChangeEvent; valueChange: HGridXStoreValueChangeEvent}\n(store: HGridXStore<T>, event: HGridXStoreEventMap[K]) => K extends "beforeValueChange" | "beforeAppend" ? boolean | void : unknown', ["Listeners receive the Store first. Return false from beforeValueChange or beforeAppend to reject the operation; beforeAppend remains active when ordinary events are suspended.", "리스너의 첫 인수는 Store입니다. beforeValueChange와 beforeAppend에서 false를 반환하면 작업을 거부합니다. beforeAppend는 일반 이벤트를 일시 정지해도 동작합니다.", "监听器先接收 Store。beforeValueChange 或 beforeAppend 返回 false 可拒绝操作；普通事件暂停时 beforeAppend 仍生效。", "リスナーの最初の引数は Store です。beforeValueChange または beforeAppend で false を返すと拒否でき、通常イベント停止中も beforeAppend は動作します。"], 'const listener: HGridXStoreEventListener<"beforeValueChange", Order> = (_, event) => event.newValue !== null;', "type"],
];

export const optionType: ApiEntry = ["HGridXOptions", "HGridXOptions extends GridHeightOptions", [
  "The optional Grid constructor object. All fields are optional. The height fields are rowHeight, headerHeight and overscanRows.",
  "Grid 생성자에 전달하는 객체입니다. 모든 필드는 선택이며 높이 관련 필드는 rowHeight·headerHeight·overscanRows입니다.",
  "表格构造函数的可选对象，所有字段可选。高度相关字段为 rowHeight、headerHeight 和 overscanRows。",
  "グリッドのコンストラクターへ渡すオブジェクトです。すべて任意で、高さに関する項目は rowHeight、headerHeight、overscanRows です。"
], 'const options: HGridXOptions = {rowHeight: 28};', "type"];

export const columnType: ApiEntry = ["HGridXColumn<T>", "HGridXColumn<T extends object = Record<string, unknown>>", [
  "Configures one display column. Each field in this section is optional.",
  "표시 열 하나의 정의입니다. 이 섹션의 각 필드는 선택입니다.",
  "定义一个显示列。本节各字段均可选。",
  "表示列 1 本の定義です。このセクションの各フィールドは任意です。"
], 'const column: HGridXColumn<Order> = {bind: "quantity", width: 110};', "type"];

export const csvType: ApiEntry = ["HGridXCsvOptions", "HGridXCsvOptions", [
  "All fields for exportCsv are optional. Defaults include raw values, headers, a BOM and formula sanitization.",
  "exportCsv의 모든 필드는 선택입니다. 기본값은 원시 값·헤더·BOM·수식 보호를 사용합니다.",
  "exportCsv 的所有字段均可选。默认使用原始值、表头、BOM 和公式防护。",
  "exportCsv の各フィールドは任意です。既定では元の値、見出し、BOM、数式対策を使います。"
], 'const options: HGridXCsvOptions = {values: "display"};\nconst output = grid.exportCsv(options);', "type"];

export const formatTypes: readonly ApiEntry[] = [
  ["HGridXBindParams<T>", '{store: HGridXStoreReader<T>; row: number; col: number; bind?: undefined; purpose: "render" | "filter"}', ["Computed binding parameters. Rendering uses display order; filtering uses source order, with the column index captured when the condition is set.", "함수형 bind의 매개변수입니다. 렌더링은 표시 순서를, 필터는 원본 행 순서와 조건 설정 당시의 열 번호를 사용합니다.", "计算绑定参数。渲染使用显示顺序，筛选使用源顺序和设置条件时的列索引。", "関数形式の bind の引数です。描画では表示順、絞り込みでは元の順序と条件設定時の列番号を使います。"], 'const bind = ({store, row}: HGridXBindParams<Order>) => Number(store.getValue(row, "quantity"));', "type"],
  ["HGridXEditorParams<T>", '{row: number; col: number; bind: string; type: string; options: Readonly<Record<string, unknown>>; value: unknown; rowData: Readonly<T>; store: HGridXStore<T>; initialInput?: string; align: HGridXCellAlign; commit(): boolean; cancel(): void; showMessage(keyOrText: string): void}', ["Editor factory context. Use commit and cancel to end the session, and showMessage to display feedback using a key or literal text.", "편집기 팩토리의 문맥입니다. commit·cancel로 세션을 끝내고 showMessage로 키 또는 문구를 표시합니다.", "编辑器工厂上下文。用 commit 和 cancel 结束编辑，用 showMessage 显示消息键或文字。", "エディターファクトリーの文脈です。commit・cancel で終了し、showMessage でキーまたは文言を表示します。"], 'const initialText = (params: HGridXEditorParams<Order>) => params.initialInput ?? String(params.value ?? "");', "type"],
  ["HGridXCellAlign / HGridXCellFontStyle / HGridXCellTextDecoration", 'HGridXCellAlign: "left" | "center" | "right"\nHGridXCellFontStyle: "normal" | "italic" | "oblique"\nHGridXCellTextDecoration: "none" | "underline" | "line-through" | "overline"', ["Supported literals for alignment, font style, and text decoration.", "셀 정렬, 글자 기울기, 글자 장식에 지원하는 값입니다.", "单元格对齐、字体样式与文字装饰支持的值。", "セルの配置、文字スタイル、文字装飾に指定できる値です。"], 'const alignment: HGridXCellAlign = "right";\nconst style: HGridXCellFontStyle = "italic";\nconst decoration: HGridXCellTextDecoration = "underline";', "type"]
];

export const eventTypes: readonly ApiEntry[] = [
  ["HGridXEventMap<T> / HGridXEventName / HGridXEventListener<K, T>", 'HGridXEventName = keyof HGridXEventMap\n(event: HGridXEventMap<T>[K]) => K extends "beforeEditStart" | "filterRow" ? boolean | void : unknown', ["Each Grid event includes type and grid. The rows below list additional payload fields. Return false from beforeEditStart or filterRow to veto the operation.", "Grid 이벤트는 type과 grid를 공통으로 받습니다. 아래 항목에는 추가 필드를 표시합니다. beforeEditStart와 filterRow에서 false를 반환하면 작업을 거부합니다.", "所有表格事件包含 type 与 grid。下表列出附加字段。在 beforeEditStart 或 filterRow 中返回 false 可拒绝操作。", "グリッドイベントには共通で type と grid が含まれます。以下は追加フィールドです。beforeEditStart または filterRow で false を返すと拒否できます。"], 'const listener: HGridXEventListener<"filterRow", Order> = ({rowData}) => rowData.quantity > 0;', "type"]
];

export const themeTypes: readonly ApiEntry[] = [
  ["HGridXThemeOptions", "HGridXThemeOptions", ["Pass an optional palette, font and weights to the constructor or setTheme(). Public CSS variables take precedence.", "생성자나 setTheme()에 팔레트·글꼴·두께를 선택해 지정합니다. 공개 CSS 변수가 우선합니다.", "向构造函数或 setTheme() 传入可选配色、字体和字重。公开 CSS 变量优先。", "コンストラクターまたは setTheme() に任意の配色、フォント、太さを渡します。公開 CSS 変数が優先されます。"], 'const theme: HGridXThemeOptions = {preset: "blue", headerFontWeight: 650};', "type"],
  ["HGridXThemePreset", Object.keys(HGRIDX_THEME_PRESETS).map(name => JSON.stringify(name)).join(" | "), ["Built-in preset names. A supplied primaryColor takes precedence.", "기본 제공 프리셋 이름입니다. primaryColor를 지정하면 우선합니다.", "内置预设名称。提供 primaryColor 时，它优先。", "組み込みプリセット名です。primaryColor を指定すると優先されます。"], 'const preset: HGridXThemePreset = "teal";', "type", {
    headings: [["Preset", "프리셋", "预设", "プリセット"], ["Primary color", "기본색", "基础色", "基本色"]],
    rows: Object.entries(HGRIDX_THEME_PRESETS)
  }],
  ["HGridXThemeColors", "Record<keyof typeof HGRIDX_THEME_COLOR_VARIABLES, string>", ["Palette roles and their public CSS variables. Public variables override colors generated by the theme.", "팔레트 역할과 대응하는 공개 CSS 변수입니다. 공개 변수가 생성한 테마 색보다 우선합니다.", "配色角色及对应的公开 CSS 变量。公开变量优先于主题生成颜色。", "パレットの役割と対応する公開 CSS 変数です。公開変数はテーマの生成色より優先されます。"], '.orders-grid { --hgx-header-background-color: #DCEFEA; }', "type", {
    headings: [["Color key", "색상 키", "颜色键", "色のキー"], ["CSS variable", "CSS 변수", "CSS 变量", "CSS 変数"], ["Area", "적용 영역", "适用区域", "適用箇所"]],
    rows: (Object.keys(colorRoles) as (keyof typeof colorRoles)[]).map(key => [key, "--hgx-" + HGRIDX_THEME_COLOR_VARIABLES[key], colorRoles[key]])
  }],
  ["Public CSS variables", "--hgx-edit-background-color / --hgx-edit-text-color / --hgx-edit-dim-color / --hgx-focus-ring-color\n--hgx-font-family / --hgx-font-size / --hgx-font-size-header / --hgx-font-weight-header / --hgx-font-weight-cell\n--hgx-cell-padding-inline / --hgx-header-padding-inline / --hgx-overscroll-behavior\n--hgx-fixed-pin-size / --hgx-fixed-pin-opacity / --hgx-fixed-pin-offset-top / --hgx-fixed-pin-offset-right", [
    "Additional public variables control editing colors, focus, text, padding, scroll chaining and the fixed Header pin. Set them on the container or a parent. See the CSS variable guide for defaults and fallback rules.",
    "편집 색·포커스·글자·여백·스크롤 체이닝·고정 헤더 핀을 제어하는 공개 변수입니다. 컨테이너나 상위 요소에 지정합니다. 기본값과 우선순위는 CSS 변수 안내를 참고합니다.",
    "其他公开变量控制编辑颜色、焦点、文字、内边距、滚动链与固定表头图钉。请设置在容器或父元素上，默认值和优先级见 CSS 变量指南。",
    "編集色、フォーカス、文字、余白、スクロール連鎖、固定ヘッダーのピンを制御する公開変数です。コンテナーや親要素に指定します。既定値と優先順位は CSS 変数ガイドを参照してください。"
  ], '.orders-grid {\n  --hgx-edit-background-color: #F0FDFA;\n  --hgx-focus-ring-color: #99F6E4;\n}', "property"]
];
