import type {GuideScenario} from "./guide-scenarios.js";
import {gridCodes, type Copy} from "./i18n.js";
import {shipmentOptions, values} from "./orders.js";
import type {ExampleCode, Page} from "./ui.js";
export {themeTopics} from "./theme-guide-content.js";

type FeatureTab = "setup" | "columns" | "data" | "events" | "editing" | "large-data" | "widgets";
type TopicExample = {scenario: GuideScenario; title: Copy; explanation: Copy; code: ExampleCode;
  highlights?: readonly string[]; previewLabel?: Copy; contract?: string};
type Topic = Omit<TopicExample, "code"> & {code?: ExampleCode; tab: FeatureTab; purpose: Copy; api?: readonly string[]; demo?: Page;
  exampleTitle?: Copy; additionalExamples?: readonly TopicExample[]};

export const infiniteScrollChainingNotice: Copy = [
  "Scroll chaining is off. Scrolling stays inside the grid at its edges.",
  "스크롤 체이닝 꺼짐. 그리드 끝에서 페이지 스크롤로 이어지지 않습니다.",
  "滚动链已关闭。到达表格边缘时，滚动不会传递给外层页面。",
  "スクロールチェーンは無効です。グリッドの端でもページにはスクロールが伝わりません。"
];

export const selectionPractice = {
  title: ["Try it in the grid", "그리드에서 직접 해보기", "在表格中试一试", "グリッドで試す"] as Copy,
  items: [
    {
      keys: ["Ctrl / ⌘ + click", "Ctrl / ⌘ + 클릭", "Ctrl / ⌘ + 点击", "Ctrl / ⌘ + クリック"],
      description: [
        "Click the first cell, then hold Ctrl (⌘ on Mac) and click the second column in the third row. Only those two cells are selected. Click either selected cell again with the same key held to remove it from the selection.",
        "첫 셀을 클릭하고 Ctrl(맥에서는 ⌘)을 누른 채 3행 2열을 클릭합니다. 두 셀만 선택됩니다. 같은 키를 누른 채 선택된 셀을 다시 클릭하면 그 셀의 선택을 해제할 수 있습니다.",
        "点击第一个单元格，再按住 Ctrl（Mac 上为 ⌘）点击第 3 行第 2 列。只会选中这两个单元格。按住同一个键再次点击任一已选单元格，可取消选中该单元格。",
        "最初のセルをクリックし、Ctrl（Mac では ⌘）を押しながら 3 行目の 2 列目をクリックします。その 2 セルだけが選択されます。同じキーを押しながら選択済みのセルを再度クリックすると、そのセルの選択を解除できます。"
      ]
    },
    {
      keys: ["Shift + click", "Shift + 클릭", "Shift + 点击", "Shift + クリック"],
      description: [
        "Click the first cell by itself to set the starting point, then hold Shift and click the second column in the third row. The grid selects all six cells in the rectangle.",
        "첫 셀을 일반 클릭해 기준을 잡고 Shift를 누른 채 3행 2열을 클릭합니다. 두 셀 사이의 사각형 범위에 있는 셀 6개가 모두 선택됩니다.",
        "单击第一个单元格作为起点，再按住 Shift 点击第 3 行第 2 列。矩形区域内的 6 个单元格都会被选中。",
        "最初のセルを普通にクリックして起点を決め、Shift を押しながら 3 行目の 2 列目をクリックします。長方形の範囲にある 6 セルすべてが選択されます。"
      ]
    },
    {
      keys: ["Shift + arrow keys", "Shift + 방향키", "Shift + 方向键", "Shift + 矢印キー"],
      description: [
        "Click the first cell, hold Shift, and press Right once and Down twice. This selects the same six cells using the keyboard.",
        "첫 셀을 클릭하고 Shift를 누른 상태에서 오른쪽 방향키를 한 번, 아래쪽 방향키를 두 번 누릅니다. 키보드로 같은 셀 6개를 선택할 수 있습니다.",
        "点击第一个单元格后，按住 Shift，按一次右方向键和两次下方向键。这样也能选中相同的 6 个单元格。",
        "最初のセルをクリックし、Shift を押しながら右矢印を 1 回、下矢印を 2 回押します。キーボードでも同じ 6 セルを選択できます。"
      ]
    }
  ] satisfies readonly {keys: Copy; description: Copy}[]
};

export const eventPractice = {
  title: selectionPractice.title,
  items: [
    {
      keys: ["Start logging", "이벤트 기록 시작", "开始记录事件", "イベントの記録を開始"],
      description: ["Click the button, then click or double-click a cell or column header.", "버튼을 누른 뒤 셀이나 열 제목을 클릭하거나 더블 클릭해 보세요.", "点击按钮，再点击或双击单元格或列标题。", "ボタンを押してから、セルや列見出しをクリックまたはダブルクリックします。"]
    },
    {
      keys: ["Read the log", "기록 확인", "查看记录", "記録を確認"],
      description: ["The latest events appear below the grid, newest first. A double-click may also log clicks.", "그리드 아래에 최신 이벤트부터 표시됩니다. 더블 클릭하면 클릭 이벤트도 함께 기록될 수 있습니다.", "最新事件显示在表格下方。双击也可能记录点击事件。", "グリッドの下に新しいイベントから表示されます。ダブルクリック時にはクリックも記録されることがあります。"]
    }
  ] satisfies {keys: Copy; description: Copy}[]
};

export const customSortMessage: Copy = ["The order list is sorted in ascending order.", "주문 목록을 오름차순으로 정렬했습니다.", "订单列表已按升序排列。", "注文一覧を昇順で並べ替えました。"];
export const emptyOrdersMessage: Copy = ["There are no orders to display.", "표시할 주문이 없습니다.", "没有可显示的订单。", "表示できる注文はありません。"];
export const orderToast: Copy = ["Orders are ready.", "주문 목록이 준비되었습니다.", "订单列表已准备好。", "注文一覧を表示できるようになりました。"];

