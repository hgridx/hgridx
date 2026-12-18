import {intro} from "./demo-copy.js";
import {mountShowcase} from "./showcase.js";
import {demoTitle, element, type Site} from "./ui.js";

export function mountHome(ui: Site, main: HTMLElement): void {
  const region = element("section", "hero");
  const body = element("div", "container hero-layout");
  const copy = element("div", "hero-copy");
  const why = element("section", "container home-reason");
  const actions = element("div", "hero-actions");
  actions.append(ui.link(demoTitle, "basic", "", "action primary"),
    ui.link(["Build your first grid","첫 그리드 만들기","创建第一个表格","最初のグリッドを作る"], "start", "", "action"));
  const reasonTitle = ui.text(element("h2"), intro.reason);
  reasonTitle.id = "home-reason-title";
  why.setAttribute("aria-labelledby", reasonTitle.id);
  why.append(reasonTitle, ui.text(element("p"), intro.reasonDetail));
  why.append(ui.text(element("p", "home-reason__note"), [
    "HGridX is developed with Claude and Codex. Changes are verified with unit and browser regression tests.",
    "HGridX는 Claude와 Codex로 개발하며, 단위 테스트와 브라우저 회귀 테스트로 변경 사항을 검증합니다.",
    "HGridX 使用 Claude 和 Codex 开发，并通过单元测试和浏览器回归测试验证变更。",
    "HGridX は Claude と Codex で開発し、単体テストとブラウザー回帰テストで変更を検証しています。"
  ]));
  copy.append(ui.text(element("p", "hero-library"), intro.library), ui.text(element("h1"), intro.title),
    ui.text(element("p", "hero-description"), intro.what),
    ui.text(element("p", "hero-description hero-store"), intro.store), actions);
  body.append(copy);
  region.append(body);
  main.append(region, why);
  mountShowcase(ui, body);
}
