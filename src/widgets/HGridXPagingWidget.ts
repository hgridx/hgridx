import {HGridXStore} from "../HGridXStore.js";
import type {HGridX, HGridXColumn} from "../HGridX.js";
import type {HGridXPagingState, HGridXPagingWidgetOptions, HGridXRemotePagingWidgetOptions} from "./types.js";
import {WidgetEvents} from "./WidgetEvents.js";
import type {HGridXPagingWidgetEventListener, HGridXPagingWidgetEventMap} from "./types.js";
import {WidgetView} from "./WidgetView.js";
import {validateWidgetOptions} from "./widgetOptions.js";

const positive = (value: number, label = "Page size") => {
  if (!Number.isSafeInteger(value) || value < 1) throw new RangeError(`${label} must be a positive safe integer.`);
  return value;
};
const copyRows = <T extends object>(rows: readonly T[]): T[] => {if (!Array.isArray(rows)) throw new TypeError("rows must be an array."); return [...rows];};

type PageTarget = {page: number; pageSize: number};
type PageRequest = PageTarget & {controller: AbortController; completion: Promise<void>; notifyOnSuccess: boolean};

/** Read-only paging. Transforms apply only to the current page Store. */
export class HGridXPagingWidget<T extends object = Record<string, unknown>> {
  /** Public API of the inner Grid. Call mount and destroy on the Widget. */
  readonly grid: HGridX<T>;
  private readonly view: WidgetView<T>;
  private readonly store: HGridXStore<T>;
  private rows: T[];
  private page = 1;
  private readonly initialPage: number;
  private size: number;
  private readonly sizes: number[];
  private nav: HTMLElement | null = null;
  private readonly pagination: HTMLElement | undefined;
  private version = 0;
  private attempted = false;
  private mounted = false;
  private readonly loader: HGridXRemotePagingWidgetOptions<T>["loader"] | undefined;
  private total: number | null = null;
  private pending: PageRequest | null = null;
  private failure: {target: PageTarget; error: unknown} | null = null;
  private readonly events = new WidgetEvents<HGridXPagingWidgetEventMap<T>>((error, name) => this.grid.reportWidgetError(error, name));
  private readonly cleanup: Array<() => void> = [];

  /** Creates a read-only Widget that displays an in-memory array one page at a time. */
  constructor(columns: readonly HGridXColumn<T>[], rows: readonly T[], options?: HGridXPagingWidgetOptions<T>);
  /** Creates a read-only Widget that loads pages using the caller's loader. */
  constructor(columns: readonly HGridXColumn<T>[], options: HGridXRemotePagingWidgetOptions<T>);
  constructor(columns: readonly HGridXColumn<T>[], rows: readonly T[] | HGridXRemotePagingWidgetOptions<T>, localOptions: HGridXPagingWidgetOptions<T> = {}) {
    const remote = !Array.isArray(rows);
    const options = remote ? rows as HGridXRemotePagingWidgetOptions<T> : localOptions;
    if (options === undefined) throw new TypeError("Remote paging requires a loader.");
    validateWidgetOptions(options, remote ? "remotePaging" : "localPaging");
    this.pagination = options.slots?.pagination;
    if (columns.some(column => column.editType != null)) throw new TypeError("Paging widgets are read-only; editType declarations are not supported.");
    if (remote) {
      const loader = (options as HGridXRemotePagingWidgetOptions<T>).loader;
      if (typeof loader !== "function") throw new TypeError("Remote paging requires a loader.");
      this.loader = loader;
    }
    this.rows = remote ? [] : copyRows(rows as readonly T[]);
    this.initialPage = positive(options.page === undefined ? 1 : options.page, "Page");
    this.size = positive(options.pageSize === undefined ? 50 : options.pageSize);
    const sizes = options.pageSizeOptions === undefined ? [20, 50, 100] : options.pageSizeOptions;
    if (!Array.isArray(sizes)) throw new TypeError("Invalid pageSizeOptions.");
    this.sizes = [...new Set(sizes.map(size => positive(size)))];
    if (!remote) this.page = Math.min(this.initialPage, this.pageCount() || 1);
    this.store = new HGridXStore(this.localPageRows());
    this.view = new WidgetView<T>(columns, this.store, options, () => this.rowTotal() ?? "—");
    this.grid = this.view.grid;
  }
  /** Registers a Widget event listener and returns a function that removes this registration. */
  on<K extends keyof HGridXPagingWidgetEventMap<T>>(name: K, listener: HGridXPagingWidgetEventListener<K, T>): () => void {
    return this.events.on(name, listener);
  }

