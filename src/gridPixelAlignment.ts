/** Align the owned root without changing its consumer's layout or scroll state. */
export function installGridPixelAlignment(root: HTMLElement, wrapper: HTMLElement): {
  request: () => void; dispose: () => void;
} {
  let disposed = false;
  let frame: number | null = null;
  let stickyAncestor: Element | undefined;
  const view = typeof window === "undefined" ? null : window;
  const align = (): void => {
    frame = null;
    if (disposed || typeof root.getBoundingClientRect !== "function" ||
        wrapper.clientWidth === 0 || wrapper.clientHeight === 0) return;
    // Measure the uncorrected position rather than subtracting a stale offset.
    root.style.top = "0px";
    const naturalRect = root.getBoundingClientRect();
    // A sticky ancestor can stay still while the document scrolls in
    // fractional steps. Use the same reference before, during and after it sticks.
    const natural = stickyAncestor
      ? naturalRect.top - stickyAncestor.getBoundingClientRect().top
      : naturalRect.top + (view?.scrollY ?? 0);
    if (!Number.isFinite(natural)) return;
    const delta = Math.round(natural) - natural;
    if (delta === 0) return;
    // A CSS top step can be scaled by ancestors. Probe its actual Y displacement.
    root.style.top = "1px";
    const probe = root.getBoundingClientRect();
    const step = probe.top - naturalRect.top;
    const offset = delta / step;
    root.style.top = Number.isFinite(offset) && Math.abs(step) >= 0.05 &&
      Math.abs(probe.left - naturalRect.left) < 0.001 ? `${offset}px` : "0px";
  };
  const request = (): void => {
    if (disposed || frame !== null) return;
    if (typeof requestAnimationFrame === "function") frame = requestAnimationFrame(align);
    else align();
  };
  let resize: ResizeObserver | null = null;
  let mutation: MutationObserver | null = null;
  const scrollTargets: Element[] = [];
  const findStickyAncestor = (): void => {
    stickyAncestor = scrollTargets.find(target => view?.getComputedStyle?.(target).position === "sticky");
  };
  const onResize = (): void => {
    if (disposed) return;
    findStickyAncestor();
    request();
  };
  const observeSurroundings = (): void => {
    resize?.disconnect();
    mutation?.disconnect();
    for (const target of scrollTargets) target.removeEventListener("scroll", request);
    scrollTargets.length = 0;
    const targets = new Set<Element>();
    for (let element: Element | null = wrapper; element; element = element.parentElement) {
      targets.add(element);
      for (let sibling = element.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        targets.add(sibling);
      }
      element.addEventListener("scroll", request, {passive: true});
      scrollTargets.push(element);
    }
    findStickyAncestor();
    for (const target of targets) {
      resize?.observe(target);
      mutation?.observe(target, {
        attributes: true, attributeFilter: ["class", "style", "hidden"], childList: true
      });
    }
  };
  if (typeof ResizeObserver === "function") resize = new ResizeObserver(onResize);
  if (typeof MutationObserver === "function") mutation = new MutationObserver(() => {
    if (disposed) return;
    observeSurroundings();
    request();
  });
  observeSurroundings();
  view?.addEventListener?.("resize", onResize);
  view?.addEventListener?.("scroll", request, {passive: true});
  const fonts = typeof document === "undefined" ? undefined : document.fonts;
  fonts?.addEventListener?.("loadingdone", request);
  void fonts?.ready?.then(request);
  align();
  return {
    request,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      resize?.disconnect();
      mutation?.disconnect();
      if (frame !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame);
      for (const target of scrollTargets) target.removeEventListener("scroll", request);
      scrollTargets.length = 0;
      view?.removeEventListener?.("resize", onResize);
      view?.removeEventListener?.("scroll", request);
      fonts?.removeEventListener?.("loadingdone", request);
    }
  };
}
