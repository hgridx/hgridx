import {HGridXStore, HGridXWidget} from "../src/index.js";
import {describeGuide, gridGuide, positionGuide} from "./grid-guide.js";
import {gridCodes, languages, type Copy} from "./i18n.js";
import {columns, keepOrderColumnLabels, orderRows, type Order} from "./orders.js";
import {element, type Site} from "./ui.js";

const features: {tab: Copy; title: Copy; details: Copy[]}[] = [
  {
    tab: ["Scroll 100,000 rows","10만 행 스크롤","滚动浏览 100,000 行","10万行をスクロール"],
    title: ["With 100,000 rows, the grid renders only the cells near the viewport.","10만 행이어도 화면에 보이는 영역의 셀만 그립니다.","即使有 100,000 行，也只渲染可视区域附近的单元格。","10万行でも表示範囲付近のセルだけを描画します。"],
    details: [
      ["Loaded [#] rows from one JSON array.","JSON 배열 하나로 [#]건을 불러왔습니다.","从一个 JSON 数组加载了 [#] 条记录。","1つの JSON 配列から [#] 件を読み込みました。"],
      ["Scroll to the [middle] of the list.","목록 [한가운데]로 스크롤합니다.","滚动到列表[中部]。","リストの［中央］にスクロールします。"],
      ["At the last row, only [#] cells are rendered.","마지막 행까지 와도 그린 셀은 [#개]뿐입니다.","到达最后一行时仅渲染了 [#] 个单元格。","最終行でも描画されたセルは［# 個］です。"]
    ]
  },
  {
    tab: ["Filter and sort","필터와 정렬","筛选和排序","絞り込みと並べ替え"],
    title: ["Filter and sort in the browser without a server request.","서버 요청 없이 브라우저에서 바로 좁히고 정렬합니다.","直接在浏览器中筛选和排序，无需请求服务器。","サーバーに問い合わせず、ブラウザーで絞り込みと並べ替えができます。"],
    details: [
      ["Start with [all # orders].","[전체 #건]에서 시작합니다.","从[全部 # 条订单]开始。","［全 # 件］から始めます。"],
      ["Only [In transit] remains, with # orders.","[배송 중]만 남기면 #건입니다.","仅保留[配送中]，共 # 条。","［配送中］に絞ると # 件になります。"],
      ["Sort by [Ordered at], newest first.","[주문일시] 최신순으로 정렬합니다.","按[下单时间]从新到旧排序。","［注文日時］の新しい順に並べ替えます。"]
    ]
  },
  {
    tab: ["Select, sum, copy","선택·합계·복사","选择、求和与复制","選択・合計・コピー"],
    title: ["Select cells to see their sum and copy the range.","셀을 선택하면 합계가 나오고, 그대로 복사합니다.","选择单元格以查看总和并复制选区。","セルを選ぶと合計が表示され、選択範囲をコピーできます。"],
    details: [
      ["Select two [Paid amount] cells.","[실결제금액] 두 칸을 선택합니다.","选择两个[实付金额]单元格。","［支払額］のセルを2つ選びます。"],
      ["Extend the selection to update [the sum].","선택을 넓히면 아래 [합계가 바로 바뀝니다].","扩大选区时[合计立即更新]。","選択範囲を広げると［合計が更新］されます。"],
      ["Press [Ctrl + C] to copy the selection.","[Ctrl + C]로 선택 영역을 복사합니다.","按 [Ctrl + C] 复制选区。","［Ctrl + C］で選択範囲をコピーします。"]
    ]
  }
];

