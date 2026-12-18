import {
  createHGridXTheme, getHGridXColorContrast, HGridX, HGridXStore, HGridXWidget,
  HGRIDX_THEME_PRESETS, type HGridXColumn, type HGridXOptions, type HGridXThemePreset
} from "../src/index.js";
import {gridCodes, languages, type Copy} from "./i18n.js";
import {columns, keepOrderColumnLabels, orderRows, type Order} from "./orders.js";
import {codeBlock, element, renderExampleCode, type Site} from "./ui.js";

const invalidColor: Copy = [
  "Enter an opaque hex color in #RGB or #RRGGBB format.",
  "불투명한 #RGB 또는 #RRGGBB 형식으로 입력하세요.",
  "请输入 #RGB 或 #RRGGBB 格式的不透明十六进制颜色。",
  "不透明な色を #RGB または #RRGGBB 形式で入力してください。"
];
const previewColumns = (ui: Site) => columns("basic", ui.language)
  .filter(({bind}) => bind === "orderId" || bind === "product" || bind === "quantity")
  .map(({bind, text, width}) => ({bind, text, width}));

function themeInteractionDetails(ui: Site, block: HTMLElement) {
  const interaction = element("details", "guide-preview-source");
  interaction.append(ui.text(element("summary"), [
    "View interaction code", "동작 코드 보기", "查看交互代码", "操作コードを見る"
  ]), block);
  return interaction;
}

export function themeGuidePreview(ui: Site, mode: "preset" | "color") {
  const preview = element("div", "theme-guide-preview");
  const input = mode === "color" ? element("input") : null;
  const error = input ? element("p", "theme-guide-error") : null;
  const host = element("div", "guide-setup-host theme-guide-host");
  ui.localize(() => host.setAttribute("aria-label", ui.t(["Theme preview", "테마 미리보기", "主题预览", "テーマのプレビュー"])));
  const highlights = ["setTheme", "preset", "primaryColor"];
  const block = codeBlock(ui, "", highlights);
  const code = block.querySelector("code")!;
  const interaction = themeInteractionDetails(ui, block);

  let preset: HGridXThemePreset = "blue";
  let grid: HGridX<Order> | undefined;
  let updateColumnLabels: ReturnType<typeof keepOrderColumnLabels> | undefined;
  let dispose: (() => void) | undefined;
  let example = "";
  const buttons = new Map<HGridXThemePreset, HTMLButtonElement>();
  const language = () => gridCodes[languages.indexOf(ui.language)];
  const renderCode = () => renderExampleCode(code, `// ${ui.t([
    "This call updates the preview when you change the setting.",
    "설정을 바꾸면 이 호출이 미리보기 그리드를 갱신합니다.",
    "更改设置时，此调用会更新预览表格。",
    "設定を変えると、この呼び出しでプレビューのグリッドが更新されます。"
  ])}\n${example}`, highlights);
  ui.localize(() => {
    if (input?.getAttribute("aria-invalid") === "true" && error) error.textContent = ui.t(invalidColor);
    if (!grid) return;
    grid.setLanguage(language());
    updateColumnLabels?.(previewColumns(ui));
    renderCode();
  });

  const apply = () => {
    if (!grid) return;
    const primaryColor = input?.value.trim();
    try {
      grid.setTheme(input ? (primaryColor ? {primaryColor} : undefined) : {preset});
    } catch (cause) {
      if (!(cause instanceof TypeError) || !input || !error) throw cause;
      input.setAttribute("aria-invalid", "true");
      error.textContent = ui.t(invalidColor);
      return;
    }
    input?.removeAttribute("aria-invalid");
    if (error) error.textContent = "";
    for (const [name, button] of buttons) button.setAttribute("aria-pressed", String(name === preset));
    example = input
      ? primaryColor ? `grid.setTheme({primaryColor: "${grid.getTheme().primaryColor}"});` : "grid.setTheme();"
      : `grid.setTheme({preset: "${preset}"});`;
    renderCode();
  };

  if (input && error) {
    input.type = "text";
    input.id = "theme-guide-color";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.placeholder = "#0F766E";
    const label = ui.text(element("label"), ["Primary color (hex)", "기본색 (HEX)", "基础色（十六进制）", "基本色（16 進数）"]);
    label.htmlFor = input.id;
    const field = element("div", "theme-guide-field");
    field.append(label, input);
    error.id = "theme-guide-color-error";
    error.setAttribute("role", "status");
    input.setAttribute("aria-describedby", error.id);
    input.addEventListener("input", apply);
    preview.append(field, error);
  } else {
    const presets = element("fieldset", "theme-guide-presets");
    presets.append(ui.text(element("legend"), ["Choose a preset", "프리셋 선택", "选择预设", "プリセットを選択"]));
    const options = element("div", "theme-guide-swatches");
    presets.append(options);
    preview.append(presets);
    for (const [name, color] of Object.entries(HGRIDX_THEME_PRESETS) as [HGridXThemePreset, string][]) {
      const button = element("button");
      button.type = "button";
      button.setAttribute("aria-label", `${name} ${color}`);
      const swatch = element("span", "theme-guide-swatch");
      swatch.setAttribute("aria-hidden", "true");
      swatch.style.backgroundColor = color;
      const text = element("span");
      text.textContent = name;
      const hex = element("code");
      hex.textContent = color;
      button.append(swatch, text, hex);
      button.addEventListener("click", () => {
        preset = name;
        apply();
      });
      buttons.set(name, button);
      options.append(button);
    }
  }
  preview.append(host, interaction);

  return {
    element: preview,
    activate() {
      if (grid) return;
      const store = new HGridXStore(orderRows(4));
      const instance = new HGridX(previewColumns(ui), store, {language: language(), allowScrollChaining: true});
      try {instance.mount(host);}
      catch (cause) {instance.destroy(); store.dispose(); throw cause;}
      grid = instance;
      updateColumnLabels = keepOrderColumnLabels(instance);
      dispose = () => {try {instance.destroy();} finally {store.dispose();}};
      preset = "blue";
      if (input) input.value = "";
      apply();
    },
    dispose() {
      grid = undefined;
      updateColumnLabels = undefined;
      try {dispose?.();}
      finally {dispose = undefined;}
    }
  };
}

