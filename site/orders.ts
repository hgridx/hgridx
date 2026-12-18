import type {HGridX, HGridXCellStyleParams, HGridXColumn, HGridXComboOption} from "../src/index.js";
import {translate, type Copy, type Language} from "./i18n.js";
import {quantityEditor} from "./quantity-editor.js";

export type Order = {itemId: number; [field: string]: string | number | undefined};
type Field = {bind: string; label: Copy; width: number; group: Copy};

function fields(group: Copy, source: string): Field[] {
  return source.trim().split("\n").map(line => {
    const [bind, width, en, ko, zh, ja] = line.split("|");
    return {bind, width: Number(width), group, label: [en, ko, zh, ja]};
  });
}

const history = [
  ...fields(["Order","주문","订单","注文"], `
orderId|126|Order no.|주문번호|订单号|注文番号
itemId|140|Order item no.|주문 상품 번호|订单商品编号|注文明細番号
ordered|176|Ordered at|주문일시|下单时间|注文日時
channel|130|Order channel|주문 채널|下单渠道|注文チャネル
seller|130|Store|판매처|店铺|販売店
orderStatus|138|Order status|주문 상태|订单状态|注文状況`),
  ...fields(["Product","상품","商品","商品"], `
sku|120|SKU|상품 코드|商品编号|商品コード
product|174|Product|상품명|商品名|商品名
variant|126|Variant|상품 옵션|规格|バリエーション
category|132|Category|카테고리|品类|カテゴリー
brand|134|Brand|브랜드|品牌|ブランド
price|115|Unit price|단가|单价|単価
quantity|112|Quantity|수량|数量|数量
confirmed|148|Confirmed qty.|확정 수량|确认数量|確定数量`),
  ...fields(["Payment","결제","付款","決済"], `
payment|142|Payment method|결제수단|支付方式|決済方法
paymentStatus|140|Payment status|결제 상태|支付状态|決済状況
paidAt|176|Paid at|결제일시|付款时间|決済日時
subtotal|130|Subtotal|상품금액|商品金额|商品金額
discount|128|Discount|할인금액|优惠金额|割引額
freight|125|Shipping fee|배송비|运费|送料
points|134|Points used|포인트 사용액|使用积分|利用ポイント
paid|143|Amount paid|실결제금액|实付金额|支払額`),
  ...fields(["Fulfillment","출고","出库","出荷"], `
warehouse|142|Warehouse|물류센터|仓库|倉庫
allocation|148|Allocation|재고 할당 상태|库存分配|在庫引当
scheduled|152|Scheduled ship|출고 예정일|预计出库日|出荷予定日
shipped|175|Shipped at|출고일시|出库时间|出荷日時
shipStatus|142|Fulfillment status|출고 상태|出库状态|出荷状況
packageType|138|Packaging|포장 유형|包装类型|梱包種別
packages|126|Packages|포장 수량|包裹数|梱包数
split|150|Split shipment|분할 출고 여부|分批发货|分割出荷`),
  ...fields(["Delivery","배송","配送","配送"], `
shipment|147|Delivery status|배송 상태|配送状态|配送状況
carrier|125|Carrier|배송사|承运商|配送会社
tracking|163|Tracking no.|송장번호|运单号|追跡番号
deliveryType|137|Delivery type|배송 유형|配送类型|配送種別
region|139|Region|배송 지역|配送地区|配送地域
deliveryNote|174|Delivery note|배송 요청사항|配送备注|配送指示
pickedUp|176|Picked up at|집하일시|揽收时间|集荷日時
expected|145|Expected delivery|배송 예정일|预计送达日|配達予定日
delivered|176|Delivered at|배송완료일|送达时间|配達完了日時
lastTracking|158|Tracking update|마지막 추적 상태|最新物流状态|最新追跡状況`),
  ...fields(["Returns & refunds","반품·환불","退货与退款","返品・返金"], `
returnStatus|148|Return status|반품 상태|退货状态|返品状況
returnReason|153|Return reason|반품 사유|退货原因|返品理由
returnDate|163|Return requested|반품 요청일|退货申请日|返品依頼日
returnTracking|164|Return tracking|회수 송장번호|退货运单号|回収追跡番号
returnReceived|149|Return received|회수 완료일|退货签收日|回収完了日
refundStatus|141|Refund status|환불 상태|退款状态|返金状況
refundDate|176|Refunded at|환불일시|退款时间|返金日時
refund|130|Refund amount|환불금액|退款金额|返金額`),
  ...fields(["Settlement","정산","结算","精算"], `
settleStatus|143|Settlement status|정산 상태|结算状态|精算状況
settleDue|154|Settlement due|정산 예정일|预计结算日|精算予定日
settled|152|Settled at|정산 완료일|结算完成日|精算完了日
commission|133|Commission|판매 수수료|销售佣金|販売手数料
sellerDiscount|149|Seller discount|판매자 부담 할인액|卖家承担优惠|販売店負担割引
settlement|137|Net settlement|정산금액|结算金额|精算額`),
  ...fields(["Operations","운영","运营","運用"], `
owner|123|Coordinator|담당자|负责人|担当者
updatedAt|176|Last updated|마지막 변경일시|最后更新时间|最終更新日時
delayed|121|Delayed|배송 지연 여부|是否延迟|配送遅延
delayReason|154|Delay reason|지연 사유|延迟原因|遅延理由
inquiry|147|Inquiry status|문의 상태|咨询状态|問い合わせ状況
memo|155|Operations note|운영 메모|运营备注|運用メモ`)
];

