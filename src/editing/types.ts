import type {HGridXStore, HGridXStoreReader} from "../HGridXStore.js";

/** DOM and hooks for reading, validating, and cleaning up an editor in the edit overlay. */
export interface HGridXCellEditor {
  /** Element the Grid attaches to the edit overlay. */
  element: HTMLElement;
  /** Returns the edited value read on commit. */
  getValue(): unknown;
  /** Moves focus when editing starts. */
  focus?(): void;
  /** Return true to accept, or false, an error message, or a message key to reject the commit. */
  validate?(): boolean | string;
  /** Treats elements such as popups outside the overlay as part of the same editor. */
  containsTarget?(target: Node): boolean;
  /** Cleans up editor-owned listeners and external DOM when the edit session ends. */
  destroy?(): void;
}
/** Passes display coordinates, value, options, and session controls to the editor factory. */
export interface HGridXEditorParams<T extends object = Record<string, unknown>> {
  /** Zero-based display row index. */
  row: number;
  /** Zero-based display column index. */
  col: number;
  /** Store field where the edited value is saved. */
  bind: string;
  /** Type name of the selected editor. */
  type: string;
  /** Read-only edit options excluding type and editor. */
  options: Readonly<Record<string, unknown>>;
  /** Value when editing starts. */
  value: unknown;
  /** Current Store row being edited. */
  rowData: Readonly<T>;
  /** Store being edited. Use commit to save the session. */
  store: HGridXStore<T>;
  /** Initial input explicitly supplied to startEdit. */
  initialInput?: string;
  /** Text alignment of the cell being edited. */
  align: "left" | "center" | "right";
  /** Validates and saves the current session. Returns true on successful completion. */
  commit(): boolean;
  /** Closes the current session without saving. */
  cancel(): void;
  /** Displays a catalog message by key or uses the supplied text. */
  showMessage(keyOrText: string): void;
}
/** Creates an editor for the session, or returns null to prevent it from starting. */
export type HGridXEditorFactory<T extends object = Record<string, unknown>> = (params: HGridXEditorParams<T>) => HGridXCellEditor | null;
/** Editor name or an object with a type, validation settings, and an inline factory. */
export type HGridXEditConfig<T extends object = Record<string, unknown>> = string | {
  type: string; editor?: HGridXEditorFactory<T>;
  maxLength?: number; pattern?: RegExp; min?: number; max?: number; dateFormat?: string;
  [option: string]: unknown;
};
/** Fixed editor configuration or a function per display cell. A null return disables editing. */
export type HGridXEditType<T extends object = Record<string, unknown>> = HGridXEditConfig<T> |
  ((params: {store: HGridXStoreReader<T>; row: number; col: number; bind: string}) => HGridXEditConfig<T> | null);
export interface ResolvedEditType<T extends object> {
  type: string; editor?: HGridXEditorFactory<T>; options: Readonly<Record<string, unknown>>;
}
