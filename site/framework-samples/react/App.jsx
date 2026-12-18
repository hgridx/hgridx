import {useEffect, useMemo, useState} from "react";
import {HGridXStore, HGridX} from "@hgridx/core";
import HGridXComponent from "./HGridXComponent.jsx";

const columns = [{bind: "name", text: "Name"}, {bind: "score", text: "Score"}];

export default function App() {
  const [store, setStore] = useState(/** @type {HGridXStore | null} */ (null));
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const nextStore = new HGridXStore();
    setStore(nextStore);
    return () => nextStore.dispose();
  }, []);

  const createGrid = useMemo(() => {
    if (!store) return null;
    return () => {
      const grid = new HGridX(columns, store, {language: "en"});
      grid.on("cellClick", ({value}) => console.log(value));
      return grid;
    };
  }, [store]);

  function loadRows() {
    store?.loadData([{name: "Ada", score: 90}, {name: "Grace", score: 85}]);
  }

  return (
    <main>
      <button type="button" onClick={loadRows}>Load</button>
      <button type="button" onClick={() => setVisible(value => !value)}>
        {visible ? "Remove grid" : "Show grid"}
      </button>
      <div style={{height: 240}}>
        {visible && createGrid && <HGridXComponent createGrid={createGrid} />}
      </div>
    </main>
  );
}