export const basicFields = ["orderId", "ordered", "shipment", "channel", "product", "variant", "quantity",
  "price", "carrier", "tracking", "paid", "region"];
export const previewFields = ["orderId", "ordered", "shipment", "product", "tracking"];
export const orderUpdateFields = ["quantity", "price", "owner", "region", "carrier", "expected", "memo"];
const editFields = ["orderId", "product", "quantity", "price", "shipment", "tracking", "owner", "region", "carrier", "expected", "memo"];
const byBind = new Map(history.map(field => [field.bind, field]));

export function orderColumnLabel(bind: string, language: Language): string {
  const field = byBind.get(bind);
  return field ? translate(language)(field.label) : bind;
}

export function keepOrderColumnLabels(grid: HGridX<Order>) {
  let labels: ReadonlyMap<string, HGridXColumn<Order>["text"]> | undefined;
  let pending = false;
  const apply = () => {
    if (!labels) return;
    for (let index = 0; index < grid.getColumnCount(); index++) {
      const current = grid.getColumnDefinition(index)?.text;
      const text = labels.get(grid.getColumnBind(index));
      if (text === undefined || text === current) continue;
      if (Array.isArray(text) && Array.isArray(current) &&
          text.length === current.length && text.every((label, level) => label === current[level])) continue;
      grid.updateColumnDefinition(index, {text});
    }
  };
  const reapplyAfterRender = () => {
    if (pending) return;
    pending = true;
    // Header menu resets can restore the titles from the constructor.
    queueMicrotask(() => {
      pending = false;
      apply();
    });
  };
  return (definitions: readonly HGridXColumn<Order>[]) => {
    if (!labels) grid.on("headerRender", reapplyAfterRender);
    labels = new Map(definitions.map(({bind, text}) => [typeof bind === "string" ? bind : "", text]));
    apply();
  };
}

