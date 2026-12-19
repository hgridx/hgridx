import compositionComponent from "./framework-samples/vue-composition/HGridXComponent.vue?raw";
import compositionApp from "./framework-samples/vue-composition/App.vue?raw";
import compositionPaging from "./framework-samples/vue-composition/AppPaging.vue?raw";
import vueMain from "./framework-samples/vue-main.js?raw";
import reactComponent from "./framework-samples/react/HGridXComponent.jsx?raw";
import reactApp from "./framework-samples/react/App.jsx?raw";
import reactPaging from "./framework-samples/react/AppPaging.jsx?raw";
import reactMain from "./framework-samples/react/main.jsx?raw";
import {gridCodes, type Copy} from "./i18n.js";
import {codeBlock, element, guideParagraph, type ExampleCode, type Site} from "./ui.js";

const install = "npm install @hgridx/core";
const intro: Copy = [
  "Run this command in a JavaScript Vite app created with the Vue or React template.",
  "Vue 또는 React 템플릿으로 만든 JavaScript Vite 앱에서 아래 명령으로 설치하세요.",
  "在使用 Vue 或 React 模板创建的 JavaScript Vite 应用中运行以下安装命令。",
  "Vue または React テンプレートで作成した JavaScript の Vite アプリで次のコマンドを実行してください。"
];
const usage: Copy = [
  "Copy HGridXComponent, App, and the entry file into src/ to use a standalone Grid. App owns the Store and passes createGrid to HGridXComponent, which mounts the returned Grid. Click Load, then remove and show the Grid to see the same data in a new instance.",
  "그리드를 단독으로 연결하려면 HGridXComponent, App, 진입 파일을 src/에 넣습니다. App은 Store를 관리하며 createGrid를 전달하고, HGridXComponent는 그 함수가 반환한 그리드를 마운트합니다. Load로 데이터를 불러온 뒤 그리드를 숨겼다가 다시 표시하면 새 그리드에서 같은 데이터를 확인할 수 있습니다.",
  "单独接入表格时，将 HGridXComponent、App 和入口文件放入 src/。App 管理 Store 并传入 createGrid，由 HGridXComponent 挂载它返回的表格。点击 Load 后移除并重新显示表格，新实例仍会显示同一批数据。",
  "グリッド単体を組み込むには HGridXComponent、App、エントリーファイルを src/ に置きます。App が Store を管理して createGrid を渡し、HGridXComponent がその関数の戻り値をマウントします。Load でデータを読み込んでからグリッドを非表示にして再表示すると、新しいインスタンスでも同じデータを確認できます。"
];
const cellClick: Copy = [
  "App subscribes to cellClick with grid.on(). Click a cell to see its value in the browser console.",
  "App에서 grid.on()으로 cellClick 이벤트를 구독합니다. 셀을 클릭하면 브라우저 콘솔에 셀 값이 출력됩니다.",
  "App 通过 grid.on() 订阅 cellClick 事件。点击单元格后，可在浏览器控制台查看它的值。",
  "App で grid.on() を使って cellClick イベントを購読します。セルをクリックすると、その値がブラウザーのコンソールに表示されます。"
];