const resetThemeLabel: Copy = ["Reset theme", "테마 초기화", "重置主题", "テーマをリセット"];
const selectRangeLabel: Copy = ["Select sample cells", "예제 셀 선택", "选择示例单元格", "例のセルを選択"];

export function themeTopicPreview(ui: Site, id: string) {
  if (id === "theme-presets" || id === "theme-primary-color") {
    return themeGuidePreview(ui, id === "theme-presets" ? "preset" : "color");
  }
  const preview = element("div", "theme-guide-preview");
  if (id === "theme-utilities") {
    const {colors} = createHGridXTheme({preset: "teal"});
    const palette = element("div", "theme-guide-palette");
    const samples: readonly [Copy, string | undefined, string | undefined][] = [
      [["Header", "헤더", "表头", "ヘッダー"], colors.headerBackgroundColor, colors.headerTextColor],
      [["Selection", "선택", "选区", "選択範囲"], colors.selectionBackgroundColor, colors.selectionTextColor]
    ];
    for (const [label, background, foreground] of samples) {
      if (!background || !foreground) continue;
      const sample = element("div");
      sample.style.backgroundColor = background;
      sample.style.color = foreground;
      const ratio = getHGridXColorContrast(foreground, background);
      const contrast = element("small");
      ui.localize(() => {
        const ratioLabel = ui.t(["Contrast", "대비", "对比度", "コントラスト"]);
        contrast.textContent = `${ratioLabel} ${ratio.toFixed(2)}:1`;
      });
      sample.append(ui.text(element("strong"), label), contrast);
      palette.append(sample);
    }
    preview.append(palette);
    return {element: preview, activate() {}, dispose() {}};
  }

  const host = element("div", "guide-setup-host theme-guide-host");
  ui.localize(() => host.setAttribute("aria-label", ui.t(["Theme preview", "테마 미리보기", "主题预览", "テーマのプレビュー"])));
  const controls = element("div", "guide-preview-controls");
  controls.append(ui.text(element("span", "guide-preview-controls-label"), ["Actions:", "동작 :", "操作：", "操作："]));
  const actions: {label: Copy; code: string}[] = [];
  let grid: HGridX<Order> | undefined;
  let widget: HGridXWidget<Order> | undefined;
  let store: HGridXStore<Order> | undefined;
  let updateColumnLabels: ReturnType<typeof keepOrderColumnLabels> | undefined;
  let gridOptions: HGridXOptions = {};
  let onMount: ((grid: HGridX<Order>) => void) | undefined;
  const action = (label: Copy, code: string, run: (grid: HGridX<Order>) => void, kind = "run") => {
    const button = ui.text(element("button"), label);
    button.type = "button";
    button.dataset.kind = kind;
    button.addEventListener("click", () => { if (grid) run(grid); });
    actions.push({label, code});
    controls.append(button);
  };
  const selectSample = (grid: HGridX<Order>) => grid.selectRange(0, 1, 0, 1);
  const addSelectAction = () => action(selectRangeLabel, "grid.selectRange(0, 1, 0, 1);", selectSample);
  const addThemeReset = () => action(resetThemeLabel, "grid.setTheme();", grid => grid.setTheme(), "reset");
  const cssVariables = {
    "--hgx-header-background-color": "#F0FDFA",
    "--hgx-border-color": "#99F6E4",
    "--hgx-selection-background-color": "#CCFBF1",
    "--hgx-selection-text-color": "#134E4A"
  };
  const defaultFont = "Georgia, serif";
  const useWidget = id === "example-theme" || id === "theme-troubleshooting";
  switch (id) {
    case "example-theme":
      gridOptions = {theme: {preset: "indigo"}};
      action(["Apply slate theme", "슬레이트 테마 적용", "应用石板灰主题", "スレートテーマを適用"],
        'widget.grid.setTheme({preset: "slate"});', grid => grid.setTheme({preset: "slate"}));
      action(["Restore indigo theme", "인디고 테마 복원", "恢复靛蓝主题", "インディゴテーマに戻す"],
        'widget.grid.setTheme({preset: "indigo"});', grid => grid.setTheme({preset: "indigo"}), "reset");
      break;
    case "theme-fonts":
      action(["Apply font and weights", "글꼴·두께 적용", "应用字体和字重", "フォントと太さを適用"],
        'grid.setTheme({fontFamily: "Georgia, serif", headerFontWeight: 800, cellFontWeight: 600});',
        grid => grid.setTheme({fontFamily: defaultFont, headerFontWeight: 800, cellFontWeight: 600}));
      addThemeReset();
      break;
    case "theme-replacement":
      gridOptions = {theme: {primaryColor: "#7C3AED", fontFamily: defaultFont}};
      action(["Switch preset and keep font", "글꼴 유지하며 프리셋 교체", "保留字体并切换预设", "フォントを保ってプリセットを変更"],
        'grid.setTheme({...grid.getTheme(), primaryColor: undefined, preset: "teal"});',
        grid => grid.setTheme({...grid.getTheme(), primaryColor: undefined, preset: "teal"}));
      addThemeReset();
      break;
    case "theme-selection-colors":
      gridOptions = {theme: {preset: "violet"}, selectionBackgroundColor: "#CCFBF1", selectionTextColor: "#134E4A"};
      onMount = selectSample;
      addSelectAction();
      action(["Clear selection", "선택 해제", "清除选区", "選択を解除"], "grid.clearSelection();", grid => grid.clearSelection(), "reset");
      break;
    case "theme-css-variables":
      onMount = selectSample;
      action(["Apply CSS colors", "CSS 색상 적용", "应用 CSS 颜色", "CSS の色を適用"],
        Object.entries(cssVariables).map(([name, color]) => `host.style.setProperty("${name}", "${color}");`).join("\n"),
        () => { for (const [name, color] of Object.entries(cssVariables)) host.style.setProperty(name, color); });
      action(["Clear CSS colors", "CSS 색상 해제", "清除 CSS 颜色", "CSS の色を解除"],
        Object.keys(cssVariables).map(name => `host.style.removeProperty("${name}");`).join("\n"),
        () => { for (const name of Object.keys(cssVariables)) host.style.removeProperty(name); }, "reset");
      break;
    case "theme-column-styles": {
      const styles: Partial<HGridXColumn<Order>> = {
        color: ({store, row}) => store.getValue(row, "quantity") === 0 ? "#9F1239" : undefined,
        backgroundColor: ({store, row}) => store.getValue(row, "quantity") === 0 ? "#FFF1F2" : undefined,
        fontStyle: "italic",
        textDecoration: "underline"
      };
      action(["Style the quantity column", "수량 열 스타일 적용", "设置数量列样式", "数量列にスタイルを適用"],
        `grid.updateColumnDefinition(grid.getColumnIndex("quantity"), {
  color: ({store, row}) => store.getValue(row, "quantity") === 0 ? "#9F1239" : undefined,
  backgroundColor: ({store, row}) => store.getValue(row, "quantity") === 0 ? "#FFF1F2" : undefined,
  fontStyle: "italic",
  textDecoration: "underline"
});`, grid => grid.updateColumnDefinition(grid.getColumnIndex("quantity"), styles));
      action(["Restore default column styles", "기본 열 스타일 복원", "恢复默认列样式", "列の既定スタイルに戻す"],
        "grid.resetColumnDefinitions();", grid => grid.resetColumnDefinitions(), "reset");
      break;
    }
    case "theme-troubleshooting":
      gridOptions = {theme: {primaryColor: "#0F766E", fontFamily: defaultFont}};
      action(["Change color and keep font", "글꼴을 유지하며 색 바꾸기", "保留字体并更改颜色", "フォントを保って色を変更"],
        'widget.grid.setTheme({...widget.grid.getTheme(), primaryColor: "#2563EB"});',
        grid => grid.setTheme({...grid.getTheme(), primaryColor: "#2563EB"}));
      action(["Restore original theme", "기존 테마 복원", "恢复原主题", "元のテーマに戻す"],
        'widget.grid.setTheme({primaryColor: "#0F766E", fontFamily: "Georgia, serif"});',
        grid => grid.setTheme(gridOptions.theme), "reset");
      break;
  }
  if (useWidget) host.classList.add("theme-guide-host--widget");
  preview.append(controls, host, themeInteractionDetails(ui, codeBlock(ui, t =>
    actions.map(({label, code}) => `// ${t(label)}\n${code}`).join("\n\n"))));
  const language = () => gridCodes[languages.indexOf(ui.language)];
  ui.localize(() => {
    grid?.setLanguage(language());
    updateColumnLabels?.(previewColumns(ui));
  });
  const dispose = () => {
    try {
      if (widget) widget.destroy();
      else grid?.destroy();
    } finally {
      store?.dispose();
      grid = widget = store = updateColumnLabels = undefined;
      host.removeAttribute("style");
    }
  };
  return {
    element: preview,
    activate() {
      if (grid) return;
      const rows = orderRows(4);
      if (id === "theme-column-styles") rows[0].quantity = 0;
      store = new HGridXStore(rows);
      const options = {...gridOptions, language: language(), allowScrollChaining: true};
      try {
        if (useWidget) {
          widget = new HGridXWidget(previewColumns(ui), store, {gridOptions: options});
          grid = widget.grid;
          widget.mount(host);
        } else {
          grid = new HGridX(previewColumns(ui), store, options);
          grid.mount(host);
        }
        updateColumnLabels = keepOrderColumnLabels(grid);
        onMount?.(grid);
      } catch (cause) {
        dispose();
        throw cause;
      }
    },
    dispose
  };
}
