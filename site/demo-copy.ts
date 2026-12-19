import type {Copy} from "./i18n.js";

export const csvFilenames = {
  basic: "orders.csv",
  editing: "edited-orders.csv",
  large: "order-history.csv"
};

export const intro = {
  library: ["HGridX is a framework-agnostic TypeScript grid with JavaScript support.",
    "HGridX는 프레임워크에 의존하지 않는 TypeScript 데이터 그리드 라이브러리이며 JavaScript에서도 사용할 수 있습니다.",
    "HGridX 是与框架无关的 TypeScript 数据表格库，也可在 JavaScript 中使用。",
    "HGridX はフレームワークに依存しない TypeScript のグリッドライブラリで、JavaScript でも利用できます。"] as Copy,
  title: [
    "As much as memory allows,\nexplore it in HGridX.",
    "메모리가 허락하는 만큼,\nHGridX에서 펼쳐보세요.",
    "内存允许多少，\n就在 HGridX 中展开多少。",
    "メモリが許すかぎり、\nHGridX でデータを広げてみましょう。"
  ] as Copy,
  what: ["HGridX makes browser-loaded JSON arrays interactive. You can sort, filter, select, copy and edit the loaded data.\nVirtual scrolling draws only the cells needed for the current view.",
    "HGridX는 브라우저에 적재한 JSON 배열을 탐색하고 정렬·필터·선택·복사·편집하는 데이터 그리드입니다.\n가상 스크롤로 지금 화면에 필요한 셀만 그립니다.",
    "HGridX 将浏览器中已加载的 JSON 数组变成交互式表格。您可以对数据排序、筛选、选择、复制和编辑。\n虚拟滚动只绘制当前画面所需的单元格。",
    "HGridX はブラウザーに読み込んだ JSON 配列を操作するデータグリッドです。並べ替え・絞り込み・選択・コピー・編集ができます。\n仮想スクロールで、いまの画面に必要なセルだけを描画します。"] as Copy,
  store: ["Connect your JSON array to HGridXStore and set the format and style for each column. HGridX displays the data the way you want.",
    "JSON 배열을 HGridXStore에 연결하고, 열마다 표시 형식과 스타일을 설정하면 HGridX가 원하는 모습으로 보여줍니다.",
    "将 JSON 数组连接到 HGridXStore，为每一列设置显示格式和样式，HGridX 就会按你设定的方式展示数据。",
    "JSON 配列を HGridXStore に接続し、列ごとに表示形式やスタイルを設定すると、HGridX がデータを思いどおりに表示します。"] as Copy,
  reason: ["Why I built HGridX", "HGridX를 만든 이유", "我为什么开发 HGridX", "HGridX を作った理由"] as Copy,
  reasonDetail: [
    "As a data engineer, I often needed to compare large amounts of data at once. Viewing data across multiple pages slowed down my analysis. Despite memory limits, I wanted to see as much data as possible at a glance. I built HGridX to explore JSON loaded into browser memory in a single grid, where I can compare, copy, and edit values.",
    "데이터 엔지니어로 일하면서 많은 데이터를 한 번에 비교할 일이 자주 있었습니다. 데이터를 여러 페이지로 나누어 보는 방식은 분석 작업을 더디게 만들었습니다. 메모리의 한계는 있지만, 가능한 한 많은 데이터를 한눈에 보고 싶었습니다. 브라우저 메모리에 적재된 JSON을 하나의 그리드에서 탐색하고, 값을 비교하거나 복사·수정할 수 있도록 HGridX를 만들었습니다.",
    "做数据工程师时，我常常需要一次比较大量数据。分页查看数据拖慢了分析工作。虽然内存有限，但我希望能够一眼看到尽可能多的数据。为此，我开发了 HGridX，让加载到浏览器内存中的 JSON 可以在同一个表格中浏览，并支持比较、复制和修改其中的值。",
    "データエンジニアとして、大量のデータを一度に比較することがよくありました。複数のページに分かれたデータを閲覧する方法では、分析作業に時間がかかりました。メモリの制約はありますが、できるだけ多くのデータを一目で確認したいと思いました。ブラウザーのメモリに読み込んだ JSON をひとつのグリッドで閲覧し、値の比較やコピー、編集ができるように HGridX を作りました。"
  ] as Copy
};