export function mountShowcase(ui: Site, parent: HTMLElement): void {
  const card = element("section", "showcase");
  const controls = element("div", "showcase__controls");
  const host = element("div", "grid-host showcase__grid");
  const caption = element("p", "showcase__caption");
  host.inert = true;
  card.append(controls, host, caption);
  parent.append(card);
  const guide = gridGuide(host);
  const binds = ["orderId", "ordered", "shipment", "product", "quantity", "paid"] as const;
  const widths = [104, 155, 120, 149, 72, 110];
  const language = () => gridCodes[languages.indexOf(ui.language)];
  const definitions = () => {
    const source = columns("large", ui.language);
    return binds.map((bind, index) => {
      const column = source.find(column => column.bind === bind)!;
      return {...column, text: (column.text as readonly string[]).at(-1), width: widths[index],
        fixed: index === 0, ...(index >= 4 && {
          align: "right" as const, displayType: {type: "numberFormat" as const, format: "#,##0"}
        })};
    });
  };
  const store = new HGridXStore<Order>();
  const rows = orderRows(100_000);
  store.loadData(rows);
  const widget = new HGridXWidget(definitions(), store, {gridOptions: {language: language(), toastDurationMs: 1250}});
  widget.mount(host);
  const {grid} = widget;
  const updateColumnLabels = keepOrderColumnLabels(grid);
  const viewport = host.querySelector<HTMLElement>(".hgx__viewport")!;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const lifetime = new AbortController();
  const pauseLabel: Copy = ["Pause","일시정지","暂停","一時停止"];
  const playLabel: Copy = ["Autoplay","자동 재생","自动播放","自動再生"];
  let feature = 0, phase = 0;
  let paused = false;
  let timer = 0, countTimer = 0;
  let cue: HTMLElement | null = null;
  let cueSelector: string | undefined;

  const buttons = features.map(({tab}, index) => ui.button(tab, "showcase-feature-" + index, () => {
    show(index, 0);
  }));
  const pause = ui.button(pauseLabel, "showcase-playback", () => {
    paused = !paused;
    pause.textContent = ui.t(paused ? playLabel : pauseLabel);
    schedule();
  });
  controls.append(...buttons, pause);

  function updateGuide(): void {
    const count = feature === 0 && phase === 2
      ? host.querySelectorAll(".hgx__data-row .hgx__cell").length : store.getRowCount();
    guide.hidden = false;
    describeGuide(ui, guide, ui.t(features[feature].details[phase]).replace("#", count.toLocaleString(ui.language)));
    positionGuide(guide, host, cue);
    if (!cue && feature === 0 && phase === 2) guide.style.top = host.offsetTop + 44 + "px";
  }

  function schedule(): void {
    clearTimeout(timer);
    if (paused || document.hidden) return;
    timer = window.setTimeout(() => {
      if (phase === 2) show((feature + 1) % features.length, 0);
      else show(feature, phase + 1);
    }, 2200);
  }

  function show(index: number, step: number): void {
    clearTimeout(countTimer);
    const toast = host.querySelector<HTMLElement>(".hgx__toast");
    if (feature === 2 && phase === 2 && toast) toast.style.display = "none";
    const hadSelection = feature === 2;
    feature = index;
    phase = step;
    if (step === 0) {
      if (store.isFiltered()) store.resetFilter();
      if (store.getSort().length) store.resetSort();
      if (hadSelection) store.loadData(rows);
      grid.setHorizontalScrollPosition(0);
      viewport.scrollTo({top: 0, behavior: "instant"});
    }
    if (index === 0 && step > 0) {
      const end = viewport.scrollHeight - viewport.clientHeight;
      if (reducedMotion.matches) grid.ensureCellVisible(step === 1 ? Math.floor(rows.length / 2) : rows.length - 1, 0);
      else viewport.scrollTo({top: step === 1 ? end / 2 : end, behavior: "smooth"});
      if (step === 2) countTimer = window.setTimeout(updateGuide, 900);
    }
    if (index === 1 && step === 1) store.filterData(row => row.shipment === "transit");
    if (index === 1 && step === 2) store.setSort([{bind: "ordered", direction: "desc"}]);
    if (index === 2 && step < 2) grid.selectRange(0, step === 0 ? 1 : 5, 5, 5);
    if (index === 2 && step === 2) {
      grid.setToastPosition("top-center");
      grid.showToastMessage(grid.getMessage("clipboardCopied"));
    }
    const targets = index === 1
      ? ['[data-column-start="2"]', ".hgx-widget__summary-total", '[data-column-start="1"]']
      : index === 2 ? ['[data-column-start="5"]', ".hgx-widget__selection-summary", ".hgx-widget__selection-summary"] : [];
    cueSelector = targets[step];
    updateCue();
    card.dataset.feature = String(index);
    card.dataset.phase = String(step);
    buttons.forEach((button, item) => button.setAttribute("aria-pressed", String(item === index)));
    updateCopy();
    schedule();
  }

  function updateCue(): void {
    const target = cueSelector ? host.querySelector<HTMLElement>(cueSelector) : null;
    if (target !== cue) {
      cue?.classList.remove("showcase__cue");
      cue = target;
      cue?.classList.add("showcase__cue");
    }
    positionGuide(guide, host, cue);
  }

  function updateCopy(): void {
    const item = features[feature];
    caption.textContent = ui.t(item.title);
    updateGuide();
  }

  const resize = new ResizeObserver(() => {
    const scale = Math.min(1, viewport.clientWidth / 710);
    widths.forEach((width, index) => grid.setColumnWidth(index, host.clientWidth >= 480 ? Math.floor(width * scale) : width));
    positionGuide(guide, host, cue);
  });
  resize.observe(host);
  const summary = new MutationObserver(updateCue);
  summary.observe(host.querySelector(".hgx-widget__summary")!, {childList: true});
  let locale = ui.language;
  ui.localize(() => {
    if (locale === ui.language) return;
    locale = ui.language;
    grid.setLanguage(language());
    const localized = definitions();
    for (const {bind, text, comboOptions} of localized) {
      if (typeof bind === "string") grid.updateColumnDefinition(grid.getColumnIndex(bind), {text, comboOptions});
    }
    updateColumnLabels(localized);
    pause.textContent = ui.t(paused ? playLabel : pauseLabel);
    updateCopy();
  });
  document.addEventListener("visibilitychange", schedule, {signal: lifetime.signal});
  function dispose(): void {
    clearTimeout(timer);
    clearTimeout(countTimer);
    lifetime.abort();
    resize.disconnect();
    summary.disconnect();
    widget.destroy();
    store.dispose();
  }
  window.addEventListener("pagehide", event => {if (!event.persisted) dispose();}, {signal: lifetime.signal});
  if (import.meta.hot) import.meta.hot.dispose(dispose);
  show(0, 0);
}
