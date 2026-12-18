import {HGridXStore, HGridXWidget, type HGridXCellStyleParams, type HGridXColumn} from "../src/index.js";
import {describeGuide, gridGuide, positionGuide} from "./grid-guide.js";
import {csvFilenames} from "./demo-copy.js";
import {editingScenes, previewEditor, verifiedLabel} from "./home-preview-editing.js";
import {gridCodes, languages, type Copy} from "./i18n.js";
import {columns, keepOrderColumnLabels, orderRows, productColorByQuantity, type Order} from "./orders.js";
import {element, type Site} from "./ui.js";

const firstEdit = 14;
const selection = firstEdit + editingScenes.length;
const stage = {empty: 0, load: 1, colors: 2, font: 3, toast: 4, fixed: 5, move: 6, resize: 7, number: 8, combo: 9, badge: 10, conditionalColor: 11, filter: 12, sort: 13,
  selection, summary: selection + 1, csv: selection + 2, end: selection + 3};
const isEditDemo = (index: number): boolean => index >= firstEdit && index < stage.selection;
const isColumnDemo = (index: number): boolean => index === stage.move || index === stage.resize;
const isCellDemo = (index: number): boolean => index === stage.number || index === stage.combo || index === stage.badge || index === stage.conditionalColor;
const isThemeDemo = (index: number): boolean => index === stage.colors || index === stage.font;
const themePresets = ["blue", "slate", "violet"] as const;
const customPrimary = "#A65312";
const productBackgroundByQuantity = (params: HGridXCellStyleParams<Order>): string | undefined =>
  productColorByQuantity(params) ? "#fee4e2" : undefined;
const demoFonts = ["Arial, system-ui, sans-serif", "Georgia, serif", "Consolas, monospace"] as const;
const phaseCount = (index: number): number => index === stage.filter || index === stage.fixed ? 6 : index === stage.selection ? 5 : index === stage.sort ? 4 :
  index === stage.colors ? themePresets.length + 1 : index === stage.font ? demoFonts.length :
  isEditDemo(index) || index === stage.summary || index === stage.toast ? 3 :
  isColumnDemo(index) || isCellDemo(index) || index === stage.load ? 2 : 1;
const hasMoved = (index: number, phase: number): boolean => index > stage.move || (index === stage.move && phase === 1);
const hasNumberFormat = (index: number, phase: number): boolean => index > stage.number || (index === stage.number && phase === 1);
const groups: {title: Copy; first: number}[] = [
  {title: ["Load data","데이터 불러오기","加载数据","データを読み込む"], first: stage.empty},
  {title: ["Customize the look","테마 꾸미기","自定义外观","外観をカスタマイズ"], first: stage.colors},
  {title: ["Work with columns","열 다루기","管理列","列を操作する"], first: stage.fixed},
  {title: ["Format cells","셀 표시 방식","单元格显示","セルの表示形式"], first: stage.number},
  {title: ["Explore data","데이터 탐색","探索数据","データを探索"], first: stage.filter},
  {title: ["Edit data","데이터 편집","编辑数据","データ編集"], first: firstEdit},
  {title: ["Use the data","데이터 활용하기","使用数据","データを活用する"], first: stage.selection},
];

const steps: {title: Copy; detail: Copy}[] = [
  {title: ["Empty grid","빈 그리드","空表格","空のグリッド"],
    detail: ["Start with column definitions and an [empty Store].","열만 설정하고 [빈 Store]로 시작합니다.","先设置列，从[空 Store]开始。","列を定義し、［空の Store］から始めます。"]},
  {title: ["Load orders","데이터 로드","加载数据","データを読み込む"],
    detail: ["Load [10,000 sample orders] into the grid.","그리드에 [샘플 주문 10,000건]을 불러옵니다.","将[10,000 笔示例订单]加载到表格中。","グリッドに［10,000 件のサンプル注文］を読み込みます。"]},
  {title: ["Color theme","색상 테마","配色主题","カラーテーマ"],
    detail: ["Change the grid’s [color palette].","그리드의 [색상 테마]를 바꿉니다.","更改表格的[配色]。","グリッドの［配色］を変えます。"]},
  {title: ["Fonts","글꼴 변경","更改字体","フォントの変更"],
    detail: ["Customize the grid’s [font and weight].","그리드의 [글꼴과 굵기]를 조정합니다.","调整表格的[字体和字重]。","グリッドの［フォントと太さ］を調整します。"]},
  {title: ["Notification messages","알림 메시지","通知消息","通知メッセージ"],
    detail: ["Show feedback in a [toast notification].","작업 결과를 [토스트 알림]으로 표시합니다.","使用[浮动通知]显示操作结果。","操作結果を［トースト通知］で表示します。"]},
  {title: ["Pin columns","열 고정","固定列","列の固定"],
    detail: ["Pin [Order no.] and [Ordered at] so both stay visible when scrolling right.","[주문번호]와 [주문일시] 열을 왼쪽에 고정하면 오른쪽으로 스크롤해도 두 열이 계속 보입니다.","将[订单号]和[下单时间]固定在左侧，向右滚动时仍能看到两列。","右にスクロールしても［注文番号］と［注文日時］が左側に表示されるように固定します。"]},
  {title: ["Move a column","열 이동","移动列","列を移動"],
    detail: ["Move Delivery status next to Order no.","배송 상태를 주문번호 옆으로 옮깁니다.","将配送状态移到订单号旁边。","配送状況を注文番号の隣に移動します。"]},
  {title: ["Resize a column","너비 조절","调整列宽","列幅を調整"],
    detail: ["Widen the Product column to see more of each name.","상품명 열을 넓혀 이름을 더 길게 표시합니다.","拉宽商品列，显示更多商品名称。","商品名の列幅を広げて、名前をより長く表示します。"]},
  {title: ["Number formatting","숫자 포맷","数字格式","数値の書式"],
    detail: ["Format [Amount paid] with commas.","[실결제금액]에 천 단위 콤마를 표시합니다.","在[实付金额]中显示千位分隔符。","［支払額］に桁区切りを付けます。"]},
  {title: ["Code and label mapping","코드·라벨 매핑","代码与标签映射","コードとラベルの対応"],
    detail: ["Show [labels] for order channel codes.","주문 채널 코드를 [표시 라벨]로 보여줍니다.","将订单渠道代码显示为[标签]。","注文チャネルのコードを［ラベル］で表示します。"]},
  {title: ["Customize cell appearance","셀 디자인 꾸미기","自定义单元格样式","セルの見た目をカスタマイズ"],
    detail: ["Render [Delivery status] as color-coded badges.","[배송 상태]를 색상이 있는 배지로 표시합니다.","将[配送状态]显示为彩色徽标。","［配送状況］を色付きのバッジで表示します。"]},
  {title: ["Conditional colors","조건부 색상","条件颜色","条件付きの色"],
    detail: ["Set text and background colors based on [values in the same row].","[같은 행의 값]에 따라 셀의 글자색과 배경색을 바꿉니다.","根据[同一行中的值]改变单元格文字和背景颜色。","［同じ行の値］に応じてセルの文字色と背景色を変えます。"]},
  {title: ["Apply a filter","필터 적용","应用筛选","フィルターを適用"],
    detail: ["Keep only orders in transit. Total rows updates to match.","배송 중인 주문만 남기면 하단의 ‘전체 행’ 건수가 바뀝니다.","只保留运输中的订单，底部总行数随之更新。","配送中の注文だけに絞ると、下部の総行数が更新されます。"]},
  {title: ["Sort descending","내림차순 정렬","降序排序","降順で並べ替え"],
    detail: ["Sort the orders in transit by order date, newest first.","배송 중인 주문을 주문일시 기준으로 최신순 정렬합니다.","将配送中的订单按下单时间从新到旧排列。","配送中の注文を、注文日時の新しい順に並べ替えます。"]},
  ...editingScenes.map(({title, summary}) => ({title, detail: summary})),
  {title: ["Select cells","셀 범위 선택","选择单元格","セル範囲を選択"],
    detail: ["Select cells from [Ordered at] through [Region].","[주문일시]부터 [배송 지역]까지 셀을 선택합니다.","选择从[下单时间]到[配送地区]的单元格。","［注文日時］から［配送地域］までのセルを選択します。"]},
  {title: ["Selection totals","선택 영역 집계","选区汇总","選択範囲の集計"],
    detail: ["See the [sum] of the selected amounts.","선택한 실결제금액의 [합계]를 확인합니다.","查看所选金额的[合计]。","選択した支払額の［合計］を確認します。"]},
  {title: ["Export CSV","CSV 내보내기","导出 CSV","CSV を出力"],
    detail: ["Use [Export CSV] to save the filtered orders as orders.csv.","[CSV 생성] 버튼으로 필터를 적용한 주문 목록을 orders.csv로 저장할 수 있습니다.","通过 [导出 CSV] 将筛选后的订单保存为 orders.csv。","［CSV 出力］で絞り込んだ注文を orders.csv として保存できます。"]},
];
const scrollSteps = steps.flatMap((_, index) =>
  Array.from({length: phaseCount(index)}, (_, phase) => ({index, phase})));