  /** Removes all registrations of the same Widget listener. */
  off<K extends keyof HGridXPagingWidgetEventMap<T>>(name: K, listener: HGridXPagingWidgetEventListener<K, T>): void {
    this.events.off(name, listener);
  }

  /** Mounts once in a host with a visible height. */
  mount(host: HTMLElement): void {
    if (this.attempted || this.view.isDestroyed) throw new Error("A Widget can only mount once.");
    this.attempted = true;
    try {
      const root = this.view.mount(host);
      if (this.view.isDestroyed) return;
      const nav = document.createElement("nav"); nav.className = "hgx-widget__paging";
      this.nav = nav;
      const sizeLabel = this.pagination ? undefined : this.mountPageControls(nav);
      if (this.pagination) {
        nav.classList.add("hgx-widget__paging--custom");
        this.view.appendSlot(nav, this.pagination);
      }
      const notice = document.createElement("span"); notice.className = "hgx-widget__page-notice";
      if (this.loader) {
        const status = document.createElement("output"); status.dataset.pageLoadStatus = "";
        const retry = document.createElement("button"); retry.type = "button"; retry.dataset.pageRetry = "";
        const click = () => {void this.retry();};
        retry.addEventListener("click", click);
        this.cleanup.push(() => retry.removeEventListener("click", click));
        nav.append(status, retry);
      }
      const updateMessages = () => {
        nav.setAttribute("aria-label", this.grid.getMessage(this.loader ? "remotePaging" : "paging"));
        for (const button of nav.querySelectorAll<HTMLButtonElement>(":scope > [data-page-action]")) {
          const action = button.dataset.pageAction!;
          const message = this.grid.getMessage(action);
          if (action === "previous" || action === "next") {
            button.textContent = action === "previous" ? "‹" : "›";
            button.setAttribute("aria-label", message);
            button.title = message;
          } else {
            button.textContent = message;
          }
        }
        if (sizeLabel) sizeLabel.data = this.grid.getMessage("pageSize") + " ";
        notice.textContent = this.grid.getMessage("pageNotice");
        this.updateLoadStatus();
      };
      updateMessages();
      this.cleanup.push(this.grid.onMessagesChanged(updateMessages));
      nav.append(notice);
      root.append(nav);
      if (this.view.isDestroyed) return;
      this.updateNavigation(); this.view.redraw();
      this.mounted = true;
      if (this.loader) void this.request({page: this.initialPage, pageSize: this.size});
      else this.emitPageChange();
    } catch (error) {this.destroy(); throw error;}
  }
  private mountPageControls(nav: HTMLElement): Text {
    for (const action of ["first", "previous", "next", "last"] as const) {
      const button = document.createElement("button"); button.type = "button"; button.dataset.pageAction = action;
      const click = () => this.setPage(action === "first" ? 1 : action === "last" ? this.pageCount() : this.page + (action === "next" ? 1 : -1));
      button.addEventListener("click", click); this.cleanup.push(() => button.removeEventListener("click", click)); nav.append(button);
      if (action === "previous") {
        const pages = document.createElement("span");
        pages.className = "hgx-widget__page-numbers";
        for (let index = 0; index < 5; index++) {
          const number = document.createElement("button");
          number.type = "button";
          const jump = () => this.setPage(Number(number.value));
          number.addEventListener("click", jump);
          this.cleanup.push(() => number.removeEventListener("click", jump));
          pages.append(number);
        }
        nav.append(pages);
      }
    }
    const pageStatus = document.createElement("output");
    pageStatus.dataset.pageStatus = "";
    nav.append(pageStatus);
    const label = document.createElement("label"); label.className = "hgx-widget__page-size";
    const sizeLabel = document.createTextNode("");
    const sizeControl = document.createElement("span"); sizeControl.className = "hgx-widget__page-size-control";
    const select = document.createElement("select");
    sizeControl.append(select); label.append(sizeLabel, sizeControl); nav.append(label);
    const change = () => this.setPageSize(Number(select.value));
    select.addEventListener("change", change); this.cleanup.push(() => select.removeEventListener("change", change));
    return sizeLabel;
  }
  private emitPageChange(): void {
    this.events.emit("pageChange", {type: "pageChange", widget: this, page: this.page, pageSize: this.size, total: this.rowTotal()});
  }

