import {useLayoutEffect, useRef} from "react";
import "@hgridx/core/style.css";

/** @typedef {{mount(host: HTMLElement): void; destroy(): void}} Mountable */

/** @param {{createGrid: () => Mountable}} props */
export default function HGridXComponent({createGrid}) {
  const host = useRef(/** @type {HTMLDivElement | null} */ (null));

  // Grid and Widget instances both release their DOM and listeners through destroy().
  useLayoutEffect(() => {
    if (!host.current) return;
    /** @type {Mountable} */
    const grid = createGrid();
    try {
      grid.mount(host.current);
    } catch (error) {
      grid.destroy();
      throw error;
    }
    return () => grid.destroy();
  }, [createGrid]);

  return <div ref={host} style={{width: "100%", height: "100%"}} />;
}
