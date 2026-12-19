import type {ApiSection} from "./api-reference-content.js";

export const widgetApiSections: readonly ApiSection[] = [
  {
    id: "api-widgets", title: ["Widget API", "Widget API", "组件 API", "ウィジェット API"], kind: "function",
    summary: [
      "Widget methods control its lifecycle. Subscribe to Grid events with widget.grid.on(). The basic Widget has no Widget events. Subscribe to changes on its Store with store.on().",
      "Widget 메서드로 연결과 정리를 제어합니다. Grid 이벤트는 widget.grid.on()으로 구독합니다. 기본 Widget에는 자체 이벤트가 없으며 Store 변경은 store.on()으로 구독합니다.",
      "组件方法管理其生命周期。用 widget.grid.on() 订阅表格事件。基础组件没有专属事件，可用 store.on() 订阅 Store 变化。",
      "ウィジェットのメソッドでライフサイクルを管理します。グリッドイベントは widget.grid.on() で購読します。基本ウィジェットに固有のイベントはなく、Store の変更は store.on() で購読します。"
    ],
    docs: [["Widget guide", "Widget 안내", "组件指南", "ウィジェットガイド"], "docs/widgets.md"],
    entries: [
      ["new HGridXWidget", "constructor(columns: readonly HGridXColumn<T>[], store: HGridXStore<T>, options?: HGridXWidgetOptions<T>)", [
        "Combines a Grid with toolbar, summary and slots. The caller owns the supplied Store.",
        "Grid와 도구 모음·집계·슬롯을 조합합니다. 전달한 Store는 호출자가 소유합니다.",
        "组合表格、工具栏、汇总和插槽。传入的 Store 由调用方拥有。",
        "グリッドにツールバー・集計・スロットを組み合わせます。渡した Store は呼び出し側が所有します。"
      ], "const widget = new HGridXWidget(columns, store, {gridOptions: {language: \"$gridLanguage\"}});", "constructor"],
      ["new HGridXPagingWidget", "constructor(columns: readonly HGridXColumn<T>[], rows: readonly T[], options?: HGridXPagingWidgetOptions<T>)\nconstructor(columns: readonly HGridXColumn<T>[], options: HGridXRemotePagingWidgetOptions<T>)", [
        "Pages through a local array or calls the required remote loader. Owns its Store. The Widget is read-only and rejects columns with editType.",
        "로컬 배열을 나누어 표시하거나 필수 원격 loader를 호출합니다. 내부 Store를 소유하며 읽기 전용이므로 editType을 거부합니다.",
        "分页显示本地数组或调用必需的远程 loader。组件自有 Store。组件为只读，因此不接受设置了 editType 的列。",
        "ローカル配列をページ分けするか、必須のリモート loader を呼びます。Store は内部で所有し、読み取り専用なので editType は指定できません。"
      ], 'const local = new HGridXPagingWidget(columns, rows, {gridOptions: {language: "$gridLanguage"}, pageSize: 20});\nconst remote = new HGridXPagingWidget(columns, {gridOptions: {language: "$gridLanguage"}, loader: loadPage});', "constructor"],
      ["new HGridXInfiniteWidget", "constructor(columns: readonly HGridXColumn<T>[], options: HGridXInfiniteWidgetOptions<T, C>)", [
        "Appends batches from the required loader. Owns its Store. The Widget is read-only and rejects columns with editType.",
        "필수 loader에서 받은 묶음을 누적합니다. 내부 Store를 소유하며 읽기 전용이므로 editType을 거부합니다.",
        "从必需的 loader 追加批次。组件自有 Store。组件为只读，因此不接受设置了 editType 的列。",
        "必須の loader から取得した行を追加します。Store は内部で所有し、読み取り専用なので editType は指定できません。"
      ], 'const infinite = new HGridXInfiniteWidget(columns, {gridOptions: {language: "$gridLanguage"}, loader: loadBatch});', "constructor"],
      ["HGridXWidgetHandle<T>", "{readonly grid: HGridX<T>; mount(host: HTMLElement): void; setFilterOpen(open: boolean): void; redraw(): void; destroy(): void}", [
        "Shared interface implemented structurally by all three Widgets.",
        "세 Widget이 공통으로 제공하는 구조적 인터페이스입니다.",
        "三种组件共享的结构接口。",
        "3 種類のウィジェットに共通する構造的インターフェースです。"
      ], 'function attach<T extends object>(widget: HGridXWidgetHandle<T>, host: HTMLElement) {\n  widget.mount(host);\n}', "type"],
      ["grid", "readonly grid: HGridX<T>", [
        "Read-only reference to the inner Grid. Use the Widget itself to mount and destroy.",
        "내부 Grid의 읽기 전용 참조입니다. 연결과 정리는 Widget에서 호출합니다.",
        "内部表格的只读引用。请在组件自身上挂载和销毁。",
        "内部グリッドへの読み取り専用参照です。マウント・破棄はウィジェット側で呼びます。"
      ], 'widget.grid.on("cellClick", ({value}) => console.log(value));', "property"],
      ["mount", "mount(host: HTMLElement): void", ["Mount once in an HTMLElement with a measurable height.", "높이를 측정할 수 있는 HTMLElement에 한 번 연결합니다.", "在有可测高度的 HTMLElement 中挂载一次。", "高さを測定できる HTMLElement に一度だけ取り付けます。"], "widget.mount(host);"],
      ["setFilterOpen", "setFilterOpen(open: boolean): void", ["Shows or hides Header filter controls, even if the toolbar is hidden. A non-boolean throws TypeError.", "도구 모음을 숨겨도 Header 필터 컨트롤을 열고 닫을 수 있습니다. boolean 이외의 값은 TypeError입니다.", "即使工具栏隐藏也可开关表头筛选控件。非布尔值触发 TypeError。", "ツールバーが非表示でもヘッダーフィルターを開閉できます。真偽値以外は TypeError になります。"], "widget.setFilterOpen(true);"],
      ["redraw", "redraw(): void", ["Redraws the Grid and controls from current data. Infinite also checks whether more rows are needed.", "현재 데이터로 Grid와 컨트롤을 다시 그립니다. Infinite는 추가 행이 필요한지도 확인합니다.", "用当前数据重绘表格和控件。无限加载组件也检查是否需要更多行。", "現在のデータでグリッドと操作部を再描画します。無限読み込みは追加の行が必要かも確認します。"], "widget.redraw();"],
      ["destroy", "destroy(): void", ["Releases DOM, subscriptions and mounted slots. Paging and Infinite also dispose their Store and cancel pending loader requests.", "DOM·구독·연결한 슬롯을 정리합니다. Paging과 Infinite는 내부 Store와 진행 중인 요청도 정리합니다.", "释放 DOM、订阅与已挂载插槽。分页和无限加载组件还释放内部 Store 并取消待处理请求。", "DOM・購読・取り付けたスロットを解放します。ページングと無限読み込みは内部 Store を破棄し、実行中の要求を中止します。"], "widget.destroy();"]
    ]
  },
  {
    id: "api-widget-options", title: ["Widget options", "Widget 옵션", "组件选项", "ウィジェットのオプション"], kind: "property",
    summary: [
      "These options apply to all three Widgets. Put Grid options in gridOptions. Unknown or misplaced keys with defined values throw TypeError.",
      "세 Widget에 공통으로 적용합니다. Grid 옵션은 gridOptions에 넣습니다. 값이 undefined가 아닌 알 수 없는 키나 위치가 잘못된 키는 TypeError가 발생합니다.",
      "适用于三种组件。将表格选项放入 gridOptions。值不是 undefined 的未知键或放错层级的键会触发 TypeError。",
      "3 種類に共通です。グリッド設定は gridOptions に渡します。値が undefined 以外の未知または階層が違うキーは TypeError になります。"
    ],
    entries: [
      ["HGridXWidgetOptions<T>", "HGridXWidgetOptions<T extends object>", [
        "All shared fields are optional.",
        "공통 필드는 모두 선택입니다. W는 버튼 콜백이 받는 실제 Widget 타입입니다.",
        "所有公共字段均可选。W 是按钮回调接收的实际组件类型。",
        "共通フィールドはすべて任意です。W はボタンのコールバックに渡すウィジェットの型です。"
      ], 'const options: HGridXWidgetOptions<Order> = {slots: {topLeft: document.createElement("div")}};', "type"],
      ["gridOptions", "gridOptions?: HGridXOptions", ["Optional options for the inner Grid. Null, arrays and primitive values throw TypeError.", "내부 Grid의 선택 옵션입니다. null·배열·원시값은 TypeError가 발생합니다.", "内部表格的可选配置。null、数组和原始值会触发 TypeError。", "内部グリッドの任意設定です。null、配列、プリミティブは TypeError になります。"], 'const options = {gridOptions: {language: "$gridLanguage", headerHeight: 36}};'],
      ["toolbar", "toolbar?: boolean", ["Defaults to true. False omits the upper area, filter, CSV and top-left slot.", "기본값은 true입니다. false면 제목·버튼·필터·CSV·상단 슬롯을 포함한 상단 영역을 만들지 않습니다.", "默认为 true。false 时省略顶部区域及标题、按钮、筛选、CSV 和左上插槽。", "既定値は true です。false でタイトル、ボタン、フィルター、CSV、左上スロットのある上部を省きます。"], "const options = {toolbar: false};"],
      ["footer", "footer?: boolean", ["Defaults to true. False omits the lower area, summary calculation and bottom-right slot. Paging and loading controls stay available.", "기본값은 true입니다. false면 하단 영역과 집계 계산, 하단 슬롯을 생략합니다. 페이지 이동과 로딩 컨트롤은 사용할 수 있습니다.", "默认为 true。false 时省略底部区域、汇总计算和右下插槽。分页和加载控件仍可用。", "既定値は true です。false で下部、集計計算、右下スロットを省きます。ページ送りと読み込みの操作は使えます。"], "const options = {footer: false};"],
      ["filterButton", "filterButton?: boolean", ["Defaults to true. Controls the toolbar button; Header filters start closed.", "기본값은 true입니다. 도구 모음 버튼을 제어하며 처음에는 Header 필터가 닫혀 있습니다.", "默认为 true，控制工具栏的筛选按钮；表头筛选初始关闭。", "既定値は true です。ツールバーボタンを制御し、初期状態ではヘッダーフィルターは閉じています。"], "const options = {filterButton: false};"],
      ["csvButton", "csvButton?: boolean", ["Defaults to true. Shows the CSV download with a confirmation step.", "기본값은 true입니다. 확인 단계를 거쳐 CSV를 내려받는 버튼을 표시합니다.", "默认为 true，显示带确认步骤的 CSV 下载按钮。", "既定値は true です。確認付きの CSV ダウンロードボタンを表示します。"], "const options = {csvButton: false};"],
      ["csvFilename", "csvFilename?: string | (() => string)", ["The callback is evaluated on confirmed download. Blank or omitted uses hgridx.csv. Include any desired extension yourself.", "다운로드를 확정할 때 콜백을 실행합니다. 비었거나 생략하면 hgridx.csv를 사용합니다. 원하는 확장자는 직접 붙입니다.", "确认下载时执行回调。空值或省略时使用 hgridx.csv。扩展名需自己添加。", "ダウンロードの確定時にコールバックを実行します。空または省略時は hgridx.csv。拡張子は自分で付けます。"], 'const options = {csvFilename: () => "orders.csv"};'],
      ["summary", "summary?: false | readonly HGridXWidgetSummary[]", [
        "Defaults to all four items. Use false or [] to hide the summary. Invalid or duplicate items throw TypeError.",
        "기본값은 네 항목 전체입니다. false 또는 []로 숨깁니다. 잘못되거나 중복된 항목은 TypeError가 발생합니다.",
        "默认显示全部四项。用 false 或 [] 隐藏。无效或重复项目会触发 TypeError。",
        "既定値は 4 項目すべてです。false または [] で非表示にします。無効・重複項目は TypeError になります。"
      ], 'const options: HGridXWidgetOptions<Order> = {summary: ["total", "sum"]};'],
      ["HGridXWidgetSummary", '"total" | "count" | "sum" | "avg"', [
        "count counts selected cells, including blanks and text. SUM and AVG aggregate only finite numeric values in the selection.",
        "count는 빈 값과 문자를 포함한 선택 셀 수입니다. SUM과 AVG는 선택 셀의 유한한 숫자만 집계합니다.",
        "count 统计选中的单元格，包括空值和文本。SUM 和 AVG 仅处理选区中的有限数值。",
        "count は空値・文字列を含む選択セル数です。SUM と AVG は選択された有限数値だけを集計します。"
      ], 'const item: HGridXWidgetSummary = "count";', "type", {
        headings: [["Widget", "Widget", "组件", "ウィジェット"], ["Total rows (total)", "전체 행(total)", "总行数 (total)", "総行数 (total)"]],
        rows: [
          ["HGridXWidget", ["Current filtered Store row count", "필터가 반영된 Store 행 수", "筛选后的 Store 行数", "絞り込み後の Store 行数"]],
          ["HGridXPagingWidget (local)", ["All rows in the input array", "입력 배열의 모든 행", "输入数组的全部行", "入力配列の全行"]],
          ["HGridXPagingWidget (remote)", ["Loader total; — until first success", "loader의 total. 첫 성공 전에는 —", "loader 的 total，首次成功前为 —", "loader の total。初回成功までは —"]],
          ["HGridXInfiniteWidget", ["Loader total; — when unknown", "loader의 total. 알 수 없으면 —", "loader 的 total，未知时为 —", "loader の total。不明なら —"]]
        ]
      }],
      ["fractionDigits", "fractionDigits?: number", ["Default 2. Integers from 0 to 20; others throw RangeError. AVG is capped at two decimal places.", "기본 2. 0~20 정수만 허용하며 다른 값은 RangeError입니다. AVG는 최대 두 자리입니다.", "默认 2。仅允许 0 到 20 的整数，否则触发 RangeError。AVG 最多保留两位小数。", "既定値は 2。0〜20 の整数を受け取り、それ以外は RangeError になります。AVG は最大 2 桁です。"], "const options = {fractionDigits: 3};"],
      ["slots", "slots?: {topLeft?: HTMLElement; bottomRight?: HTMLElement}", ["Pass distinct, detached elements. They cannot contain the host. Hidden areas skip mounting their slots; destroy detaches mounted slots.", "서로 다른 분리된 요소를 전달합니다. host를 포함하면 안 됩니다. 숨긴 영역의 슬롯은 연결하지 않고 종료 시 연결된 슬롯을 분리합니다.", "请传入不同且尚未连接的元素，元素不能包含宿主。隐藏区域不挂载插槽，销毁时分离已挂载插槽。", "互いに異なる未接続の要素を渡し、要素にホストを含めないでください。非表示領域のスロットは接続せず、破棄時に接続済みのものを取り外します。"], 'const options = {slots: {topLeft: document.createElement("span")}};']
    ]
  },
  {
    id: "api-paging-widget", title: ["Paging Widget", "Paging Widget", "分页组件", "ページングウィジェット"], kind: "function",
    summary: ["Read-only page navigation. Sorting, filtering and CSV operate on the current page.", "읽기 전용 페이지 이동입니다. 정렬·필터·CSV는 현재 페이지에 적용합니다.", "只读分页导航。排序、筛选和 CSV 仅针对当前页。", "読み取り専用のページ送りです。並べ替え、絞り込み、CSV は現在のページに適用されます。"],
    docs: [["Paging guide", "Paging 안내", "分页指南", "ページングガイド"], "docs/widgets.md#조회-전용-로컬-페이징"],
    entries: [
      ["HGridXPagingWidgetOptions<T> / HGridXRemotePagingWidgetOptions<T>", "HGridXPagingWidgetOptions<T> extends HGridXWidgetOptions<T>\nHGridXRemotePagingWidgetOptions<T> extends HGridXPagingWidgetOptions<T>", ["Local adds page options. Remote adds a required loader.", "로컬 옵션에는 페이지 설정이 추가됩니다. 원격 모드는 loader가 필수입니다.", "本地模式增加分页设置，远程模式还要求 loader。", "ローカルではページ設定が加わり、リモートでは loader が必須です。"], "const options: HGridXRemotePagingWidgetOptions<Order> = {loader: loadPage};", "type"],
      ["page", "page?: number", ["Initial 1-based page, default 1. Must be a positive safe integer or throws RangeError. Local mode clamps to the available range; remote uses it for the first request.", "시작 페이지는 1부터이며 기본 1입니다. 양의 안전한 정수가 아니면 RangeError입니다. 로컬은 범위로 제한하고 원격은 첫 요청에 사용합니다.", "初始页从 1 开始，默认 1。非正安全整数会触发 RangeError。本地限制在有效范围，远程用于首次请求。", "初期ページは 1 始まりで既定値は 1。正の安全な整数以外は RangeError です。ローカルは範囲内に制限し、リモートでは初回要求に使います。"], 'const paging = new HGridXPagingWidget(columns, rows, {gridOptions: {language: "$gridLanguage"}, page: 2});', "property"],
      ["pageSize", "pageSize?: number", ["Default 50. Requires a positive safe integer; invalid values throw RangeError.", "기본 50입니다. 양의 안전한 정수가 아니면 RangeError입니다.", "默认 50。须为正安全整数，否则触发 RangeError。", "既定値は 50。正の安全な整数以外は RangeError です。"], "const options = {pageSize: 20};", "property"],
      ["pageSizeOptions", "pageSizeOptions?: readonly number[]", ["Default [20, 50, 100]. Entries must be positive safe integers. The current size is included in the control.", "기본 [20, 50, 100]입니다. 각 값은 양의 안전한 정수여야 하며 컨트롤에 현재 크기도 포함합니다.", "默认 [20, 50, 100]。各项须为正安全整数，控件也会列出当前大小。", "既定値は [20, 50, 100]。各値は正の安全な整数で、現在のサイズも選択肢に含まれます。"], "const options = {pageSizeOptions: [10, 20, 50]};", "property"],
      ["slots.pagination", "pagination?: HTMLElement", ["A detached element that replaces the built-in paging and page-size controls.", "부모가 없는 DOM 요소를 전달하면 기본 페이지 이동 및 페이지당 행 수 컨트롤을 대체합니다.", "传入没有父节点的元素，以替换内置的分页与每页行数控件。", "親のない要素を渡すと、標準のページ移動とページサイズのコントロールを置き換えます。"], "const options = {slots: {pagination: document.createElement('div')}};", "property"],
      ["loader", "loader: (request: HGridXPagingLoadRequest) => Promise<HGridXPagingLoadResult<T>>", ["Required for remote paging. The app handles requests, query criteria and cancellation.", "원격 Paging의 필수 옵션입니다. 앱이 요청·조회 조건·취소를 처리합니다.", "远程分页必需。应用负责请求、查询条件与取消。", "リモート時に必須です。要求・検索条件・中止はアプリが扱います。"], 'const remote = new HGridXPagingWidget(columns, {gridOptions: {language: "$gridLanguage"}, loader: loadPage});', "property"],
      ["setPage / setPageSize", "setPage(page: number): void\nsetPageSize(size: number): void", ["setPage requires a safe integer and clamps it to the page range. setPageSize requires a positive safe integer and starts at page 1. Invalid inputs throw RangeError. Remote requests are scheduled without waiting.", "setPage는 안전한 정수를 페이지 범위 안으로 보정합니다. setPageSize는 양의 안전한 정수를 받고 1페이지로 이동합니다. 잘못된 인수는 RangeError가 발생합니다. 원격 요청은 완료를 기다리지 않습니다.", "setPage 接收安全整数并限制在页码范围内。setPageSize 接收正安全整数并跳回第 1 页。无效输入触发 RangeError，远程请求异步安排。", "setPage は安全な整数をページ範囲内に収めます。setPageSize は正の安全な整数を受け取り 1 ページ目に移動します。無効な値は RangeError となり、リモート要求の完了は待ちません。"], "paging.setPageSize(20);\npaging.setPage(2);"],
      ["setData", "setData(rows: readonly T[]): void", ["Replaces the local input rows and resets to page 1. Remote paging throws TypeError.", "로컬 입력 행을 교체하고 1페이지로 돌아갑니다. 원격에서는 TypeError가 발생합니다.", "替换本地输入行并回到第 1 页。远程模式触发 TypeError。", "ローカルの入力行を置き換え、1 ページ目に戻ります。リモートでは TypeError になります。"], "paging.setData(updatedRows);"],
      ["getState", "getState(): Readonly<HGridXPagingState>", ["Reads the last applied page and current request state. Remote starts with page 1 and total null.", "마지막으로 반영한 페이지와 현재 요청 상태를 조회합니다. 원격은 page 1과 total null로 시작합니다.", "读取最后应用的页面与请求状态。远程初始 page 为 1，total 为 null。", "最後に反映したページと要求状態を読みます。リモートの初期 page は 1、total は null です。"], "const {page, total, loading} = paging.getState();"],
      ["reload / retry", "reload(): Promise<void>\nretry(): Promise<void>", ["Remote only: reload requests the current page; retry uses the failed target or waits for a pending request. Local, unmounted or destroyed instances complete immediately.", "원격에서 reload는 현재 페이지를 다시 요청하고 retry는 실패한 대상을 재시도하거나 진행 중 요청을 기다립니다. 로컬·mount 전·종료 뒤에는 즉시 완료합니다.", "仅远程模式：reload 重取当前页，retry 重试失败目标或等待当前请求。本地、未挂载或已销毁时立即完成。", "リモートのみ。reload は現在のページを再取得し、retry は失敗した要求を再試行するか実行中の要求を待ちます。ローカル・マウント前・破棄後はすぐに完了します。"], "await paging.reload();\nif (paging.getState().error) await paging.retry();"],
      ["reset", "reset(): Promise<void>", ["Returns to page 1 at the current size. Remote cancels the pending request and keeps the last applied data until success.", "현재 크기로 1페이지에 돌아갑니다. 원격은 진행 요청을 취소하고 성공 전까지 이전에 반영된 데이터를 유지합니다.", "按当前页大小回到第 1 页。远程模式取消待处理请求，成功前保留已应用的数据。", "現在のサイズのまま 1 ページ目へ戻ります。リモートでは実行中の要求を中止し、成功まで適用済みデータを保持します。"], "await paging.reset();"],
      ["on / off", "on<K extends keyof HGridXPagingWidgetEventMap<T>>(name: K, listener: HGridXPagingWidgetEventListener<K, T>): () => void\noff<K extends keyof HGridXPagingWidgetEventMap<T>>(name: K, listener: HGridXPagingWidgetEventListener<K, T>): void", ["Registers or removes Paging listeners. Register before mount to observe the first page.", "Paging 이벤트를 등록하거나 제거합니다. 첫 페이지 이벤트를 받으려면 mount 전에 등록합니다.", "注册或移除分页监听。挂载前注册可接收第一页事件。", "ページイベントの購読を登録・解除します。最初のページイベントにはマウント前に登録します。"], 'const stop = paging.on("pageChange", console.log);\nstop();'],
      ["HGridXPagingState", "{readonly page: number; readonly pageSize: number; readonly total: number | null; readonly loading: boolean; readonly error: unknown}", ["Applied page, size and total with latest loading and error status. A successful or initial state has error null.", "반영된 페이지·크기·전체 행 수와 로딩·오류 상태입니다. 처음이나 성공 상태에서 error는 null입니다.", "已应用的页码、大小、总数以及加载和错误状态。初始或成功时 error 为 null。", "適用したページ・サイズ・総数と読み込み・エラーの状態です。初期状態や成功時の error は null です。"], "const state: HGridXPagingState = paging.getState();", "type"],
      ["HGridXPagingLoadRequest", "{page: number; pageSize: number; signal: AbortSignal}", ["One-based page, requested size and a signal for replacement or destruction.", "1부터 시작하는 페이지, 요청 크기, 교체나 종료를 알리는 신호입니다.", "从 1 开始的页码、请求大小和替换或销毁时的取消信号。", "1 始まりのページ、要求する件数、置換または破棄を伝えるシグナルです。"], "const {page, pageSize, signal} = request;", "type"],
      ["HGridXPagingLoadResult<T>", "{rows: readonly T[]; total: number}", ["Return all rows for the requested page and the exact nonnegative safe-integer total. Return [] for a page outside the range.", "요청 페이지의 전체 행과 정확한 총 행 수를 반환합니다. total은 0 이상의 안전한 정수이며 범위 밖 페이지는 []입니다.", "返回请求页的完整行和精确的非负安全整数总数。超出范围时返回空数组。", "要求ページの全行と 0 以上の正確な安全整数の総数を返します。範囲外のページには空配列を返します。"], "const result: HGridXPagingLoadResult<Order> = {rows: currentPage, total: matchedCount};", "type"],
      ["HGridXPagingWidgetEventMap<T> / HGridXPagingWidgetEventListener<K, T>", "{pageChange: Readonly<{type: 'pageChange'; widget: HGridXPagingWidget<T>; page: number; pageSize: number; total: number | null}>; loadError: Readonly<{type: 'loadError'; widget: HGridXPagingWidget<T>; error: unknown; page: number; pageSize: number}>}\n(event: HGridXPagingWidgetEventMap<T>[K]) => void", ["Event payloads and the listener signature for Paging.", "Paging 이벤트별 전달값과 리스너 형식입니다.", "分页事件载荷与监听函数签名。", "ページングのイベントとリスナーの型です。"], 'const onPage: HGridXPagingWidgetEventListener<"pageChange", Order> = ({page}) => console.log(page);', "type"],
      ["pageChange", 'HGridXPagingWidgetEventMap<T>["pageChange"]', ["Fires after an applied page, including the first local mount. total is the row count across pages.", "페이지 반영 뒤 발생합니다. 로컬의 첫 mount도 포함합니다. total은 모든 페이지의 행 수입니다.", "页面应用后触发，包括本地首次挂载。total 为所有页的行数。", "ページ適用後に発火し、ローカルの初回マウントも含みます。total は全ページの行数です。"], 'paging.on("pageChange", ({page, total}) => console.log(page, total));', "event"],
      ["loadError", 'HGridXPagingWidgetEventMap<T>["loadError"]', ["Remote failure event with the error and requested page and size. The last applied page stays visible.", "원격 실패 시 오류와 요청 페이지·크기를 전달합니다. 마지막 성공 페이지는 유지합니다.", "远程失败时提供错误与请求的页码和大小，继续显示最后成功的页面。", "リモート失敗時にエラーと要求ページ・サイズを通知します。最後に成功したページは維持されます。"], 'paging.on("loadError", ({error, page}) => console.error(page, error));', "event"]
    ]
  },
  {
    id: "api-infinite-widget", title: ["Infinite Widget", "Infinite Widget", "无限加载组件", "無限読み込みウィジェット"], kind: "function",
    summary: ["Read-only append loading. The app controls cursor semantics and data requests.", "읽기 전용 누적 로딩입니다. 커서의 의미와 데이터 요청은 앱이 관리합니다.", "只读追加加载。由应用管理游标语义和数据请求。", "読み取り専用の追加読み込みです。カーソルとデータ要求はアプリが管理します。"],
    docs: [["Infinite guide", "Infinite 안내", "无限加载指南", "無限読み込みガイド"], "docs/infinite-widget.md"],
    entries: [
      ["HGridXInfiniteWidgetOptions<T, C>", "HGridXInfiniteWidgetOptions<T, C = unknown> extends HGridXWidgetOptions<T>", ["Shared Widget options plus required loader and optional cursor, batch size and threshold.", "공통 Widget 옵션에 필수 loader와 선택 커서·묶음 크기·임곗값이 추가됩니다.", "在公共组件选项上添加必需的 loader 与可选游标、批次大小及阈值。", "共通設定に必須の loader と任意のカーソル、件数、しきい値が加わります。"], "const options: HGridXInfiniteWidgetOptions<Order, string> = {loader: loadBatch};", "type"],
      ["loader", "loader: (request: HGridXInfiniteLoadRequest<C>) => Promise<HGridXInfiniteLoadResult<T, C>>", ["Required. Receives the cursor, limit and abort signal for the next batch.", "필수입니다. 다음 묶음의 커서·limit·중단 신호를 받습니다.", "必需。接收下一批的游标、上限和取消信号。", "必須です。次のカーソル、上限、シグナルを受け取ります。"], 'const infinite = new HGridXInfiniteWidget(columns, {gridOptions: {language: "$gridLanguage"}, loader: loadBatch});', "property"],
      ["initialCursor", "initialCursor?: C", ["First cursor, also used after reset. Defaults to undefined.", "초기 커서이며 reset 후에도 사용합니다. 기본값은 undefined입니다.", "初始游标，重置后再次使用，默认 undefined。", "最初と reset 後のカーソルです。既定値は undefined です。"], 'const options = {initialCursor: "start"};', "property"],
      ["limit", "limit?: number", ["Default 50. Positive safe integer; invalid values throw RangeError.", "기본 50입니다. 양의 안전한 정수가 아니면 RangeError입니다.", "默认 50。须为正安全整数，否则触发 RangeError。", "既定値は 50。正の安全な整数以外は RangeError です。"], "const options = {limit: 100};", "property"],
      ["threshold", "threshold?: number", ["Default 5. Remaining display rows that trigger loading. A nonnegative safe integer; invalid values throw RangeError.", "기본 5입니다. 이 수만큼 표시 행이 남으면 로딩합니다. 0 이상의 안전한 정수가 아니면 RangeError입니다.", "默认 5。剩余显示行达到该值时触发加载。须为非负安全整数，否则触发 RangeError。", "既定値は 5。残り表示行数がこの値になると読み込みます。0 以上の安全な整数以外は RangeError です。"], "const options = {threshold: 10};", "property"],
      ["getState", "getState(): Readonly<HGridXInfiniteState>", ["Reads a frozen snapshot of loading, append progress, completion and pause state.", "로딩·누적·완료·일시 정지 상태의 동결 복사본입니다.", "返回加载、追加进度、完成和暂停状态的冻结快照。", "読み込み、追加件数、完了、一時停止の凍結スナップショットを読みます。"], "const {loaded, done} = infinite.getState();"],
      ["loadMore / retry", "loadMore(): Promise<void>\nretry(): Promise<void>", [
        "Requests the next batch. retry is an alias that can resume loading from the current cursor after a failure. Concurrent calls share the pending request.",
        "다음 행 묶음을 요청합니다. retry는 같은 함수의 별칭으로, 실패 후 현재 커서에서 다시 불러올 때 사용할 수 있습니다. 동시에 호출하면 진행 중인 요청을 공유합니다.",
        "请求下一批行。retry 是同一操作的别名，可在失败后从当前游标恢复加载。并发调用共享进行中的请求。",
        "次の行をまとめて要求します。retry は同じ操作の別名で、失敗後に現在のカーソルから読み込みを再開できます。同時呼び出しは処理中の要求を共有します。"
      ], "await infinite.loadMore();\nif (infinite.getState().error) await infinite.retry();"],
      ["reset", "reset(): void", ["Cancels the request and resets cursor, loaded rows and view state. Starts a new automatic loading cycle when mounted.", "요청을 취소하고 커서·누적 행·뷰 상태를 초기화합니다. mount 상태이면 자동 로딩 주기를 새로 시작합니다.", "取消请求并重置游标、已加载行和视图。挂载状态下开启新的自动加载周期。", "要求を中止し、カーソル、追加済みの行、表示状態を初期化します。マウント済みなら自動読み込みを開始し直します。"], "infinite.reset();"],
      ["on / off", "on<K extends keyof HGridXInfiniteWidgetEventMap<T, C>>(name: K, listener: HGridXInfiniteWidgetEventListener<K, T, C>): () => void\noff<K extends keyof HGridXInfiniteWidgetEventMap<T, C>>(name: K, listener: HGridXInfiniteWidgetEventListener<K, T, C>): void", ["Registers or removes Infinite listeners. Use the unsubscribe function to remove a registration.", "Infinite 이벤트를 등록하거나 제거합니다. 반환된 해제 함수로 등록을 제거할 수 있습니다.", "注册或移除无限加载事件。可调用返回的函数解除一项注册。", "無限読み込みのリスナーを登録・解除します。返された解除関数で登録を外せます。"], 'const stop = infinite.on("load", console.log);\nstop();'],
      ["HGridXInfiniteState", "{readonly loading: boolean; readonly done: boolean; readonly loaded: number; readonly total: number | null; readonly error: unknown; readonly paused: boolean}", ["Loaded is the appended source row count. An unknown total is null. Paused indicates that automatic loading is stopped.", "loaded는 누적한 원본 행 수이고 전체를 모르면 total은 null입니다. paused는 자동 로딩이 멈춘 상태입니다.", "loaded 为追加的源行数，未知总数为 null。paused 表示自动加载暂停。", "loaded は追加した元行の数です。総数不明なら total は null、paused は自動読み込みの停止を示します。"], "const state: HGridXInfiniteState = infinite.getState();", "type"],
      ["HGridXInfiniteLoadRequest<C>", "{cursor: C | undefined; limit: number; signal: AbortSignal}", ["Initial or next cursor, requested batch size, and signal aborted by reset or destroy.", "초기 또는 다음 커서, 요청 묶음 크기, reset 또는 destroy가 취소하는 신호입니다.", "初始或下一游标、请求批次大小以及重置或销毁时的取消信号。", "初期または次のカーソル、要求件数、reset や destroy で中止するシグナルです。"], "const {cursor, limit, signal} = request;", "type"],
      ["HGridXInfiniteLoadResult<T, C>", "{rows: readonly T[]; nextCursor?: C; done: boolean; total?: number}", ["Rows to append, next cursor and completion. An optional total must be a safe integer at least as large as the loaded count.", "추가 행·다음 커서·완료 여부를 반환합니다. 선택 total은 누적 행 수 이상의 안전한 정수여야 합니다.", "返回追加行、下一游标和结束标志。可选 total 须为不小于已加载行数的安全整数。", "追加行、次のカーソル、完了状態を返します。任意の total は追加済み件数以上の安全な整数です。"], "const result: HGridXInfiniteLoadResult<Order, string> = {rows: batch, nextCursor, done};", "type"],
      ["HGridXInfiniteWidgetEventMap<T, C> / HGridXInfiniteWidgetEventListener<K, T, C>", "{load: Readonly<{type: 'load'; widget: HGridXInfiniteWidget<T, C>; addedCount: number; loaded: number; total: number | null; done: boolean}>; loadError: Readonly<{type: 'loadError'; widget: HGridXInfiniteWidget<T, C>; error: unknown}>}\n(event: HGridXInfiniteWidgetEventMap<T, C>[K]) => void", ["Event payloads and listener signature for Infinite.", "Infinite 이벤트별 전달값과 리스너 형식입니다.", "无限加载事件载荷与监听函数签名。", "無限読み込みのイベントとリスナーの型です。"], 'const onLoad: HGridXInfiniteWidgetEventListener<"load", Order> = ({loaded}) => console.log(loaded);', "type"],
      ["load", 'HGridXInfiniteWidgetEventMap<T, C>["load"]', ["Fires after append state is committed. addedCount is the batch size and loaded is the cumulative count.", "추가 상태가 반영된 뒤 발생합니다. addedCount는 묶음의 행 수, loaded는 누적 행 수입니다.", "追加状态提交后触发。addedCount 为本批行数，loaded 为累计行数。", "追加状態の確定後に発火します。addedCount は今回、loaded は累計の件数です。"], 'infinite.on("load", ({addedCount, loaded}) => console.log(addedCount, loaded));', "event"],
      ["loadError", 'HGridXInfiniteWidgetEventMap<T, C>["loadError"]', ["Fires after a loading failure is recorded. Automatic loading pauses until explicit action.", "로딩 실패를 기록한 뒤 발생합니다. 명시적으로 재개하기 전까지 자동 로딩이 멈춥니다.", "在记录加载失败后触发。自动加载暂停，直到用户显式操作。", "失敗の記録後に発火します。明示的に操作するまで自動読み込みは停止します。"], 'infinite.on("loadError", ({error}) => console.error(error));', "event"]
    ]
  }
];