const vueEntry: Copy = [
  "Keep the Vite template’s #app element and /src/main.js entry.",
  "Vite 템플릿의 #app 요소와 /src/main.js 진입점을 사용합니다.",
  "使用 Vite 模板的 #app 元素和 /src/main.js 入口。",
  "Vite テンプレートの #app 要素と /src/main.js エントリを使います。"
];
const vueCompositionTitle: Copy = ["Vue 3", "Vue 3", "Vue 3", "Vue 3"];
const reactTitle: Copy = ["React", "React", "React", "React"];
const pagingTitle: Copy = ["Additional example · Connect a paging widget", "추가 예제 · 페이징 위젯 연결", "补充示例 · 接入分页组件", "追加例 · ページングウィジェットの接続"];
const pagingUsage: Copy = [
    "To add paging to the example above, import AppPaging as App in the entry file. Pass a createGrid() that returns a Paging Widget to the same wrapper. The app keeps the row array and the Widget owns its Store. Use widget.grid.on() for cell events and widget.on() for page changes. Load displays five rows, two per page.",
    "위 예제에 페이지 이동을 추가하려면 진입 파일에서 App 대신 AppPaging을 불러옵니다. 같은 래퍼의 createGrid()에서 페이징 위젯을 반환합니다. 앱은 행 배열을 보관하고 위젯은 자체 Store를 관리합니다. 셀 이벤트는 widget.grid.on(), 페이지 변경은 widget.on()으로 구독합니다. Load를 누르면 5행을 페이지당 두 행씩 표시합니다.",
    "要为上方示例添加分页，请在入口文件中将 AppPaging 作为 App 导入。复用同一个包装组件，让 createGrid() 返回分页组件。应用持有行数组，分页组件管理自己的 Store。通过 widget.grid.on() 监听单元格事件，通过 widget.on() 监听页面变化。点击 Load 后加载五行，每页两行。",
    "上の例にページ移動を追加するには、エントリーファイルで AppPaging を App として読み込みます。同じラッパーに、ページングウィジェットを返す createGrid() を渡します。アプリが行配列を保持し、ウィジェットが自身の Store を管理します。セルイベントは widget.grid.on()、ページ変更は widget.on() で購読します。Load を押すと 5 行を 1 ページ 2 行ずつ表示します。"
];

const frameworkKeywords = ["HGridXComponent", "createGrid", "mount", "loadData", "cellClick", "destroy", "dispose",
  "HGridXPagingWidget", "widget", "grid", "setData", "pageChange", "onMounted", "onBeforeUnmount", "onUnmounted",
  "useEffect", "useLayoutEffect"];
const mountGrid: Copy = ["Create the Grid or Widget once its host element is available.",
  "연결할 DOM 요소가 준비되면 Grid 또는 Widget을 생성합니다.",
  "挂载容器就绪后创建表格或组件。", "マウント先の DOM 要素が用意できたら、グリッドまたはウィジェットを作ります。"];
const destroyGrid: Copy = ["Destroy the instance to release its DOM and listeners.",
  "인스턴스를 정리해 DOM과 이벤트 구독을 해제합니다.",
  "销毁实例以释放 DOM 和事件监听。", "インスタンスを破棄し、DOM とイベントの購読を解放します。"];
const storeLifetime: Copy = ["Keep the Store in App so the rows survive removing the grid.",
  "그리드를 제거해도 행이 유지되도록 Store를 App에서 관리합니다.",
  "在 App 中保留 Store，以便移除表格后仍保留数据。", "グリッドを取り除いても行が残るよう、Store は App で管理します。"];
const observeCell: Copy = ["Register the cell click handler on each new Grid.",
  "새 그리드를 만들 때마다 셀 클릭 처리 함수를 등록합니다.",
  "为每个新表格注册单元格点击处理函数。", "新しいグリッドごとにセルクリックのハンドラーを登録します。"];
const updatePageRows: Copy = ["Refresh the page data from the rows held by App.",
  "App이 보관한 행 배열로 페이지 데이터를 갱신합니다.",
  "使用 App 持有的行更新分页数据。", "App が保持する行でページのデータを更新します。"];
const widgetUnmount: Copy = ["The wrapper calls destroy when it unmounts.",
  "래퍼가 해제될 때 destroy를 호출합니다.",
  "包装组件卸载时会调用 destroy。", "ラッパーのアンマウント時に destroy が呼ばれます。"];