export const topics: Topic[] = [
  {
    tab: "setup", scenario: "messages", title: ["Change the grid language", "언어 전환", "切换表格语言", "グリッドの言語を切り替える"],
    purpose: ["Show the built-in Grid controls and messages in the user's language.", "그리드의 기본 버튼과 안내 문구를 사용자 언어로 표시합니다.", "用用户所选语言显示表格的内置按钮和提示。", "グリッドの組み込みボタンや案内文を利用者の言語で表示します。"],
    explanation: ["Use language when creating the Grid and setLanguage to change it after mounting. Switch between Korean and English to compare the filter controls.",
      "처음 사용할 언어는 그리드 생성 옵션의 language로 지정하고, 실행 중에는 setLanguage로 바꿉니다. 미리보기에서 한국어와 영어로 전환하면 헤더의 정렬·필터 문구가 바뀝니다.",
      "创建表格时用 language 指定初始语言，挂载后用 setLanguage 切换。切换韩语和英语即可比较表头的排序与筛选文字。",
      "グリッドの作成時に language で初期言語を指定し、マウント後は setLanguage で切り替えます。韓国語と英語を切り替えて、見出しの並べ替え・絞り込みの文言を確認できます。"],
    code: `const grid = new HGridX(columns, store, {language: "$gridLanguage"});
grid.mount(host);
grid.setLanguage("en");
grid.openHeaderOption();`, api: ["api-grid", "api-options"]
  },
  {
    tab: "setup", scenario: "messagetext",
    title: ["Customize built-in messages", "기본 문구 바꾸기", "自定义内置消息", "組み込みの文言を変更する"],
    purpose: ["Adapt sorting notifications and empty-grid messages to your screen.", "정렬 알림과 데이터가 없을 때의 안내 문구를 화면에 맞게 바꿉니다.", "根据页面需要修改排序提示和空表格提示。", "並べ替えの通知やデータが空のときの案内文を画面に合わせて変更します。"],
    explanation: ["Use setLocaleMessages to replace a message for a given language. In the preview, change the message, then open the quantity header menu and choose ascending sort. Use setNoDataMessage to set the text shown when there are no rows.",
      "setLocaleMessages로 언어별 기본 문구를 바꿀 수 있습니다. 미리보기에서 정렬 문구를 변경한 뒤 수량 헤더 메뉴에서 오름차순 정렬을 선택해 보세요. 행이 없을 때 그리드에 표시되는 문구는 setNoDataMessage로 별도로 지정합니다.",
      "用 setLocaleMessages 修改指定语言的内置消息。在预览中更改提示后，打开数量列表头菜单并选择升序排序。没有数据行时的提示通过 setNoDataMessage 设置。",
      "setLocaleMessages で言語ごとの組み込み文言を変更できます。プレビューで通知を変更した後、数量の見出しメニューから昇順を選んでください。行が空のときに表示する文言は setNoDataMessage で別途設定します。"],
    code: t => `grid.setLocaleMessages(grid.getLanguage(), {
  sortAscApplied: ${JSON.stringify(t(customSortMessage))}
});
grid.openHeaderOption();
grid.setNoDataMessage(${JSON.stringify(t(emptyOrdersMessage))});`, api: ["api-grid", "api-options"]
  },
  {
    tab: "setup", scenario: "toast", title: ["Show toast notifications", "토스트 알림 표시", "显示 Toast 通知", "トースト通知を表示する"],
    purpose: ["Show a short notification on the grid after an action finishes.", "작업 결과를 그리드 안에 잠깐 표시합니다.", "在表格中短暂显示操作结果。", "操作の結果をグリッド内に短時間表示します。"],
    explanation: ["Use showToastMessage to display a message and setToastPosition to move it. The default duration is 2500 ms. Pass a duration in milliseconds to change it for one notification, or set toastDurationMs when creating the grid.",
      "showToastMessage로 알림을 표시하고 setToastPosition으로 위치를 바꿉니다. 기본 표시 시간은 2,500ms입니다. 한 번만 시간을 바꾸려면 showToastMessage의 두 번째 인수로 밀리초 값을 전달하고, 기본 시간을 바꾸려면 생성 옵션에 toastDurationMs를 지정합니다.",
      "用 showToastMessage 显示通知，用 setToastPosition 调整位置。默认时长为 2500 毫秒。可为一次通知传入毫秒数，或在创建表格时用 toastDurationMs 设置默认值。",
      "showToastMessage で通知を表示し、setToastPosition で位置を変更します。既定の表示時間は 2500 ミリ秒です。通知ごとに変更する場合は第 2 引数にミリ秒を渡し、既定値を変更する場合は作成時に toastDurationMs を指定します。"],
    code: t => `const grid = new HGridX(columns, store, {language: "$gridLanguage", toastPosition: "bottom-right", toastDurationMs: 2500});
grid.mount(host);
grid.showToastMessage(${JSON.stringify(t(orderToast))}, 1000);`, api: ["api-grid", "api-options"]
  },
  {
    tab: "setup", scenario: "chaining",
    title: ["Scroll chaining", "스크롤 체이닝", "滚动链", "スクロール連鎖"],
    purpose: ["Continue scrolling the page when the grid reaches its edge.", "그리드 끝에서 페이지 스크롤을 이어갈지 설정합니다.", "设置表格滚动到边缘时页面是否继续滚动。", "グリッドの端に達したときにページのスクロールを続けるか設定します。"],
    explanation: [
      "Set allowScrollChaining to true to let the page keep scrolling when the grid reaches its edge. In the preview, place the pointer over the grid and scroll down with the wheel. Toggle the option and compare what happens at the bottom. The --hgx-overscroll-behavior CSS variable takes precedence over the option.",
      "allowScrollChaining을 true로 설정하면 그리드의 스크롤이 끝에 닿았을 때 페이지 스크롤로 이어집니다. 미리보기 그리드 위에서 마우스 휠을 아래로 굴려 보세요. 옵션을 켜고 끄면서 그리드 맨 아래에서의 동작을 비교할 수 있습니다. CSS 변수 --hgx-overscroll-behavior를 지정하면 옵션보다 우선합니다.",
      "将 allowScrollChaining 设为 true 后，表格滚动到边缘时页面可以继续滚动。将指针移到预览表格上并向下滚动鼠标滚轮。切换选项，比较滚动到底部时的表现。CSS 变量 --hgx-overscroll-behavior 优先于该选项。",
      "allowScrollChaining を true にすると、グリッドの端に達した後もページをスクロールできます。プレビューのグリッドにポインターを置き、マウスホイールを下に回します。設定を切り替え、最下部での動作を比べてください。CSS 変数 --hgx-overscroll-behavior が設定よりも優先されます。"
    ],
    code: t => `// ${t(["Let the page keep scrolling when the grid reaches its edge.", "그리드 끝에 닿으면 페이지 스크롤로 이어갑니다.", "滚动到表格边缘时继续滚动页面。", "グリッドの端に達したらページ側のスクロールを続けます。"])}
const grid = new HGridX(columns, store, {language: "$gridLanguage", allowScrollChaining: true});
grid.mount(host);`,
    highlights: ["allowScrollChaining", "--hgx-overscroll-behavior", "mount"], api: []
  },
  {
    tab: "setup", scenario: "release", title: ["Release the grid","그리드 종료","销毁表格","グリッドを終了する"],
    purpose: ["Remove the grid when the screen closes or the component unmounts.","화면이 닫히거나 컴포넌트가 해제될 때 그리드를 정리합니다.","页面关闭或组件卸载时清理表格。","画面を閉じるときやコンポーネントのアンマウント時にグリッドを解放します。"],
    explanation: ["destroy releases the grid's DOM and subscriptions. Dispose the store when its owner is done with it.",
      "destroy는 그리드의 DOM과 구독을 해제합니다. Store 소유자가 사용을 마치면 dispose를 호출합니다.",
      "destroy 释放表格 DOM 和订阅。Store 的拥有者用完后调用 dispose。",
      "destroy でグリッドの DOM と購読を解放します。Store の所有者が使い終えたら dispose を呼びます。"],
    code: `function unmountOrders() {
  grid.destroy();
  store.dispose();
}`, api: ["api-grid", "api-store"], contract: "docs/usage.md#생성과-종료"
  },
  {
    tab: "data", scenario: "load", title: ["Load or append rows","데이터 교체와 추가 로딩","替换和追加数据","データの差し替えと追加読み込み"],
    purpose: ["Replace the current dataset or extend it with more records.","현재 데이터를 새 배열로 교체하거나 뒤에 조회 결과를 붙입니다.","用新数组替换当前数据，或在末尾追加查询结果。","現在のデータを新しい配列に差し替えるか、取得した行を末尾に追加します。"],
    explanation: ["Choose how new results should enter the Store. Use loadData to replace the current rows and appendData to add the next batch.",
      "새 조회 결과로 목록을 바꾸려면 loadData를 호출합니다. 기존 목록 뒤에 이어서 받은 행을 붙이려면 appendData를 사용합니다.",
      "用 loadData 以新结果替换当前行。用 appendData 将下一批行追加到现有列表。",
      "新しい取得結果で一覧を置き換えるには loadData を使います。現在の一覧に取得した行を追加するには appendData を使います。"],
    code: t => `// ${t(["Replace the current rows with the new result.",
  "새 조회 결과로 현재 행을 교체합니다.",
  "用新的查询结果替换当前行。",
  "現在の行を新しい取得結果に置き換えます。"])}
store.loadData([{orderId: "ORD-1002", product: "Notebook", quantity: 3}]);
// ${t(["Append the next batch to the existing rows.",
  "다음 조회 결과를 기존 행 뒤에 붙입니다.",
  "在现有行后追加下一批结果。",
  "次の取得結果を現在の行の末尾に追加します。"])}
store.appendData([{orderId: "ORD-1003", product: "Mug", quantity: 1}]);`, api: ["api-store"]
  },
  {
    tab: "data", scenario: "change", title: ["Change data","데이터 변경","修改数据","データを変更"],
    purpose: ["Add or update rows through the store connected to your grid.","그리드에 연결한 Store에서 행을 추가하거나 수정합니다.","通过连接表格的 Store 新增或修改行。","Grid に接続した Store で行を追加・更新します。"],
    explanation: ["When setValue changes a value, the Store normally notifies the grid immediately. After suspendEvents, values still change immediately and some validation callbacks are paused. Calling resumeEvents sends the pending changes together so the grid can reflect the final state. Use batch to group synchronous changes and automatically restore the previous notification state.",
      "보통 setValue로 값이 바뀔 때마다 Store가 그리드에 바로 알립니다. suspendEvents를 호출한 동안에도 값은 즉시 바뀌고 일부 검증 콜백은 중지됩니다. resumeEvents를 호출하면 밀린 변경 알림을 묶어서 보내 그리드가 최종 상태를 반영합니다. 여러 동기 변경을 묶을 때는 기존 알림 상태를 자동으로 복원하는 batch를 사용합니다.",
      "通常，setValue 更改值后，Store 会立即通知表格。调用 suspendEvents 后，值仍会立即更新，部分校验回调会暂停。调用 resumeEvents 会合并发送待处理的变更通知，让表格反映最终状态。使用 batch 可合并多项同步变更，并自动恢复原来的通知状态。",
      "通常、setValue で値が変わると、Store はグリッドにすぐ通知します。suspendEvents の間も値はすぐに変わり、一部の検証コールバックは一時停止します。resumeEvents を呼ぶと保留中の変更通知がまとめて送られ、グリッドに最終状態が反映されます。複数の同期変更をまとめるには、元の通知状態を自動で復元する batch を使います。"],
    code: t => `// ${t(["Group the row insertion and field updates. batch restores the previous notification state.",
  "행 추가와 값 변경을 묶습니다. batch는 작업이 끝나면 기존 알림 상태를 복원합니다.",
  "合并新增行与字段更新。batch 完成后会恢复原来的通知状态。",
  "行の追加と値の更新をまとめます。batch の完了後に元の通知状態が復元されます。"])}
store.batch(current => {
  const row = current.addRow();
  current.setValue(row, "product", "Insulated bottle");
  current.setValue(row, "quantity", 2);
});

// ${t(["To control notifications directly, always resume them in finally.",
  "알림을 직접 제어할 때는 finally에서 알림을 재개합니다.",
  "直接控制通知时，请在 finally 中恢复通知。",
  "通知を直接制御する場合は、finally で通知を再開します。"])}
store.suspendEvents();
try {
  store.setValue(0, "quantity", 5);
  store.setValue(1, "quantity", 6);
} finally {
  store.resumeEvents();
}

const sourceIndex = store.getSourceIndex(0);`, api: ["api-store"], demo: "editing", contract: "docs/usage.md#데이터-변경과-화면-반영"
  },
  {
    tab: "data", scenario: "read", title: ["Read displayed and original values", "표시 행과 원본 값 조회", "读取显示行和原始值", "表示行と元の値を取得"],
    purpose: ["Find an order in the current view and compare a change with the original.", "현재 화면의 주문을 찾아 수정값을 원본과 비교합니다.", "在当前视图中查找订单，并比较修改值和原始值。", "現在の表示から注文を見つけ、変更後の値と元の値を比較します。"],
    explanation: ["After sorting or filtering, getRowData reads by the visible row position. Use getSourceIndex to find its position in the source data and getOriginalValue to compare a field with its value before editing. The preview starts by increasing the first order's quantity by 1 so you can compare the two values.",
      "정렬이나 필터 후 getRowData에는 화면에 표시된 행의 위치를 전달합니다. 원본 데이터에서의 위치는 getSourceIndex로, 편집 전 필드 값은 getOriginalValue로 확인합니다. 미리보기는 수정 전후 값을 비교할 수 있도록 시작할 때 첫 주문의 수량을 1만큼 늘립니다.",
      "排序或筛选后，getRowData 按当前显示位置读取行。使用 getSourceIndex 查看它在原始数据中的位置，使用 getOriginalValue 查看编辑前的字段值。预览开始时将第一笔订单的数量加 1，便于比较修改前后的值。",
      "並べ替えや絞り込みの後、getRowData には表示上の行位置を渡します。元データでの位置は getSourceIndex、編集前のフィールド値は getOriginalValue で確認します。プレビューの開始時に最初の注文の数量を 1 増やすため、変更前後の値を比較できます。"],
    code: t => `// ${t(["Increase the first order's quantity by 1 to prepare the comparison.",
  "수정 전후 값을 비교할 수 있도록 첫 주문의 수량을 1만큼 늘립니다.",
  "将第一笔订单的数量加 1，以便比较修改前后的值。",
  "変更前後の値を比較できるように、最初の注文の数量を 1 増やします。"])}
const editedItemId = store.getRowData(0)?.itemId;
store.setValue(0, "quantity", Number(store.getValue(0, "quantity")) + 1);

store.setSort([{bind: "quantity", direction: "desc"}]);
// ${t(["After sorting, index 0 refers to the first displayed row.",
  "정렬 이후 인덱스 0은 화면에 표시된 첫 행을 가리킵니다.",
  "排序后，索引 0 指当前显示的第一行。",
  "並べ替え後のインデックス 0 は表示上の先頭行を指します。"])}
const row = store.getRowData(0);
const sourceIndex = store.getSourceIndex(0);
// ${t(["Read that row's quantity before tracked edits.",
  "같은 행의 편집 전 수량을 읽습니다.",
  "读取该行编辑前的数量。",
  "同じ行の編集前の数量を取得します。"])}
const original = store.getOriginalValue(0, "quantity");`, api: ["api-store"]
  },
  {
    tab: "columns", scenario: "columns", title: ["Bind and group columns","열 연결과 다단 헤더","绑定列与多级表头","列のバインドと多段ヘッダー"],
    purpose: ["Show JSON fields or calculated values and keep a key column visible while scrolling.","JSON 필드나 계산값을 표시하고 가로 스크롤 중에도 주요 열을 고정합니다.","显示 JSON 字段或计算值，让关键列在横向滚动时保持可见。","JSON フィールドや計算値を表示し、横スクロール中も重要な列を固定します。"],
    explanation: ["Use bind to connect a JSON field or provide a function that computes the value. Adjacent columns with the same parent label in their text arrays share a header. fixed keeps the specified column and every column to its left in place during horizontal scrolling.",
      "bind로 JSON 필드를 연결하거나, 함수를 지정해 계산한 값을 표시할 수 있습니다. 이웃한 열의 text 배열에서 상위 제목이 같으면 헤더가 합쳐집니다. fixed를 지정한 열과 왼쪽 열은 가로 스크롤 중에도 고정됩니다.",
      "通过 bind 可以关联 JSON 字段，也可以指定函数来计算显示值。相邻列的 text 数组若有相同父标题，会共享表头。横向滚动时，fixed 会固定指定列及其左侧各列。",
      "bind で JSON フィールドを関連付けたり、関数で計算した値を表示したりできます。隣り合う列の text 配列で親見出しが同じ場合、その見出しは結合されます。fixed を指定した列とその左側の列は、横スクロール中も固定されます。"],
    code: t => `// ${t(["Each object defines one column's heading, value, width, and other settings.",
  "배열의 각 객체에서 한 열의 제목, 표시할 값, 너비 등을 설정합니다.",
  "每个对象定义一列的标题、显示值、宽度等。",
  "配列の各オブジェクトで、1 列の見出し、表示する値、幅などを設定します。"])}
const columns = [
  // ${t(["fixed keeps this column and any columns to its left visible during horizontal scrolling.",
    "fixed는 이 열과 그 왼쪽 열을 가로 스크롤 중에도 고정합니다.",
    "横向滚动时，fixed 会固定此列及其左侧各列。",
    "fixed を指定すると、この列とその左側の列が横スクロール中も固定されます。"])}
  {bind: "orderId", text: ["ID", "Order no."], fixed: true, width: 128},
  // ${t(["Field names in bind read values from each JSON row.",
    "bind에 필드명을 지정하면 각 JSON 행에서 값을 읽습니다.",
    "bind 中的字段名用于读取每行 JSON 数据中的值。",
    "bind にフィールド名を指定すると、各 JSON 行から値を読み取ります。"])}
  // ${t(["Adjacent columns with the same first label in text share the Order header.",
    "이웃한 열의 text 배열에서 첫 제목이 같으면 상위 헤더 Order를 공유합니다.",
    "相邻列的 text 数组首项相同时，共用上层表头 Order。",
    "隣り合う列の text 配列の先頭が同じため、上位見出しの Order が結合されます。"])}
  {bind: "product", text: ["Order", "Product"], width: 180},
  {bind: "quantity", text: ["Order", "Quantity"], width: 110},
  // ${t(["A function in bind calculates the total from quantity and unit price.",
    "bind에 함수를 지정해 수량과 단가를 곱한 합계를 표시합니다.",
    "在 bind 中指定函数，用数量乘以单价计算并显示总额。",
    "bind に関数を指定し、数量と単価を掛けた合計を表示します。"])}
  {
    bind: ({store, row}) => Number(store.getValue(row, "quantity")) * Number(store.getValue(row, "price")),
    text: ["Order", "Total"], width: 110, displayType: "number"
  },
  {bind: "shipment", text: ["Delivery", "Status"], width: 180},
  {bind: "tracking", text: ["Delivery", "Tracking no."], width: 230},
  {bind: "carrier", text: ["Delivery", "Carrier"], width: 140},
  {bind: "region", text: ["Delivery", "Region"], width: 140},
  {bind: "delivered", text: ["Delivery", "Delivered at"], width: 180},
  {bind: "deliveryNote", text: ["Delivery", "Delivery note"], width: 180}
];
// ${t(["Pass the column definitions as the first argument to HGridX.",
  "열 정의 배열을 HGridX 생성자의 첫 번째 인수로 전달합니다.",
  "将列定义数组作为 HGridX 构造函数的第一个参数传入。",
  "列定義の配列を HGridX コンストラクターの第1引数に渡します。"])}
const grid = new HGridX(columns, store, {language: "$gridLanguage", headerHeight: [28, 32]});
grid.mount(host);`, api: ["api-columns"], demo: "large", contract: "docs/usage.md#열과-좌표"
  },
  {
    tab: "columns", scenario: "reorder",
    title: ["Reorder columns by dragging headers", "헤더 드래그로 열 순서 바꾸기", "拖动表头调整列顺序", "見出しをドラッグして列順を変える"],
    purpose: ["Let users arrange columns in the order they prefer.", "사용자가 원하는 순서로 열을 배치할 수 있습니다.", "用户可以按偏好调整列的顺序。", "利用者が好みの順序に列を配置できます。"],
    explanation: [
      "columnDraggable defaults to false, so dragging headers leaves the column order unchanged. Set it to true when creating the grid to enable drag reordering. In the preview, drag Product to the right half of Quantity to place it after Quantity. The order number header has noDrag enabled, so you cannot start a drag from it. Use Restore column order to return to the initial layout.",
      "columnDraggable의 기본값은 false입니다. 헤더를 드래그해 열 순서를 바꾸려면 그리드를 생성할 때 이 옵션을 true로 설정합니다. 미리보기에서 상품명 헤더를 수량 헤더의 오른쪽 절반에 놓아 보세요. 상품명 열이 수량 열 뒤로 이동합니다. 주문 번호 헤더는 noDrag가 설정되어 있어 그 헤더에서 드래그를 시작할 수 없습니다. 처음 열 순서로 복원 버튼을 누르면 원래 배치로 돌아갑니다.",
      "columnDraggable 默认为 false。要允许通过拖动表头调整列顺序，请在创建表格时将此选项设为 true。在预览中，将商品名称表头拖到数量表头的右半边，商品名称列会移到数量列之后。订单编号表头设置了 noDrag，无法从该表头开始拖动。点击恢复初始列顺序可恢复原始布局。",
      "columnDraggable の既定値は false です。見出しをドラッグして列順を変えられるようにするには、グリッドの作成時にこのオプションを true にします。プレビューで商品名の見出しを数量の見出しの右半分にドロップすると、商品名列が数量列の後ろに移動します。注文番号には noDrag が設定されているため、その見出しからドラッグを開始できません。元の列順に戻すボタンで初期配置に戻せます。"
    ],
    code: t => `const columns = [
  // ${t(["Prevent dragging the order number header.", "주문 번호 헤더에서 드래그를 시작하지 못하게 합니다.", "禁止从订单编号表头开始拖动。", "注文番号の見出しからドラッグを開始できないようにします。"])}
  {bind: "orderId", text: "Order no.", width: 125, noDrag: true},
  {bind: "product", text: "Product", width: 155},
  {bind: "quantity", text: "Quantity", width: 105},
  {bind: "price", text: "Unit price", width: 115}
];
// ${t(["Enable header dragging for column reordering.", "헤더를 드래그해 열 순서를 바꿀 수 있게 합니다.", "启用表头拖动以调整列顺序。", "見出しをドラッグして列順を変えられるようにします。"])}
const grid = new HGridX(columns, store, {language: "$gridLanguage", columnDraggable: true});
grid.mount(host);`, api: ["api-options", "api-columns"]
  },
  {
    tab: "columns", scenario: "columnhide",
    title: ["Resize, hide, and show columns", "열 너비 조정·숨기기·다시 표시하기", "调整列宽、隐藏和重新显示列", "列幅の調整・非表示・再表示"],
    purpose: ["Adjust a column with the mouse or with code. Setting its width to 0 hides it while keeping its data in the Store.",
      "마우스나 코드로 열 너비를 조정할 수 있습니다. 너비가 0이 되면 열이 숨겨지고 데이터는 Store에 남습니다.",
      "可用鼠标或代码调整列宽。列宽为 0 时，列会隐藏，数据仍保留在 Store 中。",
      "マウスやコードで列幅を調整できます。列幅を 0 にすると列は非表示になり、データは Store に残ります。"],
    explanation: ["Drag the right edge of the Product header to change its width. Drag it left until the column closes to hide it. To show it again, drag the left edge of the Quantity header to the right. In code, use width: 0 in the column definition or setColumnWidth after mounting. If a hidden column has no visible column to its right, use setColumnWidth to show it again.",
      "상품명 헤더의 오른쪽 가장자리를 드래그해 너비를 조정해 보세요. 열이 닫힐 때까지 왼쪽으로 끌면 상품명 열이 숨겨집니다. 다시 표시하려면 오른쪽에 있던 수량 헤더의 왼쪽 가장자리를 오른쪽으로 끌어 주세요. 코드에서는 열 정의에 width: 0을 지정하거나, 그리드를 연결한 뒤 setColumnWidth로 너비를 변경합니다. 숨긴 열의 오른쪽에 보이는 열이 없다면 setColumnWidth로 다시 표시할 수 있습니다.",
      "拖动商品名称表头的右边缘可调整列宽。向左拖至列宽为 0 即可隐藏该列。要重新显示，向右拖动数量表头的左边缘。通过代码操作时，可在列定义中设置 width: 0，或在挂载后调用 setColumnWidth。如果隐藏列右侧没有可见列，请用 setColumnWidth 重新显示。",
      "商品名の見出しの右端をドラッグすると列幅を調整できます。左へ幅が 0 になるまでドラッグすると非表示になります。再表示するには、右隣の数量の見出しの左端を右へドラッグします。コードでは列定義に width: 0 を指定するか、マウント後に setColumnWidth で列幅を変更します。右隣に表示中の列がない場合は setColumnWidth で再表示できます。"],
    code: t => `const productColumn = {bind: "product", text: ${JSON.stringify(t(["Product", "상품명", "商品名称", "商品名"]))}, width: 0};
const grid = new HGridX([productColumn, ...otherColumns], store, {language: "$gridLanguage"});
grid.mount(host);

const productIndex = grid.getColumnIndex("product");
grid.setColumnWidth(productIndex, 155);
grid.setColumnWidth(productIndex, 220);
grid.setColumnWidth(productIndex, 0);`, api: ["api-grid", "api-columns"]
  },
  {
    tab: "data", scenario: "filter", title: ["Sort and filter","정렬·필터","排序与筛选","並べ替えと絞り込み"],
    purpose: ["Show the rows you need in the order that makes comparison easier.","비교하기 쉬운 순서로 필요한 행을 찾아 표시합니다.","按便于比较的顺序显示所需行。","必要な行を比較しやすい順番で表示します。"],
    explanation: ["Users can sort and filter through the column header menu. For an app-controlled search, set the sort and filter on the Store, then read the result with getData. Use resetSort and resetFilter to clear the respective settings.",
      "사용자가 직접 조작할 때는 헤더 메뉴를 사용합니다. 앱에서 검색 조건을 제어할 때는 Store에 정렬·필터 조건을 지정하고 getData로 결과를 읽습니다. 정렬과 필터는 각각 resetSort와 resetFilter로 해제합니다.",
      "用户可以在表头菜单中排序和筛选。由应用控制查询时，在 Store 上设置排序和筛选，再用 getData 读取结果。分别用 resetSort 和 resetFilter 清除相应设置。",
      "利用者は列メニューで並べ替えや絞り込みができます。アプリから検索する場合は Store に条件を指定し、getData で結果を取得します。解除にはそれぞれ resetSort と resetFilter を使います。"],
    code: t => `grid.openHeaderOption();
// ${t(["Sort by quantity, then keep rows with at least two items.",
  "수량이 많은 순서로 정렬하고 수량이 2 이상인 행만 남깁니다.",
  "按数量降序排列，并保留数量至少为 2 的行。",
  "数量の多い順に並べ、数量が 2 以上の行だけを残します。"])}
store.setSort([{bind: "quantity", direction: "desc"}]);
store.filterData(row => row.quantity >= 2);
const displayedRows = store.getData();`, api: ["api-store"], demo: "basic", contract: "docs/usage.md#hgridxstore"
  },
  {
    tab: "data", scenario: "csv", title: ["Export the current view to CSV", "현재 조회 결과를 CSV로 내보내기", "将当前视图导出为 CSV", "現在の表示を CSV に出力"],
    purpose: ["Export orders in the current sort and filter order.", "현재 정렬·필터가 적용된 주문을 내보냅니다.", "按当前排序和筛选结果导出订单。", "現在の並べ替えと絞り込みの結果を出力します。"],
    explanation: ["When users download the current view, generate CSV with exportCsv and pass the resulting text and file name to downloadCsv. Set values to choose between stored values and the text shown in the grid.",
      "현재 조회 결과를 다운로드할 때 exportCsv로 CSV 문자열을 만들고 downloadCsv에 파일명과 함께 전달합니다. values에서 원래 저장값과 화면에 표시된 값 중 하나를 고릅니다.",
      "下载当前视图时，先用 exportCsv 生成 CSV 文本，再把文本和文件名传给 downloadCsv。用 values 选择存储值或表格中的显示值。",
      "現在の表示をダウンロードするときは exportCsv で CSV を生成し、文字列とファイル名を downloadCsv に渡します。values で保存値と画面の表示値を切り替えます。"],
    code: t => `import {downloadCsv} from "@hgridx/core";
// ${t(["Export the formatted cell values shown in the current view.",
  "현재 화면에 표시되는 형식으로 셀 값을 내보냅니다.",
  "按当前表格中的显示格式导出单元格值。",
  "現在の画面に表示されている形式でセルの値を出力します。"])}
const csv = grid.exportCsv({values: "display", bom: false});
downloadCsv(csv, "orders.csv");`, api: ["api-csv"]
  },
  {
    tab: "events", scenario: "selection", title: ["Select and copy","선택·복사","选择与复制","選択とコピー"],
    purpose: ["Try selecting separate cells and rectangular ranges in the preview.","미리보기에서 떨어진 셀을 각각 선택하거나 사각형 범위를 선택해 봅니다.","在预览中试着分别选择不相邻的单元格，或选择矩形区域。","プレビューで、離れたセルや長方形の範囲を選んでみます。"],
    explanation: ["You can also drag to select a range. Press Ctrl+C or ⌘C to copy. From code, pass display row and column indexes to selectRange. ensureCellVisible scrolls to a cell while keeping the current selection.",
      "드래그로 범위를 선택할 수도 있습니다. 복사는 Ctrl+C 또는 ⌘C를 누릅니다. 코드에서 선택하려면 selectRange에 화면 기준 행과 열 인덱스를 전달합니다. ensureCellVisible은 선택을 유지하면서 해당 셀로 스크롤합니다.",
      "也可以拖动选择区域。按 Ctrl+C 或 ⌘C 复制。通过代码选择时，把显示行列索引传给 selectRange。ensureCellVisible 会滚动至目标单元格并保留选区。",
      "ドラッグでも範囲を選択できます。Ctrl+C または ⌘C でコピーします。コードから選択するときは selectRange に表示上の行と列のインデックスを渡します。ensureCellVisible は選択を保ったままセルまでスクロールします。"],
    code: t => `// ${t(["Select columns 0 through 2 of the first displayed row.",
  "첫 표시 행의 0번부터 2번 열까지 선택합니다.",
  "选中首个显示行中索引为 0 至 2 的列。",
  "最初の表示行の列 0 から列 2 までを選択します。"])}
grid.selectRange(0, 0, 0, 2);
// ${t(["Scroll to the last cell while keeping the range selected.",
  "선택을 유지하면서 범위의 마지막 셀이 보이게 스크롤합니다.",
  "滚动到范围中的最后一格，并保留选区。",
  "選択を保ったまま範囲の最後のセルまでスクロールします。"])}
grid.ensureCellVisible(0, 2);
const cells = grid.getSelectedCells();`, api: ["api-grid"], demo: "basic", contract: "docs/usage.md#선택과-스크롤"
  },
  {
    tab: "editing", scenario: "edit", title: ["Edit cells","셀 편집","编辑单元格","セルを編集"],
    purpose: ["Edit quantity with a number editor, product name with a text editor, and delivery date with a date editor.","수량은 숫자, 상품명은 문자열, 배송완료일은 날짜 편집기로 수정합니다.","使用数字编辑器修改数量、文本编辑器修改商品名称、日期编辑器修改送达日期。","数量は数値、商品名はテキスト、配達完了日は日付エディターで編集します。"],
    explanation: ["Set editType on a column to decide how users can change its values. Enter, F2, double-click, or startEdit opens an editor. Enter commits and Esc cancels. To choose an editor per cell, pass an editType function. It receives {store, row, col, bind} for a cell linked to a field and returns an editor name, a configuration object, or null for a read-only cell.",
      "어떤 방식으로 값을 수정할지 정할 때는 열 정의에 editType을 지정합니다. Enter·F2·더블클릭 또는 startEdit로 편집을 시작합니다. Enter로 반영하고 Esc로 취소합니다. 셀마다 편집기를 고르려면 editType에 함수를 지정합니다. 함수는 필드에 연결된 셀의 {store, row, col, bind}를 받아 편집기 이름이나 설정 객체를 반환합니다. null을 반환하면 해당 셀은 읽기 전용입니다.",
      "通过列定义中的 editType 决定用户如何修改值。按 Enter、F2、双击或调用 startEdit 进入编辑。Enter 提交，Esc 取消。若要逐格选择编辑器，可将 editType 设为函数。函数接收关联字段的单元格的 {store, row, col, bind}，返回编辑器名称、配置对象，或返回 null 将单元格设为只读。",
      "値の編集方法は列定義の editType で指定します。Enter、F2、ダブルクリック、または startEdit で編集を開始します。Enter で確定し、Esc で取り消します。セルごとにエディターを選ぶには、editType に関数を指定します。関数はフィールドに対応するセルの {store, row, col, bind} を受け取り、エディター名または設定オブジェクトを返します。null を返すと読み取り専用になります。"],
    code: t => `const columns = [
  {bind: "product", text: "Product", editType: "text"},
  {
    bind: "quantity",
    text: "Quantity",
    // ${t(["Allow numbers from 0 to 100 in the first displayed row. Other rows are read-only.",
      "첫 표시 행에서 0부터 100까지 입력할 수 있습니다. 나머지 행은 읽기 전용입니다.",
      "只允许首个显示行输入 0 到 100 的数值。其余行只读。",
      "最初の表示行は 0〜100 の数値を入力できます。ほかの行は読み取り専用です。"])}
    editType: ({row}) => row === 0 ? {type: "number", min: 0, max: 100} : null
  },
  // ${t(["Use YYYY-MM-DD strings for the delivery dates.", "배송완료일은 YYYY-MM-DD 문자열로 다룹니다.", "送达日期使用 YYYY-MM-DD 字符串。", "配達完了日は YYYY-MM-DD 形式の文字列で扱います。"])}
  {bind: "delivered", text: "Delivery date", editType: "date"}
];`, api: ["api-columns", "api-formats"], demo: "editing", contract: "docs/cell-editing.md"
  },
  {
    tab: "events", scenario: "events", title: ["Handle events","이벤트","处理事件","イベントを扱う"],
    purpose: ["Use grid.on to respond to selection and click events.","선택과 클릭 이벤트는 grid.on으로 구독합니다.","使用 grid.on 订阅选择和点击事件。","選択やクリックのイベントは grid.on で購読します。"],
    explanation: ["When the view closes, call the function returned by grid.on to unsubscribe.",
      "화면을 닫을 때는 grid.on이 반환한 함수로 구독을 해제합니다.",
      "关闭视图时，调用 grid.on 返回的函数取消订阅。",
      "画面を閉じるときは grid.on の戻り値の関数で購読を解除します。"],
    code: t => `// ${t(["Keep the unsubscribe functions returned when you register handlers.",
  "처리 함수를 등록할 때 반환되는 구독 해제 함수를 보관합니다.",
  "保留注册处理函数时返回的取消订阅函数。",
  "ハンドラー登録時に返る購読解除関数を保持します。"])}
const stopSelection = grid.on("cellSelectionChange", ({selectedCells}) => {
  console.log(selectedCells.length);
});
const clickEvents = ["cellClick", "cellDblClick", "headerClick", "headerDblClick"];
const stopClicks = clickEvents.map(type => grid.on(type, event => {
  const {row, col, value} = event;
  console.log(type, row, col, "text" in event ? event.text : value);
}));

// ${t(["Call these when the view no longer needs the handlers.",
  "화면에서 이벤트 구독이 더 필요하지 않을 때 호출합니다.",
  "视图不再需要这些处理函数时调用。",
  "画面でハンドラーが不要になったときに呼び出します。"])}
function unsubscribe() {
  stopSelection();
  stopClicks.forEach(stop => stop());
}`, api: ["api-events"], contract: "docs/usage.md#이벤트와-편집"
  },
  {
    tab: "columns", scenario: "format", title: ["Format and align values","값 표시 형식과 정렬","值格式与对齐","値の表示形式と揃え方"],
    purpose: ["Format a value for display while keeping the stored value available for calculations and editing.","계산과 편집에 쓰는 저장값을 유지하면서 화면 표시 형식을 지정합니다.","设置值的显示格式，同时保留可用于计算和编辑的存储值。","計算や編集で使う保存値を保持したまま、画面での表示形式を指定します。"],
    explanation: ["To change how a value looks, set displayType and alignment on the column definition. Use align for cells, headerAlign for the heading, and numberFormat for numeric punctuation and precision. Use combo with comboOptions to show labels for stored codes.",
      "열 정의에서 displayType과 정렬 옵션을 설정하면 저장값을 유지하면서 화면 표시를 바꿀 수 있습니다. align은 셀, headerAlign은 헤더에 적용되며 numberFormat으로 천 단위 구분과 소수 자릿수를 지정합니다. 저장된 코드에 맞는 이름은 combo와 comboOptions로 표시합니다.",
      "在列定义中设置 displayType 和对齐方式，可以保留存储值并改变显示效果。align 用于单元格，headerAlign 用于表头，numberFormat 控制千位分隔和小数位数。使用 combo 和 comboOptions 显示存储代码对应的名称。",
      "列定義の displayType と揃え方を指定すると、保存値を保ったまま表示を変えられます。align はセル、headerAlign は見出しに適用し、numberFormat は桁区切りや小数桁を指定します。保存コードに対応する表示名には combo と comboOptions を使います。"],
    code: t => `const quantityColumn = {
  bind: "quantity",
  text: "Quantity",
  // ${t(["Right-align numbers in the body and center the heading.",
    "본문의 숫자는 오른쪽에, 헤더는 가운데에 맞춥니다.",
    "正文数字右对齐，表头居中。",
    "本文の数値を右揃えにし、見出しを中央に揃えます。"])}
  align: "right",
  headerAlign: "center",
  // ${t(["Display thousands separators and no decimal places.",
    "천 단위로 구분하고 소수 자리는 표시하지 않습니다.",
    "显示千位分隔符，不显示小数位。",
    "桁区切りを入れ、小数部分を表示しません。"])}
  displayType: {type: "numberFormat", format: "#,##0"}
};

const shipmentColumn = {
  bind: "shipment",
  text: ${JSON.stringify(t(["Delivery status", "배송 상태", "配送状态", "配送状況"]))},
  // ${t(["Keep the stored codes and display the corresponding labels.",
    "저장된 코드는 유지하고 화면에는 해당하는 상태 이름을 표시합니다.",
    "保留存储代码，并在界面上显示对应的状态名称。",
    "保存コードを保持し、画面には対応する配送状況の表示名を表示します。"])}
  displayType: "combo",
  comboOptions: [
    ${shipmentOptions.map(code => `{code: ${JSON.stringify(code)}, label: ${JSON.stringify(t(values[code]))}}`).join(",\n    ")}
  ]
};`, api: ["api-columns", "api-formats"], demo: "basic"
  },
  {
    tab: "columns", scenario: "headercheckbox",
    title: ["Add a header checkbox", "헤더에 체크박스 넣기", "添加表头复选框", "見出しにチェックボックスを追加する"],
    purpose: ["Put a checkbox in the header and use its change event to update the example rows.",
      "헤더에 체크박스를 넣고 change 이벤트로 예제 행을 변경합니다.",
      "在表头添加复选框，通过 change 事件更新示例行。",
      "見出しにチェックボックスを置き、change イベントで例の行を更新します。"],
    explanation: ["To place a select-all checkbox in a column heading, register headerRender before calling mount. Each time the header is rebuilt, use getHeaderContentElement to find the new content area and replace its contents with one checkbox so the grid sizes and centers it like the body checkboxes.",
      "헤더에 전체 선택 체크박스를 넣으려면 mount 전에 headerRender를 등록합니다. 헤더가 다시 그려질 때마다 getHeaderContentElement로 새 내용 영역을 가져와 체크박스 하나를 넣으면 그리드가 본문과 같은 크기로 가운데에 배치합니다.",
      "要在表头放置全选复选框，请在 mount 前注册 headerRender。每次重建表头时，用 getHeaderContentElement 取得新内容区域并放入一个复选框，表格会以与正文相同的大小居中显示它。",
      "見出しに全選択チェックボックスを置くには、mount の前に headerRender を登録します。見出しが再生成されるたびに getHeaderContentElement で新しい内容領域を取得してチェックボックスをひとつ入れると、本文と同じ大きさで中央に配置されます。"],
    code: t => `// columns: {bind: "checked", align: "center", displayType: "checkbox"}
// ${t(["Register before mounting so the checkbox appears on the first render as well.",
  "첫 렌더링에도 체크박스가 표시되도록 마운트 전에 등록합니다.",
  "在挂载前注册，让复选框在首次渲染时就显示。",
  "最初の描画でもチェックボックスが表示されるように、マウント前に登録します。"])}
grid.on("headerRender", () => {
  const content = grid.getHeaderContentElement(grid.getColumnIndex("checked"));
  if (!content) return;
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.setAttribute("aria-label", "Select all example rows");
  checkbox.checked = store.getData().every(row => row.checked === 1);
  // ${t(["Write the header checkbox state to each row through the Store.",
    "헤더 체크박스의 상태를 Store를 통해 각 행에 반영합니다.",
    "通过 Store 将表头复选框的状态写入各行。",
    "見出しのチェック状態を Store 経由で各行に反映します。"])}
  checkbox.addEventListener("change", () => {
    for (let row = 0; row < store.getRowCount(); row++) {
      store.setValue(row, "checked", Number(checkbox.checked));
    }
  });
  content.replaceChildren(checkbox);
});
grid.mount(container);`, contract: "docs/usage.md#헤더-내용-꾸미기"
  },
  {
    tab: "columns", scenario: "style", title: ["Style cells based on their values","값에 따라 셀 스타일 지정","根据值设置单元格样式","値に応じてセルのスタイルを指定する"],
    purpose: ["Highlight individual cells, such as orders with low quantities.","수량이 적은 주문처럼 특정 조건을 충족하는 셀을 강조합니다.","突出显示符合条件的单元格，例如数量较少的订单。","数量が少ない注文など、条件に合うセルを強調します。"],
    explanation: ["Use a color function when the text color depends on the data in each row. A color function receives {store, row, col, bind}. store is the connected HGridXStore, row is the current display row index after sorting and filtering, and col is the current column index. Both indexes start at 0. bind is the linked field name and is undefined for a calculated column or a column without a field. In this example, the function reads the quantity from the store and returns a CSS color for quantities below 3. Returning null uses the default text color.",
      "행의 값에 따라 글자색을 바꾸려면 color에 함수를 전달합니다. color 함수는 {store, row, col, bind}를 받습니다. store는 연결된 HGridXStore, row는 정렬·필터가 반영된 표시 행 인덱스, col은 현재 열 인덱스입니다. 두 인덱스는 0부터 시작합니다. bind는 연결된 필드명이며, 계산 열이나 필드를 지정하지 않은 열에서는 undefined입니다. 아래 함수는 Store에서 수량을 읽어 3 미만인 셀의 글자색을 바꿉니다. null을 반환하면 기본 글자색을 사용합니다.",
      "文字颜色取决于各行的数据时，将函数传给 color。color 函数接收 {store, row, col, bind}。store 是关联的 HGridXStore，row 是排序和筛选后的显示行索引，col 是当前列索引。两个索引均从 0 开始。bind 是关联字段名，计算列或未指定字段的列中为 undefined。示例从 Store 读取数量，小于 3 时返回 CSS 颜色。返回 null 时使用默认文字颜色。",
      "行の値に応じて文字色を変えるには color に関数を渡します。color の関数は {store, row, col, bind} を受け取ります。store は接続先の HGridXStore、row は並べ替えと絞り込みを反映した表示行インデックス、col は現在の列インデックスです。両方とも 0 始まりです。bind は対応するフィールド名で、計算列やフィールド指定のない列では undefined になります。例では Store から数量を読み取り、3 未満なら CSS の色を返します。null を返すと既定の文字色が適用されます。"],
    code: t => `const quantityColumn = {
  bind: "quantity",
  text: "Quantity",
  color: ({store, row, bind}) => {
    if (bind === undefined) return null;
    // ${t(["Read the quantity at the displayed row index. Return null to keep the default color.",
      "표시 행 인덱스로 수량을 읽습니다. null을 반환하면 기본색을 사용합니다.",
      "按显示行索引读取数量。返回 null 时使用默认颜色。",
      "表示行インデックスで数量を読みます。null を返すと既定色が適用されます。"])}
    const quantity = store.getValue(row, bind);
    return typeof quantity === "number" && quantity < 3 ? "crimson" : null;
  }
};`, api: ["api-columns", "api-formats"]
  },
  {
    tab: "columns", scenario: "render", title: ["Render custom cell content","셀 내용 직접 그리기","自定义单元格内容","セルの内容をカスタマイズする"],
    purpose: ["Show a stock status badge next to each product name in the same cell.","상품명 옆에 재고 상태 배지를 같은 셀에 표시합니다.","在同一个单元格中，在商品名称旁显示库存状态徽标。","商品名の横に在庫状況のバッジを同じセル内で表示します。"],
    explanation: ["Use cellRenderCallback to build markup from the cell value. Replace the existing contents because the grid can reuse the same cell element when scrolling. If you add subscriptions or listeners that need to be released, return a cleanup function.",
      "셀 값을 HTML 요소로 꾸미려면 cellRenderCallback으로 내용 영역을 구성합니다. 스크롤 중 같은 셀 요소가 재사용될 수 있으므로 기존 내용을 새 요소로 교체합니다. 해제가 필요한 구독이나 리스너를 추가했다면 정리 함수를 반환합니다.",
      "要用 HTML 元素呈现单元格的值，请在 cellRenderCallback 中构建内容。滚动时可能复用同一单元格元素，因此用新元素替换原内容。若添加需要释放的订阅或监听器，请返回清理函数。",
      "セルの値を HTML 要素で装飾するには cellRenderCallback で内容を作ります。スクロール中にセル要素が再利用されるため、既存の内容を新しい要素に置き換えます。解除が必要な購読やリスナーを追加したらクリーンアップ関数を返します。"],
    code: t => `const productColumn = {
  bind: "product",
  cellRenderCallback({cellElement, value, store, row}) {
    const label = document.createElement("span");
    label.textContent = String(value ?? "");
    const lowStock = Number(store.getValue(row, "quantity")) < 3;
    const badge = document.createElement("span");
    badge.textContent = lowStock
      ? ${JSON.stringify(t(["Low stock", "재고 부족", "库存不足", "在庫少"] as const))}
      : ${JSON.stringify(t(["In stock", "재고 있음", "有库存", "在庫あり"] as const))};
    Object.assign(badge.style, {
      display: "inline-block", marginInlineStart: "0.5em", padding: "0 0.45em",
      borderRadius: "999px", fontSize: "0.8em", fontWeight: "600",
      color: lowStock ? "#92400e" : "#166534",
      backgroundColor: lowStock ? "#fef3c7" : "#dcfce7"
    });
    // ${t(["Replace the old content so recycled cells show only the current value.",
      "재사용된 셀에도 현재 값만 표시되도록 기존 내용을 교체합니다.",
      "替换旧内容，让复用的单元格只显示当前值。",
      "再利用されたセルにも現在の値だけが表示されるよう、既存の内容を置き換えます。"])}
    cellElement.replaceChildren(label, badge);
  }
};`, api: ["api-columns", "api-formats"]
  },
  {
    tab: "editing", scenario: "storeevents",
    title: ["Data change events", "데이터 변경 이벤트", "数据变更事件", "データ変更イベント"],
    purpose: ["Use store.on to observe value changes before and after they reach the Store.", "store.on으로 값이 Store에 반영되기 전과 후를 확인합니다.", "使用 store.on 观察值写入 Store 前后的变化。", "store.on で値が Store に反映される前後を確認します。"],
    explanation: [
      "Use beforeValueChange to apply the same validation rule when a cell edit is committed or app code calls store.setValue(). In the preview, Increase quantity logs beforeValueChange followed by valueChange. When you try a negative quantity, beforeValueChange returns false and the Store keeps the previous value.",
      "beforeValueChange에 검증 규칙을 등록하면 셀 편집을 확정할 때와 앱 코드에서 store.setValue()를 호출할 때 모두 같은 규칙이 적용됩니다. 미리보기에서 수량 늘리기를 누르면 beforeValueChange와 valueChange가 차례로 기록됩니다. 음수 수량을 시도하면 beforeValueChange가 false를 반환해 기존 값을 유지합니다.",
      "在 beforeValueChange 中注册验证规则后，提交单元格编辑或由应用代码调用 store.setValue() 时都会应用同一规则。在预览中点击增加数量，依次记录 beforeValueChange 和 valueChange。尝试输入负数数量时，beforeValueChange 返回 false，Store 保留旧值。",
      "beforeValueChange に検証ルールを登録すると、セルの編集を確定するときも、アプリから store.setValue() を呼び出すときも同じルールが適用されます。プレビューで数量を増やすと beforeValueChange、valueChange の順に記録されます。負の数量を試すと beforeValueChange が false を返し、元の値が維持されます。"
    ],
    code: t => `// ${t(["Check the proposed quantity before applying it.", "수량을 반영하기 전에 새 값을 검사합니다.", "写入前检查新数量。", "反映前に新しい数量を確認します。"])}
const stopValidation = store.on("beforeValueChange", (_, {bind, oldValue, newValue}) => {
  if (bind !== "quantity") return;
  const allowed = Number(newValue) >= 0;
  console.log("beforeValueChange", oldValue, newValue, allowed);
  return allowed;
});

// ${t(["Read the previous and new values after the change.", "값이 바뀐 뒤 변경 전후 값을 읽습니다.", "变更后读取旧值和新值。", "変更後に変更前と変更後の値を読み取ります。"])}
const stopLogging = store.on("valueChange", (_, {bind, oldValue, newValue}) => {
  if (bind === "quantity") console.log("valueChange", oldValue, newValue);
});

// ${t(["Each call to store.on() returns a function that removes that subscription.", "store.on()은 호출할 때마다 해당 구독을 해제하는 함수를 반환합니다.", "每次调用 store.on() 都会返回一个用于取消该订阅的函数。", "store.on() を呼ぶたびに、その購読を解除する関数が返ります。"])}
// ${t(["Call these functions when the view closes.", "화면을 닫을 때 아래 함수들을 호출합니다.", "关闭视图时调用以下函数。", "画面を閉じるときに以下の関数を呼び出します。"])}
// stopValidation();
// stopLogging();`, api: ["api-store-events"]
  },
  {
    tab: "editing", scenario: "save", title: ["Collect and save changes","변경 내역 수집과 저장","收集并保存变更","変更を収集して保存する"],
    purpose: ["Keep a separate record of changes (additions, edits, and deletions) for later use.","변경 내역(추가, 수정, 삭제)을 따로 보관해 활용할 수 있습니다.","可以单独保存变更记录（新增、修改、删除），以便日后使用。","変更履歴（追加、編集、削除）を別に保存し、あとで活用できます。"],
    explanation: ["When the user saves, first commit any cell still being edited. Stop if validation rejects the edit or there are no changes. Read addedData, updatedData, and deletedData with getUpdatedDataObject and pass them to your app's saveToApp function.",
      "저장 버튼을 누르면 편집 중인 셀의 값을 먼저 반영합니다. 검증에서 거부되거나 변경 내역이 없으면 저장을 중단합니다. getUpdatedDataObject에서 addedData, updatedData, deletedData를 가져와 앱의 saveToApp 함수에 전달합니다.",
      "用户保存时，先提交仍在编辑的单元格。验证拒绝或没有变更时停止保存。用 getUpdatedDataObject 取得 addedData、updatedData 和 deletedData，再传给应用的 saveToApp 函数。",
      "保存時は編集中のセルを先に確定します。検証で拒否された場合や変更がない場合は保存を中止します。getUpdatedDataObject で addedData、updatedData、deletedData を取得し、アプリの saveToApp に渡します。"],
    code: t => `async function saveOrders() {
  // ${t(["Include the active edit only after it passes validation.",
    "편집 중인 값은 검증을 통과한 뒤 변경 목록에 포함합니다.",
    "当前编辑通过验证后才计入变更。",
    "編集中の値は検証を通過した後で変更一覧に含めます。"])}
  if (grid.isEditing() && !grid.commitEdit()) return;
  if (!store.hasChanges()) return;
  // ${t(["Hand the Store's change lists to the app's save function.",
    "Store의 변경 목록을 앱의 저장 함수에 넘깁니다.",
    "将 Store 的变更列表交给应用的保存函数。",
    "Store の変更一覧をアプリの保存関数に渡します。"])}
  await saveToApp(store.getUpdatedDataObject());
}`, api: ["api-grid", "api-store"], demo: "editing"
  },
  {
    tab: "large-data", scenario: "virtual", title: ["Virtualize rows and columns","행·열 가상화","行列虚拟化","行と列の仮想化"],
    purpose: ["Keep the number of DOM elements small when displaying large datasets or wide tables.","행이나 열이 많은 화면에서도 DOM 요소 수를 줄입니다.","展示大量行或宽表格时，减少 DOM 元素数量。","行や列の多い表でも DOM 要素の数を抑えます。"],
    explanation: ["When a table grows, keep the full dataset in the Store and let the grid draw the part it needs. overscanRows adds a buffer above and below the visible rows. For wide tables, enable columnVirtualScroll to draw only the needed body columns while keeping fixed columns visible.",
      "행이 많아지면 전체 데이터는 Store에 두고 그리드가 필요한 영역만 그리도록 합니다. overscanRows는 화면 위아래에 미리 그릴 행 수를 정합니다. 열이 많으면 columnVirtualScroll로 필요한 본문 열만 그리면서 고정 열을 계속 표시할 수 있습니다.",
      "数据量大时，将完整数据保留在 Store 中，仅绘制所需区域。overscanRows 指定可见范围上下的缓冲行数。列较多时，开启 columnVirtualScroll 仅绘制所需正文列，并继续显示固定列。",
      "データ量が増えたら、全データは Store に保持し、必要な範囲だけを描画します。overscanRows は表示範囲の上下に事前描画する行数です。列が多い場合は columnVirtualScroll で必要な本文列だけを描画し、固定列は表示し続けます。"],
    code: t => `const grid = new HGridX(columns, store, {
  language: "$gridLanguage",
  // ${t(["Draw up to 10 extra rows above and below the visible area.",
    "화면 위아래에 각각 최대 10개 행을 미리 그립니다.",
    "在可见范围上下各预绘制最多 10 行。",
    "表示範囲の上下にそれぞれ最大 10 行を事前描画します。"])}
  overscanRows: 10,
  // ${t(["Virtualize body columns and keep fixed columns visible.",
    "본문 열을 가상화하고 고정 열을 계속 표시합니다.",
    "虚拟化正文列，并继续显示固定列。",
    "本文の列を仮想化し、固定列は表示し続けます。"])}
  columnVirtualScroll: true
});
grid.mount(host);`, api: ["api-options"], demo: "large"
  },
  {
    tab: "large-data", scenario: "scroll", title: ["Find the visible row range","화면에 보이는 행 범위 확인","查看可见行范围","表示行範囲を確認する"],
    purpose: ["Check which rows are visible as you scroll.","스크롤하면서 현재 화면에 보이는 행 범위를 확인합니다.","滚动时查看当前可见的行范围。","スクロール中に現在の表示行範囲を確認します。"],
    explanation: ["Use getViewportInfo when an on-screen counter or another control needs the visible row range. The return value excludes buffered rows, and visibleEndRowExclusive points just past the range.",
      "현재 화면의 행 범위를 카운터나 다른 화면 요소에 표시하려면 getViewportInfo로 읽습니다. 미리 그린 여유 행은 범위에서 빠지고, visibleEndRowExclusive는 범위 바로 다음의 인덱스입니다.",
      "需要在计数器或其他控件中显示可见行范围时，使用 getViewportInfo。返回范围不含缓冲行，visibleEndRowExclusive 指向范围结束后的索引。",
      "カウンターなどに表示行範囲を表示する場合は getViewportInfo で取得します。余裕行は含まず、visibleEndRowExclusive は範囲直後のインデックスです。"],
    code: t => `const grid = new HGridX(columns, store, {language: "$gridLanguage"});
grid.mount(host);
// ${t(["Read the visible range after mounting, excluding buffered rows.",
  "마운트 후 여유 행을 제외한 실제 표시 범위를 읽습니다.",
  "挂载后读取实际可见范围，不含缓冲行。",
  "マウント後に余裕行を除いた表示範囲を取得します。"])}
const viewport = grid.getViewportInfo();
if (viewport) {
  console.log(viewport.visibleStartRow, viewport.visibleEndRowExclusive);
}`, api: ["api-grid", "api-events"], demo: "large"
  },
  {
    tab: "large-data", scenario: "navigation",
    title: ["Scroll to a cell or column", "원하는 셀과 열로 이동", "滚动到指定单元格或列", "指定したセルや列へスクロール"],
    purpose: ["Bring a cell or column into view from an external control.", "버튼으로 원하는 셀이나 열이 보이도록 스크롤합니다.", "通过按钮将指定单元格或列滚动到可见范围。", "ボタン操作で指定したセルや列を表示範囲に入れます。"],
    explanation: [
      "Pass zero-based display row and column indexes to ensureCellVisible. The grid scrolls vertically and horizontally as needed to reveal the cell. Use ensureColumnVisible to reveal a column while keeping the vertical position.",
      "ensureCellVisible에는 0부터 시작하는 표시 행과 열 번호를 전달합니다. 지정한 셀이 보이도록 필요한 만큼 세로와 가로로 스크롤합니다. ensureColumnVisible은 세로 위치를 유지하면서 지정한 열이 보이도록 가로로 스크롤합니다.",
      "向 ensureCellVisible 传入从 0 开始的显示行和列索引，表格会按需纵向和横向滚动以显示该单元格。ensureColumnVisible 只横向滚动以显示指定列，并保持纵向位置。",
      "ensureCellVisible には 0 始まりの表示行と列のインデックスを渡します。セルが見えるように必要な分だけ縦横にスクロールします。ensureColumnVisible は縦位置を維持したまま、指定した列が見えるように横スクロールします。"
    ],
    api: ["api-grid"]
  },
  {
    tab: "widgets", scenario: "widget", title: ["HGridXWidget", "HGridXWidget", "HGridXWidget", "HGridXWidget"],
    highlights: ["gridOptions", "summary", "slots", "topLeft", "bottomRight", "selectRange", "mount", "redraw"],
    purpose: [
      "Add CSV export and a filter toggle to the toolbar, and display selection summaries in the footer. Place custom buttons or other DOM elements in the top-left and bottom-right slots.",
      "상단 도구 모음에서 CSV를 내려받거나 필터를 열고 닫을 수 있고, 하단에서는 선택한 셀의 집계를 확인할 수 있습니다. 왼쪽 위와 오른쪽 아래 슬롯에는 버튼이나 상태 문구 같은 사용자 정의 요소를 넣을 수 있습니다.",
      "通过顶部工具栏下载 CSV 或打开和关闭筛选器，在底部查看所选单元格的汇总。左上角和右下角的插槽可以放置按钮、状态文字等自定义元素。",
      "上部のツールバーで CSV をダウンロードしたり、絞り込みを開閉したりできます。下部には選択したセルの集計が表示されます。左上と右下のスロットには、ボタンやステータス表示などの独自の要素を配置できます。"
    ],
    explanation: [
      "Mount HGridXWidget with column definitions and a Store. The toolbar and footer each have a minimum height of 40px. Slot elements are sized by their content and CSS, and taller or wrapped content can make either area grow. Use the controls above the grid to toggle the CSV button, filter button, SUM, and both slots. The footer SUM control selects three quantity cells so you can compare the footer before and after the change.",
      "열 정의와 Store를 전달해 HGridXWidget을 연결합니다. 상단 도구 모음과 하단 영역의 최소 높이는 각각 40px입니다. 슬롯 요소의 높이는 내용과 CSS에 따라 정해지며, 내용이 크거나 여러 줄로 표시되면 해당 영역도 높아집니다. 그리드 위의 동작 버튼으로 CSV 버튼, 필터 버튼, SUM, 상단·하단 슬롯을 각각 켜고 끌 수 있습니다. ‘하단 SUM 표시’ 버튼을 누르면 수량 셀 세 개가 선택되어 하단 집계 표시를 비교할 수 있습니다.",
      "传入列定义和 Store 来挂载 HGridXWidget。顶部工具栏和底部区域的最小高度均为 40px。插槽元素的高度由内容和 CSS 决定，内容较高或换行时，对应区域也会增高。使用表格上方的按钮分别切换 CSV 按钮、筛选按钮、SUM 和上下插槽。点击控制底部 SUM 显示的按钮时会选中三个数量单元格，便于比较底部汇总。",
      "列定義と Store を渡して HGridXWidget を取り付けます。上部のツールバーと下部領域の最小の高さはそれぞれ 40px です。スロット要素の高さは内容と CSS で決まり、内容が高い場合や折り返す場合は領域も高くなります。グリッドの上にあるボタンで CSV ボタン、絞り込みボタン、SUM、上下のスロットを切り替えられます。下部の SUM 表示を切り替えるボタンを押すと数量セルが 3 つ選択され、集計表示を比較できます。"
    ],
    code: `import {HGridXWidget} from "@hgridx/core";

const options = {gridOptions: {language: "$gridLanguage"}};
let widget = new HGridXWidget(columns, store, options);
widget.mount(host);`, api: ["api-options", "api-widgets", "api-widget-options"], contract: "docs/widgets.md"
  },
  {
    tab: "widgets", scenario: "paging", title: ["HGridXPagingWidget", "HGridXPagingWidget", "HGridXPagingWidget", "HGridXPagingWidget"],
    highlights: ["page", "pageSize", "pageSizeOptions", "setPage", "setPageSize", "mount"],
    exampleTitle: ["Split a full dataset into pages", "전체 데이터를 페이지로 나누기", "将完整数据分成多页", "全件データをページに分ける"],
    previewLabel: ["Preview (full dataset)", "미리보기(전체 데이터)", "预览（完整数据）", "プレビュー（全件データ）"],
    purpose: ["Add paging to a read-only list. Pass the full array if all rows are already available, or use a loader to fetch the rows for each requested page.",
      "조회용 목록에 페이지 이동을 추가합니다. 전체 행을 이미 불러왔다면 배열을 전달하고, 페이지마다 조회해야 한다면 loader로 해당 페이지의 행을 가져옵니다.",
      "为只读列表添加分页。已有全部数据时传入完整数组，需要逐页查询时用 loader 获取所请求页的数据。",
      "読み取り専用の一覧にページ移動を追加します。全件を取得済みなら配列を渡し、ページごとに取得する場合は loader で要求されたページの行を取得します。"],
    explanation: ["When all rows are already available, pass the full array to HGridXPagingWidget. It takes the current page from that array and sorts or filters only that page. Use read-only columns without editType for both paging modes.",
      "전체 행을 이미 불러온 경우 HGridXPagingWidget에 배열을 한 번에 전달합니다. 위젯은 배열에서 현재 페이지의 행을 꺼내며 정렬과 필터도 해당 페이지에만 적용합니다. 두 페이징 방식 모두 editType을 지정하지 않은 조회용 열을 사용합니다.",
      "已有完整数据时，将整个数组传给 HGridXPagingWidget。组件从数组中读取当前页，排序和筛选也仅作用于该页。两种分页方式均使用未设置 editType 的只读列。",
      "全行を取得済みの場合は、配列全体を HGridXPagingWidget に渡します。現在のページを配列から取り出し、そのページだけを並べ替えたり絞り込んだりします。どちらの方式でも editType を設定しない読み取り専用の列を使います。"],
    code: t => `import {HGridXPagingWidget} from "@hgridx/core";

// ${t(["Start at page 2 with five rows per page from the in-memory orders array.",
  "메모리의 주문 배열에서 페이지당 5행을 사용하며 2페이지부터 표시합니다.",
  "从内存订单数组中每页读取 5 行，从第 2 页开始显示。",
  "メモリ内の注文配列を 1 ページ 5 行に分け、2 ページ目から表示します。"])}
const widget = new HGridXPagingWidget(columns, orders, {
  gridOptions: {language: ${JSON.stringify(t(gridCodes))}},
  page: 2,
  pageSize: 5,
  pageSizeOptions: [5, 10, 20]
});
const logger = ({page, pageSize, total}) => console.log(page, pageSize, total);
widget.on("pageChange", logger);
// widget.off("pageChange", logger);
widget.mount(host);`, api: ["api-widgets", "api-paging-widget"], contract: "docs/widgets.md#조회-전용-로컬-페이징",
    additionalExamples: [{
      scenario: "remotepaging", title: ["Fetch data one page at a time", "요청한 페이지의 데이터만 가져오기", "仅获取所请求页的数据", "要求されたページのデータだけを取得する"],
      previewLabel: ["Preview (page requests)", "미리보기(페이지 요청)", "预览（逐页请求）", "プレビュー（ページ取得）"],
      explanation: ["When results arrive one page at a time, pass a loader that uses the current search criteria. page sets the first request. After a criteria change, update the query and use reset to fetch page 1. Use reload to fetch the current page again.",
        "결과를 한 페이지씩 받아올 때는 현재 조회 조건을 사용하는 loader를 전달합니다. 첫 요청 페이지는 page로 정합니다. 조회 조건을 바꾼 뒤 reset을 호출하면 1페이지부터 다시 조회합니다. 현재 페이지만 다시 조회하려면 reload를 사용합니다.",
        "按页接收结果时，传入使用当前查询条件的 loader。page 指定首次请求的页码。条件更改后更新查询，再用 reset 请求第 1 页。用 reload 重新请求当前页。",
        "結果をページ単位で受け取る場合は、現在の検索条件を使う loader を渡します。page で最初のページを指定します。検索条件を変えたら reset で 1 ページ目から取得し直します。現在のページだけを再取得するには reload を使います。"],
      highlights: ["loader", "page", "pageSize", "pageSizeOptions", "signal", "fetchOrders", "rows", "total", "reset", "reload", "mount"],
      code: t => `import {HGridXPagingWidget} from "@hgridx/core";

let query = searchInput.value;
const widget = new HGridXPagingWidget(columns, {
  gridOptions: {language: ${JSON.stringify(t(gridCodes))}},
  page: 2,
  pageSize: 5,
  pageSizeOptions: [5, 10, 20],
  // ${t(["Pass the current query and cancellation signal to each page request.",
    "각 페이지 요청에 현재 조회 조건과 취소 신호를 전달합니다.",
    "每次请求都传入当前查询条件和取消信号。",
    "ページ取得ごとに、現在の検索条件とキャンセル用のシグナルを渡します。"])}
  loader: ({page, pageSize, signal}) => fetchOrders({query, page, pageSize, signal})
});
widget.mount(host);
searchInput.addEventListener("change", () => {
  query = searchInput.value;
  // ${t(["With the new query, restart at page 1.",
    "새 조회 조건으로 1페이지부터 다시 불러옵니다.",
    "使用新的查询条件从第 1 页重新加载。",
    "新しい検索条件で 1 ページ目から取得し直します。"])}
  void widget.reset();
});`,
      contract: "docs/widgets.md#조회-전용-페이지별-로딩"
    }, {
      scenario: "custompagination",
      title: ["Customize the pagination bar", "페이지 이동 영역 꾸미기", "自定义分页栏", "ページ移動欄をカスタマイズする"],
      explanation: [
        "Pass your own DOM element in slots.pagination. The slot grows with its content and has no fixed height or height cap, so you can also set its height with CSS. With a fixed widget height, a taller footer leaves less room for grid rows. In the default design, numbered buttons are 28px tall, previous and next buttons are 26px tall, and the page-size picker is at least 26px tall. The full bar grows with wrapping and status messages. In this preview, the buttons call setPage and pageChange updates the page count and button state.",
        "slots.pagination에 직접 만든 DOM 요소를 전달합니다. 슬롯은 콘텐츠 높이에 맞춰 늘어나며 위젯이 정한 고정 높이나 최대 높이는 없습니다. CSS로 높이를 지정할 수도 있고, 위젯 높이가 고정돼 있으면 하단 영역이 커지는 만큼 그리드의 행 표시 공간이 줄어듭니다. 기본 디자인은 페이지 번호 버튼이 28px, 이전·다음 버튼이 26px, 페이지당 행 수 선택기가 최소 26px입니다. 하단 영역 전체 높이는 안내 문구와 줄바꿈에 따라 달라집니다. 이 미리보기에서는 버튼이 setPage를 호출하고, pageChange에서 페이지 번호와 버튼 상태를 갱신합니다.",
        "通过 slots.pagination 传入自定义 DOM 元素。插槽随内容增高，组件不设固定高度或高度上限，也可通过 CSS 指定高度。组件高度固定时，底栏越高，网格可显示数据行的空间越少。默认设计的页码按钮高 28px，上一页和下一页按钮高 26px，每页行数选择器至少高 26px。底栏总高度随提示信息和换行变化。此预览中的按钮调用 setPage，pageChange 更新页码和按钮状态。",
        "slots.pagination に独自の DOM 要素を渡します。スロットは内容に合わせて伸び、ウィジェット側で固定の高さや上限を設けていません。CSS で高さを指定でき、ウィジェットの高さが固定の場合は、下部が高くなるほど行の表示領域が狭くなります。標準デザインのページ番号ボタンは 28px、前へ・次へボタンは 26px、ページあたりの行数セレクターは最低 26px です。下部全体の高さは案内文や折り返しによって変わります。このプレビューでは、ボタンが setPage を呼び出し、pageChange でページ番号とボタンの状態を更新します。"
      ],
      highlights: ["slots", "pagination", "setPage", "getState", "pageChange"],
      code: t => `import {HGridXPagingWidget} from "@hgridx/core";

const pagination = document.createElement("div");
pagination.className = "guide-custom-pagination";
const previous = document.createElement("button");
const next = document.createElement("button");
const status = document.createElement("output");
previous.type = next.type = "button";
pagination.append(previous, status, next);

function createPaging(slots, page = 1, pageSize = 5) {
  const paging = new HGridXPagingWidget(columns, orders, {
    gridOptions: {language: ${JSON.stringify(t(gridCodes))}},
    page, pageSize, pageSizeOptions: [5, 10, 20], slots
  });
  if (slots) {
    previous.textContent = "← " + paging.grid.getMessage("previous");
    next.textContent = paging.grid.getMessage("next") + " →";
    previous.onclick = () => paging.setPage(paging.getState().page - 1);
    next.onclick = () => paging.setPage(paging.getState().page + 1);
    paging.on("pageChange", ({page, pageSize, total}) => {
      const last = Math.ceil((total ?? 0) / pageSize);
      status.textContent = last ? page + " / " + last : "0 / 0";
      previous.disabled = page <= 1;
      next.disabled = page >= last;
    });
  }
  return paging;
}

let widget = createPaging({pagination});
widget.mount(host);`
    }]
  },
  {
    tab: "widgets", scenario: "infinite", title: ["HGridXInfiniteWidget", "HGridXInfiniteWidget", "HGridXInfiniteWidget", "HGridXInfiniteWidget"],
    highlights: ["allowScrollChaining", "initialCursor", "limit", "loader", "cursor", "rows", "nextCursor", "done", "summary", "slots", "topLeft", "bottomRight", "load", "loaded", "mount"],
    purpose: ["Keep the rows already loaded and append more as the user scrolls.", "스크롤에 따라 다음 조회 결과를 불러와 기존 목록 뒤에 이어 붙입니다.", "随滚动加载后续查询结果，并追加到现有列表末尾。", "スクロールに応じて次の結果を読み込み、既存の一覧の末尾に追加します。"],
    explanation: ["The loader gets a cursor, batch limit, and abort signal. Return rows with the nextCursor, and set done to true for the last batch. Scroll near the bottom of the preview to fetch the next batch. The footer shows the total row count and the selection summary. The load event updates the cumulative row count in slots.bottomRight.",
      "loader는 커서, 한 번에 읽을 개수, 취소 신호를 받습니다. rows와 다음 위치인 nextCursor를 반환하고, 마지막 묶음에서 done을 true로 지정합니다. 미리보기에서 그리드 끝까지 스크롤하면 다음 묶음을 불러옵니다. 하단에는 전체 행 수와 선택 영역 집계가 표시됩니다. 오른쪽 하단 슬롯인 slots.bottomRight에는 load 이벤트로 지금까지 불러온 행 수를 표시합니다.",
      "loader 接收游标、批量上限和取消信号。返回 rows 和 nextCursor，最后一批将 done 设为 true。滚动到预览表格底部附近即可加载下一批。底部显示总行数和选区汇总。load 事件会更新 slots.bottomRight 中的累计行数。",
      "loader はカーソル、取得上限、キャンセル用のシグナルを受け取ります。rows と次の位置の nextCursor を返し、最終バッチでは done を true にします。プレビューの下端付近までスクロールすると次のバッチが読み込まれます。下部には総行数と選択範囲の集計が表示されます。load イベントで slots.bottomRight の累計行数を更新します。"],
    code: t => `import {HGridXInfiniteWidget} from "@hgridx/core";

const scrollNotice = document.createElement("span");
scrollNotice.textContent = ${JSON.stringify(t(infiniteScrollChainingNotice))};
const status = document.createElement("output");
status.style.paddingInlineEnd = "10px";
const label = ${JSON.stringify(t(["Rows loaded", "불러온 행", "已加载行数", "読み込み済みの行"]))};
const count = document.createTextNode("0");
status.append(label, " ", count);

const widget = new HGridXInfiniteWidget(columns, {
  gridOptions: {language: ${JSON.stringify(t(gridCodes))}, allowScrollChaining: false},
  initialCursor: 0,
  limit: 20,
  threshold: 2,
  summary: ["total", "count", "sum", "avg"],
  slots: {topLeft: scrollNotice, bottomRight: status},
  loader: async ({cursor = 0, limit}) => {
    // ${t(["Read the next batch and advance the cursor by the number of rows returned.",
      "다음 묶음을 읽고 반환한 행 수만큼 커서를 이동합니다.",
      "读取下一批，并将游标前移返回的行数。",
      "次のバッチを読み込み、返す行数だけカーソルを進めます。"])}
    const rows = orders.slice(cursor, cursor + limit);
    const nextCursor = cursor + rows.length;
    return {rows, nextCursor, done: nextCursor >= orders.length, total: orders.length};
  }
});
widget.on("load", ({loaded}) => {count.data = String(loaded);});
widget.mount(host);`, api: ["api-widgets", "api-infinite-widget"], contract: "docs/infinite-widget.md"
  }
];