export const values: Record<string, Copy> = {
  transit: ["In transit","배송 중","运输中","配送中"], delivered: ["Delivered","배송 완료","已送达","配達済み"],
  preparing: ["Preparing","배송 준비","备货中","発送準備中"], confirmed: ["Confirmed","확정","已确认","確定"],
  paid: ["Paid","결제 완료","已付款","決済済み"], card: ["Card","카드","银行卡","カード"],
  wallet: ["Digital wallet","간편결제","电子钱包","電子決済"], allocated: ["Allocated","할당 완료","已分配","引当済み"],
  packed: ["Packed","포장 완료","已打包","梱包済み"], shipped: ["Shipped","출고 완료","已出库","出荷済み"],
  standard: ["Standard","일반","普通","通常"], express: ["Express","빠른 배송","加急","速達"],
  received: ["Received","회수 완료","已收回","回収済み"], damaged: ["Damaged","상품 파손","商品破损","破損"],
  refunded: ["Refunded","환불 완료","已退款","返金済み"], pending: ["Pending","대기","待处理","保留"],
  settled: ["Settled","정산 완료","已结算","精算済み"], open: ["Open","처리 중","处理中","対応中"],
  yes: ["Yes","예","是","はい"], no: ["No","아니오","否","いいえ"],
  traffic: ["Transit delay","운송 지연","运输延误","輸送遅延"],
  leave: ["Leave at door","문 앞에 두기","放在门口","玄関前に置く"],
  online: ["Online","온라인","线上","オンライン"], retail: ["Retail","매장","门店","店頭"],
  mug: ["Ceramic mug","세라믹 머그","陶瓷杯","セラミックマグ"],
  travelMug: ["Double-wall ceramic travel mug","이중벽 세라믹 휴대용 머그","双层陶瓷便携保温马克杯","二重構造のセラミックトラベルマグ"],
  tote: ["Canvas tote","캔버스 가방","帆布包","キャンバストート"],
  lamp: ["Desk lamp","책상 조명","台灯","デスクライト"],
  blue: ["Blue","파랑","蓝色","青"], ivory: ["Ivory","아이보리","米白","アイボリー"],
  home: ["Home","생활","家居","生活用品"], accessories: ["Accessories","잡화","配饰","雑貨"],
  box: ["Box","상자","纸箱","箱"], bag: ["Bag","봉투","袋","袋"]
};
const translatedFields = new Set(["shipment", "channel", "product", "variant", "category", "orderStatus", "payment",
  "paymentStatus", "allocation", "shipStatus", "packageType", "split", "deliveryType", "deliveryNote",
  "lastTracking", "returnStatus", "returnReason", "refundStatus", "settleStatus", "delayed", "delayReason", "inquiry"]);
const basicNumericFields = new Set(["quantity", "price", "paid"]);

export function productColorByQuantity({store, row}: HGridXCellStyleParams<Order>, minimum = 4): string | undefined {
  return Number(store.getValue(row, "quantity")) >= minimum ? "#b42318" : undefined;
}

const rowStatusPaths = {C: "M9 3v12M3 9h12", U: "m3 12 9-9 3 3-9 9H3zM10 5l3 3", D: "M3 9h12"};
const rowStatusLabels: Record<keyof typeof rowStatusPaths, Copy> = {
  C: ["Created","추가","新增","追加"], U: ["Updated","수정","修改","更新"], D: ["Marked for deletion","삭제 예약","待删除","削除予定"]
};

