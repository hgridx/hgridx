import type {Copy} from "./i18n.js";
import type {ExampleCode} from "./ui.js";

type ThemeTopic = {id: string; title: Copy; explanation: Copy; code: ExampleCode; keywords: readonly string[]};

export const themeTopics: readonly ThemeTopic[] = [
  {
    id: "example-theme", title: ["Quick start", "빠른 시작", "快速开始", "クイックスタート"],
    explanation: [
      "Start by choosing when to apply the palette. Set theme when creating the Grid, or use setTheme on a mounted Grid. For a Widget, pass the initial theme in gridOptions and update it through widget.grid. Its toolbar and footer use the same theme.",
      "먼저 테마를 적용할 시점을 정합니다. 그리드를 만들 때는 theme을 전달하고, 만들어진 그리드에는 setTheme을 호출합니다. Widget에서는 초기 테마를 gridOptions에 넣고 widget.grid에서 변경합니다. 도구 모음과 하단도 같은 테마를 사용합니다.",
      "先确定应用主题的时机。创建表格时传入 theme，已有表格可调用 setTheme。组件的初始主题放在 gridOptions 中，之后通过 widget.grid 更新。工具栏和底部区域使用同一主题。",
      "まずテーマを適用する時点を決めます。グリッドの作成時は theme を渡し、作成後は setTheme を使います。ウィジェットでは初期テーマを gridOptions に指定し、後から widget.grid で変更します。ツールバーとフッターにも同じテーマが適用されます。"
    ],
    code: t => `// ${t(["Set the initial preset, then use setTheme to change it.",
  "초기 프리셋을 지정한 뒤 setTheme으로 바꿉니다.",
  "先指定初始预设，再用 setTheme 更改。",
  "初期プリセットを指定し、setTheme で変更します。"])}
const grid = new HGridX(columns, store, {language: "$gridLanguage", theme: {preset: "blue"}});
grid.setTheme({preset: "teal"});

// ${t(["Pass the initial Widget theme in gridOptions.",
  "Widget의 초기 테마는 gridOptions에 넣습니다.",
  "在 gridOptions 中传入组件的初始主题。",
  "ウィジェットの初期テーマを gridOptions に指定します。"])}
const widget = new HGridXWidget(columns, store, {
  gridOptions: {language: "$gridLanguage", theme: {preset: "indigo"}}
});
widget.grid.setTheme({preset: "slate"});`,
    keywords: ["theme", "setTheme", "gridOptions"]
  },
  {
    id: "theme-presets", title: ["Presets", "프리셋", "预设", "プリセット"],
    explanation: [
      "Use a preset to start from a ready-made palette. The swatch shows its primary color, and selecting it updates the preview.",
      "준비된 팔레트에서 시작하려면 프리셋을 고릅니다. 색 견본은 각 프리셋의 기본색이며, 선택하면 미리보기에 적용됩니다.",
      "要从预先配好的配色开始，可选择预设。色样显示各预设的基础色，选择后会更新预览。",
      "用意された配色から始めるにはプリセットを選びます。色見本は各プリセットの基本色で、選ぶとプレビューが変わります。"
    ],
    code: t => `import {HGRIDX_THEME_PRESETS} from "@hgridx/core";

// ${t(["List the preset colors, then apply one by name.",
  "프리셋의 색 목록을 확인한 뒤 이름으로 적용합니다.",
  "查看预设颜色列表，再按名称应用。",
  "プリセットの色一覧を確認し、名前で適用します。"])}
console.table(HGRIDX_THEME_PRESETS);
grid.setTheme({preset: "teal"});`,
    keywords: ["preset", "HGRIDX_THEME_PRESETS"]
  },
  {
    id: "theme-primary-color", title: ["Choose a primary color", "기본색 지정", "指定基础色", "基本色を指定"],
    explanation: [
      "To match an app's palette, set primaryColor to an opaque #RGB or #RRGGBB value. The grid normalizes it to six uppercase digits and uses it as the palette base even when preset is also set.",
      "앱 색상에 맞추려면 primaryColor에 불투명한 #RGB 또는 #RRGGBB 값을 지정합니다. 그리드는 이 값을 6자리 대문자로 정규화하고, preset을 함께 지정해도 이 색을 팔레트의 기준으로 사용합니다.",
      "要匹配应用配色，可将 primaryColor 设为不透明的 #RGB 或 #RRGGBB。表格将其规范为六位大写代码，即使同时设置了 preset，也用该颜色生成配色。",
      "アプリの配色に合わせるには、primaryColor に不透明な #RGB または #RRGGBB を指定します。6 桁の大文字に正規化され、preset と併用してもこの色が配色の基準になります。"
    ],
    code: t => `// ${t(["Use the custom color as the palette base even with a preset set.",
  "프리셋을 함께 지정해도 입력한 색을 기준으로 팔레트를 만듭니다.",
  "即使指定了预设，也以自定义颜色生成配色。",
  "プリセットを併用しても、入力した色が配色の基準になります。"])}
grid.setTheme({preset: "blue", primaryColor: "#0af"});
console.log(grid.getTheme().primaryColor); // "#00AAFF"`,
    keywords: ["primaryColor", "getTheme"]
  },
  {
    id: "theme-fonts", title: ["Fonts and weights", "글꼴과 두께", "字体与字重", "フォントと太さ"],
    explanation: [
      "Set fontFamily to make the grid use your app's font stack. The grid inherits the parent's font when it is omitted. Load webfonts on the page. Header and body weights accept finite numbers from 1 to 1000, including fractions. The body weight also applies to the empty state.",
      "그리드에 앱의 글꼴 목록을 적용하려면 fontFamily를 지정합니다. 생략하면 상위 요소의 글꼴을 따르며 웹폰트는 페이지에서 불러옵니다. 헤더와 본문의 두께에는 소수를 포함한 1~1000의 유한한 숫자를 쓸 수 있습니다. 본문 두께는 빈 화면에도 적용됩니다.",
      "用 fontFamily 将应用的字体列表应用到表格。省略时继承父元素的字体，网页字体由页面加载。表头和正文的字重接受 1 到 1000 的有限数值，包括小数。正文字重也用于空状态。",
      "アプリのフォント一覧をグリッドに適用するには fontFamily を指定します。省略時は親要素から継承し、ウェブフォントはページで読み込みます。見出しと本文の太さには小数も含めた 1〜1000 の有限値を指定でき、本文の太さは空の状態にも適用されます。"
    ],
    code: t => `grid.setTheme({
  fontFamily: "Georgia, serif",
  // ${t(["Set separate weights for headings and body cells.",
    "헤더와 본문 셀의 글꼴 두께를 따로 지정합니다.",
    "分别指定表头和正文单元格的字重。",
    "見出しと本文セルの太さを別々に指定します。"])}
  headerFontWeight: 800,
  cellFontWeight: 600
});`,
    keywords: ["fontFamily", "headerFontWeight", "cellFontWeight"]
  },
  {
    id: "theme-replacement", title: ["Replace or reset the theme", "테마 교체와 초기화", "替换或重置主题", "テーマの置き換えと初期化"],
    explanation: [
      "When switching palettes at runtime, pass any settings you want to retain along with the new ones. setTheme replaces the entire theme. Call it with no arguments to clear the generated values. Invalid input throws TypeError and preserves the current theme.",
      "실행 중 팔레트를 바꿀 때는 유지할 값도 새 설정과 함께 전달합니다. setTheme은 테마 전체를 교체합니다. 인수 없이 호출하면 생성된 값을 지웁니다. 잘못된 입력에는 TypeError가 발생하며 현재 테마가 유지됩니다.",
      "运行时切换配色，要将需要保留的设置与新设置一起传入。setTheme 会替换整个主题；不传参数可清除生成值。无效输入会抛出 TypeError 并保留当前主题。",
      "動作中に配色を切り替えるときは、残す設定も新しい設定と一緒に渡します。setTheme はテーマ全体を置き換えます。引数なしで呼ぶと生成値を解除し、無効な値を渡すと TypeError が発生して現在のテーマが保たれます。"
    ],
    code: t => `// ${t(["Keep the current settings, clear the custom color, and switch presets.",
  "기존 설정을 가져오고 사용자 기본색을 지운 뒤 프리셋을 바꿉니다.",
  "保留当前设置，清除自定义基础色并切换预设。",
  "現在の設定を引き継ぎ、カスタムの基本色を解除してプリセットを切り替えます。"])}
grid.setTheme({...grid.getTheme(), primaryColor: undefined, preset: "teal"});
// ${t(["Clear the generated theme settings.",
  "생성된 테마 설정을 지웁니다.",
  "清除生成的主题设置。",
  "生成されたテーマ設定を解除します。"])}
grid.setTheme();`,
    keywords: ["setTheme", "getTheme", "TypeError"]
  },
  {
    id: "theme-selection-colors", title: ["Selection colors", "선택 색", "选区颜色", "選択色"],
    explanation: [
      "Set selectionBackgroundColor and selectionTextColor when your app needs specific colors for selected cells. These constructor options take precedence over public CSS selection variables and colors generated by the theme.",
      "선택한 셀에 별도 색을 지정하려면 생성 옵션에 selectionBackgroundColor와 selectionTextColor를 넣습니다. 이 값은 공개 CSS 변수와 테마에서 생성한 선택 색보다 먼저 적용됩니다.",
      "要为已选单元格指定颜色，可在构造选项中设置 selectionBackgroundColor 和 selectionTextColor。这些选项优先于公开 CSS 选区变量和由主题生成的颜色。",
      "選択セルに専用の色を適用するには、作成時に selectionBackgroundColor と selectionTextColor を指定します。公開 CSS 変数やテーマで生成される選択色より先に適用されます。"
    ],
    code: t => `const grid = new HGridX(columns, store, {
  language: "$gridLanguage",
  theme: {preset: "violet"},
  // ${t(["Set the selection background and text colors over the theme defaults.",
    "선택 영역의 배경색과 글자색을 테마 기본값 위에 적용합니다.",
    "用指定的选区背景色和文字色覆盖主题默认值。",
    "選択範囲の背景色と文字色をテーマの既定値より優先します。"])}
  selectionBackgroundColor: "#CCFBF1",
  selectionTextColor: "#134E4A"
});`,
    keywords: ["selectionBackgroundColor", "selectionTextColor"]
  },
  {
    id: "theme-css-variables", title: ["Tune individual colors with CSS variables", "CSS 변수로 세부 조정", "用 CSS 变量微调颜色", "CSS 変数で色を調整"],
    explanation: [
      "To tune just a few colors, set public CSS variables on the Grid, Widget, or an ancestor. Convert palette keys from camelCase to kebab-case and prefix them with --hgx-. These variables take precedence over generated theme colors.",
      "일부 색만 조정하려면 그리드나 Widget 또는 그 상위 요소에 공개 CSS 변수를 지정합니다. 팔레트 키를 camelCase에서 kebab-case로 바꾸고 앞에 --hgx-를 붙입니다. 이 변수는 테마에서 생성한 색보다 먼저 적용됩니다.",
      "只想调整个别颜色时，在表格、组件或其祖先元素上设置公开 CSS 变量。将配色键从 camelCase 转为 kebab-case 并加上 --hgx- 前缀。这些变量优先于主题生成的颜色。",
      "一部の色だけ調整するには、グリッド、ウィジェット、または祖先要素に公開 CSS 変数を設定します。配色キーを camelCase から kebab-case に変えて --hgx- を付けます。テーマで生成された色より優先されます。"
    ],
    code: t => `.orders-grid {
  /* ${t(["Override only the colors named here.",
    "여기에 지정한 색만 덮어씁니다.",
    "只覆盖此处指定的颜色。",
    "ここで指定した色だけを上書きします。"])} */
  --hgx-header-background-color: #F0FDFA;
  --hgx-border-color: #99F6E4;
  --hgx-selection-background-color: #CCFBF1;
  --hgx-selection-text-color: #134E4A;
}`,
    keywords: ["setTheme", "--hgx-header-background-color", "--hgx-border-color", "--hgx-selection-background-color"]
  },
  {
    id: "theme-column-styles", title: ["Style cells by column", "열별 셀 스타일", "按列设置单元格样式", "列ごとのセルスタイル"],
    explanation: [
      "To highlight particular cells within a theme, set styling properties on their column. Themes set Grid-wide defaults. Column color, backgroundColor, fontStyle and textDecoration can style individual cells from data. Column color and backgroundColor override the theme defaults. Selection colors take priority over column text and background colors in selected cells.",
      "테마를 적용한 상태에서 특정 셀을 강조하려면 해당 열에 스타일 속성을 지정합니다. 테마는 Grid 전체의 기본색을 정합니다. 열의 color·backgroundColor·fontStyle·textDecoration으로 데이터별 셀 스타일을 정할 수 있습니다. 열의 color와 backgroundColor는 테마 기본색보다 우선합니다. 선택된 셀의 글자색과 배경색은 선택 색이 우선합니다.",
      "要在主题中突出显示特定单元格，请在对应列上设置样式属性。主题设置表格的默认颜色。列的 color、backgroundColor、fontStyle 和 textDecoration 可按数据设置单元格。列的 color 和 backgroundColor 优先于主题默认颜色。已选单元格的文字和背景优先使用选区颜色。",
      "テーマを適用しつつ特定のセルを強調するには、対象の列にスタイルを指定します。テーマはグリッド全体の既定色を決めます。列の color、backgroundColor、fontStyle、textDecoration はデータに応じてセルを装飾します。列の color と backgroundColor はテーマの既定色より優先されます。選択したセルの文字色と背景色は選択色が優先されます。"
    ],
    code: t => `const columns = [{
  bind: "quantity",
  // ${t(["Override text and background colors only for zero quantities.",
    "수량이 0인 셀에만 글자색과 배경색을 지정합니다.",
    "仅覆盖数量为 0 的单元格的文字色和背景色。",
    "数量が 0 のセルだけ文字色と背景色を上書きします。"])}
  color: ({store, row}) => store.getValue(row, "quantity") === 0 ? "#9F1239" : undefined,
  backgroundColor: ({store, row}) => store.getValue(row, "quantity") === 0 ? "#FFF1F2" : undefined,
  fontStyle: "italic",
  textDecoration: "underline"
}];`,
    keywords: ["color", "backgroundColor", "fontStyle", "textDecoration"]
  },
  {
    id: "theme-utilities", title: ["Palette and contrast helpers", "팔레트와 대비 도구", "调色板与对比度工具", "パレットとコントラストの関数"],
    explanation: [
      "For palette previews or contrast checks outside the grid, use the theme utilities directly. createHGridXTheme computes the palette and CSS variable values without a DOM. getHGridXColorContrast returns the contrast ratio of two colors.",
      "그리드 밖에서 색 견본을 만들거나 대비를 확인할 때는 테마 함수를 직접 사용합니다. createHGridXTheme은 DOM 없이 팔레트와 CSS 변수 값을 계산합니다. getHGridXColorContrast는 두 색의 대비 비율을 반환합니다.",
      "在表格外生成色样或检查对比度时，可以直接使用主题工具。createHGridXTheme 无需 DOM 即可生成配色和 CSS 变量值。getHGridXColorContrast 返回两种颜色的对比度。",
      "グリッドの外で色見本を作る、またはコントラストを確認する場合はテーマ関数を直接使います。createHGridXTheme は DOM なしで配色と CSS 変数の値を計算し、getHGridXColorContrast は 2 色のコントラスト比を返します。"
    ],
    code: t => `import {createHGridXTheme, getHGridXColorContrast} from "@hgridx/core";

// ${t(["Compute the palette and variables without mounting a grid.",
  "그리드를 마운트하지 않고 팔레트와 CSS 변수 값을 구합니다.",
  "无需挂载表格即可计算配色和 CSS 变量值。",
  "グリッドをマウントせずに配色と CSS 変数の値を取得します。"])}
const {colors, variables} = createHGridXTheme({preset: "teal"});
console.log(variables["--hgx-theme-header-background-color"]);
if (colors.headerTextColor && colors.headerBackgroundColor) {
  console.log(getHGridXColorContrast(colors.headerTextColor, colors.headerBackgroundColor));
}`,
    keywords: ["createHGridXTheme", "getHGridXColorContrast"]
  },
  {
    id: "theme-troubleshooting", title: ["Troubleshoot theme settings", "테마 설정 문제 해결", "主题设置故障排查", "テーマ設定のトラブルシューティング"],
    explanation: [
      "If a setting does not appear, check where it was set and what takes priority. If a color does not change, check public CSS variables on the container and its ancestors. If the font disappears after setTheme(), include it in the replacement. The color API rejects #RRGGBBAA and rgb(). Passing theme at the Widget top level throws “theme is a Grid option; pass it in gridOptions.”",
      "설정이 화면에 반영되지 않으면 적용 위치와 우선순위를 먼저 확인합니다. 색이 바뀌지 않으면 컨테이너와 상위 요소의 공개 CSS 변수를 확인합니다. setTheme() 뒤 글꼴이 사라지면 새 테마에 글꼴을 포함합니다. API의 기본색에는 #RRGGBBAA와 rgb()를 쓸 수 없습니다. Widget 최상위에 theme을 넘기면 “theme is a Grid option; pass it in gridOptions.” 오류가 납니다.",
      "设置未反映到界面时，先检查设置位置和优先级。颜色未变时，检查容器及其祖先上的公开 CSS 变量。setTheme() 后字体消失时，请在替换设置中包含字体。基础色不接受 #RRGGBBAA 或 rgb()。在组件顶层传入 theme 会报错：“theme is a Grid option; pass it in gridOptions.”",
      "設定が画面に反映されない場合は、指定した場所と優先順位を確認します。色が変わらないときはコンテナーと祖先要素の公開 CSS 変数を確認します。setTheme() でフォントが消えた場合は新しい設定にも含めます。基本色に #RRGGBBAA や rgb() は使えません。ウィジェットの最上位に theme を渡すと「theme is a Grid option; pass it in gridOptions.」というエラーになります。"
    ],
    code: t => `const widget = new HGridXWidget(columns, store, {
  // ${t(["Place the initial theme in gridOptions and use an opaque hex color.",
    "초기 테마는 gridOptions에 넣고 불투명한 HEX 색을 사용합니다.",
    "将初始主题放在 gridOptions 中，并使用不透明的十六进制颜色。",
    "初期テーマは gridOptions に置き、不透明な 16 進数の色を使います。"])}
  gridOptions: {language: "$gridLanguage", theme: {primaryColor: "#0F766E", fontFamily: "Georgia, serif"}}
});
// ${t(["Carry forward the font and other theme settings when changing the color.",
  "색을 바꿀 때 기존 글꼴과 나머지 테마 설정도 함께 전달합니다.",
  "更改颜色时保留原有字体和其他主题设置。",
  "色を変えるときは、現在のフォントとほかのテーマ設定も引き継ぎます。"])}
widget.grid.setTheme({...widget.grid.getTheme(), primaryColor: "#2563EB"});`,
    keywords: ["setTheme", "primaryColor", "gridOptions", "TypeError"]
  }
];
