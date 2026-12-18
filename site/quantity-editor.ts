import type {HGridXEditConfig} from "../src/index.js";
import type {Order} from "./orders.js";
import {translate, type Language} from "./i18n.js";
import {element} from "./ui.js";

export function quantityEditor(language: Language): HGridXEditConfig<Order> {
  const t = translate(language);
  return {type: "custom", editor: ({value}) => {
    const root = element("div", "quantity-stepper");
    const minus = element("button");
    const amount = element("output");
    const plus = element("button");
    root.tabIndex = -1;
    minus.type = plus.type = "button";
    minus.textContent = "−";
    plus.textContent = "+";
    minus.setAttribute("aria-label", t(["Decrease quantity","수량 줄이기","减少数量","数量を減らす"]));
    plus.setAttribute("aria-label", t(["Increase quantity","수량 늘리기","增加数量","数量を増やす"]));
    let quantity = Number(value ?? 0);
    amount.value = String(quantity);
    const adjust = (delta: number) => {
      quantity = Math.max(0, quantity + delta);
      amount.value = String(quantity);
    };
    minus.onclick = () => adjust(-1);
    plus.onclick = () => adjust(1);
    root.addEventListener("keydown", event => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      adjust(event.key === "ArrowUp" ? 1 : -1);
    });
    root.append(minus, amount, plus);
    return {element: root, getValue: () => quantity};
  }};
}