const setupIntro: Copy = [
  "Prepare a container, connect the data and column definitions, and display the grid.",
  "컨테이너를 준비하고, 데이터와 열을 연결해 그리드를 표시합니다.",
  "先准备容器，再连接数据与列定义并显示表格。",
  "コンテナーを用意し、データと列定義をつないでグリッドを表示します。"
];

export const guideTabs: {id: string; title: Copy; menuTitle?: Copy; intro: Copy}[] = [
  {id: "overview", title: ["Overview","개요","概览","概要"], intro: [
    "Start with the roles of the grid, store, and widgets, then build your first grid.",
    "그리드, 데이터 저장소, 위젯의 역할을 살펴보고 첫 그리드를 띄워 봅니다.",
    "了解表格、数据存储和组件的作用，然后创建第一个表格。",
    "グリッド、データストア、ウィジェットの役割を確認し、最初のグリッドを表示します。"
  ]},
  {id: "setup", title: ["Grid setup","그리드 구성","配置表格","グリッドの設定"], menuTitle: ["Setup","그리드 구성","配置表格","グリッド設定"], intro: setupIntro},
  {
    id: "columns", title: ["Columns and cells","열·셀 표시","列与单元格显示","列とセルの表示"], menuTitle: ["Columns & Cells","열·셀 표시","列与单元格显示","列・セル"],
    intro: [
      "When creating an HGridX instance, pass an array of objects with the supported column properties as the first argument. The properties of each object set the column's heading, displayed value, color, and other options.",
      "HGridX를 생성할 때 첫 번째 인수로 약속된 속성 값을 가진 객체 배열을 전달합니다. 객체 배열의 각 속성에서 열의 제목, 표시할 값 또는 색상 등을 설정합니다.",
      "创建 HGridX 实例时，将包含受支持列属性的对象数组作为第一个参数传入。通过各对象的属性设置列标题、显示值、颜色等。",
      "HGridX のインスタンスを作成するときは、第1引数に、サポートされている列プロパティを持つオブジェクトの配列を渡します。各オブジェクトのプロパティで、列の見出し、表示する値、色などを設定します。"
    ]
  },
  {id: "theme", title: ["Theme","테마","主题","テーマ"], intro: [
    "Choose a theme preset, then adjust colors and fonts to fit your application.",
    "테마 프리셋을 고르고 앱에 맞게 색상과 글꼴을 조정합니다.",
    "选择主题预设，再按应用需要调整颜色和字体。",
    "テーマのプリセットを選び、アプリに合わせて色やフォントを調整します。"
  ]},
  {id: "data", title: ["Data and queries","데이터 조회","数据与查询","データと検索"], menuTitle: ["Data & Queries","데이터 조회","数据与查询","データ検索"], intro: [
    "Load and update rows, then sort, filter, or export the current view.",
    "데이터를 불러오거나 변경하고, 조회 결과를 정렬·필터링하거나 CSV로 내보냅니다.",
    "加载和更新数据，再对当前结果排序、筛选或导出为 CSV。",
    "データを読み込んで更新し、表示結果を並べ替え、絞り込み、CSV に出力します。"
  ]},
  {id: "events", title: ["Selection and events","선택·이벤트","选择与事件","選択とイベント"], menuTitle: ["Selection & Events","선택·이벤트","选择与事件","選択・イベント"], intro: [
    "Select and copy cells, and use events to respond to user actions in the grid.",
    "셀을 선택하고 복사하는 방법과 그리드의 사용자 조작을 이벤트로 처리하는 방법을 살펴봅니다.",
    "了解如何选择和复制单元格，以及如何通过事件响应表格中的用户操作。",
    "セルを選択・コピーし、グリッドでのユーザー操作にイベントで応答する方法を確認します。"
  ]},
  {id: "editing", title: ["Editing and saving events","편집·저장·이벤트","编辑与保存事件","編集・保存イベント"], menuTitle: ["Edit & Save","편집·저장·이벤트","编辑与保存事件","編集・保存"], intro: [
    "Configure cell editors, validate input, and collect changes for saving.",
    "셀 편집기를 설정하고, 입력값을 검증한 뒤 저장할 변경 내역을 모읍니다.",
    "配置单元格编辑器，验证输入并收集待保存的更改。",
    "セルエディターを設定し、入力を検証して保存する変更内容を集めます。"
  ]},
  {id: "large-data", title: ["Large data scrolling","대용량 스크롤","大数据滚动","大規模データのスクロール"], menuTitle: ["Large Data","대용량 스크롤","大数据滚动","大規模データ"], intro: [
    "Use row and column virtualization and check which rows are visible while scrolling.",
    "행·열 가상화를 적용하고 스크롤 중 화면에 표시되는 행 범위를 확인합니다.",
    "应用行列虚拟化，并在滚动时查看可见行范围。",
    "行と列を仮想化し、スクロール中に表示される行の範囲を確認します。"
  ]},
  {id: "widgets", title: ["Widgets","위젯","组件","ウィジェット"], intro: [
    "Widgets build on HGridX by adding features such as toolbars, summaries, paging, and loading more rows as users scroll.",
    "위젯은 HGridX를 확장해 도구 모음, 집계, 페이지 이동, 스크롤에 따른 행 추가 같은 기능을 더한 구성 요소입니다.",
    "组件以 HGridX 为基础，扩展了工具栏、汇总、分页和随滚动追加行等功能。",
    "ウィジェットは HGridX を拡張し、ツールバー、集計、ページ切り替え、スクロールに応じた行の追加などの機能を備えたコンポーネントです。"
  ]},
  {id: "frameworks", title: ["Vue and React integration","Vue·React 연결","Vue 与 React 集成","Vue・React 連携"], menuTitle: ["Vue & React","Vue·React 연결","Vue 与 React 集成","Vue・React"], intro: [
    "Use the Vue and React examples to mount and clean up a grid with the component lifecycle.",
    "Vue와 React 예제에서 컴포넌트의 생명주기에 맞춰 그리드를 연결하고 정리하는 방법을 살펴봅니다.",
    "通过 Vue 和 React 示例了解如何随组件生命周期挂载和清理表格。",
    "Vue と React の例で、コンポーネントのライフサイクルに合わせてグリッドをマウントし、解放する方法を確認します。"
  ]},
  {id: "troubleshooting", title: ["Troubleshooting","문제 해결","问题排查","トラブルシューティング"], menuTitle: ["Solutions","문제 해결","问题排查","問題解決"], intro: [
    "Find your symptom and check its likely cause in the grid setup or options.",
    "겪고 있는 증상을 찾아 그리드 구성과 옵션에서 확인할 부분을 살펴봅니다.",
    "按出现的现象查找表格配置和选项中需要检查的项目。",
    "症状から、グリッドの設定やオプションで確認すべき箇所を探します。"
  ]},
  {id: "api", title: ["API reference","API 레퍼런스","API 参考","API リファレンス"], menuTitle: ["API","API 레퍼런스","API 参考","API"], intro: [
    "Look up supported options, methods, events, and types.",
    "사용할 수 있는 옵션, 메서드, 이벤트, 타입을 찾아봅니다.",
    "查阅可用的选项、方法、事件和类型。",
    "利用できるオプション、メソッド、イベント、型を調べます。"
  ]}
];