export const task: Record<"basic" | "editing" | "large", Copy> = {
  basic: ["Keep only orders with delivery status In transit, then sort by highest unit price.",
    "배송 상태에서 배송 중인 주문만 남기고, 단가가 높은 순으로 정렬해 보세요.",
    "筛选出配送状态为运输中的订单，再按单价从高到低排序。",
    "配送状況が配送中の注文だけに絞り、単価の高い順に並べ替えてみましょう。"],
  editing: ["Change an order and inspect its row status.","주문을 수정하고 변경 상태를 확인해 보세요.","修改一笔订单并检查行状态。","注文を編集し、行の変更状況を確認しましょう。"],
  large: ["Row virtualization is on by default, and column virtualization is optional.\nWith both on, the grid draws only cells in and around the viewport, keeping rendering work low even with large datasets.\nToggle column virtualization to compare the rendered cell count.",
    "행 가상 스크롤은 기본으로 적용되고, 열 가상화는 옵션으로 켤 수 있습니다.\n둘 다 적용하면 화면에 보이는 영역과 그 주변의 셀만 그려, 데이터가 많아도 렌더링 부담을 줄일 수 있습니다.\n열 가상화를 켜고 끄면서 렌더링 중인 셀 수를 비교해 보세요.",
    "行虚拟滚动默认开启，列虚拟化可选。\n两者都开启时，表格只渲染可视区域及其附近的单元格，即使数据量很大也能减少渲染开销。\n切换列虚拟化，比较已渲染的单元格数量。",
    "行の仮想スクロールは標準で有効になり、列の仮想化は切り替えられます。\n両方を有効にすると、表示領域とその周辺のセルだけを描画し、大量のデータでも描画負荷を抑えられます。\n列の仮想化を切り替え、描画中のセル数を比べてみましょう。"]
};

export const basicTaskSteps: readonly {label: Copy; path: Copy}[] = [
  {
    label: ["Delivery status", "배송 상태", "配送状态", "配送状況"],
    path: [
      "Open filters → Delivery status column menu → Filter → Clear all → Select In transit → Apply",
      "필터 열기 → 배송 상태 열 메뉴 → 필터 → 전체 선택 해제 → 배송 중 선택 → 적용",
      "打开筛选 → 配送状态列菜单 → 筛选 → 取消全选 → 选择运输中 → 应用",
      "フィルターを開く → 配送状況列のメニュー → フィルター → すべての選択を解除 → 配送中を選択 → 適用"
    ]
  },
  {
    label: ["Unit price sort", "단가 정렬", "单价排序", "単価の並べ替え"],
    path: [
      "Unit price column menu → Sort descending",
      "단가 열 메뉴 → 내림차순 정렬",
      "单价列菜单 → 按降序排列",
      "単価列のメニュー → 降順で並べ替え"
    ]
  }
];

export const editingTaskSteps: typeof basicTaskSteps = [
  {
    label: ["Add orders or items", "주문·상품 추가", "新增订单或商品", "注文・商品の追加"],
    path: [
      "Select an order → Add item to selected order. To generate a new order number, use Add new order.",
      "주문 선택 → 선택한 주문에 상품 추가. 새 주문번호를 발급하려면 신규 주문 추가를 누르세요.",
      "选择订单 → 向所选订单添加商品。要生成新订单号，请点击新增订单。",
      "注文を選択 → 選択した注文に商品を追加。新しい注文番号を発行するには、新規注文を追加します。"
    ]
  },
  {
    label: ["Edit and save", "편집·저장", "编辑并保存", "編集して保存"],
    path: [
      "Double-click Quantity 4 → press + → Enter → check the updated row → Save.",
      "수량 4를 더블클릭 → + → Enter → 변경 상태 확인 → 저장.",
      "双击数量 4 → 按 + → Enter → 查看行状态 → 保存。",
      "数量 4 をダブルクリック → + → Enter → 行の変更状況を確認 → 保存。"
    ]
  }
];

export const editingCodeIntro: Copy = [
  "A custom +/− editor changes the quantity. When the quantity or unit price differs from its original value (getOriginalValue), the row shows U. Restoring both values clears U.",
  "수량은 커스텀 +/− 편집기로 바꿉니다. 수량이나 단가가 원본 값(getOriginalValue)과 다르면 행에 U를 표시하고, 둘 다 원래 값으로 돌아오면 U를 지웁니다.",
  "使用自定义 +/− 编辑器修改数量。数量或单价与原始值（getOriginalValue）不同时，该行显示 U。两者都恢复原值后，U 会消失。",
  "数量はカスタムの +/− エディターで変更します。数量か単価が元の値（getOriginalValue）と異なると行に U が表示され、両方を元に戻すと U が消えます。"
];

