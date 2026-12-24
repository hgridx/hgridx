import {mountGrid} from "./grid.js";

const host = document.createElement("div");
host.id = "grid";
document.getElementById("app").append(host);
const cleanup = mountGrid(host);

window.addEventListener("pagehide", event => {
  if (!event.persisted) cleanup();
});
if (import.meta.hot) import.meta.hot.dispose(() => {
  cleanup();
  host.remove();
});