scrollSteps.push({index: stage.end, phase: 0});
const loadDetails: Copy[] = [
  ["Loaded [10,000 orders]. Check Total rows below.","[10,000건]이 들어왔습니다. 하단의 ‘전체 행’ 건수를 확인하세요.","已加载 [10,000 条订单]。请查看下方总行数。","［10,000 件］を読み込みました。下の総行数を確認してください。"],
  ["Scroll to the [last row].","[마지막 행]까지 스크롤합니다.","滚动到[最后一行]。","［最終行］までスクロールします。"]
];
const endingTitle: Copy = ["Preview complete","미리보기 완료","预览完成","プレビュー完了"];
const endingDetail: Copy = [
  "Try the features you’ve just seen in the [interactive demo].",
  "지금까지 본 기능을 [데모 그리드]에서 직접 사용해 보세요.",
  "在[互动演示]中亲自试用刚才看到的功能。",
  "ご覧いただいた機能を［デモグリッド］で実際に試してみましょう。"
];
const openOptions: Copy = ["Select [Open filters] in the grid toolbar.","그리드 오른쪽 위의 [필터 열기]를 누릅니다.","选择工具栏中的[打开筛选]。","ツールバーの［フィルターを開く］を選びます。"];
const phaseDetails: Partial<Record<number, Copy[]>> = {
  [stage.fixed]: [
    openOptions,
    ["Open the [Ordered at] column menu.","[주문일시] 열의 옵션 메뉴를 엽니다.","打开[下单时间]列的选项菜单。","［注文日時］列のオプションメニューを開きます。"],
    ["Choose [Pin column] to keep both columns on the left.","[열 고정]을 선택해 주문번호와 주문일시를 왼쪽에 고정합니다.","选择[固定列]，将订单号和下单时间固定在左侧。","［列を固定］を選び、注文番号と注文日時を左側に固定します。"],
    ["[Scroll right] while Order no. and Ordered at stay visible.","[오른쪽으로 스크롤]해도 주문번호와 주문일시가 왼쪽에 남습니다.","[向右滚动]时，订单号和下单时间仍显示在左侧。","［右へスクロール］しても注文番号と注文日時は左側に残ります。"],
    ["Reopen the Ordered at menu and choose [Unpin column].","주문일시 옵션을 다시 열고 [열 고정 해제]를 선택합니다.","再次打开下单时间菜单，选择[取消固定]。","注文日時のメニューを開き直し、［列の固定を解除］を選びます。"],
    ["[Ordered at scrolls again] while Order no. stays pinned.","주문번호는 고정된 채로 남고, [주문일시]는 다시 가로 스크롤을 따라 움직입니다.","订单号仍然固定，[下单时间]恢复横向滚动。","注文番号は固定されたまま、［注文日時］は横スクロールに合わせて移動します。"]
  ],
  [stage.summary]: [
    ["Start with [Amount paid] before selecting cells.","[실결제금액] 열에서 시작합니다.","从[实付金额]列开始。","［支払額］の列を確認します。"],
    ["Select two amounts and read the [sum] below.","금액 두 개를 선택하고 하단 [합계]를 확인합니다.","选择两个金额并查看底部[合计]。","金額を2件選び、下部の［合計］を確認します。"],
    ["Expand the selection to four amounts. The [sum updates].","선택을 네 개로 넓히면 [합계도 바뀝니다].","将选区扩大到四个金额，[合计随之更新]。","選択を4件に広げると［合計が更新されます］。"]
  ],
  [stage.move]: [
    ["Grab the [Delivery status] header.","[배송 상태] 열 헤더를 잡습니다.","拖住[配送状态]列标题。","［配送状況］の列ヘッダーをつかみます。"],
    ["Drag [Delivery status] next to [Order no.].","[배송 상태]를 [주문번호] 옆으로 끌어 옮깁니다.","将[配送状态]拖到[订单号]旁边。","［配送状況］を［注文番号］の隣にドラッグします。"]
  ],
  [stage.resize]: [
    ["Grab the [right edge] of the Product header.","상품명 헤더의 [오른쪽 경계]를 잡습니다.","拖住商品列标题的[右边缘]。","商品名ヘッダーの［右端］をつかみます。"],
    ["Drag to the right to [widen Product].","오른쪽으로 드래그해 [상품명 열을 넓힙니다].","向右拖动，[加宽商品列]。","右にドラッグして［商品名の列幅を広げます］。"]
  ],
  [stage.number]: [
    ["See the original number in [Amount paid].","[실결제금액]에 원래 숫자가 표시됩니다.","查看[实付金额]中的原始数字。","［支払額］に元の数値が表示されます。"],
    ["Add [thousands separators] and align the amounts to the right.","[천 단위 콤마]를 붙이고 금액을 오른쪽에 맞춥니다.","添加[千位分隔符]，并将金额右对齐。","［桁区切り］を付け、金額を右揃えにします。"]
  ],
  [stage.combo]: [
    ["See the raw code [online] in Order channel.","주문 채널에 저장된 코드 [online]을 확인합니다.","查看下单渠道中保存的代码 [online]。","注文チャネルに保存されたコード［online］を確認します。"],
    ["With [comboOptions], the cell shows Online and the stored code stays online.","[comboOptions]를 적용하면 셀에는 ‘온라인’이 표시되고, 데이터에는 online 코드가 유지됩니다.","应用 [comboOptions] 后，单元格显示“线上”，数据仍保留 online 代码。","［comboOptions］を使うとセルに「オンライン」が表示され、データには online コードが残ります。"]
  ],
  [stage.badge]: [
    ["See each [Delivery status] as plain text.","[배송 상태]를 일반 텍스트로 확인합니다.","以纯文本查看[配送状态]。","［配送状況］をテキストで表示します。"],
    ["[Style cells your way], like showing delivery status as a badge.","배송 상태를 배지로 바꾸는 것처럼 [셀을 자유롭게 꾸밀 수 있습니다].","[自由设计单元格]，例如将配送状态显示为徽标。","配送状況をバッジにするなど、［セルを自由にデザインできます］。"]
  ],
  [stage.conditionalColor]: [
    ["Compare the [Product] and Quantity columns before applying the color rule.","색상을 바꾸기 전 [상품명]과 수량을 확인합니다.","应用颜色规则前，查看[商品名称]和数量。","色の条件を適用する前に、［商品名］と数量を確認します。"],
    ["When [Quantity is 4 or more], the Product cell uses red text on a light red background.","같은 행의 [수량이 4개 이상]이면 상품명 셀을 빨간 글자와 연한 붉은 배경으로 표시합니다.","当同一行的[数量达到 4 件]时，商品名称单元格显示红字和浅红色背景。","同じ行の［数量が4個以上］なら、商品名セルを赤い文字と淡い赤の背景で表示します。"]
  ],
  [stage.filter]: [
    openOptions,
    ["Open the [Delivery status] column menu.","[배송 상태] 열 메뉴를 엽니다.","打开[配送状态]列菜单。","［配送状況］の列メニューを開きます。"],
    ["Choose [Filter] to see the status values.","[필터]를 눌러 배송 상태 목록을 엽니다.","选择[筛选]，查看配送状态。","［フィルター］で配送状況の一覧を開きます。"],
    ["Keep only [In transit] checked.","[배송 중]만 체크합니다.","仅勾选[运输中]。","［配送中］だけにチェックを入れます。"],
    ["Select [Apply] to filter the orders.","[적용]을 눌러 주문 목록을 좁힙니다.","选择[应用]，筛选订单。","［適用］を選んで注文を絞り込みます。"],
    ["[Total rows drops to 5,000] orders in transit.","배송 중인 주문만 남아 [전체 행이 5,000건]으로 바뀝니다.","只显示[5,000 笔]运输中的订单。","配送中の注文だけが残り、［総行数が 5,000 件］になります。"]
  ],
  [stage.sort]: [
    openOptions,
    ["Open the [Ordered at] column menu.","[주문일시] 열 메뉴를 엽니다.","打开[下单时间]列菜单。","［注文日時］の列メニューを開きます。"],
    ["Choose [Descending] in the sort menu.","정렬 메뉴에서 [내림차순]을 선택합니다.","在排序菜单中选择[降序]。","並べ替えメニューで［降順］を選びます。"],
    ["The [newest orders] appear first.","[최신 주문]이 맨 위에 표시됩니다.","[最新订单]显示在最上方。","［最新の注文］が一番上に表示されます。"]
  ],
  [stage.colors]: [
    ["The grid uses a [blue] theme (built-in color).","[파란색]을 적용한 그리드 테마입니다. (기본 제공 색상)","表格采用[蓝色]主题（内置颜色）。","グリッドに［青］のテーマを適用しています（標準カラー）。"],
    ["The grid uses a [slate] theme (built-in color).","[슬레이트 색상]을 적용한 그리드 테마입니다. (기본 제공 색상)","表格采用[石板灰]主题（内置颜色）。","グリッドに［スレート］のテーマを適用しています（標準カラー）。"],
    ["The grid uses a [violet] theme (built-in color).","[보라색]을 적용한 그리드 테마입니다. (기본 제공 색상)","表格采用[紫色]主题（内置颜色）。","グリッドに［紫］のテーマを適用しています（標準カラー）。"],
    [`Set [${customPrimary}] as the main color to update the header, borders, and toolbar accents together.`,
      `메인 색상을 [${customPrimary}]로 지정하면 헤더, 테두리, 도구 모음의 강조색이 함께 바뀝니다.`,
      `将 [${customPrimary}] 设为主色，表头、边框和工具栏的强调色会一起更新。`,
      `メインカラーに［${customPrimary}］を指定すると、ヘッダー、枠線、ツールバーのアクセント色がまとめて変わります。`]
  ],
  [stage.font]: [
    ["Apply [Arial], a sans-serif font, to the grid.","산세리프 글꼴인 [Arial]을 그리드에 적용합니다.","在表格中应用无衬线字体 [Arial]。","グリッドにサンセリフ体の［Arial］を適用します。"],
    ["Switch to the serif font [Georgia] and make the headers bolder.","세리프 글꼴인 [Georgia]로 바꾸고 헤더 글씨를 더 굵게 표시합니다.","切换到衬线字体 [Georgia] 并加粗表头文字。","セリフ体の［Georgia］に変え、ヘッダーの文字を太くします。"],
    ["Use [Consolas] to give digits and Latin letters a fixed width.","[Consolas]로 숫자와 영문을 같은 폭으로 표시합니다.","使用 [Consolas] 让数字和拉丁字母等宽显示。","［Consolas］で数字と英字を等幅表示にします。"]
  ],
  [stage.toast]: [
    ["Applying a filter shows a [toast notification] just below the header, centered by default.","필터를 적용하면 헤더 바로 아래 [상단 가운데]에 토스트 알림이 나타납니다.","应用筛选后，[浮动通知]默认显示在表头正下方居中位置。","フィルターを適用すると、ヘッダー直下の［中央］にトースト通知が表示されます。"],
    ["Show the same notification in the [bottom right].","같은 알림을 그리드 [오른쪽 하단]에도 표시할 수 있습니다.","同一条通知也可以显示在表格的[右下角]。","同じ通知をグリッドの［右下］にも表示できます。"],
    ["Show a [custom message] whenever your app needs it.","필요한 순간에 [원하는 문구]로 알림을 띄울 수도 있습니다.","应用可以在需要时显示[自定义消息]。","必要なタイミングで［任意のメッセージ］を表示できます。"]
  ],
  [stage.selection]: [
    ["[Drag] across Product and Quantity to select the first block.","[드래그]해서 상품명과 수량을 먼저 선택합니다.","[拖动]鼠标，先选中商品名称和数量。","［ドラッグ］して、まず商品名と数量を選択します。"],
    ["[Ctrl + click] a cell outside the first block.","떨어진 셀을 [Ctrl + 클릭]으로 추가합니다.","按住 [Ctrl 并点击]，添加一个不相邻的单元格。","離れたセルを［Ctrl + クリック］で追加します。"],
    ["[Ctrl + click] again to add another separate cell.","다른 셀도 [Ctrl + 클릭]으로 추가합니다.","再次按住 [Ctrl 并点击]，添加另一个单元格。","別のセルも［Ctrl + クリック］で追加します。"],
    ["[Shift + click] extends the last cell into a range. Earlier selections are also shown.","[Shift + 클릭]으로 마지막 셀부터 범위를 넓힙니다. 앞서 선택한 영역도 함께 표시합니다.","[Shift + 点击]扩展最后一个单元格的选区，同时展示之前选中的区域。","［Shift + クリック］で最後のセルから範囲を広げ、前の選択範囲も一緒に表示します。"],
    ["Copy separate selections together with [Ctrl + C].","[Ctrl + C]로 떨어진 영역도 한 번에 복사할 수 있습니다.","按 [Ctrl + C] 可一次复制多个不相邻的选区。","［Ctrl + C］で離れた選択範囲をまとめてコピーできます。"]
  ]
};

