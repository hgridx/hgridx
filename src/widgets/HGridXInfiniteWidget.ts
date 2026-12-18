import {HGridXStore} from "../HGridXStore.js";
import type {HGridX, HGridXColumn} from "../HGridX.js";
import type {HGridXInfiniteLoadResult, HGridXInfiniteState, HGridXInfiniteWidgetOptions} from "./types.js";
import {WidgetEvents} from "./WidgetEvents.js";
import type {HGridXInfiniteWidgetEventListener, HGridXInfiniteWidgetEventMap} from "./types.js";
import {WidgetView} from "./WidgetView.js";
import {validateWidgetOptions} from "./widgetOptions.js";

/** Read-only accumulated local data. Loading/HTTP belongs to the caller. */
export class HGridXInfiniteWidget<T extends object = Record<string, unknown>, C = unknown> {
  /** Public API of the inner Grid. Call mount and destroy on the Widget. */
  readonly grid: HGridX<T>;
  private readonly store: HGridXStore<T>;
  private readonly view: WidgetView<T>;
  private readonly loader;
  private readonly initialCursor: C | undefined;
  private readonly limit: number;
  private readonly threshold: number;
  private cursor: C | undefined;
  private total: number | null = null;
  private loaded = 0;
  private appendCommits = 0;
  private done = false;
  private error: unknown = null;
  private noProgress = false;
  private budget = 2;
  private loading = false;
  private generation = 0;
  private mounted = false;
  private attempted = false;
  private dead = false;
  private controller: AbortController | null = null;
  private pending: Promise<void> | null = null;
  private frame: number | null = null;
  private readonly events = new WidgetEvents<HGridXInfiniteWidgetEventMap<T, C>>((error, name) => this.grid.reportWidgetError(error, name));
  private readonly cleanup: Array<() => void> = [];

  /** Creates a read-only Widget that accumulates rows from the loader. */
  constructor(columns: readonly HGridXColumn<T>[], options: HGridXInfiniteWidgetOptions<T, C>) {
    if (options === undefined) throw new TypeError("Infinite Widget requires a loader.");
    validateWidgetOptions(options, "infinite");
    if (columns.some(column => column.editType != null)) throw new TypeError("Infinite widgets are read-only; editType is not supported.");
    if (typeof options.loader !== "function") throw new TypeError("Infinite Widget requires a loader.");
    this.limit = options.limit === undefined ? 50 : options.limit;
    this.threshold = options.threshold === undefined ? 5 : options.threshold;
    if (!Number.isSafeInteger(this.limit) || this.limit < 1 || !Number.isSafeInteger(this.threshold) || this.threshold < 0) throw new RangeError("Invalid limit or threshold.");
    this.loader = options.loader; this.cursor = this.initialCursor = options.initialCursor;
    this.store = new HGridXStore<T>();
    this.view = new WidgetView<T>(columns, this.store, options, () => this.total ?? "—");
    this.grid = this.view.grid;
    // Installed before Grid/application observers so a post-commit observer failure is unambiguous.
    this.cleanup.push(this.store.subscribe((_store, event) => {if (event.type === "appendChanged") this.appendCommits++;}));
  }

  /** Registers a Widget event listener and returns a function that removes this registration. */
  on<K extends keyof HGridXInfiniteWidgetEventMap<T, C>>(name: K, listener: HGridXInfiniteWidgetEventListener<K, T, C>): () => void {
    return this.events.on(name, listener);
  }

  /** Removes all registrations of the same Widget listener. */
  off<K extends keyof HGridXInfiniteWidgetEventMap<T, C>>(name: K, listener: HGridXInfiniteWidgetEventListener<K, T, C>): void {
    this.events.off(name, listener);
  }

  /** Mounts once in a host with a visible height. */
  mount(host: HTMLElement): void {
    if (this.attempted || this.dead) throw new Error("A Widget can only mount once.");
    this.attempted = true;
    try {
      this.cleanup.push(this.grid.on("viewportChange", () => this.schedule()));
      this.cleanup.push(this.grid.on("verticalScroll", () => {
        if (!this.loading && !this.noProgress && this.error === null) this.budget = 2;
        this.schedule();
      }));
      this.view.mount(host);
      if (this.dead) return;
      this.mounted = true;
      this.cleanup.push(this.store.subscribe((_store, event) => {
        if (!this.loading && (event.type === "viewChanged" || (event.type === "batchChanged" && !event.rowMapping))) this.budget = 2;
        this.schedule();
      }));
      this.schedule();
    } catch (error) {this.destroy(); throw error;}
  }

  /** Returns a read-only snapshot of the current infinite loading state. */
  getState(): Readonly<HGridXInfiniteState> {
    return Object.freeze({loading: this.loading, done: this.done, loaded: this.loaded, total: this.total, error: this.error,
      paused: this.noProgress || this.error !== null || this.budget === 0});
  }

