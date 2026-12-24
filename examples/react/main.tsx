import {StrictMode, useEffect, useRef} from "react";
import {createRoot} from "react-dom/client";
import {mountGrid} from "./grid";

function Orders() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => mountGrid(host.current!), []);
  return <div id="grid" ref={host} />;
}

const root = createRoot(document.getElementById("app")!);
root.render(<StrictMode><Orders /></StrictMode>);
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