export const onThisPage: Copy = ["On this page", "이 페이지의 주제", "本页内容", "このページの内容"];
export const guideCallouts: Record<string, readonly {kind: "warning" | "tip"; text: Copy}[]> = {
  container: [{kind: "warning", text: [
    "The container needs a measurable height. With a parent whose height is auto, height: 100% can leave the grid with no height.",
    "컨테이너에 실제 높이가 있어야 그리드가 보입니다. 부모 높이가 auto이면 height: 100%를 지정해도 높이가 0이 될 수 있습니다.",
    "容器需要可测量的高度。父元素高度为 auto 时，height: 100% 可能使表格高度为零。",
    "コンテナーには測定可能な高さが必要です。親の高さが auto の場合、height: 100% でもグリッドの高さが 0 になることがあります。"
  ]}],
  release: [{kind: "warning", text: [
    "Mount each Grid instance once. To show it after destroy(), create a new instance. grid.destroy() leaves the store running.",
    "한 그리드 인스턴스는 한 번만 mount합니다. destroy() 후 다시 표시하려면 새 인스턴스를 만듭니다. grid.destroy() 후에도 Store는 계속 사용할 수 있습니다.",
    "每个 Grid 实例只可挂载一次。destroy() 后重新显示时请创建新实例。grid.destroy() 后 Store 仍可继续使用。",
    "各 Grid インスタンスは一度だけ mount します。destroy() 後に表示するには新しいインスタンスを作成します。Store は引き続き使用できます。"
  ]}],
  load: [{kind: "tip", text: [
    "loadData() resets sorting, filtering and tracked changes. appendData() preserves them and applies the active sort and filter to the added rows.",
    "loadData()는 정렬·필터·변경 내역을 초기화합니다. appendData()는 이를 유지하고 추가 행에도 활성 정렬·필터를 적용합니다.",
    "loadData() 重置排序、筛选和变更记录。appendData() 保留这些状态，并对新增行应用当前排序和筛选。",
    "loadData() は並べ替え・絞り込み・変更履歴を初期化します。appendData() はこれらを保持し、追加行にも現在の並べ替え・絞り込みを適用します。"
  ]}],
  change: [{kind: "tip", text: [
    "Store changes are synchronous. Grid updates the DOM on the next frame. Call redrawBody() only when you need the DOM immediately.",
    "Store 변경은 즉시 반영되고 그리드 화면은 다음 프레임에 갱신됩니다. DOM을 즉시 확인해야 할 때만 redrawBody()를 호출합니다.",
    "Store 的变更同步生效，Grid 在下一帧更新 DOM。仅在需要立即读取 DOM 时调用 redrawBody()。",
    "Store の変更は同期的に反映され、Grid の DOM は次のフレームで更新されます。DOM を直ちに確認する場合だけ redrawBody() を呼びます。"
  ]}],
  read: [{kind: "warning", text: [
    "row is the current display index for getRowData(), getValue() and setValue(). After sorting or filtering, getSourceIndex(row) gives the corresponding source index.",
    "getRowData(), getValue(), setValue()의 row는 현재 표시 순서의 인덱스입니다. 정렬·필터 후 원본 위치는 getSourceIndex(row)로 확인합니다.",
    "getRowData()、getValue() 和 setValue() 的 row 是当前显示索引。排序或筛选后用 getSourceIndex(row) 查找源索引。",
    "getRowData()、getValue()、setValue() の row は現在の表示インデックスです。並べ替えや絞り込み後の元の位置は getSourceIndex(row) で確認します。"
  ]}, {kind: "warning", text: [
    "getRowData() and getData() return live row references. Use setValue() to track, validate and notify changes.",
    "getRowData()와 getData()의 행은 live 참조입니다. 속성을 직접 수정하면 변경 기록·검증·알림을 거치지 않습니다. 값 변경은 setValue()를 사용합니다.",
    "getRowData() 和 getData() 返回活动行引用。直接修改属性会绕过变更记录、验证和通知，请使用 setValue()。",
    "getRowData() と getData() は実際の行への参照を返します。プロパティを直接変更すると変更履歴・検証・通知を経由しないため、setValue() を使います。"
  ]}]
};