export function mountHomePreview(ui: Site, main: HTMLElement): void {
  const scene = element("section", "container home-preview");
  scene.setAttribute("aria-labelledby", "home-preview-title");
  scene.dataset.scrollStops = String(scrollSteps.length);
  const panel = element("div", "home-preview__panel");
  const title = ui.text(element("h1"), ["See HGridX in action","HGridX 작동 미리보기","查看 HGridX 的操作演示","HGridX の動きを見る"]);
  title.id = "home-preview-title";
  const prompt = ui.text(element("p", "home-preview__prompt"), [
    "Scroll to move through each step, or choose a feature from the menu.","스크롤로 각 단계를 넘기거나 메뉴에서 기능을 선택하세요.",
    "滚动浏览各个步骤，或从菜单中选择功能。","スクロールで各ステップを進めるか、メニューから機能を選んでください。"
  ]);
  const sidebar = element("div", "home-preview__sidebar");
  const controls = element("div", "home-preview__steps");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-labelledby", title.id);
  const surface = element("div", "home-preview__surface");
  const summary = element("div", "home-preview__summary");
  const activeTitle = element("h2", "home-preview__active-title");
  const caption = element("p", "home-preview__caption");
  const optionControls = element("div", "home-preview__option-controls");
  const optionProgress = element("span");
  const host = element("div", "grid-host home-preview__grid");
  host.inert = true;
  const pointer = element("span", "home-preview__pointer");
  const pointerKey = element("kbd", "home-preview__pointer-key");
  pointerKey.hidden = true;
  pointer.append(pointerKey);
  pointer.hidden = true;
  pointer.setAttribute("aria-hidden", "true");
  const link = ui.link(["Try the interactive demo","직접 체험하기","亲自体验","実際に操作する"], "basic", "", "action primary");
  const invitation = ui.text(element("p", "home-preview__invitation"), [
    "Click below to try these features on the demo grid.",
    "아래 버튼을 눌러 데모 그리드에서 직접 해보세요.",
    "点击下方按钮，在演示表格中亲自试用。",
    "下のボタンを押して、デモで実際に操作してみましょう。"
  ]);
  invitation.id = "home-preview-invitation";
  const demoLink = element("div", "home-preview__demo-link");
  demoLink.append(invitation, link);
  sidebar.append(title, prompt, controls, demoLink);
  summary.append(activeTitle, caption, optionControls);
  const progressBar = element("progress", "home-preview__progress");
  progressBar.max = steps.length;
  ui.localize(() => progressBar.setAttribute("aria-label", ui.t(["Feature progress","기능 진행","功能进度","機能の進捗"])));
  surface.append(progressBar, summary, host);
  const guide = gridGuide(host);
  panel.append(sidebar, surface);
  scene.append(panel);
  main.append(scene);

  let rows: Order[] | undefined;
  const store = new HGridXStore<Order>();
  const originalOrder = ["orderId", "ordered", "shipment", "product", "quantity", "region", "tracking", "paid"] as const;
  const movedOrder = ["orderId", "shipment", "ordered", "product", "quantity", "region", "tracking", "paid"] as const;
  const editOrder = ["orderId", "shipment", "ordered", "product", "quantity", "deliveryNote", "verified", "expected"] as const;
  const channelColumn = movedOrder.indexOf("tracking");
  const productColumn = originalOrder.indexOf("product");
  const orderedColumn = movedOrder.indexOf("ordered");
  const quantityColumn = movedOrder.indexOf("quantity");
  const regionColumn = movedOrder.indexOf("region");
  const gridLanguage = () => gridCodes[languages.indexOf(ui.language)];
  const paidColumn = originalOrder.indexOf("paid");
  const shipmentColumn = movedOrder.indexOf("shipment");
  const minimumWidths = {orderId: 126, ordered: 176, shipment: 147, product: 174, quantity: 80, region: 140, tracking: 156, channel: 156, paid: 143,
    deliveryNote: 174, verified: 112, expected: 145};
  const minimumGridWidth = originalOrder.reduce((total, bind) => total + minimumWidths[bind], 0);
  let widthScale = 1;
  function definitions(index: number, phase = 0): (HGridXColumn<Order> & {width: number})[] {
    const available = new Map(columns("large", ui.language).map(column => [column.bind, {...column, text: (column.text as readonly string[]).at(-1)}]));
    const editScene = editingScenes[index - firstEdit];
    const showConditionalColors = index === stage.conditionalColor && phase === 1;
    const order = editScene ? editOrder : hasMoved(index, phase) ? movedOrder : originalOrder;
    return order.map(field => {
      const bind = index === stage.combo && field === "tracking" ? "channel" : field;
      const showCode = bind === "channel" && phase === 0;
      return {
        bind,
        text: bind === "verified" ? ui.t(verifiedLabel) : available.get(bind)?.text,
        fixed: bind === "orderId",
        cellRenderCallback: bind === "shipment" && index === stage.badge && phase === 0 ? undefined : available.get(bind)?.cellRenderCallback,
        comboOptions: showCode ? undefined : available.get(bind)?.comboOptions,
        editType: editScene?.bind === bind ? previewEditor(ui, index - firstEdit) : undefined,
        displayType: bind === "verified" ? "checkbox" : bind === "quantity" ? "number" : showCode ? undefined : available.get(bind)?.displayType,
        align: bind === "verified" ? "center" : bind === "quantity" ? "right" : undefined,
        color: bind === "product" && showConditionalColors ? productColorByQuantity : undefined,
        backgroundColor: bind === "product" && showConditionalColors ? productBackgroundByQuantity : undefined,
        ...(bind === "paid" && {
          displayType: hasNumberFormat(index, phase) ? {type: "numberFormat", format: "#,##0"} : undefined,
          align: hasNumberFormat(index, phase) ? "right" as const : "left" as const
        }),
        width: index === stage.fixed && (bind === "orderId" || bind === "ordered") && host.clientWidth < 420
          ? Math.min(minimumWidths[bind], Math.floor(host.clientWidth * (bind === "orderId" ? .29 : .36))) :
          Math.floor(minimumWidths[bind] * widthScale) + (index === stage.resize && phase === 1 && bind === "product" ? 88 : 0)
      };
    });
  }
  const widget = new HGridXWidget(definitions(stage.empty), store, {csvFilename: csvFilenames.basic, gridOptions: {language: gridLanguage(), toastDurationMs: 650}});
  widget.mount(host);
  host.append(pointer);
  const {grid} = widget;
  const updateColumnLabels = keepOrderColumnLabels(grid);
  widget.setFilterOpen(false);
  const viewport = host.querySelector<HTMLElement>(".hgx__viewport")!;

  function sizeColumns(): void {
    const scale = Math.max(1, viewport.clientWidth / minimumGridWidth);
    if (widthScale === scale && current !== stage.fixed) return;
    widthScale = scale;
    definitions(current, currentPhase).forEach(({width}, index) => grid.setColumnWidth(index, width));
    if (isColumnDemo(current)) showColumnDemo(current, currentPhase);
    if (isCellDemo(current)) showCellDemo(current);
    if (current === stage.selection) showSelectionDemo(currentPhase);
  }

  const scrollLayout = window.matchMedia("(min-width: 760px) and (min-height: 650px)");
  const chipLayout = window.matchMedia("(max-width: 759px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const lifetime = new AbortController();
  let current: number = stage.empty;
  let frame = 0;
  let pointerMotion: Animation | undefined;
  let headerMotion: Animation | undefined;
  let currentPhase = 0;
  let optionCue: HTMLElement | null = null;
  function goTo(index: number, phase = 0): void {
    if (scrollLayout.matches) {
      window.scrollTo({top: window.scrollY + scene.getBoundingClientRect().top - stickyTop() + stepDistance() * scrollSteps.findIndex(step => step.index === index && step.phase === phase), behavior: "instant"});
    }
    show(index, phase);
  }
  const previous = ui.button(["Previous","이전","上一步","前へ"], "home-preview-previous", () => goTo(current, currentPhase - 1));
  const next = ui.button(["Next","다음","下一步","次へ"], "home-preview-next", () => goTo(current, currentPhase + 1));
  optionControls.append(previous, optionProgress, next);
  const buttons = steps.map(({title}, index) => ui.button(title, "home-preview-step-" + index, () => goTo(index)));
  const menus = groups.map(({title, first}, index) => {
    const group = element("div", "home-preview__group");
    const button = ui.button(title, "home-preview-group-" + index, () => goTo(first));
    const items = element("div", "home-preview__substeps");
    items.id = button.id + "-items";
    button.className = "home-preview__group-button";
    button.setAttribute("aria-controls", items.id);
    items.setAttribute("role", "group");
    items.setAttribute("aria-labelledby", button.id);
    const end = groups[index + 1]?.first ?? steps.length;
    items.append(...buttons.slice(first, end));
    group.append(button, items);
    controls.append(group);
    return {button, items, first, end};
  });

  function updateCaption(): void {
    const lastScene = current === stage.end;
    const showInvitation = lastScene || !scrollLayout.matches;
    invitation.hidden = !showInvitation;
    link.classList.toggle("home-preview__demo-link--highlighted", showInvitation);
    if (showInvitation) link.setAttribute("aria-describedby", invitation.id);
    else link.removeAttribute("aria-describedby");
    activeTitle.textContent = ui.t(lastScene ? endingTitle : steps[current].title);
    const detail = ui.t(lastScene ? endingDetail : steps[current].detail);
    caption.replaceChildren(...detail.split(/[\[［]([^\]］]+)[\]］]/u).map((part, index) => {
      if (index % 2 === 0) return part;
      const emphasis = element("strong");
      emphasis.textContent = part;
      return emphasis;
    }));
    buttons.forEach((button, index) => button.setAttribute("aria-pressed", String(!lastScene && index === current)));
    for (const {button, items, first, end} of menus) {
      const active = !lastScene && current >= first && current < end;
      if (!active && items.contains(document.activeElement)) button.focus({preventScroll: true});
      button.setAttribute("aria-expanded", String(active));
      items.hidden = !active;
    }
    if (chipLayout.matches && !lastScene) {
      const menu = controls.getBoundingClientRect();
      const active = buttons[current].getBoundingClientRect();
      if (active.left < menu.left) controls.scrollLeft += active.left - menu.left - 4;
      else if (active.right > menu.right) controls.scrollLeft += active.right - menu.right + 4;
    }
    const phases = phaseCount(current);
    previous.hidden = next.hidden = optionProgress.hidden = phases === 1;
    progressBar.value = Math.min(current + 1, steps.length);
    const instruction = (current === stage.load ? loadDetails : editingScenes[current - firstEdit]?.captions ?? phaseDetails[current])?.[currentPhase];
    guide.hidden = !instruction || lastScene;
    if (instruction && !lastScene) describeGuide(ui, guide, ui.t(instruction));
    optionProgress.textContent = `${currentPhase + 1} / ${phases}`;
    previous.disabled = currentPhase === 0;
    next.disabled = currentPhase === phases - 1;
  }

  function cueOption(selector?: string): void {
    optionCue?.classList.remove("home-preview__option-cue");
    optionCue = selector ? host.querySelector<HTMLElement>(selector) : null;
    optionCue?.classList.add("home-preview__option-cue");
  }

  function columnHeader(column: number): string {
    return `.hgx__header-cell[data-column-start="${column}"]`;
  }

  function showCellDemo(index: number): void {
    if (index === stage.combo) {
      grid.ensureCellVisible(1, channelColumn);
      cueOption(columnHeader(channelColumn));
      return;
    }
    if (index === stage.conditionalColor) {
      grid.ensureCellVisible(0, quantityColumn);
      cueOption(columnHeader(productColumn));
      return;
    }
    const column = index === stage.number ? paidColumn : shipmentColumn;
    grid.ensureCellVisible(0, column);
    cueOption(columnHeader(column));
  }

  function showSelectionDemo(phase: number, animate = false): void {
    grid.ensureCellVisible(0, phase === 0 ? quantityColumn : regionColumn);
    const cell = (row: number, column: number) => host.querySelector<HTMLElement>(
      `.hgx__data-row[data-row-index="${row}"] .hgx__cell[data-column-index="${column}"]`)!;
    const first = cell(0, productColumn);
    const end = cell(1, quantityColumn);
    const separate = cell(3, regionColumn);
    const anchor = cell(5, regionColumn);
    const extended = cell(7, orderedColumn);
    const click = (target: HTMLElement, modifiers: MouseEventInit) =>
      target.dispatchEvent(new MouseEvent("click", {bubbles: true, ...modifiers}));
    const drag = (ctrlKey = false) => {
      first.dispatchEvent(new PointerEvent("pointerdown", {bubbles: true, buttons: 1, ctrlKey}));
      end.dispatchEvent(new PointerEvent("pointerover", {bubbles: true, buttons: 1, ctrlKey}));
      document.dispatchEvent(new PointerEvent("pointerup"));
    };
    drag();
    if (phase >= 1) click(separate, {ctrlKey: true});
    if (phase >= 2) click(anchor, {ctrlKey: true});
    if (phase >= 3) {
      // Shift extends from the latest anchor. Restore the earlier areas with Ctrl gestures.
      click(extended, {shiftKey: true});
      drag(true);
      click(separate, {ctrlKey: true});
    }
    if (phase === 4) {
      grid.showToastMessage(grid.getMessage("clipboardCopied"), 60_000);
      return;
    }
    if (phase === 3) grid.ensureCellVisible(7, orderedColumn);
    const origin = [first, end, separate, anchor][phase].getBoundingClientRect();
    const target = [end, separate, anchor, extended][phase].getBoundingClientRect();
    const bounds = host.getBoundingClientRect();
    const visible = viewport.getBoundingClientRect();
    const fixedRight = host.querySelector(columnHeader(0))!.getBoundingClientRect().right;
    const x = (rect: DOMRect) => Math.max(fixedRight, Math.min(visible.right - 17, rect.left + rect.width * .5));
    const y = (rect: DOMRect) => rect.top + rect.height * .5;
    pointer.classList.remove("home-preview__pointer--resize");
    pointer.style.left = `${x(target) - bounds.left}px`;
    pointer.style.top = `${y(target) - bounds.top}px`;
    pointerKey.textContent = phase === 3 ? "Shift" : "Ctrl";
    pointerKey.hidden = phase === 0;
    pointer.hidden = false;
    pointerMotion?.cancel();
    if (animate && !reducedMotion.matches) {
      pointerMotion = pointer.animate([
        {transform: `translate(${x(origin) - x(target)}px, ${y(origin) - y(target)}px)`},
        {transform: "none"}
      ], {duration: 620, easing: "ease-in-out"});
    }
  }

  function columnDemoTarget(index: number, phase: number): number {
    return index === stage.resize ? productColumn : phase === 0 ? 2 : 1;
  }

  function showColumnDemo(index: number, phase: number, before?: DOMRect): void {
    const column = columnDemoTarget(index, phase);
    grid.ensureCellVisible(0, column);
    cueOption(columnHeader(column));
    const header = optionCue;
    if (!header) return;
    const bounds = host.getBoundingClientRect();
    const target = header.getBoundingClientRect();
    const resizing = index === stage.resize;
    const point = (rect: DOMRect) => Math.min(bounds.right - 13, resizing ? rect.right : rect.left + rect.width * .6);
    pointer.classList.toggle("home-preview__pointer--resize", resizing);
    pointer.style.left = `${point(target) - bounds.left}px`;
    pointer.style.top = `${target.top + target.height * .6 - bounds.top}px`;
    pointer.hidden = false;
    pointerMotion?.cancel();
    headerMotion?.cancel();
    if (!before || reducedMotion.matches) return;
    const timing = {duration: 620, easing: "ease-in-out"};
    pointerMotion = pointer.animate([{transform: `translateX(${point(before) - point(target)}px)`}, {transform: "none"}], timing);
    headerMotion = header.animate(resizing
      ? [{clipPath: `inset(0 ${Math.max(0, target.width - before.width)}px 0 0)`}, {clipPath: "inset(0)"}]
      : [{transform: `translateX(${before.left - target.left}px)`}, {transform: "none"}], timing);
  }

  function showOptions(index: number, phase: number): void {
    const filtering = index === stage.filter;
    const column = filtering && hasMoved(current, currentPhase) ? shipmentColumn : 2;
    const headerOption = `.hgx__header-option[data-column-index="${column}"]`;
    const filterAction = '.hgx__option-menu [data-action="filter"]';
    const sortAction = '.hgx__option-menu [data-action="sort-desc"]';
    const transit = '.hgx__filter-popup-list input[data-value="transit"]';
    const apply = ".hgx__filter-popup-apply";
    const click = (selector: string) => host.querySelector<HTMLElement>(selector)?.click();
    if (phase === 0) {
      cueOption(".hgx-widget__filter");
      return;
    }
    widget.setFilterOpen(true);
    grid.ensureCellVisible(0, column);
    if (phase === 1) {
      cueOption(headerOption);
      return;
    }
    click(headerOption);
    if (phase === 2) {
      cueOption(filtering ? filterAction : sortAction);
      return;
    }
    if (filtering) {
      click(filterAction);
      if (phase >= 4) for (const input of host.querySelectorAll<HTMLInputElement>(".hgx__filter-popup-list input:checked")) {
        if (input.dataset.value !== "transit") input.click();
      }
      if (phase < 5) {
        cueOption(phase === 3 ? transit : apply);
        return;
      }
      click(apply);
    } else {
      click(sortAction);
      return;
    }
    widget.setFilterOpen(false);
  }

  function showPinning(phase: number): void {
    const header = '.hgx__header-option[data-column-index="1"]';
    const fix = '.hgx__option-menu [data-action="column-fix"]';
    const release = '.hgx__option-menu [data-action="column-release"]';
    const click = (selector: string) => host.querySelector<HTMLElement>(selector)?.click();
    if (phase === 0) {
      cueOption(".hgx-widget__filter");
      return;
    }
    widget.setFilterOpen(true);
    if (phase === 1) {
      cueOption(header);
      return;
    }
    click(header);
    if (phase === 2) {
      cueOption(fix);
      return;
    }
    click(fix);
    if (phase >= 4) {
      grid.setHorizontalScrollPosition(Math.max(0, viewport.scrollWidth - viewport.clientWidth));
      click(header);
      if (phase === 4) {
        host.classList.add("home-preview__grid--pinned");
        cueOption(release);
        return;
      }
      click(release);
      return;
    }
    host.classList.add("home-preview__grid--pinned");
    const right = viewport.scrollWidth - viewport.clientWidth;
    if (reducedMotion.matches) grid.setHorizontalScrollPosition(right);
    else viewport.scrollTo({left: right, behavior: "smooth"});
  }

  function showEditDemo(index: number, phase: number): void {
    const scene = editingScenes[index - firstEdit];
    const column = editOrder.indexOf(scene.bind);
    grid.ensureCellVisible(0, column);
    const cell = host.querySelector<HTMLElement>(`.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="${column}"]`);
    if (!cell) return;
    cueOption(`.hgx__data-row[data-row-index="0"] .hgx__cell[data-column-index="${column}"]`);
    const bounds = host.getBoundingClientRect();
    const target = cell.getBoundingClientRect();
    pointer.classList.remove("home-preview__pointer--resize");
    pointer.style.left = `${target.right - bounds.left - 20}px`;
    pointer.style.top = `${target.top - bounds.top + target.height / 2}px`;
    pointer.hidden = false;
    if (phase === 0) return;
    if (scene.bind === "verified") {
      grid.startEdit(0, column);
      if (phase === 2) grid.startEdit(0, column);
      return;
    }
    grid.startEdit(0, column, scene.bind === "deliveryNote" || (scene.bind === "quantity" && index === firstEdit) ? scene.draft : undefined);
    const editor = host.querySelector(".hgx__editor");
    if (scene.bind === "shipment") {
      const select = editor?.querySelector("select");
      if (select) {
        select.classList.add("home-preview__edit-list");
        select.size = select.options.length;
        select.value = scene.draft;
      }
    } else if (scene.bind === "expected") {
      editor?.querySelector<HTMLButtonElement>(`button[value="${scene.draft}"]`)?.click();
    } else if (index === stage.selection - 1) {
      editor?.querySelector<HTMLButtonElement>("button:last-child")?.click();
    }
    if (phase === 2) {
      if (scene.bind === "deliveryNote") grid.cancelEdit();
      else grid.commitEdit();
    }
  }

  function show(index: number, phase: number, refresh = false): void {
    if (index === current && phase === currentPhase && !refresh) return;
    if (isEditDemo(current)) grid.cancelEdit();
    cueOption();
    if (grid.isHeaderOptionOpen()) widget.setFilterOpen(false);
    if (current === stage.toast || (current === stage.selection && currentPhase === 4)) {
      const toast = host.querySelector<HTMLElement>(".hgx__toast");
      if (toast) toast.style.display = "none";
    }
    if (current === stage.toast) {
      grid.setToastPosition("top-center");
      grid.resetHeaderOption();
    }
    if (current === stage.filter && currentPhase === phaseCount(current) - 1) grid.resetHeaderOption();
    pointerMotion?.cancel();
    headerMotion?.cancel();
    pointer.hidden = true;
    pointerKey.hidden = true;
    const before = isColumnDemo(index) && index === current && currentPhase === 0 && phase === 1
      ? host.querySelector(columnHeader(columnDemoTarget(index, 0)))?.getBoundingClientRect() : undefined;
    const reordered = hasMoved(index, phase) !== hasMoved(current, currentPhase);
    const formatChanged = hasNumberFormat(index, phase) !== hasNumberFormat(current, currentPhase);
    if (reordered || formatChanged || index === stage.combo || current === stage.combo ||
        index === stage.badge || current === stage.badge ||
        index === stage.conditionalColor || current === stage.conditionalColor ||
        index === stage.fixed || current === stage.fixed ||
        (index !== current && (isEditDemo(index) || isEditDemo(current)))) {
      definitions(index, phase).forEach((column, pos) => grid.updateColumnDefinition(pos, column));
    }
    else if (index === stage.resize || current === stage.resize) {
      grid.setColumnWidth(productColumn, definitions(index, phase)[productColumn].width);
    }
    const loaded = index >= stage.load;
    const leavingSelection = (current === stage.selection && index !== stage.selection) ||
      (current === stage.summary && (index !== stage.summary || phase === 0));
    if (loaded !== (current >= stage.load) || leavingSelection || isEditDemo(current)) {
      if (loaded && !rows) {
        rows = orderRows(10_000);
        rows[0].product = "travelMug";
        rows[0].paid = 1_250_000;
        for (const edit of editingScenes) rows[0][edit.bind] = edit.initial;
      }
      store.loadData(loaded ? rows! : []);
    }
    const filtered = index >= stage.sort && !isEditDemo(index);
    const sorted = index > stage.sort && !isEditDemo(index);
    if (filtered && !store.isFiltered()) store.filterData(row => row.shipment === "transit");
    if (sorted && !store.getSort().length) store.setSort([{bind: "ordered", direction: "desc"}]);
    if (!sorted && store.getSort().length) store.resetSort();
    if (!filtered && store.isFiltered()) store.resetFilter();
    if (isThemeDemo(index) || isThemeDemo(current)) {
      if (index === stage.colors) {
        const preset = themePresets[phase];
        grid.setTheme(preset ? {preset} : {primaryColor: customPrimary});
      } else if (index === stage.font) {
        grid.setTheme({preset: "slate", fontFamily: demoFonts[phase], headerFontWeight: phase === 1 ? 700 : undefined});
      } else {
        grid.setTheme();
      }
    }
    grid.redrawBody();
    viewport.scrollTo({top: 0, behavior: "instant"});
    grid.setHorizontalScrollPosition(0);
    host.classList.remove("home-preview__grid--pinned");
    current = index;
    currentPhase = phase;
    updateCaption();
    if (index === stage.toast) {
      grid.setToastPosition(phase === 1 ? "bottom-right" : "top-center");
      if (phase < 2) showOptions(stage.filter, 5);
      const message = phase === 2
        ? ui.t(["Order review complete.","주문 검토를 완료했습니다.","订单审核已完成。","注文の確認が完了しました。"])
        : grid.getMessage("filterApplied");
      grid.showToastMessage(message, 60_000);
    }
    else if (index === stage.fixed) showPinning(phase);
    else if (isColumnDemo(index)) showColumnDemo(index, phase, before);
    else if (isCellDemo(index)) showCellDemo(index);
    else if (isEditDemo(index)) showEditDemo(index, phase);
    else if (index === stage.selection) showSelectionDemo(phase, true);
    else if (index === stage.summary) {
      grid.ensureCellVisible(0, paidColumn);
      if (phase > 0) grid.selectRange(0, phase === 1 ? 1 : 3, paidColumn, paidColumn);
      cueOption(phase === 0 ? columnHeader(paidColumn) : ".hgx-widget__bottom");
    }
    else if (index === stage.load) {
      if (phase === 0) cueOption(".hgx-widget__summary-total");
      else if (reducedMotion.matches) grid.ensureCellVisible(store.getRowCount() - 1, 0);
      else viewport.scrollTo({top: viewport.scrollHeight, behavior: "smooth"});
    }
    else if (index === stage.csv) cueOption(".hgx-widget__csv");
    else if (index === stage.filter || index === stage.sort) showOptions(index, phase);
    placeGuide();
  }

  function placeGuide(): void {
    if (isEditDemo(current)) {
      // Edit scenes use the first data row. Keep the guide below the cell and any popup editor.
      positionGuide(guide, host);
      return;
    }
    const checkbox = optionCue?.closest<HTMLElement>("label");
    positionGuide(guide, host, pointer.hidden ? checkbox ?? optionCue : pointer);
    if (current === stage.load && currentPhase === 1) guide.style.top = host.offsetTop + 44 + "px";
  }

  function stickyTop(): number {return Number.parseFloat(getComputedStyle(panel).top) || 0;}
  function stepDistance(): number {
    const visibleHeight = Math.max(panel.offsetHeight, window.innerHeight - stickyTop());
    return Math.max(1, (scene.offsetHeight - visibleHeight) / (scrollSteps.length - 1));
  }
  function onScroll(): void {
    if (!scrollLayout.matches || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const progress = (stickyTop() - scene.getBoundingClientRect().top) / stepDistance();
      const stop = Math.max(0, Math.min(scrollSteps.length - 1, Math.round(progress)));
      const {index, phase} = scrollSteps[stop];
      show(index, phase);
    });
  }
  function syncLayout(): void {
    scene.classList.toggle("home-preview--scroll", scrollLayout.matches);
    prompt.hidden = !scrollLayout.matches;
    if (scrollLayout.matches) sidebar.append(demoLink);
    else panel.append(demoLink);
    if (!scrollLayout.matches && current === stage.end) show(stage.csv, 0);
    else {updateCaption(); placeGuide();}
    onScroll();
  }

  let language = ui.language;
  ui.localize(() => {
    updateCaption();
    if (ui.language === language) return;
    language = ui.language;
    grid.setLanguage(gridLanguage());
    const localized = definitions(current, currentPhase);
    localized.forEach(({text, comboOptions, editType}, pos) => grid.updateColumnDefinition(pos, {text, comboOptions, editType}));
    updateColumnLabels([...definitions(stage.empty), ...localized]);
    if (phaseCount(current) > 1) show(current, currentPhase, true);
    else placeGuide();
  });
  window.addEventListener("scroll", onScroll, {passive: true, signal: lifetime.signal});
  window.addEventListener("resize", onScroll, {signal: lifetime.signal});
  const resize = new ResizeObserver(() => {sizeColumns(); placeGuide();});
  resize.observe(host);
  const summaryObserver = new MutationObserver(() => {
    if (current === stage.load && currentPhase === 0) {
      cueOption(".hgx-widget__summary-total");
      placeGuide();
    }
  });
  summaryObserver.observe(host.querySelector(".hgx-widget__summary")!, {childList: true});
  sizeColumns();
  scrollLayout.addEventListener("change", syncLayout, {signal: lifetime.signal});
  syncLayout();

  const dispose = () => {
    lifetime.abort();
    resize.disconnect();
    summaryObserver.disconnect();
    cancelAnimationFrame(frame);
    pointerMotion?.cancel();
    headerMotion?.cancel();
    widget.destroy();
    store.dispose();
  };
  window.addEventListener("pagehide", event => {if (!event.persisted) dispose();}, {signal: lifetime.signal});
  if (import.meta.hot) import.meta.hot.dispose(dispose);
}