  private rowTotal(): number | null {return this.loader ? this.total : this.rows.length;}
  private pageCount(): number {return Math.ceil((this.rowTotal() ?? 0) / this.size);}
  private updateLoadStatus(): void {
    if (!this.loader || !this.nav) return;
    const status = this.nav.querySelector<HTMLOutputElement>(":scope > [data-page-load-status]")!;
    status.textContent = this.pending ? this.grid.getMessage("loading") : this.failure ? this.grid.getMessage("loadFailed") : "";
    const retry = this.nav.querySelector<HTMLButtonElement>(":scope > [data-page-retry]")!;
    retry.textContent = this.grid.getMessage("retry");
    retry.hidden = !this.failure;
  }
  private updateNavigation(): void {
    if (!this.nav || this.view.isDestroyed || this.pagination) return;
    const count = this.pageCount();
    const numbers = this.nav.querySelectorAll<HTMLButtonElement>(".hgx-widget__page-numbers button");
    const start = Math.max(1, Math.min(this.page - 2, count - numbers.length + 1));
    const focusedNumber = Array.from(numbers).find(button => button === document.activeElement)?.value;
    numbers.forEach((button, index) => {
      const page = start + index;
      button.hidden = page > count;
      button.value = String(page);
      button.textContent = button.value;
      if (page === this.page) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    if (focusedNumber) Array.from(numbers).find(button => !button.hidden && button.value === focusedNumber)?.focus();
    this.nav.querySelector<HTMLOutputElement>("[data-page-status]")!.textContent = count ? `${this.page} / ${count}` : "0 / 0";
    for (const button of this.nav.querySelectorAll<HTMLButtonElement>("[data-page-action]")) {
      button.disabled = !count || (["first", "previous"].includes(button.dataset.pageAction!) ? this.page <= 1 : this.page >= count);
    }
    const select = this.nav.querySelector("select")!;
    select.replaceChildren(...[...new Set([...this.sizes, this.size])].map(size => {
      const option = document.createElement("option"); option.value = String(size); option.textContent = String(size); return option;
    }));
    select.value = String(this.size);
  }
  private localPageRows(): T[] {
    return this.rows.slice((this.page - 1) * this.size, this.page * this.size);
  }
  private replacePage(rows = this.localPageRows()): void {
    const version = ++this.version, opened = this.grid.isHeaderOptionOpen();
    this.store.loadData(rows);
    if (!this.mounted || this.view.isDestroyed || version !== this.version) return;
    this.grid.resetHeaderOption();
    if (this.view.isDestroyed || version !== this.version) return;
    if (opened) this.grid.openHeaderOption();
    if (this.view.isDestroyed || version !== this.version) return;
    this.grid.setHorizontalScrollPosition(0); this.updateNavigation(); this.view.redraw();
    if (!this.loader && !this.view.isDestroyed && version === this.version) this.emitPageChange();
  }
  /**
   * Moves to a 1-based page. Safe integers are clamped to the available range.
   * For remote paging, use the `page` option to set the initial page before mount.
   */
  setPage(page: number): void {
    if (this.view.isDestroyed) return;
    if (!Number.isSafeInteger(page)) throw new RangeError("Page must be a safe integer.");
    const limit = this.rowTotal() === null ? Number.MAX_SAFE_INTEGER : this.pageCount() || 1;
    const next = Math.max(1, Math.min(page, limit));
    if (this.loader) {
      if (next !== this.page || this.pending || this.failure) {
        void this.request({page: next, pageSize: this.size}, {notifyOnSuccess: next !== this.page});
      }
      return;
    }
    if (next === this.page) return;
    this.page = next; this.replacePage();
  }
  /** Changes the page size and moves to the first page. */
  setPageSize(size: number): void {
    if (this.view.isDestroyed) return;
    size = positive(size);
    if (this.loader) {
      if (!this.mounted) {this.size = size; return;}
      this.updateNavigation();
      void this.request({page: 1, pageSize: size});
      return;
    }
    this.size = size; this.page = 1; this.replacePage();
  }
  /** Replaces the full row array for local paging and moves to the first page. */
  setData(rows: readonly T[]): void {
    if (this.view.isDestroyed) return;
    if (this.loader) throw new TypeError("Use reload() for remote paging.");
    this.rows = copyRows(rows); this.page = 1; this.replacePage();
  }
  /** Returns a read-only snapshot of the current paging state. */
  getState(): Readonly<HGridXPagingState> {
    return Object.freeze({page: this.page, pageSize: this.size, total: this.rowTotal(), loading: this.pending !== null, error: this.failure?.error ?? null});
  }
  /** Requests the current page again using the caller's loader. */
  reload(): Promise<void> {return this.request({page: this.page, pageSize: this.size});}
  /** Retries a failed page request. */
  retry(): Promise<void> {return this.failure ? this.request(this.failure.target) : this.pending?.completion ?? Promise.resolve();}

  /**
   * Rebuilds the first page at the current page size. In remote mode, starts a fresh
   * request and keeps the last applied page until the response is applied.
   * A loader failure is reported through state and `loadError`. Before mount or
   * after destroy, the returned promise resolves immediately. Local page replacement errors
   * are thrown synchronously.
   */
  reset(): Promise<void> {
    if (!this.mounted || this.view.isDestroyed) return Promise.resolve();
    if (this.loader) return this.request({page: 1, pageSize: this.size}, {force: true});
    this.page = 1;
    this.replacePage();
    return Promise.resolve();
  }

  private request(target: PageTarget, {notifyOnSuccess = true, force = false} = {}): Promise<void> {
    const loader = this.loader;
    if (!loader || !this.mounted || this.view.isDestroyed) return Promise.resolve();
    const previous = this.pending;
    if (!force && previous?.page === target.page && previous.pageSize === target.pageSize) {
      previous.notifyOnSuccess ||= notifyOnSuccess;
      return previous.completion;
    }
    const request: PageRequest = {
      ...target,
      notifyOnSuccess,
      controller: new AbortController(),
      completion: Promise.resolve().then(() => this.loadPage(request, loader))
    };
    this.pending = request;
    this.failure = null;
    this.updateLoadStatus();
    previous?.controller.abort();
    return request.completion;
  }

  private async loadPage(request: PageRequest, loader: NonNullable<typeof this.loader>): Promise<void> {
    const {pageSize, controller: {signal}} = request;
    let committed = false;
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        if (this.pending !== request) return;
        const page = request.page;
        const result = await loader({page, pageSize, signal});
        if (this.pending !== request) return;
        const {rows: input, total} = result ?? {};
        if (!Array.isArray(input) || !Number.isSafeInteger(total) || total < 0) {
          throw new TypeError("Invalid paging loader response.");
        }
        const rows = [...input];
        const last = Math.ceil(total / pageSize);
        const expected = page > last ? 0 : Math.min(pageSize, total - (page - 1) * pageSize);
        if (rows.length !== expected || rows.some(row => !row || typeof row !== "object" || Array.isArray(row))) {
          throw new TypeError("Loader rows do not match the requested page and total.");
        }
        if (this.pending !== request) return;
        if (last > 0 && page > last) {
          if (attempt === 1) throw new RangeError("Paging total changed again during recovery.");
          request.page = last;
          continue;
        }
        this.page = total ? page : 1;
        this.size = pageSize;
        this.total = total;
        this.replacePage(rows);
        committed = true;
        return;
      }
    } catch (error) {
      if (this.pending === request) this.failure = {target: {page: request.page, pageSize}, error: error ?? new Error("Page load failed.")};
    } finally {
      if (this.pending === request) {
        this.pending = null;
        this.updateLoadStatus();
        const failure = this.failure;
        if (failure) this.events.emit("loadError", {type: "loadError", widget: this, ...failure.target, error: failure.error});
        else if (committed && request.notifyOnSuccess) this.emitPageChange();
      }
    }
  }
  /** Sets whether the header options and filter controls are visible. */
  setFilterOpen(open: boolean): void {this.view.setFilterOpen(open);}
  /** Redraws the Grid, summary, and paging controls using the current data. */
  redraw(): void {this.view.redraw(); this.updateNavigation();}
  /** Destroys the Widget and its Grid and detaches user slots. */
  destroy(): void {
    this.events.close();
    this.mounted = false;
    const request = this.pending;
    this.pending = null;
    this.failure = null;
    request?.controller.abort();
    this.version++;
    for (const stop of this.cleanup.splice(0)) stop();
    try {this.view.destroy();} finally {this.store.dispose(); this.rows = []; this.nav = null;}
  }
}
