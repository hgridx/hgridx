import type {HGridX, HGridXColumn} from "../HGridX.js";
import type {HGridXStore} from "../HGridXStore.js";
import type {HGridXWidgetOptions} from "./types.js";
import {WidgetView} from "./WidgetView.js";
import {validateWidgetOptions} from "./widgetOptions.js";

/** Combines toolbar buttons, summaries, and user DOM slots with a Grid backed by an external Store. */
export class HGridXWidget<T extends object = Record<string, unknown>> {
  /** Public API of the inner Grid. Call mount and destroy on the Widget. */
  readonly grid: HGridX<T>;
  private readonly view: WidgetView<T>;
  /**
   * Creates a Widget from column definitions and an external Store.
   * @example const widget = new HGridXWidget([{bind: "name"}], store);
   */
  constructor(columns: readonly HGridXColumn<T>[], store: HGridXStore<T>, options: HGridXWidgetOptions<T> = {}) {
    validateWidgetOptions(options, "basic");
    this.view = new WidgetView<T>(columns, store, options, () => store.getRowCount());
    this.grid = this.view.grid;
  }
  /** Mounts once in a host with a visible height. */
  mount(host: HTMLElement): void {this.view.mount(host);}
  /** Sets whether the header options and filter controls are visible. */
  setFilterOpen(open: boolean): void {this.view.setFilterOpen(open);}
  /** Redraws the Grid and summary using the current data. */
  redraw(): void {this.view.redraw();}
  /** Destroys the Widget and its Grid and detaches user slots. The caller owns the external Store. */
  destroy(): void {this.view.destroy();}
}
