import {useCallback, useRef, useState} from "react";
import {HGridXPagingWidget} from "@hgridx/core";
import HGridXComponent from "./HGridXComponent.jsx";

/** @typedef {{name: string; score: number}} Row */
const columns = [{bind: "name", text: "Name"}, {bind: "score", text: "Score"}];

export default function AppPaging() {
  const [visible, setVisible] = useState(true);
  // The Widget owns its Store. These refs survive removing and showing the child.
  const rows = useRef(/** @type {Row[]} */ ([]));
  const paging = useRef(/** @type {HGridXPagingWidget<Row> | null} */ (null));

  const createGrid = useCallback(() => {
    const widget = new HGridXPagingWidget(columns, rows.current, {
      pageSize: 2,
      pageSizeOptions: [2, 5, 10],
      gridOptions: {language: "en"}
    });
    widget.grid.on("cellClick", ({value}) => console.log("cell", value));
    widget.on("pageChange", ({page, total}) => console.log("page", page, "of", total, "rows"));
    paging.current = widget;
    return widget; // HGridXComponent calls destroy() when it unmounts.
  }, []);

  function loadRows() {
    rows.current = [
      {name: "Ada", score: 90}, {name: "Grace", score: 85}, {name: "Alan", score: 78},
      {name: "Linus", score: 88}, {name: "Margaret", score: 95}
    ];
    paging.current?.setData(rows.current); // A destroyed instance ignores setData().
  }

  return (
    <main>
      <button type="button" onClick={loadRows}>Load</button>
      <button type="button" onClick={() => setVisible(value => !value)}>
        {visible ? "Remove grid" : "Show grid"}
      </button>
      <div style={{height: 320}}>
        {visible && <HGridXComponent createGrid={createGrid} />}
      </div>
    </main>
  );
}