export const troubleshooting: readonly {
  id: string; title: Copy; cause: Copy; solution: Copy; guide: string; api: readonly [string, string]; code?: string;
}[] = [
  {
    id: "height",
    title: ["Grid is blank or only the header appears", "그리드가 보이지 않거나 헤더만 보인다", "表格不显示或只显示表头", "グリッドが表示されない、または見出しだけが表示される"],
    cause: ["The host has no usable height, or it was hidden when mounted.", "컨테이너 높이가 없거나 mount 시점에 숨겨져 있었습니다.", "容器没有有效高度，或挂载时处于隐藏状态。", "コンテナーに有効な高さがないか、マウント時に非表示でした。"],
    solution: ["Give the host a height such as 320px, or give its parent a definite height before using 100%. When a hidden host becomes visible at a usable size, ResizeObserver updates the grid.", "컨테이너에 320px 같은 높이를 지정하거나, 부모 높이를 확정한 뒤 100%를 사용합니다. 숨겨진 컨테이너는 표시되고 실제 크기가 잡히면 ResizeObserver를 통해 갱신됩니다.", "为容器指定 320px 等高度，或在使用 100% 前明确父元素高度。隐藏容器显示且获得有效尺寸后，ResizeObserver 会更新表格。", "320px などの高さを指定するか、親の高さを確定してから 100% を使います。非表示のコンテナーが表示されて有効なサイズを得ると ResizeObserver が更新します。"],
    guide: "setup-container", api: ["api-grid", "mount"]
  },
  {
    id: "update",
    title: ["Data changed but the screen did not update", "데이터를 바꿨는데 화면이 그대로다", "数据已修改但画面未更新", "データを変更しても画面が更新されない"],
    cause: [
      "Direct writes to the source array or a live row bypass Store notifications. If suspendEvents() was called without resumeEvents(), Store changes also remain pending for the grid.",
      "원본 배열이나 Store가 반환한 행 객체를 직접 수정하면 변경 알림이 발생하지 않습니다. suspendEvents()를 호출한 뒤 resumeEvents()를 빠뜨려도 Store의 값은 바뀌지만 변경 알림이 그리드에 전달되지 않습니다.",
      "直接修改源数组或 Store 返回的行对象不会发出变更通知。调用 suspendEvents() 后若忘记调用 resumeEvents()，Store 中的值会改变，但变更通知不会送达表格。",
      "元の配列や Store が返す行オブジェクトを直接変更すると、変更通知は発生しません。suspendEvents() の後に resumeEvents() を呼び忘れた場合も、Store の値は変わりますがグリッドには通知されません。"
    ],
    solution: [
      "Use loadData() to replace rows or setValue() to update a field. If you suspend notifications, call resumeEvents() in finally so pending changes reach the grid even if an update throws. The grid updates its DOM on the next frame.",
      "배열을 교체할 때는 loadData(), 한 값을 바꿀 때는 setValue()를 사용합니다. 알림을 일시 중지했다면 finally에서 resumeEvents()를 호출해 오류가 나더라도 밀린 변경을 그리드에 전달합니다. 화면은 다음 프레임에 갱신됩니다.",
      "替换行时使用 loadData()，更新字段时使用 setValue()。如果暂停了通知，请在 finally 中调用 resumeEvents()，这样即使更新抛出异常，待处理的变更也能通知表格。界面会在下一帧更新。",
      "行の差し替えには loadData()、値の更新には setValue() を使います。通知を一時停止した場合は finally で resumeEvents() を呼ぶと、更新で例外が発生しても保留中の変更がグリッドに通知されます。画面は次のフレームで更新されます。"
    ],
    guide: "example-change", api: ["api-store", "setValue"],
    code: `store.suspendEvents();
try {
  store.setValue(0, "quantity", 5);
  store.setValue(1, "quantity", 3);
} finally {
  store.resumeEvents();
}`
  },
  {
    id: "mount",
    title: ["Calling mount() again throws an error", "다시 표시하려고 mount()를 호출하니 오류가 난다", "再次调用 mount() 时出错", "mount() を再度呼ぶとエラーになる"],
    cause: ["A Grid instance has one mount lifecycle.", "그리드 인스턴스마다 mount 수명은 한 번입니다.", "每个 Grid 实例只有一次挂载生命周期。", "Grid インスタンスの mount は一度限りです。"],
    solution: ["Destroy the old grid and create a new HGridX for the next mount. Reuse the store if its owner still needs it.", "기존 그리드를 destroy()한 뒤 새 HGridX를 만들어 연결합니다. 계속 사용하는 Store는 새 그리드에 넘길 수 있습니다.", "destroy() 旧表格并创建新的 HGridX 再挂载。仍在使用的 Store 可以复用。", "古い Grid を destroy() し、新しい HGridX を作って mount します。使用中の Store は再利用できます。"],
    guide: "example-release", api: ["api-grid", "destroy"]
  },
  {
    id: "index",
    title: ["setValue() changes the wrong row after sorting", "정렬 후 setValue()가 엉뚱한 행을 바꾼다", "排序后 setValue() 修改了错误的行", "並べ替え後に setValue() が別の行を変更する"],
    cause: ["The source index was passed as a display index.", "원본 인덱스를 표시 인덱스로 넘겼습니다.", "将源索引当作显示索引传入。", "元のインデックスを表示インデックスとして渡しています。"],
    solution: ["Pass the row's current display index to setValue(). Use getSourceIndex(row) to look up its source index.", "setValue()에는 현재 표시 인덱스를 넘깁니다. 해당 행의 원본 위치가 필요하면 getSourceIndex(row)를 사용합니다.", "向 setValue() 传入当前显示索引。要查询源索引，请调用 getSourceIndex(row)。", "setValue() には現在の表示インデックスを渡します。元の位置を確認するには getSourceIndex(row) を使います。"],
    guide: "example-read", api: ["api-store", "getSourceIndex"]
  },
  {
    id: "reload",
    title: ["Reloading clears sorting, filters and changes", "조회하면 정렬·필터·변경 내역이 사라진다", "重新查询后排序、筛选和变更记录消失", "再読み込みで並べ替え・絞り込み・変更履歴が消える"],
    cause: ["loadData() starts a new dataset and resets this state.", "loadData()가 데이터셋을 교체하면서 해당 상태를 초기화합니다.", "loadData() 替换数据集并重置这些状态。", "loadData() がデータセットを切り替え、これらの状態を初期化します。"],
    solution: ["Use appendData() when the new results belong after the currently loaded rows.", "기존 행 뒤에 이어지는 조회 결과라면 appendData()를 사용합니다.", "查询结果属于已有行的下一批时，请使用 appendData()。", "現在の行に続く取得結果には appendData() を使います。"],
    guide: "example-load", api: ["api-store", "appendData"]
  },
  {
    id: "save",
    title: ["An edited value is missing from the save payload", "편집한 값이 저장 목록에 없다", "保存数据中缺少编辑后的值", "編集した値が保存データに含まれない"],
    cause: ["The editor can still hold a draft before commit.", "확정 전이라 편집기가 아직 입력값을 보관하고 있을 수 있습니다.", "提交前编辑器可能仍保存着草稿。", "確定前の値はエディターに残っている場合があります。"],
    solution: ["Check isEditing(). Commit an active edit before calling getUpdatedDataObject(), and stop saving if the commit fails.", "isEditing()으로 확인합니다. 편집 중이면 commitEdit()으로 확정한 뒤 getUpdatedDataObject()를 호출합니다. 확정에 실패하면 저장을 중단합니다.", "用 isEditing() 检查。编辑中先调用 commitEdit()，成功后读取 getUpdatedDataObject()，提交失败则停止保存。", "isEditing() を確認します。編集中なら commitEdit() で確定してから getUpdatedDataObject() を呼び、失敗時は保存を中止します。"],
    guide: "example-save", api: ["api-grid", "commitEdit"],
    code: "if (grid.isEditing() && !grid.commitEdit()) return;\nconst changes = store.getUpdatedDataObject();"
  },
  {
    id: "calculated",
    title: ["A calculated column cannot be edited or sorted", "계산 열이 편집·정렬되지 않는다", "计算列无法编辑或排序", "計算列を編集・並べ替えできない"],
    cause: ["A function bind computes a value for display and header filtering.", "함수 bind는 표시와 헤더 필터에 사용할 값을 계산합니다.", "函数 bind 计算用于显示和表头筛选的值。", "関数の bind は表示とヘッダー絞り込みに使う値を計算します。"],
    solution: ["Use a string bind to a store field for editing or header sorting. Use the calculated value directly for header filtering.", "편집이나 헤더 정렬이 필요하면 Store 필드를 문자열 bind로 연결합니다. 헤더 필터는 계산값을 직접 사용합니다.", "要编辑或表头排序，请用字符串 bind 连接 Store 字段。表头筛选直接使用计算值。", "編集やヘッダーの並べ替えには Store のフィールドを文字列の bind で接続します。絞り込みには計算値を使えます。"],
    guide: "example-columns", api: ["api-columns", "bind"]
  },
  {
    id: "setvalue",
    title: ["setValue() returns false", "setValue()가 false를 반환한다", "setValue() 返回 false", "setValue() が false を返す"],
    cause: ["The value may already be equal, validation may have rejected it, or another Store operation may have interrupted the write.", "값이 그대로이거나, 검증이 거부했거나, 다른 Store 작업이 쓰기를 중단했을 수 있습니다.", "值可能未改变，也可能被验证拒绝，或被其他 Store 操作中断。", "値が同じ、検証で拒否された、または別の Store 操作で中断された可能性があります。"],
    solution: ["Compare the current value and check validation. true means a change was applied. null indicates an invalid row or field.", "현재 값과 검증 조건을 확인합니다. true는 실제 변경, null은 잘못된 행 또는 필드를 뜻합니다.", "比较当前值并检查验证条件。true 表示已修改，null 表示行或字段无效。", "現在値と検証条件を確認します。true は実際の変更、null は行またはフィールドが無効であることを示します。"],
    guide: "example-change", api: ["api-store", "setValue"]
  }
];