export const basicCodeIntro: Copy = [
  "Pass a prepared order array (orders) and a container with a height (host) to mountOrders. Each column’s bind matches a field in the array. Use the widget’s filter button to open the column menus.",
  "준비된 주문 배열(orders)과 높이가 지정된 컨테이너(host)를 mountOrders에 넘깁니다. 각 열의 bind는 주문 객체의 필드명과 연결됩니다. 열 메뉴는 위젯의 필터 열기 버튼으로 표시합니다.",
  "将准备好的订单数组（orders）和设置了高度的容器（host）传给 mountOrders。每列的 bind 对应订单对象中的字段。使用组件的筛选按钮打开列菜单。",
  "準備済みの注文配列（orders）と高さを指定したコンテナ（host）を mountOrders に渡します。各列の bind は注文オブジェクトのフィールド名に対応します。ウィジェットのフィルターボタンで列メニューを表示します。"
];

export const largeCodeIntro: Copy = [
  "columnVirtualScroll limits how many columns are rendered while keeping all orders in HGridXStore.",
  "columnVirtualScroll을 켜면 HGridXStore에는 전체 주문을 보관하면서 그리는 열 수를 줄입니다.",
  "开启 columnVirtualScroll 后，HGridXStore 保留全部订单，同时减少渲染的列数。",
  "columnVirtualScroll を有効にすると、全注文を HGridXStore に保持したまま、描画する列を減らします。"
];

