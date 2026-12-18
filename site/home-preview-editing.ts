import type {HGridXEditConfig} from "../src/index.js";
import type {Copy} from "./i18n.js";
import type {Order} from "./orders.js";
import {quantityEditor} from "./quantity-editor.js";
import {element, type Site} from "./ui.js";

export const editingScenes = [
  {bind: "quantity", initial: 2, draft: "5", title: ["Number input","숫자 입력","数字输入","数値入力"],
    summary: ["Enter a number directly in a cell.","셀에 숫자를 바로 입력합니다.","直接在单元格中输入数字。","セルに数値を直接入力します。"],
    captions: [
      ["Double-click the [quantity] cell.","[수량] 셀을 더블클릭합니다.","双击[数量]单元格。","［数量］セルをダブルクリックします。"],
      ["Enter [5] in the number editor.","숫자 입력칸에 [5]를 입력합니다.","输入 [5]。","数値欄に［5］を入力します。"],
      ["Press [Enter] to save the quantity.","[Enter]로 수량을 확정합니다.","按 [Enter] 保存数量。","［Enter］で数量を確定します。"]
    ]},
  {bind: "shipment", initial: "transit", draft: "delivered", title: ["Choose from a list","목록에서 선택","从列表选择","リストから選択"],
    summary: ["Pick a value from a list to edit the cell.","목록에서 값을 골라 셀을 수정합니다.","从列表中选择值以编辑单元格。","リストから値を選んでセルを編集します。"],
    captions: [
      ["Open the [delivery status] editor.","[배송 상태] 셀의 편집기를 엽니다.","打开[配送状态]编辑器。","［配送状況］セルを編集します。"],
      ["Choose [Delivered] from the list.","목록에서 [배송 완료]를 고릅니다.","从列表选择[已送达]。","一覧から［配達済み］を選びます。"],
      ["The [status badge] updates with the new value.","새 값에 맞춰 [배송 상태 배지]가 바뀝니다.","[配送状态徽标]随值更新。","選んだ値に合わせて［配送状況のバッジ］が変わります。"]
    ]},
  {bind: "deliveryNote", initial: "Front door", draft: "Reception", title: ["Text input","텍스트 입력","文本输入","テキスト入力"],
    summary: ["Edit text in place and press Esc to undo.","셀에서 바로 수정하고 Esc로 되돌립니다.","直接编辑文本，按 Esc 撤销。","その場でテキストを編集し、Esc で元に戻します。"],
    captions: [
      ["Open the [delivery note] for editing.","[배송 요청사항]을 편집합니다.","编辑[配送备注]。","［配送指示］を編集します。"],
      ["Type a new [delivery note].","새 [배송 요청사항]을 입력합니다.","输入新的[配送备注]。","新しい［配送指示］を入力します。"],
      ["Press [Esc] to restore the original note.","[Esc]로 취소하면 원래 메모가 남습니다.","按 [Esc] 保留原备注。","［Esc］で元の内容に戻ります。"]
    ]},
  {bind: "verified", initial: 0, draft: "", title: ["Checkbox","체크박스","复选框","チェックボックス"],
    summary: ["Toggle the checkbox with a single click.","체크박스를 한 번 눌러 상태를 바꿉니다.","单击切换复选框状态。","クリックでチェックボックスを切り替えます。"],
    captions: [
      ["Find the [Verified] checkbox.","[확인 완료] 체크박스를 확인합니다.","找到[已确认]复选框。","［確認済み］のチェックボックスを見ます。"],
      ["Click to [check] the order.","클릭해 [확인 완료]로 표시합니다.","点击以[勾选]订单。","クリックして［確認済み］にします。"],
      ["Click again to [uncheck] it.","다시 클릭해 [체크를 해제]합니다.","再次点击[取消勾选]。","再度クリックして［チェックを外します］。"]
    ]},
  {bind: "expected", initial: "2026-06-12", draft: "2026-06-18", title: ["Calendar date","달력에서 날짜 선택","从日历选择日期","カレンダーから日付を選択"],
    summary: ["Choose a date from the calendar.","달력에서 날짜를 선택합니다.","从日历中选择日期。","カレンダーから日付を選びます。"],
    captions: [
      ["Open the [expected delivery date].","[배송 예정일] 셀을 엽니다.","打开[预计送达日]。","［配達予定日］セルを開きます。"],
      ["Pick the [18th] on the calendar.","달력에서 [18일]을 선택합니다.","从日历选择 [18 日]。","カレンダーから［18日］を選びます。"],
      ["The new [delivery date] appears in the cell.","새 [배송 예정일]이 셀에 표시됩니다.","新的[预计送达日]显示在单元格中。","新しい［配達予定日］がセルに表示されます。"]
    ]},
  {bind: "quantity", initial: 2, draft: "3", title: ["Connect your own editor","기존 입력 컴포넌트 연결","连接现有输入组件","既存の入力コンポーネントを接続"],
    summary: ["Connect an existing component as a cell editor.","기존 입력 컴포넌트를 셀 편집기로 연결합니다.","将现有组件连接为单元格编辑器。","既存のコンポーネントをセルエディターとして接続します。"],
    captions: [
      ["Open the [quantity] cell with a custom editor.","[수량] 셀에 연결한 편집기를 엽니다.","打开连接到[数量]单元格的编辑器。","［数量］セルに接続したエディターを開きます。"],
      ["Use a [quantity stepper] like one from your app.","프로젝트에서 쓰던 [수량 조절 버튼]을 셀 편집에 연결할 수 있습니다.","可将项目中的[数量步进器]连接到单元格编辑。","プロジェクトで使う［数量ステッパー］をセル編集に接続できます。"],
      ["The component writes the [new quantity] back to the grid.","컴포넌트에서 고른 [새 수량]이 그리드에 반영됩니다.","组件将[新数量]写回表格。","コンポーネントで選んだ［新しい数量］がグリッドに反映されます。"]
    ]}
] as const satisfies readonly {bind: string; initial: string | number; draft: string; title: Copy; summary: Copy; captions: readonly Copy[]}[];

export const verifiedLabel: Copy = ["Verified","확인 완료","已确认","確認済み"];

export function previewEditor(ui: Site, scene: number): HGridXEditConfig<Order> {
  switch (scene) {
    case 0: return {type: "number", min: 0};
    case 1: return "combo";
    case 2: return "text";
    case 3: return "checkbox";
    case 4: return {type: "date", editor: ({value}) => {
      const root = element("div", "home-preview__calendar-editor");
      const input = element("input");
      input.type = "date";
      input.value = String(value);
      const calendar = element("div", "home-preview__calendar");
      const month = element("strong");
      month.textContent = new Intl.DateTimeFormat(ui.language, {month: "long", year: "numeric", timeZone: "UTC"}).format(new Date("2026-06-01"));
      calendar.append(month);
      for (let day = 1; day <= 30; day++) {
        const date = element("button");
        date.type = "button";
        date.value = `2026-06-${String(day).padStart(2, "0")}`;
        date.textContent = String(day);
        date.addEventListener("click", () => {
          input.value = date.value;
          calendar.querySelector("[aria-pressed]")?.removeAttribute("aria-pressed");
          date.setAttribute("aria-pressed", "true");
        });
        calendar.append(date);
      }
      root.append(input, calendar);
      return {element: root, getValue: () => input.value};
    }};
    default: return quantityEditor(ui.language);
  }
}