export function columns(kind: "basic" | "editing" | "large" | "preview", language: Language): HGridXColumn<Order>[] {
  const t = translate(language);
  const list = kind === "large" ? history :
    (kind === "basic" ? basicFields : kind === "editing" ? editFields : previewFields).map(bind => byBind.get(bind)!);
  const result = list.map<HGridXColumn<Order>>(({bind, label, group, width}) => ({
    bind, width, fixed: bind === "orderId",
    text: kind === "large" ? [t(group), t(label)] : t(label),
    ...((kind === "basic" && basicNumericFields.has(bind) || kind === "editing" && (bind === "quantity" || bind === "price")) &&
      {align: "right", displayType: kind === "editing" ? "number" : {type: "numberFormat", format: "#,##0"}}),
    ...(kind === "basic" && bind === "product" && {color: productColorByQuantity}),
    ...(kind === "editing" && bind === "product" && {color: params => productColorByQuantity(params, 5)}),
    ...(translatedCodes.has(bind) && {
      displayType: "combo",
      comboOptions: translatedCodes.get(bind)!.map(code => ({code, label: t(values[code])}))
    }),
    ...(bind === "shipment" && {cellRenderCallback: ({value, cellElement}) => {
      if (typeof value !== "string" || !shipmentOptions.includes(value)) return;
      const tag = document.createElement("span");
      tag.className = "shipment";
      tag.toggleAttribute("data-in-transit", value === "transit");
      tag.textContent = cellElement.textContent;
      cellElement.replaceChildren(tag);
    }})
  }));
  if (kind !== "editing") return result;
  for (const column of result) {
    const bind = column.bind;
    if (bind === "quantity") column.width = 72;
    const choices = bind === "owner" ? owners : bind === "carrier" ? carriers :
      bind === "product" ? products : bind === "shipment" ? shipmentOptions : null;
    if (choices) {
      column.comboOptions = [{code: "", label: ""}, ...choices.map(code => ({
        code, label: bind === "owner" || bind === "carrier" ? code : t(values[code])
      }))] satisfies HGridXComboOption[];
    }
    const createdOnly = bind === "product" || bind === "shipment" || bind === "tracking";
    const canEdit = ({store, row}: HGridXCellStyleParams<Order>) => {
      const status = store.getValue(row, "rowStatus");
      return bind !== "orderId" && status !== "D" && (!createdOnly || status === "C");
    };
    const background = (params: HGridXCellStyleParams<Order>) => canEdit(params) ? "#FFFFFF" : "#E9EDF2";
    column.backgroundColor = background;
    if (bind === "orderId") continue;
    column.editType = params => {
      if (!canEdit(params)) return null;
      if (bind === "quantity") return quantityEditor(language);
      if (bind === "price") return {type: "number", min: 0};
      if (bind === "expected") return "date";
      if (bind === "tracking" || bind === "region" || bind === "memo") return "text";
      return choices ? "combo" : null;
    };
  }
  result.unshift({
    bind: "rowStatus", text: "", width: 36, fixed: true, align: "center", noFilter: true,
    backgroundColor: "#F1F5F9",
    cellRenderCallback: ({value, cellElement}) => {
      if (value !== "C" && value !== "U" && value !== "D") return;
      const namespace = "http://www.w3.org/2000/svg";
      const icon = document.createElementNS(namespace, "svg");
      icon.dataset.rowStatus = value;
      icon.setAttribute("viewBox", "0 0 18 18");
      icon.setAttribute("role", "img");
      const label = t(rowStatusLabels[value]);
      icon.setAttribute("aria-label", `${value} ${label}`);
      const title = document.createElementNS(namespace, "title");
      title.textContent = label;
      const path = document.createElementNS(namespace, "path");
      path.setAttribute("d", rowStatusPaths[value]);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "currentColor");
      path.setAttribute("stroke-width", "1.8");
      icon.append(title, path);
      cellElement.replaceChildren(icon);
    }
  });
  return result;
}