export const demoCode = {
  basic: `// This runnable example uses 6 of the Basic demo's 12 columns and one sample order.
// The remaining columns and order data are omitted.
import { HGridXStore, HGridXWidget } from "@hgridx/core";
import "@hgridx/core/style.css";

export function mountOrders(host, orders) {
  // The full demo declares field types. This sample uses native JSON values.
  const orderStore = new HGridXStore(orders);
  const numberColumn = {
    align: "right",
    displayType: { type: "numberFormat", format: "#,##0" }
  };
  // Omits channel, variant, carrier, tracking, paid and region.
  // Column headings and combo labels are shown in English only.
  const columns = [
    { bind: "orderId", text: "Order no.", width: 126, fixed: true },
    { bind: "ordered", text: "Ordered at", width: 176 },
    // Omits the delivery status badge renderer.
    {
      bind: "shipment", text: "Delivery status", width: 147, displayType: "combo",
      comboOptions: [
        { code: "transit", label: "In transit" },
        { code: "delivered", label: "Delivered" },
        { code: "preparing", label: "Preparing" }
      ]
    },
    {
      bind: "product", text: "Product", width: 174,
      // Use another field in the same row to style the product name.
      color: ({ store, row }) =>
        Number(store.getValue(row, "quantity")) >= 4 ? "#b42318" : undefined
    },
    { bind: "quantity", text: "Quantity", width: 80, ...numberColumn },
    { bind: "price", text: "Unit price", width: 115, ...numberColumn }
  ];

  // Omits restoring the view after a remount.
  const widget = new HGridXWidget(columns, orderStore, {
    gridOptions: { language: "$gridLanguage" },
    csvFilename: "${csvFilenames.basic}"
  });
  widget.mount(host);
  return widget;
}

// One sample order. Additional demo orders are omitted.
const orders = [{
  orderId: "ORD-001",
  ordered: "2026-11-25 10:30",
  shipment: "transit",
  product: "Ceramic mug",
  quantity: 4,
  price: 12000
}];

// Omits the site layout and the theme and font selectors.
const host = document.createElement("div");
host.style.height = "320px";
document.body.append(host);
mountOrders(host, orders);`,
  editing: `// Runnable excerpt with one sample order and seven columns.
// Omits the other columns, deletion and save controls, and appearance selectors.
import { HGridXStore, HGridXWidget } from "@hgridx/core";
import "@hgridx/core/style.css";

// The input rows already include rowStatus. An empty string means unchanged.
const orders = [{
  itemId: 1, orderId: "ORD-001", product: "mug",
  quantity: 4, price: 12000, shipment: "transit", tracking: "TRK-001", rowStatus: ""
}];
// Pass the original array to HGridXStore without cloning the rows.
const orderStore = new HGridXStore(orders);

const newRowOnly = editor => ({ store, row }) =>
  store.getValue(row, "rowStatus") === "C" ? editor : null;

function createQuantityStepper({ value }) {
  const element = document.createElement("div");
  element.tabIndex = -1;
  const amount = document.createElement("output");
  amount.value = String(value ?? 0);
  const decrement = step("−", -1);
  const increment = step("+", 1);
  element.append(decrement, amount, increment);
  return { element, getValue: () => Number(amount.value) };

  function step(label, delta) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = () => { amount.value = String(Math.max(0, Number(amount.value) + delta)); };
    return button;
  }
}

const columns = [
  // The full demo uses SVG icons for row status.
  { bind: "rowStatus", text: "Status", width: 70, fixed: true, noFilter: true },
  { bind: "orderId", text: "Order no.", fixed: true },
  {
    bind: "product", text: "Product", width: 155, displayType: "combo",
    editType: newRowOnly("combo"),
    comboOptions: [{ code: "mug", label: "Ceramic mug" }, { code: "tote", label: "Canvas tote" }],
    color: ({ store, row }) => store.getValue(row, "quantity") >= 5 ? "#b42318" : undefined
  },
  {
    bind: "quantity", text: "Quantity", width: 85, displayType: "number",
    editType: { type: "custom", editor: createQuantityStepper }
  },
  {
    bind: "price", text: "Unit price", displayType: "number",
    editType: { type: "number", min: 0 }
  },
  {
    bind: "shipment", text: "Delivery status", displayType: "combo",
    editType: newRowOnly("combo"),
    comboOptions: [
      { code: "preparing", label: "Preparing" },
      { code: "transit", label: "In transit" },
      { code: "delivered", label: "Delivered" }
    ]
  },
  { bind: "tracking", text: "Tracking no.", editType: newRowOnly("text") }
];

// Compare editable values with the original order to mark or clear U.
const trackedFields = ["quantity", "price"];
orderStore.on("valueChange", (_, { row, bind }) => {
  if (!trackedFields.includes(bind) || orderStore.getRowType(row) === "C") return;
  const changed = trackedFields.some(field =>
    orderStore.getValue(row, field) !== orderStore.getOriginalValue(row, field)
  );
  orderStore.setValue(row, "rowStatus", changed ? "U" : "");
});
orderStore.on("beforeValueChange", (_, { bind, newValue }) => {
  if (bind !== "tracking" || typeof newValue === "string" && newValue.startsWith("TRK-")) return true;
  widget.grid.showToastMessage("Tracking numbers must start with TRK-.");
  return false;
});

// The full demo also inserts items into the selected order.
let nextId = 2;
const addOrder = document.createElement("button");
addOrder.type = "button";
addOrder.textContent = "New order";
addOrder.onclick = () => {
  if (widget.grid.isEditing() && !widget.grid.commitEdit()) return;
  const itemId = nextId++;
  orderStore.batch(rows => {
    const row = rows.insertRow(0);
    rows.setValue(row, "itemId", itemId);
    rows.setValue(row, "orderId", "ORD-" + String(itemId).padStart(3, "0"));
    rows.setValue(row, "rowStatus", "C");
  });
};

const host = document.createElement("div");
host.style.height = "320px";
document.body.append(host);
const widget = new HGridXWidget(columns, orderStore, {
  gridOptions: { language: "$gridLanguage" },
  slots: { topLeft: addOrder },
  csvFilename: "${csvFilenames.editing}"
});
widget.mount(host);`,
  large: `// Runnable excerpt. Omits the demo’s full column set and appearance selectors.
import { HGridXStore, HGridXWidget } from "@hgridx/core";
import "@hgridx/core/style.css";

const columns = [
  { bind: "orderId", text: "Order no.", width: 130, fixed: true },
  { bind: "product", text: "Product", width: 170 },
  ...Array.from({ length: 24 }, (_, index) => ({
    bind: "metric" + index, text: "Metric " + (index + 1), width: 120
  }))
];

// Generate all rows before creating the grid.
const orders = Array.from({ length: 100_000 }, (_, index) => ({
  orderId: "ORD-" + (index + 1),
  product: "Ceramic mug"
}));
const orderStore = new HGridXStore(orders);
const toggle = document.createElement("input");
toggle.type = "checkbox";
toggle.checked = true;
const label = document.createElement("label");
label.append(toggle, " Column virtualization");

const host = document.createElement("div");
host.style.height = "420px";
document.body.append(label, host);
let widget;
function mountGrid() {
  widget?.destroy();
  widget = new HGridXWidget(columns, orderStore, {
    gridOptions: { language: "$gridLanguage", columnVirtualScroll: toggle.checked },
    csvFilename: "${csvFilenames.large}"
  });
  widget.mount(host);
}

toggle.addEventListener("change", mountGrid);
mountGrid();`
};

export const demoCodeHighlights = {
  basic: ["mountOrders", "mount", "fixed", "align", "displayType", "numberFormat", "comboOptions", "color", "getValue", "csvFilename"],
  editing: ["editType", "newRowOnly", "createQuantityStepper", "editor", "rowStatus", "valueChange", "beforeValueChange",
    "getRowType", "getOriginalValue", "getValue", "setValue", "isEditing", "commitEdit", "insertRow", "batch", "slots", "mount"],
  large: ["fixed", "gridOptions", "columnVirtualScroll", "mountGrid", "mount", "destroy", "csvFilename"]
} satisfies Record<keyof typeof demoCode, readonly string[]>;