  private schedule(): void {
    if (this.dead || !this.mounted || this.frame !== null) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      if (this.dead) return;
      const viewport = this.grid.getViewportInfo();
      if (viewport && viewport.viewRowCount - viewport.visibleEndRowExclusive <= this.threshold && this.budget > 0 && !this.noProgress && this.error === null) void this.request();
    });
  }

  /** Explicit user action starts another bounded two-batch fill cycle. Requests are deduplicated. */
  loadMore(): Promise<void> {
    if (this.dead || !this.mounted || this.done) return Promise.resolve();
    if (this.pending) return this.pending;
    this.budget = 2; this.error = null; this.noProgress = false;
    return this.request();
  }
  /** Manually requests the next batch. Can retry a failed request. */
  retry(): Promise<void> {return this.loadMore();}

  private validate(result: HGridXInfiniteLoadResult<T, C>): HGridXInfiniteLoadResult<T, C> {
    if (!result) throw new TypeError("Invalid loader response.");
    const {rows: input, done, total: suppliedTotal, nextCursor} = result;
    if (!Array.isArray(input) || typeof done !== "boolean") throw new TypeError("Invalid loader rows/done result.");
    const rows = [...input], total = suppliedTotal === undefined ? this.total : suppliedTotal;
    if (rows.some(row => !row || typeof row !== "object" || Array.isArray(row))) throw new TypeError("Invalid loader rows.");
    if (suppliedTotal !== undefined && !Number.isSafeInteger(suppliedTotal)) throw new RangeError("Invalid loader total.");
    if (total !== null && (!Number.isSafeInteger(total) || total < this.loaded + rows.length)) throw new RangeError("Loader total must cover all loaded rows.");
    return {rows, done, nextCursor, ...(total === null ? {} : {total})};
  }

  private request(): Promise<void> {
    if (this.pending) return this.pending;
    if (this.dead || !this.mounted || this.done || this.budget <= 0) return Promise.resolve();
    const generation = this.generation, controller = new AbortController();
    this.controller = controller; this.loading = true; this.budget--;
    let addedCount: number | undefined;
    let loadFailed = false;
    this.pending = Promise.resolve().then(() => {
      if (this.dead || generation !== this.generation) return null;
      return this.loader({cursor: this.cursor, limit: this.limit, signal: controller.signal});
    }).then(result => {
      if (this.dead || generation !== this.generation) return;
      if (result === null) throw new TypeError("Invalid loader response.");
      const response = this.validate(result);
      if (this.dead || generation !== this.generation) return;
      const before = this.appendCommits;
      let notificationError: unknown = null;
      try {this.store.appendData(response.rows);} catch (error) {
        // A synchronous observer can throw after commit. Never replay that page.
        if (this.appendCommits === before) throw error;
        notificationError = error ?? new Error("Append observer failed.");
      }
      if (this.dead || generation !== this.generation) return;
      addedCount = response.rows.length;
      this.loaded += addedCount; this.cursor = response.nextCursor; this.done = response.done;
      this.total = response.total ?? this.total; this.noProgress = !response.done && response.rows.length === 0;
      this.error = notificationError;
    }).catch(error => {
      if (!this.dead && generation === this.generation) {
        loadFailed = true;
        this.error = error ?? new Error("Loader failed.");
      }
    }).finally(() => {
      if (this.dead || generation !== this.generation) return;
      this.pending = null; this.controller = null; this.loading = false;
      try {this.view.redraw();} catch (error) {
        if (!this.dead && generation === this.generation) this.error = error ?? new Error("Rendering failed.");
      }
      if (this.dead || generation !== this.generation) return;
      this.schedule();
      if (loadFailed) this.events.emit("loadError", {type: "loadError", widget: this, error: this.error});
      else if (addedCount !== undefined) this.events.emit("load", {type: "load", widget: this, addedCount,
        loaded: this.loaded, total: this.total, done: this.done});
    });
    return this.pending;
  }

  /** Cancels the active load and resets the rows and cursor. */
  reset(): void {
    if (this.dead) return;
    const generation = ++this.generation, controller = this.controller;
    this.controller = null; this.pending = null; this.loading = false;
    controller?.abort();
    if (this.dead || generation !== this.generation) return;
    if (this.frame !== null) cancelAnimationFrame(this.frame); this.frame = null;
    this.cursor = this.initialCursor; this.total = null; this.loaded = 0; this.done = false; this.error = null; this.noProgress = false; this.budget = 2;
    const opened = this.grid.isHeaderOptionOpen();
    this.store.loadData([]);
    if (this.dead || generation !== this.generation) return;
    this.grid.resetHeaderOption();
    if (this.dead || generation !== this.generation) return;
    if (opened) this.grid.openHeaderOption();
    this.view.redraw(); this.schedule();
  }

  /** Sets whether the header options and filter controls are visible. */
  setFilterOpen(open: boolean): void {if (!this.dead) {this.view.setFilterOpen(open); this.schedule();}}
  /** Redraws the Grid and controls, then checks whether the viewport needs the next batch. */
  redraw(): void {if (!this.dead) {this.view.redraw(); this.schedule();}}
  /** Destroys the Widget and its Grid and detaches user slots. */
  destroy(): void {
    this.events.close();
    if (this.dead) return;
    this.dead = true; this.mounted = false; this.generation++;
    if (this.frame !== null) cancelAnimationFrame(this.frame); this.frame = null;
    const controller = this.controller; this.controller = null; this.pending = null; this.loading = false;
    controller?.abort();
    for (const stop of this.cleanup.splice(0)) stop();
    try {this.view.destroy();} finally {this.store.dispose();}
  }
}