const dates = Array.from({length: 366}, (_, i) => new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10));
const products = ["mug", "tote", "lamp"];
const owners = ["Alex", "Mina", "Kai", "Yuki"];
const carriers = ["Parcel One", "Hana Express"];
export const shipmentOptions = ["preparing", "transit", "delivered"];
const shipments = ["transit", "delivered", "preparing", "transit"];
const shipmentSeed = Array.from({length: 512}, (_, index) => {
  // Each order has two items. Order fields use the same seed for both items.
  const orderIndex = Math.floor(index / 2) + 1;
  const date = dates[(orderIndex * 73) % dates.length];
  const ordered = date + " 09:30", shipped = date + " 13:20", evening = date + " 19:10";
  const quantity = index % 5 + 1, price = (index % 91 + 5) * 100, subtotal = quantity * price;
  const discount = index % 8 * 100, freight = 2500, paid = subtotal - discount + freight;
  const transit = shipments[index % shipments.length];
  const returned = index % 11 === 1;
  return {
    ordered, channel: orderIndex % 4 ? "online" : "retail", seller: orderIndex % 2 ? "Sora Market" : "River Studio",
    orderStatus: "confirmed", sku: "SKU-" + (101 + index % 81), product: products[index % 3],
    variant: index % 2 ? "blue" : "ivory", category: index % 3 ? "home" : "accessories",
    brand: index % 2 ? "Sora" : "River", price, quantity, confirmed: quantity,
    payment: orderIndex % 2 ? "card" : "wallet", paymentStatus: "paid", paidAt: ordered, subtotal, discount, freight,
    points: index % 9 * 50, paid, warehouse: index % 2 ? "ICN-1" : "ICN-2", allocation: "allocated",
    scheduled: date, shipped: transit === "preparing" ? "" : shipped,
    shipStatus: transit === "preparing" ? "packed" : "shipped", packageType: index % 3 ? "box" : "bag",
    packages: index % 3 + 1, split: index % 7 ? "no" : "yes", shipment: transit,
    carrier: carriers[index % carriers.length], deliveryType: index % 8 ? "standard" : "express",
    region: orderIndex % 2 ? "Seoul" : "Busan", deliveryNote: orderIndex % 3 ? "" : "leave",
    pickedUp: transit === "preparing" ? "" : shipped, expected: dates[(orderIndex * 73 + 2) % dates.length],
    delivered: transit === "delivered" ? evening : "", lastTracking: transit, returnStatus: returned ? "received" : "",
    returnReason: returned ? "damaged" : "", returnDate: returned ? date : "", returnReceived: returned ? date : "",
    refundStatus: returned ? "refunded" : "", refundDate: returned ? evening : "", refund: returned ? paid : undefined,
    settleStatus: index % 2 ? "settled" : "pending", settleDue: date, settled: index % 2 ? evening : "",
    commission: Math.round(paid * .05), sellerDiscount: discount, settlement: returned ? 0 : Math.round(paid * .95),
    owner: owners[orderIndex % owners.length], updatedAt: evening,
    delayed: index % 13 ? "no" : "yes", delayReason: index % 13 ? "" : "traffic", inquiry: index % 9 ? "" : "open", memo: ""
  };
});

const translatedCodes = new Map([...translatedFields].map(bind => {
  const codes = new Set<string>();
  for (const row of shipmentSeed) {
    const value = row[bind as keyof typeof row];
    if (typeof value === "string" && Object.hasOwn(values, value)) codes.add(value);
  }
  if (bind === "product") codes.add("travelMug");
  return [bind, [...codes]];
}));

export function orderAt(index: number, detailed = false): Order {
  const itemId = index + 1;
  const orderId = "ORD-" + (100001 + Math.floor(index / 2));
  const tracking = "TRK-" + (7000001 + index);
  const seed = shipmentSeed[index % shipmentSeed.length];
  if (detailed) return {orderId, itemId, ...seed, tracking, returnTracking: seed.returnStatus ? "RET-" + itemId : ""};
  const {ordered, channel, product, variant, quantity, price, shipment, carrier, payment, subtotal,
    discount, freight, paid, shipped, delivered, region, deliveryNote, owner} = seed;
  return {orderId, itemId, ordered, channel, product, variant, quantity, price, shipment, carrier, tracking,
    payment, subtotal, discount, freight, paid, shipped, delivered, region, deliveryNote, owner};
}

export function orderRows(count: number, start = 0, detailed = false): Order[] {
  return Array.from({length: count}, (_, index) => orderAt(start + index, detailed));
}