export const guideOverview: Copy[] = [
  [
    "HGridX is a **framework-agnostic TypeScript library that also works from JavaScript**. It displays and edits JSON data already loaded into the browser.",
    "HGridX는 **프레임워크에 독립적인 TypeScript 라이브러리**이며 JavaScript에서도 사용할 수 있습니다. 브라우저에 불러온 JSON 데이터를 그리드에 표시하고 편집합니다.",
    "HGridX 是一个**独立于框架的 TypeScript 库**，也可在 JavaScript 中使用。它可以在表格中显示和编辑已加载到浏览器的 JSON 数据。",
    "HGridX は、**フレームワークに依存しない TypeScript ライブラリ**で、JavaScript からも利用できます。ブラウザーに読み込んだ JSON データをグリッドに表示して編集します。"
  ],
  [
    "**Virtual scrolling** keeps the DOM small by rendering only the rows in and around the viewport. Wide grids can also use column virtualization.",
    "**가상 스크롤**로 화면과 그 주변에 필요한 행만 그립니다. 열이 많은 경우에는 열 가상화도 켤 수 있습니다.",
    "**虚拟滚动**仅渲染可视区域内及附近的行，以减少 DOM 节点。列较多时还可以启用列虚拟化。",
    "**仮想スクロール**で表示範囲とその周辺の行だけを描画し、DOM を小さく保ちます。列数が多い場合は列の仮想化も使えます。"
  ],
  [
    "**Automated tests** cover data handling, rendering, and user interactions.",
    "**자동화 테스트**로 데이터 처리, 화면 렌더링, 사용자 조작을 확인합니다.",
    "**自动化测试**覆盖数据处理、界面渲染和用户交互。",
    "**自動テスト**で、データ処理、描画、ユーザー操作を検証しています。"
  ]
];

