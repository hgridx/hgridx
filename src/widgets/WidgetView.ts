import {HGridX, type HGridXColumn} from "../HGridX.js";
import type {HGridXStore} from "../HGridXStore.js";
import {themeScopes} from "../HGridXTheme.js";
import {downloadCsv} from "../csv.js";
import {summaryEntries, validateSummary} from "./summary.js";
import type {HGridXWidgetOptions} from "./types.js";

let nextRegion = 0;
const element = (tag: string, className: string, text?: string) => {
  const node = document.createElement(tag); node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
function actionIcon(shape: string): SVGSVGElement {
  const namespace = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(namespace, "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("width", "16");
  icon.setAttribute("height", "16");
  icon.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(namespace, "path");
  path.setAttribute("d", shape);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.8");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  icon.append(path);
  return icon;
}

/** Shared concrete UI for the Widget facades. Owns only its Grid, nodes, subscriptions and frame. */
export class WidgetView<T extends object> {
  readonly grid: HGridX<T>;
  private readonly options: HGridXWidgetOptions<T>;
  private readonly summaries;
  private readonly digits: number;
  private root: HTMLElement | null = null;
  private filter: HTMLButtonElement | null = null;
  private filterLabel: HTMLElement | null = null;
  private summary: HTMLElement | null = null;
  private attempted = false;
  private destroyed = false;
  private frame: number | null = null;
  private readonly cleanup: Array<() => void> = [];
  private readonly slotParents = new Map<HTMLElement, HTMLElement>();

  constructor(columns: readonly HGridXColumn<T>[], private readonly store: HGridXStore<T>, options: HGridXWidgetOptions<T>,
    private readonly total: () => number | string) {
    this.digits = options.fractionDigits === undefined ? 2 : options.fractionDigits;
    const summaries = validateSummary(options.summary, this.digits);
    for (const key of ["filterButton", "csvButton", "toolbar", "footer"] as const) {
      if (options[key] !== undefined && typeof options[key] !== "boolean") throw new TypeError(`Invalid ${key}.`);
    }
    this.summaries = options.footer === false ? [] : summaries;
    const {csvFilename} = options;
    if (csvFilename !== undefined && typeof csvFilename !== "string" && typeof csvFilename !== "function") {
      throw new TypeError("Invalid csvFilename.");
    }
    this.options = {...options, slots: {...options.slots}};
    this.grid = new HGridX(columns, store, options.gridOptions);
    this.grid.closeHeaderOption();
  }

  get isDestroyed(): boolean {return this.destroyed;}

  mount(host: HTMLElement): HTMLElement {
    if (this.attempted || this.destroyed) throw new Error("A Widget can only mount once.");
    this.attempted = true;
    try {
      if (!(host instanceof HTMLElement)) throw new TypeError("Widget host must be an HTMLElement.");
      const slots = Object.values(this.options.slots ?? {}).filter((slot): slot is HTMLElement => slot !== undefined);
      if (new Set(slots).size !== slots.length) throw new Error("A slot element cannot be used twice.");
      // Validate every slot before moving any of them, including detached ancestor cycles.
      for (const slot of slots) {
        if (!(slot instanceof HTMLElement) || slot.parentNode || slot === host || slot.contains(host)) {
          throw new Error("Widget slots must be detached HTMLElements and cannot contain the host.");
        }
      }
      const root = element("section", "hgx-widget");
      this.root = root;
      const body = element("div", "hgx-widget__body"); body.id = `hgx-widget-region-${++nextRegion}`;
      if (this.options.toolbar !== false) this.mountToolbar(root, body.id);
      root.append(body);
      if (this.options.footer !== false && (this.summaries.length || this.options.slots?.bottomRight)) {
        const bottom = element("div", "hgx-widget__bottom");
        if (this.summaries.length) {
          bottom.classList.add("hgx-widget__bottom--with-summary");
          this.summary = element("output", "hgx-widget__summary");
          bottom.append(this.summary);
        }
        this.appendSlot(bottom, this.options.slots?.bottomRight); root.append(bottom);
      }
      host.append(root);
      this.cleanup.push(this.grid.on("headerRender", () => this.schedule()));
      // Total-only widgets do not register cellSelectionChange (Core otherwise also materializes selection payloads).
      if (this.summaries.some(item => item !== "total")) {
        this.cleanup.push(this.grid.on("cellSelectionChange", () => this.schedule()));
        this.cleanup.push(this.grid.on("editEnd", () => this.schedule()));
      }
      this.cleanup.push(this.grid.onMessagesChanged(() => this.updateLabels()));
      themeScopes.set(body, root);
      this.grid.mount(body);
      if (!this.destroyed) {this.cleanup.push(this.store.subscribe(() => this.schedule())); this.schedule();}
      return root;
    } catch (error) {this.destroy(); throw error;}
  }

  appendSlot(container: HTMLElement, slot?: HTMLElement): void {
    if (!slot) return;
    const wrap = element("div", "hgx-widget__slot");
    this.slotParents.set(slot, wrap);
    wrap.append(slot);
    container.append(wrap);
  }

  private mountToolbar(root: HTMLElement, regionId: string): void {
    const left = element("div", "hgx-widget__top-left");
    this.appendSlot(left, this.options.slots?.topLeft);
    const actions = element("div", "hgx-widget__actions");
    if (this.options.csvButton !== false) this.mountCsv(root, actions, regionId);
    if (this.options.filterButton !== false) {
      const filter = document.createElement("button"); filter.type = "button";
      filter.className = "hgx-widget__action hgx-widget__filter"; filter.setAttribute("aria-controls", regionId);
      const click = () => {
        this.setFilterOpen(!this.grid.isHeaderOptionOpen());
        const key = this.grid.isHeaderOptionOpen() ? "filtersOpened" : "filtersClosed";
        this.grid.showToastMessage(this.grid.getMessage(key));
      };
      filter.addEventListener("click", click); this.cleanup.push(() => filter.removeEventListener("click", click));
      const icon = actionIcon("M3 4h18l-7 8v7l-4 2v-9z");
      const arrow = element("span", "hgx-widget__filter-arrow");
      arrow.setAttribute("aria-hidden", "true");
      this.filterLabel = element("span", "hgx-widget__filter-label"); filter.append(icon, this.filterLabel, arrow);
      this.filter = filter; this.syncFilter(); actions.append(filter);
    }
    if (!left.childNodes.length && !actions.childNodes.length) return;
    const top = element("div", "hgx-widget__top");
    if (left.childNodes.length) top.append(left);
    if (actions.childNodes.length) top.append(actions);
    root.append(top);
  }

  private mountCsv(root: HTMLElement, actions: HTMLElement, regionId: string): void {
    const csv = document.createElement("button");
    csv.type = "button";
    csv.className = "hgx-widget__action hgx-widget__csv";
    const label = element("span", "hgx-widget__csv-label");
    csv.append(actionIcon("M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"), label);

    const popup = element("div", "hgx-widget__csv-confirm");
    popup.id = regionId + "-csv-confirm";
    popup.hidden = true;
    popup.setAttribute("role", "dialog");
    const question = element("p", "hgx-widget__csv-question");
    question.id = popup.id + "-question";
    popup.setAttribute("aria-labelledby", question.id);
    csv.setAttribute("aria-haspopup", "dialog");
    csv.setAttribute("aria-controls", popup.id);
    csv.setAttribute("aria-expanded", "false");
    const controls = element("div", "hgx-widget__csv-confirm-actions");
    const cancel = document.createElement("button"), confirm = document.createElement("button");
    cancel.type = confirm.type = "button";
    cancel.className = "hgx-widget__csv-cancel";
    confirm.className = "hgx-widget__csv-download";
    controls.append(cancel, confirm);
    popup.append(question, controls);
    actions.append(csv, popup);

    let opened: AbortController | undefined;
    const place = () => {
      if (popup.hidden) return;
      const area = root.getBoundingClientRect(), anchor = csv.getBoundingClientRect();
      const scaleX = area.width / root.offsetWidth || 1;
      const scaleY = area.height / root.offsetHeight || 1;
      const left = (anchor.right - area.left) / scaleX - popup.offsetWidth;
      popup.style.left = `${Math.max(0, Math.min(left, root.clientWidth - popup.offsetWidth))}px`;
      popup.style.top = `${(anchor.bottom - area.top) / scaleY + 4}px`;
    };
    const resize = new ResizeObserver(place);
    const close = (restoreFocus = false) => {
      opened?.abort();
      opened = undefined;
      resize.disconnect();
      popup.hidden = true;
      csv.setAttribute("aria-expanded", "false");
      if (restoreFocus) csv.focus({preventScroll: true});
    };
    const toggle = () => {
      if (opened) {close(true); return;}
      opened = new AbortController();
      const {signal} = opened;
      popup.hidden = false;
      csv.setAttribute("aria-expanded", "true");
      place();
      resize.observe(root);
      resize.observe(csv);
      resize.observe(popup);
      const contains = (target: EventTarget | null) => target instanceof Node && (csv.contains(target) || popup.contains(target));
      const dismissOutside = (event: Event) => {if (!contains(event.target)) close();};
      root.ownerDocument.addEventListener("pointerdown", dismissOutside, {capture: true, signal});
      root.ownerDocument.addEventListener("focusin", dismissOutside, {signal});
      root.ownerDocument.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        close(true);
      }, {capture: true, signal});
      cancel.focus({preventScroll: true});
    };
    const download = () => {
      if (!opened) return;
      close(true);
      this.exportCsv();
    };
    const cancelDownload = () => close(true);
    csv.addEventListener("click", toggle);
    cancel.addEventListener("click", cancelDownload);
    confirm.addEventListener("click", download);
    this.cleanup.push(() => {
      close();
      csv.removeEventListener("click", toggle);
      cancel.removeEventListener("click", cancelDownload);
      confirm.removeEventListener("click", download);
    });
    const localize = () => {
      label.textContent = this.grid.getMessage("exportCsv");
      question.textContent = this.grid.getMessage("exportCsvConfirm");
      confirm.textContent = this.grid.getMessage("exportCsvOk");
      cancel.textContent = this.grid.getMessage("exportCsvCancel");
      place();
    };
    this.cleanup.push(this.grid.onMessagesChanged(localize));
    localize();
  }

  private exportCsv(): void {
    if (this.destroyed) return;
    try {
      const configured = this.options.csvFilename;
      const filename = typeof configured === "function" ? configured() : configured ?? "";
      if (this.destroyed) return;
      if (typeof filename !== "string") throw new TypeError("csvFilename must return a string.");
      downloadCsv(this.grid.exportCsv(), filename.trim() || "hgridx.csv");
    } catch {
      if (!this.destroyed) this.grid.showToastMessage(this.grid.getMessage("exportCsvFailed"));
      return;
    }
    if (!this.destroyed) this.grid.showToastMessage(this.grid.getMessage("exportCsvStarted"));
  }

  setFilterOpen(open: boolean): void {
    if (this.destroyed) return;
    if (typeof open !== "boolean") throw new TypeError("Filter state must be boolean.");
    if (open) this.grid.openHeaderOption(); else this.grid.closeHeaderOption();
    this.syncFilter();
    this.schedule();
  }

  redraw(): void {if (!this.destroyed) {this.grid.redrawAll(); this.schedule();}}

  private syncFilter(): void {
    if (!this.filter || !this.filterLabel) return;
    const open = this.grid.isHeaderOptionOpen();
    this.filter.setAttribute("aria-expanded", String(open));
    this.filterLabel.textContent = this.grid.getMessage(open ? "hideFilter" : "openFilter");
    this.filter.dataset.opened = String(open);
  }

  private schedule(): void {
    if (this.destroyed || !this.root || this.frame !== null) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      if (this.destroyed) return;
      this.updateLabels();
    });
  }

  private updateLabels(): void {
    this.syncFilter();
    if (this.summary) {
      const {entries, selectionCount} = summaryEntries(this.grid, this.store, this.summaries, this.total, this.digits);
      if (this.destroyed || !this.summary) return;
      const selection = element("span", "hgx-widget__selection-summary");
      let total: HTMLElement | undefined;
      entries.forEach(({value}, index) => {
        const kind = this.summaries[index];
        const item = element("span", "hgx-widget__summary-item");
        item.append(element("span", "hgx-widget__summary-label", this.grid.getMessage(kind)), " ",
          element("strong", "hgx-widget__summary-value", value));
        if (kind === "total") {
          item.classList.add("hgx-widget__summary-total");
          total = item;
        } else {
          if (selection.childElementCount) selection.append(" ");
          selection.append(item);
        }
      });
      this.summary.replaceChildren();
      if (total) this.summary.append(total);
      if (selectionCount && selection.childElementCount) {
        if (total) this.summary.append(" ");
        this.summary.append(selection);
      }
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    for (const stop of this.cleanup.splice(0)) stop();
    try {this.grid.destroy();} finally {
      for (const [slot, parent] of this.slotParents) if (slot.parentNode === parent) slot.remove();
      this.slotParents.clear();
      this.root?.remove(); this.root = this.filter = this.filterLabel = this.summary = null;
    }
  }
}
