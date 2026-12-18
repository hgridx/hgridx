import type {Copy} from "./i18n.js";
import {element, type Site} from "./ui.js";

const contactEmail = "hgridx@gmail.com";

const features: {title: Copy; description: Copy}[] = [
  {
    title: ["Workflow customization", "업무 흐름에 맞춘 커스터마이징", "按业务流程定制", "業務フローに合わせたカスタマイズ"],
    description: [
      "We plan to offer customization for how your team displays data, edits fields, and works with grid controls.",
      "팀의 업무 흐름에 맞춰 데이터 표시, 편집 방식, 그리드 조작 기능을 조정할 수 있는 옵션을 제공할 예정입니다.",
      "计划提供定制选项，以适配团队的数据展示、字段编辑和表格操作方式。",
      "データの表示、項目の編集、グリッドの操作をチームの業務に合わせて調整できるオプションを提供する予定です。",
    ],
  },
  {
    title: ["Memory-efficient formats for large datasets", "메모리 효율을 높이는 대용량 데이터 형식", "适合大规模数据的低内存占用格式", "メモリ効率の高い大規模データ形式"],
    description: [
      "Enterprise plans to support data formats that use less memory than arrays of JSON objects. The goal is to load and display more rows in the grid within the same browser memory budget.",
      "Enterprise에서는 JSON 객체 배열보다 메모리를 적게 쓰는 데이터 형식을 지원할 계획입니다. 같은 브라우저 메모리 한도에서 더 많은 행을 불러와 그리드에 표시하는 것이 목표입니다.",
      "企业版计划支持比 JSON 对象数组占用更少内存的数据格式，目标是在相同的浏览器内存限制下加载并显示更多数据行。",
      "エンタープライズ版では、JSON オブジェクトの配列よりもメモリ使用量を抑えられるデータ形式をサポートする予定です。同じブラウザーのメモリ上限で、より多くの行を読み込んでグリッドに表示することを目指します。",
    ],
  },
];

export function mountEnterprise(ui: Site, main: HTMLElement): void {
  const hero = element("div", "enterprise-hero");
  const intro = element("div", "container");
  const title = element("h1");
  title.textContent = "HGridX Enterprise";
  intro.append(title, ui.text(element("p"), [
    "We plan to offer a dedicated Enterprise edition for teams that need more control over the grid and more ways to load data.",
    "업무에 맞게 그리드를 확장하고 더 많은 데이터를 다룰 수 있도록, 별도의 기업용 버전을 제공할 예정입니다.",
    "计划推出独立的企业版，为团队提供更多表格定制和数据加载选项。",
    "グリッドの調整や大規模データの読み込みを必要とするチームに向け、専用のエンタープライズ版を提供する予定です。",
  ]));
  intro.append(ui.text(element("p"), [
    "HGridX core will remain free under the MIT license. Enterprise will add capabilities to the core.",
    "HGridX core는 MIT 라이선스로 계속 무료 제공되며, Enterprise는 그 위에 추가 기능을 제공합니다.",
    "HGridX 核心将继续以 MIT 许可证免费提供，企业版将在核心上增加功能。",
    "HGridX コアは引き続き MIT ライセンスで無償提供され、エンタープライズ版では追加機能を提供します。",
  ]));
  hero.append(intro);

  const content = element("div", "container enterprise-content");
  const cards = element("div", "enterprise-features");
  for (const {title, description} of features) {
    const card = element("section", "enterprise-feature");
    card.append(ui.text(element("h2"), title), ui.text(element("p"), description));
    cards.append(card);
  }
  const contact = element("section", "enterprise-contact");
  const details = element("div");
  details.append(ui.text(element("h2"), ["Enterprise inquiries", "기업용 문의", "企业版咨询", "エンタープライズ版のお問い合わせ"]),
    ui.text(element("p"), [
      "Custom feature development and maintenance support are available as paid services for organizations adopting HGridX.",
      "HGridX를 도입하는 기업에는 맞춤 기능 개발과 유지보수 지원을 유료로 제공합니다.",
      "我们为引入 HGridX 的企业提供有偿的定制功能开发和维护支持。",
      "HGridX を導入する企業向けに、カスタム機能の開発と保守サポートを有償で提供します。",
    ]),
    ui.text(element("p"), [
      "Email us to discuss your needs.",
      "필요하신 경우 이메일로 문의해 주세요.",
      "如有需要，请通过电子邮件联系我们。",
      "ご希望の場合はメールでお問い合わせください。",
    ]));
  const email = element("a", "enterprise-email");
  email.href = `mailto:${contactEmail}`;
  email.textContent = contactEmail;
  contact.append(details, email);
  content.append(cards, contact);
  main.append(hero, content);
}