export const overviewPartsTitle: Copy = ["HGridX essentials", "HGridX의 주요 구성 요소", "HGridX 的核心组成", "HGridX の主な構成要素"];

export const componentSummary: Copy = [
  "HGridX (grid) · HGridXStore (data) · HGridXWidget family (grid with toolbar and summary)",
  "HGridX(그리드) · HGridXStore(데이터) · HGridXWidget 계열(그리드 + 도구 모음·집계)",
  "HGridX（表格） · HGridXStore（数据） · HGridXWidget 系列（表格、工具栏与汇总）",
  "HGridX（グリッド） · HGridXStore（データ） · HGridXWidget 系列（グリッド、ツールバー、集計）"
];
export const overviewPartsHeadings: readonly Copy[] = [
  ["Component", "구성 요소", "组件", "構成要素"],
  ["Role", "역할", "用途", "役割"],
  ["Store ownership and access", "Store 소유권과 접근", "Store 所有权与访问", "Store の所有権とアクセス"]
];
export const overviewParts: readonly (readonly [name: string, role: Copy, relationship: Copy])[] = [
  ["HGridX", [
    "A single grid with rendering, selection, editing, and events.",
    "화면 표시, 선택, 편집, 이벤트를 담당하는 그리드 하나.",
    "负责显示、选择、编辑和事件的单个表格。",
    "表示、選択、編集、イベントを扱う 1 つのグリッド。"
  ], [
    "Displays the supplied HGridXStore. Destroying the Grid leaves the Store available.",
    "전달받은 HGridXStore의 데이터를 표시합니다. Grid를 종료해도 Store는 사용할 수 있습니다.",
    "显示传入的 HGridXStore。销毁表格后仍可使用 Store。",
    "渡された HGridXStore を表示します。グリッド破棄後も Store は利用できます。"
  ]],
  ["HGridXStore", [
    "References the original array and rows and uses row indexes to sort and filter. It tracks which rows are unchanged, added, modified, or deleted.",
    "원본 배열과 행을 참조하고, 행 인덱스로 정렬과 필터링을 처리합니다. 각 행이 그대로인지, 새로 추가됐는지, 수정됐는지, 삭제됐는지 추적합니다.",
    "引用原始数组和行，按行索引排序和筛选。记录哪些行未更改、已新增、已修改或已删除。",
    "元の配列と行を参照し、行インデックスで並べ替えと絞り込みを行います。各行が未変更か、追加・変更・削除されたかを追跡します。"
  ], [
    "Grid instances can share it. It manages grid data separately from app state in Pinia or Redux.",
    "여러 Grid가 공유할 수 있습니다. Pinia·Redux 등의 앱 상태와 그리드 데이터는 별도로 관리합니다.",
    "多个表格可以共享同一 Store。表格数据独立于 Pinia、Redux 等应用状态。",
    "複数のグリッドで共有できます。Pinia や Redux などのアプリ状態とは別にグリッドデータを扱います。"
  ]],
  ["HGridXWidget", [
    "Combines a grid with a toolbar for titles, buttons, filters and CSV, plus a footer for total rows and selection summaries.",
    "그리드에 제목·버튼·필터·CSV 도구 모음과 전체 행·선택 셀 집계를 붙입니다.",
    "为表格组合标题、按钮、筛选、CSV 工具栏，以及总行数与选区汇总区。",
    "グリッドにタイトル・ボタン・絞り込み・CSV のツールバーと、総行数・選択範囲の集計を付けます。"
  ], [
    "Uses the supplied Store. Access the Grid through widget.grid. Use toolbar and footer to hide those areas.",
    "전달받은 Store를 사용하며 widget.grid로 내부 Grid에 접근합니다. toolbar와 footer로 영역을 숨길 수 있습니다.",
    "使用传入的 Store，通过 widget.grid 访问表格。使用 toolbar 和 footer 隐藏相应区域。",
    "渡された Store を使用し、widget.grid でグリッドにアクセスします。toolbar と footer で各領域を隠せます。"
  ]],
  ["HGridXPagingWidget", [
    "Read-only grid with page navigation. Pass a local array or a loader.",
    "페이지 이동이 있는 읽기 전용 그리드입니다. 로컬 배열이나 loader를 전달합니다.",
    "带分页导航的只读表格，接收本地数组或 loader。",
    "ページ送り付きの読み取り専用グリッドです。ローカル配列または loader を渡します。"
  ], ["Owns its Store.", "내부 Store를 소유합니다.", "拥有自己的 Store。", "内部の Store を所有します。"]],
  ["HGridXInfiniteWidget", [
    "Read-only grid that requests the next batch from a loader as users scroll.",
    "스크롤할 때 loader로 다음 묶음을 불러오는 읽기 전용 그리드입니다.",
    "滚动时通过 loader 加载下一批数据的只读表格。",
    "スクロールに応じて loader から次のデータを読み込む読み取り専用グリッドです。"
  ], ["Owns its Store.", "내부 Store를 소유합니다.", "拥有自己的 Store。", "内部の Store を所有します。"]]
];
export const componentRelationships: readonly Copy[] = [
  [
    "HGridXStore holds the rows, and HGridX displays them.",
    "HGridXStore가 행 데이터를 관리하면, HGridX가 그 데이터를 화면에 표시합니다.",
    "HGridXStore 管理行数据，HGridX 将这些数据呈现在屏幕上。",
    "HGridXStore が行データを管理し、HGridX がそのデータを画面に表示します。"
  ],
  [
    "HGridXWidget uses the Store you pass in and adds a toolbar and footer summaries to HGridX.",
    "HGridXWidget은 전달받은 Store를 사용하며, HGridX에 도구 모음과 하단 집계를 더합니다.",
    "HGridXWidget 使用传入的 Store，并为 HGridX 添加工具栏与底部汇总。",
    "HGridXWidget は渡された Store を使い、HGridX にツールバーとフッターの集計を追加します。"
  ],
  [
    "HGridXPagingWidget manages its own Store and shows one page of rows at a time.",
    "HGridXPagingWidget은 내부 Store를 관리하며, 한 번에 한 페이지의 행을 표시합니다.",
    "HGridXPagingWidget 管理自己的 Store，每次显示一页数据。",
    "HGridXPagingWidget は内部の Store を管理し、一度に 1 ページ分の行を表示します。"
  ],
  [
    "HGridXInfiniteWidget manages its own Store and appends more rows as users scroll.",
    "HGridXInfiniteWidget은 내부 Store를 관리하며, 스크롤에 따라 다음 행을 이어 붙입니다.",
    "HGridXInfiniteWidget 管理自己的 Store，并随滚动追加后续行。",
    "HGridXInfiniteWidget は内部の Store を管理し、スクロールに応じて次の行を追加します。"
  ]
];