const vueWidgetStore: Copy = ["The Widget owns its Store. Keep the rows and instance outside Vue's reactive proxies.",
  "Widget이 Store를 관리합니다. 행 배열과 인스턴스는 Vue 반응형 프록시로 두지 않습니다.",
  "组件拥有自己的 Store。行数组和实例放在 Vue 的响应式代理之外。", "Store はウィジェットが管理します。行とインスタンスは Vue のリアクティブプロキシの外で保持します。"];
const widgetOwnsStore: Copy = ["The Widget owns its Store. App keeps the rows when the child is removed.",
  "Widget이 Store를 관리하고, 자식 컴포넌트가 제거돼도 App은 행 배열을 보관합니다.",
  "组件拥有自己的 Store，移除子组件后 App 仍保留行数组。", "Store はウィジェットが管理し、子コンポーネントを取り除いても App は行を保持します。"];
const widgetEvents: Copy = ["Subscribe to cell events on widget.grid and page changes on the Widget.",
  "셀 이벤트는 widget.grid에, 페이지 이동 이벤트는 Widget에 등록합니다.",
  "在 widget.grid 上监听单元格事件，在组件上监听页面变化。", "セルイベントは widget.grid に、ページ変更はウィジェットに登録します。"];
const destroyNote = "// Grid and Widget instances both release their DOM and listeners through destroy().";
const returnWidgetNote = "// HGridXComponent calls destroy() when it unmounts.";
const updateWidgetNote = "// A destroyed instance ignores setData().";

function sampleCode(source: string, notes: readonly (readonly [string, Copy])[]): ExampleCode {
  return t => {
    let code = source.replace(/\r\n/g, "\n").replaceAll('language: "en"', `language: ${JSON.stringify(t(gridCodes))}`);
    for (const [statement, copy] of notes) {
      const note = "// " + t(copy);
      if (statement.startsWith("// ")) {
        code = code.replace(statement, () => note);
      } else {
        code = code.split("\n").map(line => line.trim() === statement
          ? line.match(/^ */)![0] + note + "\n" + line : line).join("\n");
      }
    }
    return code;
  };
}

