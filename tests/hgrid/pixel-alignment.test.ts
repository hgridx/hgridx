import assert from "node:assert/strict";
import test from "node:test";
import {installGridPixelAlignment} from "../../src/gridPixelAlignment.js";

class LayoutElement extends EventTarget {
  style: Record<string, string> = {};
  clientWidth = 300;
  clientHeight = 200;
  parentElement: LayoutElement | null = null;
  previousElementSibling: LayoutElement | null = null;
  natural = 354.4375;
  scaleY = 1;
  scaleX = 0;
  getBoundingClientRect() {
    const top = Number.parseFloat(this.style.top ?? "0") || 0;
    return {top: this.natural + top * this.scaleY, left: top * this.scaleX} as DOMRect;
  }
}

function environment() {
  const saved = new Map(["window", "document", "requestAnimationFrame", "cancelAnimationFrame", "ResizeObserver", "MutationObserver"]
    .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const frames = new Map<number, FrameRequestCallback>();
  let next = 0;
  let resolveFonts!: () => void;
  const fonts = Object.assign(new EventTarget(), {ready: new Promise<void>(resolve => {resolveFonts = resolve;})});
  const view = Object.assign(new EventTarget(), {scrollY: 0, getComputedStyle: (element: LayoutElement) => element.style});
  class Observer {
    targets: Array<{target: unknown; options?: MutationObserverInit}> = [];
    disconnected = 0;
    constructor(readonly callback: () => void) {}
    observe(target: unknown, options?: MutationObserverInit) {this.targets.push({target, options});}
    disconnect() {this.disconnected++;this.targets = [];}
    emit() {this.callback();}
  }
  const resizes: Observer[] = [], mutations: Observer[] = [];
  Object.assign(globalThis, {
    window: view, document: {fonts},
    requestAnimationFrame: (callback: FrameRequestCallback) => {frames.set(++next, callback);return next;},
    cancelAnimationFrame: (id: number) => frames.delete(id),
    ResizeObserver: class extends Observer {constructor(callback: () => void) {super(callback);resizes.push(this);}},
    MutationObserver: class extends Observer {constructor(callback: () => void) {super(callback);mutations.push(this);}}
  });
  return {frames, fonts, view, resizes, mutations, resolveFonts,
    flush() {const callbacks = [...frames.values()];frames.clear();callbacks.forEach(callback => callback(0));},
    restore() {for (const [key, descriptor] of saved) {if (descriptor) Object.defineProperty(globalThis, key, descriptor);else Reflect.deleteProperty(globalThis, key);}}
  };
}

function install(root: LayoutElement, wrapper: LayoutElement) {
  return installGridPixelAlignment(root as unknown as HTMLElement, wrapper as unknown as HTMLElement);
}

test("explicit requests align synchronously when frame and observer APIs are unavailable", () => {
  const env = environment();
  try {
    for (const key of ["requestAnimationFrame", "cancelAnimationFrame", "ResizeObserver", "MutationObserver"]) Reflect.deleteProperty(globalThis, key);
    const root = new LayoutElement(), wrapper = new LayoutElement();
    const handle = install(root, wrapper);
    assert.equal(root.getBoundingClientRect().top, 354);
    root.natural = 90.625;handle.request();
    assert.equal(root.getBoundingClientRect().top, 91);
    handle.dispose();root.natural = 80.25;const offset = root.style.top;
    handle.request();assert.equal(root.style.top, offset);
  } finally {env.restore();}
});

test("pixel alignment probes CSS displacement without changing wrapper styles or accumulating offsets", () => {
  const env = environment();
  try {
    const wrapper = new LayoutElement();wrapper.style = {top: "9px", position: "absolute", transform: "scale(2)"};
    const original = {...wrapper.style};
    for (const scale of [1, 2, -2, 0.5]) {
      const root = new LayoutElement();root.scaleY = scale;
      const handle = install(root, wrapper);
      assert.equal(root.getBoundingClientRect().top, 354);
      const offset = root.style.top;
      handle.request();handle.request();assert.equal(env.frames.size, 1);env.flush();
      assert.equal(root.style.top, offset);
      root.natural = 100.25;env.view.scrollY = 10.25;handle.request();env.flush();
      assert.equal(root.getBoundingClientRect().top + env.view.scrollY, 111);
      assert.deepEqual(wrapper.style, original);
      handle.dispose();env.view.scrollY = 0;
    }
  } finally {env.restore();}
});

test("a sticky ancestor keeps one alignment through fractional scroll and sticky boundaries", () => {
  const env = environment();
  try {
    const root = new LayoutElement(), wrapper = new LayoutElement(), panel = new LayoutElement();
    wrapper.parentElement = panel;
    panel.style.position = "sticky";
    panel.natural = 16;
    root.natural = 205.275;
    const handle = install(root, wrapper);
    const offset = root.style.top;
    for (const [scrollY, panelTop] of [[738.4, 16.8], [739.2, 16], [740, 16], [740.8, 15.2]]) {
      env.view.scrollY = scrollY;
      panel.natural = panelTop;
      root.natural = panelTop + 189.275;
      env.view.dispatchEvent(new Event("scroll"));
      env.flush();
      assert.ok(Math.abs(Number.parseFloat(root.style.top) - Number.parseFloat(offset)) < 0.001);
      assert.equal(root.getBoundingClientRect().top - panelTop, 189);
    }
    panel.style.position = "relative";
    env.mutations[0].emit();
    env.flush();
    assert.equal(root.getBoundingClientRect().top + env.view.scrollY, 945);
    handle.dispose();
  } finally {env.restore();}
});

test("alignment skips hidden, invalid, tiny-scale and rotated geometry and supports explicit retry", () => {
  const env = environment();
  try {
    const wrapper = new LayoutElement(), root = new LayoutElement();wrapper.clientWidth = 0;
    const handle = install(root, wrapper);assert.equal(root.style.top, undefined);
    wrapper.clientWidth = 300;handle.request();env.flush();assert.equal(root.getBoundingClientRect().top, 354);
    for (const geometry of [
      {natural: 100, scaleY: 1, scaleX: 0},
      {natural: NaN, scaleY: 1, scaleX: 0},
      {natural: Infinity, scaleY: 1, scaleX: 0},
      {natural: 100.25, scaleY: 0.01, scaleX: 0},
      {natural: 100.25, scaleY: 1, scaleX: 0.5},
      {natural: 100.25, scaleY: 0, scaleX: 0}
    ]) {
      Object.assign(root, geometry);handle.request();env.flush();assert.equal(root.style.top, "0px");
    }
    root.natural = 100.25;root.scaleY = 1;root.scaleX = 0;
    handle.request();env.flush();assert.equal(root.getBoundingClientRect().top, 100);
    handle.dispose();
  } finally {env.restore();}
});

test("surrounding observers are bounded and refresh preceding siblings without observing internal scroll or mutations", () => {
  const env = environment();
  try {
    const root = new LayoutElement(), wrapper = new LayoutElement(), parent = new LayoutElement();
    const sibling = new LayoutElement(), ancestorSibling = new LayoutElement();
    wrapper.parentElement = parent;wrapper.previousElementSibling = sibling;parent.previousElementSibling = ancestorSibling;
    root.parentElement = wrapper;
    const handle = install(root, wrapper);
    assert.deepEqual(env.resizes[0].targets.map(entry => entry.target), [wrapper, sibling, parent, ancestorSibling]);
    assert.ok(env.mutations[0].targets.every(({options}) => options?.subtree === undefined && options?.childList === true));
    assert.ok(env.mutations[0].targets.every(({options}) => options?.attributeFilter?.join() === "class,style,hidden"));
    root.dispatchEvent(new Event("scroll"));assert.equal(env.frames.size, 0);
    parent.dispatchEvent(new Event("scroll"));assert.equal(env.frames.size, 1);env.flush();
    const inserted = new LayoutElement();inserted.previousElementSibling = sibling;wrapper.previousElementSibling = inserted;
    env.mutations[0].emit();assert.ok(env.resizes[0].targets.some(entry => entry.target === inserted));
    root.natural = 101.75;env.flush();assert.equal(root.getBoundingClientRect().top, 102);
    root.natural = 102.25;env.resizes[0].emit();env.flush();assert.equal(root.getBoundingClientRect().top, 102);
    handle.dispose();
  } finally {env.restore();}
});

test("dispose cancels queued work and late fonts or observer callbacks without affecting another root", async () => {
  const env = environment();
  try {
    const wrapper = new LayoutElement(), first = new LayoutElement(), second = new LayoutElement();
    const a = install(first, wrapper), b = install(second, wrapper);
    a.request();const late = [...env.frames.values()][0];
    a.dispose();a.dispose();assert.equal(env.frames.size, 0);
    const offset = first.style.top;first.natural = 100.25;second.natural = 200.25;
    late(0);a.request();env.resizes[0].emit();env.mutations[0].emit();
    assert.equal(env.frames.size, 0);assert.equal(first.style.top, offset);
    env.resolveFonts();await Promise.resolve();assert.equal(env.frames.size, 1);env.flush();
    assert.equal(second.getBoundingClientRect().top, 200);assert.equal(first.style.top, offset);
    b.dispose();env.fonts.dispatchEvent(new Event("loadingdone"));env.view.dispatchEvent(new Event("resize"));
    wrapper.dispatchEvent(new Event("scroll"));assert.equal(env.frames.size, 0);
    assert.ok(env.resizes.every(observer => observer.targets.length === 0));
    assert.ok(env.mutations.every(observer => observer.targets.length === 0));
  } finally {env.restore();}
});