export const overviewExampleTitle: Copy = ["JavaScript example", "JavaScript 예제", "JavaScript 示例", "JavaScript の例"];
export const firstGridEnvironment: Copy = [
  "This example assumes a bundler such as Vite. To run without a bundler, import the built JavaScript file by URL in a module script and link the built CSS file.",
  "이 예제는 Vite 같은 번들러 환경을 기준으로 합니다. 번들러 없이 사용하려면 모듈 스크립트에서 빌드된 JavaScript 파일을 URL로 불러오고, 빌드된 CSS 파일은 링크 태그로 연결하세요.",
  "此示例以 Vite 等打包工具的环境为基础。无需打包工具时，可在模块脚本中通过 URL 导入构建好的 JavaScript 文件，并使用链接标签加载构建好的 CSS 文件。",
  "この例は Vite などのバンドラーを使う環境を前提としています。バンドラーを使わない場合は、ビルド済みの JavaScript ファイルをモジュールスクリプトから URL で読み込み、CSS ファイルはリンクタグで読み込みます。"
];

export function firstGridFiles(t: (copy: Copy) => string) {
  return {
    "index.html": `<!doctype html>
<meta charset="utf-8">
<style>body { font-family: system-ui, sans-serif; }</style>
<!-- ${t(["Give the grid container a height.", "그리드가 들어갈 컨테이너에 높이를 지정합니다.", "为表格容器设置高度。", "グリッドのコンテナーに高さを指定します。"])} -->
<div id="orders" style="height: 240px"></div>
<script type="module" src="/src/main.js"></script>`,
    "src/main.js": `import { HGridX, HGridXStore } from "@hgridx/core";
import "@hgridx/core/style.css";

// ${t(["Put the rows loaded by the application into HGridXStore.", "앱에서 읽어 온 JSON 행을 HGridXStore에 전달합니다.", "将应用加载的 JSON 行传给 HGridXStore。", "アプリが読み込んだ JSON の行を HGridXStore に渡します。"])}
const rows = [{ product: "Mug", quantity: 2 }];
const store = new HGridXStore(rows);

// ${t(["Each object in this array is an HGridXColumn configuration.", "배열의 각 객체는 HGridXColumn 타입의 열 설정입니다.", "数组中的每个对象都是 HGridXColumn 类型的列配置。", "配列内の各オブジェクトは HGridXColumn 型の列設定です。"])}
// ${t(["bind names the JSON field. text and width set the header label and column width.", "bind에는 연결할 JSON 필드명을, text와 width에는 헤더 제목과 너비를 지정합니다.", "bind 指定 JSON 字段名，text 和 width 分别设置表头标题和列宽。", "bind に JSON のフィールド名を、text と width に見出しと列幅を指定します。"])}
const columns = [
  { bind: "product", text: "Product", width: 160 },
  { bind: "quantity", text: "Quantity", width: 80 },
];

// ${t(["Create the grid from the columns and store, then mount it.", "열 설정과 Store로 HGridX를 만들고 컨테이너에 연결합니다.", "用列设置和 Store 创建 HGridX，再将其挂载到容器。", "列設定と Store で HGridX を作り、コンテナーに取り付けます。"])}
const grid = new HGridX(columns, store, {
  language: "${t(gridCodes)}" // ${t(["Default: English. Also supports ko, zh, ja.", "기본값: 영어. ko, zh, ja도 지원합니다.", "默认：英语。也支持 ko、zh、ja。", "既定：英語。ko、zh、ja にも対応します。"])}
});
grid.mount(document.querySelector("#orders"));`
  };
}

const setupHeight = 320;
export const setupOrder = {orderId: "ORD-1001", product: "Travel mug", quantity: 2};
export const setupColumns = [
  {bind: "orderId", text: "Order no.", width: 140},
  {bind: "product", text: "Product", width: 180},
  {bind: "quantity", text: "Quantity", width: 100}
];
export const setupOptions = {
  language: "en",
  rowHeight: 28,
  headerHeight: 36,
  theme: {preset: "blue", fontFamily: "system-ui, sans-serif"}
} as const;

function objectLiteral(values: Record<string, string | number>): string {
  return "{" + Object.entries(values).map(([key, value]) => key + ": " + JSON.stringify(value)).join(", ") + "}";
}

export const gridSetup: {
  title: Copy; description: Copy; code: ExampleCode; highlights: readonly string[]; api: readonly string[]; scenario?: GuideScenario;
}[] = [
  {
    title: ["Prepare the container","컨테이너 준비","准备容器","コンテナーを用意する"],
    description: [
      "Place a div with a unique id where the order list belongs. Call mount after the div enters the DOM.",
      "주문 목록을 표시할 곳에 고유한 id를 붙인 div를 둡니다. div가 DOM에 들어간 뒤 mount()를 호출하세요.",
      "在订单列表的位置放置具有唯一 id 的 div。将其添加到 DOM 后调用 mount。",
      "注文一覧の位置に一意の id を持つ div を置き、DOM に追加してから mount を呼び出します。"
    ],
    code: t => `<section>
  <h2>Order list</h2>
  <!-- ${t(["Reserve space here for the grid.",
    "그리드가 표시될 영역과 높이를 지정합니다.",
    "在此指定表格的容器及其高度。",
    "グリッドの表示先と高さを指定します。"])} -->
  <div id="orders-grid" style="height: ${setupHeight}px"></div>
</section>`,
    highlights: ["div", "id", "orders-grid", "style"], api: []
  },
  {
    title: ["Create and mount the grid","그리드 생성 및 연결","创建并挂载表格","グリッドを作成して接続する"],
    description: [
      "Import the stylesheet before mounting the grid. This example displays one order from the orders array. rowHeight and headerHeight are in pixels, and language sets the built-in UI messages.",
      "그리드를 연결하기 전에 CSS를 불러옵니다. 이 예제에서는 orders 배열에 담긴 주문 한 건을 표시합니다. rowHeight와 headerHeight는 픽셀 단위이며, language는 그리드의 기본 메시지 언어를 지정합니다.",
      "挂载表格前先导入样式表。此示例显示 orders 数组中的一条订单。rowHeight 和 headerHeight 以像素为单位，language 设置内置消息语言。",
      "グリッドをマウントする前にスタイルシートを読み込みます。この例では orders 配列に入っている注文を 1 件表示します。rowHeight と headerHeight はピクセル単位で、language は組み込みメッセージの言語を指定します。"
    ],
    code: t => `import {HGridXStore, HGridX} from "@hgridx/core";
import "@hgridx/core/style.css";

const orders = [${objectLiteral(setupOrder)}];
// ${t(["The Store manages order rows, including updates, sorting, and filtering.",
  "Store가 주문 행을 관리하고 데이터 변경, 정렬, 필터를 처리합니다.",
  "Store 管理订单行，并处理数据修改、排序和筛选。",
  "Store が注文行を管理し、更新、並べ替え、絞り込みを処理します。"])}
const store = new HGridXStore(orders);

// ${t(["bind connects an order field. text and width set its heading and column width.",
  "bind로 주문 필드를 연결하고, text와 width로 열 제목과 너비를 정합니다.",
  "bind 关联订单字段，text 和 width 设置表头标题和列宽。",
  "bind で注文フィールドを関連付け、text と width で見出しと列幅を設定します。"])}
const columns = [
  ${setupColumns.map(objectLiteral).join(",\n  ")}
];

// ${t(["Find the container prepared in the HTML example.",
  "앞의 HTML 예제에서 준비한 컨테이너를 찾습니다.",
  "找到前面 HTML 示例中准备好的容器。",
  "先ほどの HTML 例で用意したコンテナーを探します。"])}
const host = document.querySelector("#orders-grid");
if (!host) throw new Error("Missing #orders-grid");

// ${t(["Create the grid with the column definitions, Store, and options.",
  "열 설정과 Store, 생성 옵션을 전달해 그리드를 만듭니다.",
  "传入列定义、Store 和选项来创建表格。",
  "列定義、Store、作成時のオプションを渡してグリッドを作ります。"])}
const grid = new HGridX(columns, store, {
  language: "${t(gridCodes)}", // ${t(["Default: English. Also supports ko, zh, ja.", "기본값: 영어. ko, zh, ja도 지원합니다.", "默认：英语。也支持 ko、zh、ja。", "既定：英語。ko、zh、ja にも対応します。"])}
  rowHeight: ${setupOptions.rowHeight},
  headerHeight: ${setupOptions.headerHeight},
  theme: ${objectLiteral(setupOptions.theme)}
});
// ${t(["Display the order table inside the container.",
  "준비한 컨테이너에 주문 표를 표시합니다.",
  "在准备好的容器中显示订单表格。",
  "用意したコンテナーに注文一覧を表示します。"])}
grid.mount(host);`,
    highlights: ["orders", "store", "host", "grid", "#orders-grid", "mount", "language", "rowHeight", "headerHeight", "theme"],
    api: ["api-grid", "api-options", "api-store"], scenario: "create"
  },
  {
    title: ["Change the theme and font","테마와 글꼴 변경","更改主题与字体","テーマとフォントを変更する"],
    description: [
      "Call setTheme() on the mounted Grid to replace its theme.",
      "연결된 Grid의 테마 전체를 바꾸려면 setTheme()을 호출합니다.",
      "调用已挂载表格的 setTheme() 可替换整个主题。",
      "接続済みのグリッドで setTheme() を呼ぶとテーマ全体を置き換えられます。"
    ],
    code: 'grid.setTheme({preset: "teal"});',
    highlights: ["setTheme", "preset"], api: [], scenario: "theme"
  }
];