export const frameworkSamples: readonly {
  id: string;
  title: Copy;
  description: Copy;
  entry: Copy;
  files: readonly (readonly [name: string, source: ExampleCode])[];
}[] = [
  {
    id: "framework-vue-composition", title: vueCompositionTitle,
    description: [
      "In Vue, wait for the wrapper's host element in onMounted, then mount the Grid. In onBeforeUnmount, call destroy to release the Grid. App owns the Store and calls dispose in its own onUnmounted hook.",
      "Vue에서는 onMounted에서 래퍼의 DOM 요소가 준비된 뒤 그리드를 마운트합니다. onBeforeUnmount에서 destroy를 호출해 그리드를 정리합니다. Store는 App이 소유하므로 App의 onUnmounted에서 dispose를 호출합니다.",
      "在 Vue 中，等到 onMounted 中的挂载容器就绪后再挂载表格。在 onBeforeUnmount 调用 destroy 释放表格。Store 归 App 所有，由 App 在 onUnmounted 调用 dispose。",
      "Vue では onMounted でラッパーの DOM 要素が用意されてからグリッドをマウントします。onBeforeUnmount で destroy を呼び、グリッドを解放します。Store は App が所有し、App の onUnmounted で dispose を呼びます。"
    ],
    entry: vueEntry, files: [
      ["HGridXComponent.vue", sampleCode(compositionComponent, [["onMounted(() => {", mountGrid], [destroyNote, destroyGrid]])],
      ["App.vue", sampleCode(compositionApp, [["const store = new HGridXStore();", storeLifetime],
        ['grid.on("cellClick", ({value}) => console.log(value));', observeCell]])],
      ["main.js", sampleCode(vueMain, [['createApp(App).mount("#app");', vueEntry]])],
      ["AppPaging.vue", sampleCode(compositionPaging, [
        ["// The Widget owns its Store. Keep the rows and instance outside Vue's reactive proxies.", vueWidgetStore],
        ['widget.grid.on("cellClick", ({value}) => console.log("cell", value));', widgetEvents],
        [returnWidgetNote, widgetUnmount], [updateWidgetNote, updatePageRows]
      ])]
    ]
  },
  {
    id: "framework-react", title: reactTitle,
    description: [
      "In React 18 or later, create and dispose of the Store in App's useEffect. In HGridXComponent, useLayoutEffect mounts the Grid in the host and returns a cleanup that calls destroy.",
      "React 18 이상에서는 App의 useEffect에서 Store를 만들고 정리합니다. HGridXComponent는 useLayoutEffect에서 그리드를 DOM 요소에 마운트하고, 정리 함수에서 destroy를 호출합니다.",
      "在 React 18 或更高版本中，App 通过 useEffect 创建和释放 Store。HGridXComponent 在 useLayoutEffect 中挂载表格，返回的清理函数调用 destroy。",
      "React 18 以降では App の useEffect で Store を作成し、解放します。HGridXComponent は useLayoutEffect でグリッドを DOM 要素にマウントし、クリーンアップ関数で destroy を呼びます。"
    ],
    entry: [
      "Keep the Vite template’s #root element and /src/main.jsx entry.",
      "Vite 템플릿의 #root 요소와 /src/main.jsx 진입점을 사용합니다.",
      "使用 Vite 模板的 #root 元素和 /src/main.jsx 入口。",
      "Vite テンプレートの #root 要素と /src/main.jsx エントリを使います。"
    ],
    files: [
      ["HGridXComponent.jsx", sampleCode(reactComponent, [[destroyNote, mountGrid], ["return () => grid.destroy();", destroyGrid]])],
      ["App.jsx", sampleCode(reactApp, [["const nextStore = new HGridXStore();", storeLifetime],
        ['grid.on("cellClick", ({value}) => console.log(value));', observeCell]])],
      ["main.jsx", sampleCode(reactMain, [['createRoot(document.getElementById("root")).render(', [
        "Mount the React app in the template's root element.", "템플릿의 루트 요소에 React 앱을 마운트합니다.",
        "将 React 应用挂载到模板的根元素。", "React アプリをテンプレートのルート要素にマウントします。"
      ]]])],
      ["AppPaging.jsx", sampleCode(reactPaging, [
        ["// The Widget owns its Store. These refs survive removing and showing the child.", widgetOwnsStore],
        ['widget.grid.on("cellClick", ({value}) => console.log("cell", value));', widgetEvents],
        [returnWidgetNote, widgetUnmount], [updateWidgetNote, updatePageRows]
      ])]
    ]
  }
];

export function mountFrameworkGuide(ui: Site, panel: HTMLElement): void {
  panel.append(guideParagraph(ui, intro, frameworkKeywords), codeBlock(ui, install),
    guideParagraph(ui, usage, frameworkKeywords), guideParagraph(ui, cellClick, frameworkKeywords));
  for (const {id, title, description, entry, files} of frameworkSamples) {
    const section = element("section", "guide-topic");
    section.id = id;
    section.tabIndex = -1;
    section.append(ui.text(element("h3"), title), guideParagraph(ui, description, frameworkKeywords),
      guideParagraph(ui, entry, frameworkKeywords));
    for (const [index, [name, source]] of files.entries()) {
      const file = element("details");
      file.dataset.sampleFile = name;
      file.open = index === 0;
      const summary = element("summary");
      const filename = element("code");
      filename.textContent = name;
      summary.append(filename);
      file.append(summary, codeBlock(ui, source, frameworkKeywords));
      if (name.startsWith("AppPaging.")) {
        const additionalExample = element("section", "guide-framework-additional");
        additionalExample.append(ui.text(element("h4", "guide-example-heading"), pagingTitle),
          guideParagraph(ui, pagingUsage, frameworkKeywords), file);
        section.append(additionalExample);
      } else {
        section.append(file);
      }
    }
    panel.append(section);
  }
}
