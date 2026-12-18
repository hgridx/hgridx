/** Data types used for column sorting, ordering filter values, and changing values. */
export type HGridXStoreDataType = "number" | "string" | "boolean";
/** Data types keyed by Store bind name. */
export type HGridXStoreDataTypeMap = Record<string, HGridXStoreDataType>;
const sameValueZero = (left: unknown, right: unknown): boolean =>
  left === right || (Number.isNaN(left) && Number.isNaN(right));
const ownValue = (row: object | null | undefined, bind: string): unknown =>
  row && Object.hasOwn(row, bind) ? (row as Record<string, unknown>)[bind] : undefined;
const booleanValue = (value: unknown): boolean | null => {
  if (value == null) return null;
  if (typeof value === "string" && ["false", "0", ""].includes(value.trim().toLowerCase())) return false;
  return !!value;
};
type SortValue = string | number | null;
const collator = new Intl.Collator();
const normalizeSortValue = (raw: unknown, type: HGridXStoreDataType | undefined): SortValue => {
  if (raw == null || Number.isNaN(raw)) return null;
  if (type === "boolean") return Number(booleanValue(raw));
  if (type === "number") {
    if (typeof raw === "string" && raw.trim() === "") return null;
    const number = Number(raw);
    return Number.isNaN(number) ? null : number;
  }
  return type === "string" || typeof raw !== "number" ? String(raw) : raw;
};
const compareSortValues = (left: SortValue, right: SortValue): number => {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return typeof left === "number"
    ? typeof right === "number" ? left - right : -1
    : typeof right === "number" ? 1 : collator.compare(left, right);
};

export function sortFilterValues(values: Iterable<unknown>, type?: HGridXStoreDataType): unknown[] {
  return Array.from(values, value => ({value, sortValue: normalizeSortValue(value, type)}))
    .sort((left, right) => compareSortValues(left.sortValue, right.sortValue))
    .map(entry => entry.value);
}

/** Reads rows and field values by index. Index order depends on the Store view. */
export interface HGridXStoreReader<T extends object = Record<string, unknown>> {
  /** Returns the number of rows in the view. */
  getRowCount(): number;
  /** Returns the current row reference, or null for an invalid index. Do not mutate the row directly. */
  getRowData(rowIndex: number): T | null;
  /** Reads a value. Returns null for an invalid index or unregistered field, and undefined for a missing property. */
  getValue(rowIndex: number, bind: string): unknown;
  /** Returns the row status in this view, or O for an invalid index. */
  getRowType(rowIndex: number): HGridXStoreRowType;
  /** Returns the original value before tracked edits. Newly inserted rows return undefined. */
  getOriginalValue(rowIndex: number, bind: string): unknown;
}

function createStoreReader<T extends object>(
  keys: () => readonly (number | T)[],
  read: (key: number | T) => T | null,
  hasBind: (bind: string) => boolean,
  readOriginal: (key: number) => T,
  isUpdated: (key: number) => boolean
): HGridXStoreReader<T> {
  const keyAt = (rowIndex: number): number | T | undefined =>
    Number.isInteger(rowIndex) && rowIndex >= 0 ? keys()[rowIndex] : undefined;
  const getRowData = (rowIndex: number): T | null => {
    const key = keyAt(rowIndex);
    return key === undefined ? null : read(key);
  };
  const reader: HGridXStoreReader<T> = {
    getRowCount: () => keys().length,
    getRowData,
    getValue(rowIndex, bind) {
      if (!hasBind(bind)) return null;
      const row = getRowData(rowIndex);
      return row ? ownValue(row, bind) : null;
    },
    getRowType(rowIndex) {
      const key = keyAt(rowIndex);
      return key === undefined ? "O" : typeof key !== "number" ? "C" : isUpdated(key) ? "U" : "O";
    },
    getOriginalValue(rowIndex, bind) {
      const key = keyAt(rowIndex);
      if (key === undefined || !hasBind(bind)) return null;
      return typeof key === "number" ? ownValue(readOriginal(key), bind) : undefined;
    }
  };
  return Object.freeze(reader);
}
/** Row status: original (O), created (C), updated (U), or deleted (D). */
export type HGridXStoreRowType = "O" | "C" | "U" | "D";
/** Sort descriptor supplied to setSort(). */
export interface HGridXStoreSortInput {
  /** Field to sort by. */
  bind: string;
  /** Sort direction. The default is ascending. */
  direction?: "asc" | "desc" | "ASC" | "DESC";
}

/** A Store sort descriptor with a field name and an asc or desc direction. */
export interface HGridXStoreSortInfo {
  /** Store field to sort by. */
  readonly bind: string;
  /** Ascending (asc) or descending (desc) order. */
  readonly direction: "asc" | "desc";
}
/** Created, updated, and deleted rows. Each row is a shallow copy. */
export interface HGridXStoreUpdatedData<T extends object> {
  /** New rows still present in the Store. */
  addedData: T[];
  /** Current values of existing rows with fields that differ from their original values. */
  updatedData: T[];
  /** Original values of deleted existing rows. */
  deletedData: T[];
}

/** Display row index, field name, old value, and new value for a value change. */
export interface HGridXStoreValueChangeEvent {
  /** Zero-based display row index of the value being changed. */
  row: number;
  /** Store field being changed. */
  bind: string;
  /** Value before the change. */
  oldValue: unknown;
  /** Proposed or committed value. */
  newValue: unknown;
}
/** Named public Store callbacks. */
export interface HGridXStoreEventMap {
  /** Fires when loadData replaces the row set. */
  load: void;
  /** Fires after a value change is saved. */
  valueChange: HGridXStoreValueChangeEvent;
  /** Fires when the display row count changes. */
  rowCountChange: void;
  /** Fires before a value is saved. Return false to reject the change. */
  beforeValueChange: HGridXStoreValueChangeEvent;
  /** Safety veto, including while ordinary notifications are suspended. */
  beforeAppend: void;
}
/** Receives the Store and the payload for the event. Return false from beforeValueChange or beforeAppend to reject the change. */
export type HGridXStoreEventListener<K extends keyof HGridXStoreEventMap, T extends object = Record<string, unknown>> =
  (store: HGridXStore<T>, event: HGridXStoreEventMap[K]) => K extends "beforeValueChange" | "beforeAppend" ? boolean | void : unknown;
/** Change payload for subscribe. rowMapping maps old display rows to new display rows.
 * @internal
 */
export type HGridXStoreChangeEvent =
  | {type: "load"}
  /** @internal */
  | {type: "appendChanged"; addedCount: number; viewRowCount: number; rowMapping: readonly number[]}
  | ({type: "valueChange"} & HGridXStoreValueChangeEvent)
  | {type: "viewChanged"; row: number}
  /** @internal */
  | {type: "batchChanged"; row: number; loaded?: true; rowMapping?: readonly number[]};

/** Manages in-memory rows and their sorted and filtered view. Notifies listeners synchronously of value and row changes. */
export class HGridXStore<T extends object = Record<string, unknown>> implements HGridXStoreReader<T> {
  private rows: T[];
  private rowCount: number;
  private binds: Set<string>;
  private readonly columnDataType: Map<string, HGridXStoreDataType>;
  private rowPosition = -1;
  private readonly updates = new Map<number, T>();
  private readonly dirtyFields = new Map<number, Set<string>>();
  private rowKeys: Array<number | T>;
  private filterPredicate: ((row: T, rowIndex: number, view: HGridXStoreReader<T>) => unknown) | null = null;
  private disabledKeys: Array<number | T> | null = null;
  private pendingAppend = false;
  private filteredKeys: Array<number | T> | null = null;
  private sortedKeys: Array<number | T> | null = null;
  private sortDescriptors: HGridXStoreSortInfo[] = [];
  private readonly created = new Set<T>();
  private readonly deleted = new Set<number>();
  private orderedCreated: T[] | null = null;
  private orderedUpdates: number[] | null = null;
  private orderedDeleted: number[] | null = null;

  private rowReferenceVersion = 0;
  private appendEpoch = 0;
  private structureVersion = 0;
  private enableEvent = true;
  private disposed = false;
  private validatingColumnChange = false;
  private pendingChanges = 0;
  private pendingLoad = false;
  private disabledRowCountStart: number | null = null;
  private readonly eventHandlers = new Map<keyof HGridXStoreEventMap, Array<{
    listener: (store: HGridXStore<T>, event: HGridXStoreValueChangeEvent | void) => unknown;
  }>>();
  private readonly subscribers = new Set<{listener: (store: HGridXStore<T>, event: HGridXStoreChangeEvent) => void}>();
  private readonly appendNotifications: Array<{before: readonly (number | T)[]; pending: Set<unknown>}> = [];

  /**
   * Creates a Store from in-memory rows and optional bind types. Omit the rows to create an empty Store.
   * @example const store = new HGridXStore([{score: 10}], {score: "number"});
   */
  constructor(rows: T[] = [], columnDataType: HGridXStoreDataTypeMap = {}) {
    this.columnDataType = new Map(Object.entries(columnDataType));
    this.rows = rows;
    this.rowCount = rows.length;
    this.rowKeys = this.initialKeys(rows.length);
    this.binds = new Set([
      ...Object.keys(columnDataType),
      ...Object.keys(rows[0] ?? {})
    ]);
  }

  /** Replaces the source rows and clears previous changes, sorting, filters, and the current row position. */
  loadData(rows: T[]): void {
    if (this.disposed) return;
    const previousCount = this.getRowCount();
    this.structureVersion++;
    this.rows = rows;
    this.rowCount = rows.length;
    this.rowKeys = this.initialKeys(rows.length);
    this.binds = new Set([
      ...this.columnDataType.keys(),
      ...Object.keys(rows[0] ?? {})
    ]);
    this.rowPosition = -1;
    this.sortedKeys = null;
    this.filteredKeys = null;
    this.filterPredicate = null;
    this.sortDescriptors = [];
    this.updates.clear();
    this.dirtyFields.clear();
    this.rowReferenceVersion++;
    this.created.clear();
    this.orderedCreated = null;
    this.orderedUpdates = null;
    this.deleted.clear();
    this.orderedDeleted = null;
    this.notify({type: "load"});
    this.emitEvent("load");
    this.notifyCount(previousCount);
  }

  /** Adds queried original rows atomically. Veto/reentry throws; post-notification errors do not undo committed rows. */
  appendData(rows: readonly T[]): void {
    if (this.disposed) return;
    if (!Array.isArray(rows)) throw new TypeError("appendData requires an array.");
    if (!rows.length) return;
    const version = this.structureVersion, references = this.rowReferenceVersion, epoch = this.appendEpoch;
    if (this.emitEvent("beforeAppend") === false) throw new Error("Append deferred: finish editing before retrying.");
    const additions = [...rows], binds = new Set(this.binds);
    for (const row of additions) {
      if (!row || typeof row !== "object" || Array.isArray(row)) throw new TypeError("Append rows must be JSON objects.");
      for (const bind of Object.keys(row)) binds.add(bind);
    }
    const valid = () => !this.disposed && version === this.structureVersion && references === this.rowReferenceVersion && epoch === this.appendEpoch;
    if (!valid()) throw new Error("Append interrupted by a reentrant mutation.");
    const previousKeys = this.displayKeys(), previousCount = previousKeys.length;
    const nextRows = this.rows.slice(0, this.rowCount).concat(additions);
    const nextKeys = this.rowKeys.concat(additions.map((_row, index) => this.rowCount + index));
    const read = (key: number | T): T => typeof key === "number" ? this.updates.get(key) ?? nextRows[key] : key;
    let filtered: Array<number | T> | null = null;
    if (this.filterPredicate) {
      const predicate = this.filterPredicate, accepted: Array<number | T> = [];
      const view = createStoreReader(() => nextKeys, read, bind => binds.has(bind), key => nextRows[key], key => this.updates.has(key));
      for (let index = 0; index < nextKeys.length; index++) {
        if (predicate(read(nextKeys[index]), index, view)) accepted.push(nextKeys[index]);
        if (!valid()) throw new Error("Append interrupted by a reentrant mutation.");
      }
      if (accepted.length !== nextKeys.length) filtered = accepted;
    }
    const sorted = this.calculateSort(this.sortDescriptors, filtered, nextKeys, read);
    if (!valid() || sorted === undefined) throw new Error("Append interrupted by a reentrant mutation.");
    const display = sorted ?? filtered ?? nextKeys;
    const mapping = this.mapRows(previousKeys, display);
    const position = this.rowPosition;
    this.rows = nextRows; this.rowCount = nextRows.length; this.rowKeys = nextKeys;
    this.filteredKeys = filtered; this.sortedKeys = sorted; this.binds = binds;
    this.structureVersion++; this.rowReferenceVersion++;
    this.rowPosition = mapping[position] ?? -1;
    this.notify({type: "appendChanged", addedCount: additions.length, viewRowCount: display.length, rowMapping: mapping}, previousKeys);
    this.notifyCount(previousCount);
  }

  private mapRows(before: readonly (number | T)[], after: readonly (number | T)[]): readonly number[] {
    const positions = new Map(after.map((key, index) => [key, index]));
    return Object.freeze(before.map(key => positions.get(key) ?? -1));
  }

  private protectDisabledKeys(): void {
    if (this.disabledKeys && (this.disabledKeys === this.rowKeys || this.disabledKeys === this.filteredKeys || this.disabledKeys === this.sortedKeys)) {
      this.disabledKeys = this.disabledKeys.slice();
    }
  }

  /** Registers or updates the data types for the supplied binds. */
  setDataTypeColumns(columnDataType: HGridXStoreDataTypeMap): void {
    if (this.disposed) return;
    this.appendEpoch++;
    for (const bind of Object.keys(columnDataType)) {
      this.columnDataType.set(bind, columnDataType[bind]);
      this.binds.add(bind);
    }
  }

  /** Registers untyped column names without changing rows or emitting changes. */
  registerBinds(binds: readonly string[]): void {
    if (this.disposed) return;
    if (binds.some(bind => !this.binds.has(bind))) this.appendEpoch++;
    for (const bind of binds) this.binds.add(bind);
  }

  /** Records a display index as the current row. Use -1 to indicate that there is no current row. */
  setRowPosition(rowIndex: number): void {
    if (this.disposed) return;
    this.rowPosition = rowIndex;
  }

  /** Returns the stored current display row position. The initial position is -1. */
  getRowPosition(): number {
    return this.rowPosition;
  }

  /** Iterates rows in display order, using the display row count at the start of the call. */
  [Symbol.iterator](): IterableIterator<T | null> {
    let index = 0;
    const count = this.getRowCount();
    const store = this;
    return {
      next(): IteratorResult<T | null> {
        if (index >= count) return {done: true, value: undefined};
        return {done: false, value: store.getRowData(index++)};
      },
      [Symbol.iterator]() {
        return this;
      }
    };
  }

  /** Returns the row count in the current sorted and filtered view. */
  getRowCount(): number {
    return this.displayKeys().length;
  }

  /** Returns the current row count before filtering, including unsaved additions and deletions. */
  getTotalRowCount(): number {
    return this.rowKeys.length;
  }

  /** Returns the registered data type for a bind, or undefined if it is unregistered. */
  getColumnDataType(bind: string): HGridXStoreDataType | undefined {
    return this.columnDataType.get(bind);
  }

  /** Returns a new array of live row references; true uses the base order. */
  getData(ignoreFilter = false): T[] {
    return (ignoreFilter ? this.rowKeys : this.displayKeys()).map(key => this.rowForKey(key)!);
  }

  /** Reads current rows in source order, ignoring sorting and filtering. Use the view synchronously without retaining it. */
  getSourceView(): HGridXStoreReader<T> {
    return this.readerFor(() => this.rowKeys);
  }

  /**
   * Creates a read-only reader over the current display order.
   * @internal
   */
  createDisplayReader(): HGridXStoreReader<T> {
    return this.readerFor(() => this.displayKeys());
  }

  private readerFor(keys: () => readonly (number | T)[]): HGridXStoreReader<T> {
    return createStoreReader(keys, key => this.rowForKey(key), bind => this.binds.has(bind),
      key => this.rows[key], key => this.updates.has(key));
  }

  /** Source indexes identify rows only within the current loadData generation. */
  getSourceIndex(rowIndex: number): number {
    if (!this.isValidIndex(rowIndex)) return -1;
    const key = this.displayKeys()[rowIndex];
    return typeof key === "number" ? key : -1;
  }

  /** Returns the bind names of tracked changes on a display row. */
  getChangedColumns(rowIndex: number): string[] {
    const key = this.getSourceIndex(rowIndex);
    return [...(this.dirtyFields.get(key) ?? [])];
  }

  /** Matches payload order provided no store mutation occurs between queries. */
  getChangedIndexes(): {updated: number[]; deleted: number[]} {
    this.orderChangedIndexes();
    return {updated: [...this.orderedUpdates!], deleted: [...this.orderedDeleted!]};
  }

  /** Returns a live row reference in display order, or null. Use setValue for tracked changes; direct mutation bypasses validation/CUD/notifications. */
  getRowData(rowIndex: number): T | null {
    if (!this.isValidIndex(rowIndex)) return null;
    const key = this.displayKeys()[rowIndex];
    return this.rowForKey(key);
  }

  /** Reads a bind at a display row index. Invalid coordinates return null; an absent own property may be undefined. */
  getValue(rowIndex: number, bind: string): unknown {
    if (!this.isValidIndex(rowIndex) || !this.binds.has(bind)) return null;
    const row = this.getRowData(rowIndex);
    return row ? ownValue(row, bind) : null;
  }

  /** Reads the source value at a display row index, before tracked edits. New rows have no source value. */
  getOriginalValue(rowIndex: number, bind: string): unknown {
    if (!this.isValidIndex(rowIndex) || !this.binds.has(bind)) return null;
    const key = this.displayKeys()[rowIndex];
    return typeof key === "number" ? ownValue(this.rows[key], bind) : undefined;
  }

  /** Synchronous conversion/validation/write. true: changed; false: unchanged, rejected or interrupted; null: invalid row/bind. Grid DOM updates later. */
  setValue(rowIndex: number, bind: string, newValue: unknown): boolean | null {
    if (!this.isValidIndex(rowIndex) || !this.binds.has(bind)) return null;
    const row = this.getRowData(rowIndex);
    const key = this.displayKeys()[rowIndex];
    const original = typeof key === "number" ? this.rows[key] : key;
    if (!row || !original) return null;
    const version = this.structureVersion;
    const oldValue = ownValue(row, bind);
    if (version !== this.structureVersion) return false;
    const type = this.columnDataType.get(bind);
    if (type === "number") {
      if (newValue == null || (typeof newValue === "string" && newValue.trim() === "")) {
        newValue = null;
      } else {
        if (typeof newValue !== "string" && typeof newValue !== "number") return false;
        const converted = Number(newValue);
        if (!Number.isFinite(converted)) return false;
        newValue = converted;
      }
    } else if (type === "boolean") {
      newValue = booleanValue(newValue);
    } else if (type === "string" && newValue != null) {
      newValue = String(newValue);
    }
    if (version !== this.structureVersion) return false;
    if (sameValueZero(newValue, oldValue)) return false;
    let event: HGridXStoreValueChangeEvent = {row: rowIndex, bind: bind, oldValue, newValue};
    if (this.enableEvent && !this.validatingColumnChange && this.eventHandlers.get("beforeValueChange")?.length) {
      const countBeforeValidation = this.getRowCount();
      this.validatingColumnChange = true;
      let allowed: boolean | void = undefined;
      let failed = false;
      let failure: unknown;
      try {
        allowed = this.emitEvent("beforeValueChange", event);
      } catch (error) {
        failed = true;
        failure = error;
      } finally {
        this.validatingColumnChange = false;
      }
      // Validation started while enabled, before any batch opened inside it.
      if (!this.enableEvent) this.disabledRowCountStart = countBeforeValidation;
      try {
        this.notifyCount(countBeforeValidation);
      } catch (error) {
        if (!failed) throw error;
      }
      if (failed) throw failure;
      if (allowed === false) return false;
    }
    if (version !== this.structureVersion) return false;
    const currentValue = ownValue(this.rowForKey(key), bind);
    if (version !== this.structureVersion) return false;
    if (sameValueZero(newValue, currentValue)) return false;
    event = {row: rowIndex, bind: bind, oldValue: currentValue, newValue};
    const referenceVersion = this.rowReferenceVersion;
    let updated = typeof key === "number" ? this.updates.get(key) ?? {...original} : key;
    if (version !== this.structureVersion) return false;
    const originalValue = typeof key === "number" && Object.hasOwn(original, bind)
      ? (original as Record<string, unknown>)[bind] : undefined;
    if (version !== this.structureVersion) return false;
    // Copy getters may have published a newer overlay for this row.
    if (typeof key === "number") updated = this.updates.get(key) ?? updated;
    if (referenceVersion !== this.rowReferenceVersion) {
      const latestValue = ownValue(this.rowForKey(key), bind);
      if (version !== this.structureVersion) return false;
      if (sameValueZero(newValue, latestValue)) return false;
      event = {...event, oldValue: latestValue};
    }
    Object.defineProperty(updated, bind, {
      value: newValue, enumerable: true, writable: true, configurable: true
    });
    if (typeof key !== "number") {
      this.valueChange(event);
      return true;
    }
    const dirty = this.dirtyFields.get(key) ?? new Set<string>();
    if (sameValueZero(originalValue, newValue)) dirty.delete(bind);
    else dirty.add(bind);
    if (dirty.size === 0) {
      this.dirtyFields.delete(key);
      if (this.updates.delete(key)) this.orderedUpdates = null;
    } else {
      this.dirtyFields.set(key, dirty);
      if (!this.updates.has(key)) this.orderedUpdates = null;
      this.updates.set(key, updated);
    }
    this.rowReferenceVersion++;
    this.valueChange(event);
    return true;
  }

  /** Returns the original, created, or updated status of a display row. Returns O for an invalid position. */
  getRowType(rowIndex: number): HGridXStoreRowType {
    if (!this.isValidIndex(rowIndex)) return "O";
    const key = this.displayKeys()[rowIndex];
    return typeof key !== "number" ? "C" : this.updates.has(key) ? "U" : "O";
  }

  /** Returns whether there are any tracked additions, updates, or deletions. */
  hasChanges(): boolean {
    return this.updates.size > 0 || this.created.size > 0 || this.deleted.size > 0;
  }

  /** Returns shallow copies of created, updated, and deleted rows. The Store retains the tracked changes. */
  getUpdatedDataObject(): HGridXStoreUpdatedData<T> {
    this.orderedCreated ??= this.created.size === 0
      ? []
      : this.rowKeys.filter((key): key is T => typeof key !== "number");
    this.orderChangedIndexes();
    return {
      addedData: this.orderedCreated.map(row => ({...row})),
      updatedData: this.orderedUpdates!.map(key => ({...this.updates.get(key)!})),
      deletedData: this.orderedDeleted!.map(key => ({...this.rows[key]}))
    };
  }

  private orderChangedIndexes(): void {
    this.orderedUpdates ??= [...this.updates.keys()].sort((left, right) => left - right);
    this.orderedDeleted ??= [...this.deleted].sort((left, right) => left - right);
  }

  /** Inserts an empty new row at the requested display position. Returns that position, or -1 on failure. Active sorting and filtering are not reapplied automatically. */
  insertRow(rowIndex: number): number {
    if (this.disposed) return -1;
    if (!Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex > this.getRowCount()) return -1;
    const previousCount = this.getRowCount();
    const row = {} as T;
    this.structureVersion++;
    const target = this.displayKeys()[rowIndex];
    const baseIndex = rowIndex === this.getRowCount() ? this.rowKeys.length : this.rowKeys.indexOf(target);
    this.created.add(row);
    this.orderedCreated = null;
    this.protectDisabledKeys();
    this.rowKeys.splice(baseIndex, 0, row);
    this.notify({type: "viewChanged", row: rowIndex});
    this.notifyCount(previousCount);
    return rowIndex;
  }

  /** Adds an empty new row at the end of source order. Returns the previous display row count, or -1 on failure. */
  addRow(): number {
    return this.insertRow(this.getRowCount());
  }

  /** Deletes the row at the display index. Returns true if a row was deleted. */
  deleteRow(rowIndex: number): boolean {
    const previousCount = this.getRowCount();
    if (!this.isValidIndex(rowIndex)) return false;
    this.structureVersion++;
    const display = this.displayKeys();
    const key = display[rowIndex];
    if (typeof key === "number") {
      this.dirtyFields.delete(key);
      if (this.updates.delete(key)) this.orderedUpdates = null;
      this.deleted.add(key);
      this.orderedDeleted = null;
    } else {
      this.created.delete(key);
      this.orderedCreated = null;
    }
    this.rowReferenceVersion++;
    this.protectDisabledKeys();
    this.rowKeys.splice(display === this.rowKeys ? rowIndex : this.rowKeys.indexOf(key), 1);
    for (const view of [this.filteredKeys, this.sortedKeys]) {
      if (view) {
        const index = view === display ? rowIndex : view.indexOf(key);
        if (index >= 0) view.splice(index, 1);
      }
    }
    if (rowIndex <= this.rowPosition) this.rowPosition--;
    this.notify({type: "viewChanged", row: rowIndex});
    this.notifyCount(previousCount);
    return true;
  }

  /** Deletes indexes from the view at call entry, ignoring duplicates and invalid indexes. */
  deleteRows(indices: number[]): number {
    const previousCount = this.getRowCount();
    const display = this.displayKeys();
    const keys = new Set<number | T>();
    let beforePosition = 0;
    for (const index of indices) {
      if (!this.isValidIndex(index)) continue;
      const key = display[index];
      if (keys.has(key)) continue;
      keys.add(key);
      if (index <= this.rowPosition) beforePosition++;
    }
    if (keys.size === 0) return 0;
    this.structureVersion++;
    for (const key of keys) {
      if (typeof key === "number") {
        this.dirtyFields.delete(key);
        if (this.updates.delete(key)) this.orderedUpdates = null;
        this.deleted.add(key);
        this.orderedDeleted = null;
      } else {
        this.created.delete(key);
        this.orderedCreated = null;
      }
    }
    this.rowReferenceVersion++;
    this.rowKeys = this.rowKeys.filter(key => !keys.has(key));
    if (this.filteredKeys) this.filteredKeys = this.filteredKeys.filter(key => !keys.has(key));
    if (this.sortedKeys) this.sortedKeys = this.sortedKeys.filter(key => !keys.has(key));
    this.rowPosition -= beforePosition;
    this.notify({type: "viewChanged", row: -1});
    this.notifyCount(previousCount);
    return keys.size;
  }

  /** Deletes all current rows in the Store. */
  deleteAll(): void {
    if (this.rowKeys.length === 0) return;
    const previousCount = this.getRowCount();
    this.structureVersion++;
    for (const key of this.rowKeys) if (typeof key === "number") this.deleted.add(key);
    this.orderedDeleted = null;
    this.updates.clear();
    this.dirtyFields.clear();
    this.created.clear();
    this.orderedCreated = null;
    this.orderedUpdates = null;
    this.rowReferenceVersion++;
    this.rowKeys = [];
    if (this.sortedKeys !== null) this.sortedKeys = [];
    if (this.filteredKeys !== null) this.filteredKeys = [];
    this.rowPosition = -1;
    this.notify({type: "viewChanged", row: -1});
    this.notifyCount(previousCount);
  }

  /** Discards tracked changes and restores the current loaded generation; not a network reload. */
  reset(): void {
    if (this.disposed) return;
    const previousCount = this.getRowCount();
    this.structureVersion++;
    this.dirtyFields.clear();
    this.rowKeys = this.initialKeys(this.rowCount);
    this.created.clear();
    this.orderedCreated = null;
    this.orderedUpdates = null;
    this.updates.clear();
    this.rowReferenceVersion++;
    this.deleted.clear();
    this.orderedDeleted = null;
    this.sortedKeys = null;
    this.filteredKeys = null;
    this.filterPredicate = null;
    this.sortDescriptors = [];
    this.rowPosition = -1;
    this.notify({type: "viewChanged", row: -1});
    this.notifyCount(previousCount);
  }

  /** Sorts by field. Directions are case-insensitive and default to ascending. Invalid entries are ignored. Empty input clears sorting. */
  setSort(sort: readonly HGridXStoreSortInput[]): void {
    if (this.disposed) return;
    const previousCount = this.getRowCount();
    if (sort.length === 0) {
      this.resetSort();
      return;
    }
    this.structureVersion++;
    const nextDescriptors: HGridXStoreSortInfo[] = [];
    for (const entry of sort) {
      if (!entry || typeof entry !== "object") continue;
      const {bind, direction: input = "asc"} = entry;
      const direction = typeof input === "string" ? input.toLowerCase() : undefined;
      if (this.binds.has(bind) && (direction === "asc" || direction === "desc")) {
        nextDescriptors.push({bind, direction});
      }
    }
    if (!this.rebuildSort(nextDescriptors)) return;
    this.sortDescriptors = nextDescriptors;
    this.rowPosition = -1;
    this.notify({type: "viewChanged", row: -1});
    this.notifyCount(previousCount);
  }

  private rebuildSort(sortInfo: readonly HGridXStoreSortInfo[] = this.sortDescriptors, filteredKeys = this.filteredKeys): boolean {
    const sorted = this.calculateSort(sortInfo, filteredKeys);
    if (sorted === undefined) return false;
    this.sortedKeys = sorted;
    return true;
  }

  private calculateSort(sortInfo: readonly HGridXStoreSortInfo[], filteredKeys: Array<number | T> | null,
    baseKeys = this.rowKeys, readRow = (key: number | T) => this.rowForKey(key)): Array<number | T> | null | undefined {
    const version = this.structureVersion;
    if (sortInfo.length === 0) {
      return null;
    }
    const descriptors = sortInfo.map(descriptor => ({
      ...descriptor, type: this.columnDataType.get(descriptor.bind)
    }));
    // Snapshot keys and references just as the former per-row entries did. Sorting
    // positions keeps row objects/arrays out of the allocation-heavy sort path.
    const keys = (filteredKeys ?? baseKeys).slice();
    const rows = keys.map(key => readRow(key));
    const positions = keys.map((_, index) => index);
    const cachedCounts = new Uint32Array(keys.length);
    const values: Array<SortValue[] | undefined> = new Array(descriptors.length);
    let referenceVersion = this.rowReferenceVersion;
    // Fields are visited in order; each position caches a contiguous prefix.
    const read = (position: number, index: number): SortValue => {
      if (version !== this.structureVersion || this.disposed) return null;
      const column = values[index] ??= new Array<SortValue>(keys.length);
      if (cachedCounts[position] <= index) {
        // A getter may replace an overlay through a reentrant store mutation.
        if (referenceVersion !== this.rowReferenceVersion) {
          for (let i = 0; i < keys.length; i++) rows[i] = readRow(keys[i]);
          referenceVersion = this.rowReferenceVersion;
        }
        const raw = ownValue(rows[position], descriptors[index].bind);
        if (version !== this.structureVersion || this.disposed) return null;
        column[position] = normalizeSortValue(raw, descriptors[index].type);
        cachedCounts[position] = index + 1;
      }
      return column[position];
    };
    positions.sort((left, right) => {
      if (version !== this.structureVersion || this.disposed) return 0;
      for (let index = 0; index < descriptors.length; index++) {
        const a = read(left, index);
        const b = read(right, index);
        if (a === b) continue;
        // Missing values stay last in both directions; equal missing keys
        // continue to the next descriptor through the equality check above.
        if (a === null) return 1;
        if (b === null) return -1;
        const descriptor = descriptors[index];
        const result = compareSortValues(a, b);
        if (result !== 0) return descriptor.direction === "asc" ? result : -result;
      }
      return 0;
    });
    if (version !== this.structureVersion || this.disposed) return undefined;
    return positions.map(position => keys[position]);
  }

  /** Clears the sort descriptors and restores the source order of the filtered rows. */
  resetSort(): void {
    if (this.disposed) return;
    const previousCount = this.getRowCount();
    this.structureVersion++;
    this.sortedKeys = null;
    this.sortDescriptors = [];
    this.rowPosition = -1;
    this.notify({type: "viewChanged", row: -1});
    this.notifyCount(previousCount);
  }

  /** Returns whether a sorted view is active. */
  isSorted(): boolean {
    return this.sortedKeys !== null;
  }

  /** Returns the current sort descriptors as a read-only array. */
  getSort(): readonly HGridXStoreSortInfo[] {
    return Object.freeze(this.sortDescriptors.map(descriptor => Object.freeze({...descriptor})));
  }

  /** Filters synchronously in source order. Use the third callback argument to read the evaluation view. Returns false if reentry interrupts the operation or the Store is disposed. */
  filterData(callback: (row: T, rowIndex: number, view: HGridXStoreReader<T>) => unknown): boolean {
    if (this.disposed) return false;
    const version = this.structureVersion;
    const previousCount = this.getRowCount();
    const view = this.getSourceView();
    const selected: Array<number | T> = [];
    for (let index = 0; index < this.rowKeys.length; index++) {
      const key = this.rowKeys[index];
      const matched = callback(this.rowForKey(key) as T, index, view);
      // A nested structural/view command owns its result and notifications.
      // Never publish keys collected before that command changed the Store.
      if (this.disposed || version !== this.structureVersion) return false;
      if (matched) selected.push(key);
    }
    if (this.disposed) return false;
    const nextFilteredKeys = selected.length === this.rowKeys.length ? null : selected;
    this.structureVersion++;
    const appliedVersion = this.structureVersion;
    if (!this.rebuildSort(this.sortDescriptors, nextFilteredKeys)) return false;
    this.filteredKeys = nextFilteredKeys;
    this.filterPredicate = callback;
    this.rowPosition = -1;
    this.notify({type: "viewChanged", row: -1});
    this.notifyCount(previousCount);
    return !this.disposed && appliedVersion === this.structureVersion;
  }

  /** @internal Checks ownership without exposing the active predicate to the Grid or caller. */
  hasFilterPredicate(owned: WeakSet<(row: T, rowIndex: number, view: HGridXStoreReader<T>) => unknown>): boolean {
    return this.filterPredicate !== null && owned.has(this.filterPredicate);
  }

  /** Clears the filter while preserving the sort descriptors. Returns whether the update completed. */
  resetFilter(): boolean {
    if (this.disposed) return false;
    const previousCount = this.getRowCount();
    this.structureVersion++;
    const appliedVersion = this.structureVersion;
    if (!this.rebuildSort(this.sortDescriptors, null)) return false;
    this.filteredKeys = null;
    this.filterPredicate = null;
    this.rowPosition = -1;
    this.notify({type: "viewChanged", row: -1});
    this.notifyCount(previousCount);
    return !this.disposed && appliedVersion === this.structureVersion;
  }

  /** Returns whether the current filter hides any rows. */
  isFiltered(): boolean {
    return this.filteredKeys !== null;
  }

  /** Returns sorted distinct values for a bind. Pass true as the second argument to use all current rows. */
  getDistinctValues(bind: string, ignoreFilter = false): unknown[] {
    if (!this.binds.has(bind)) return [];
    const keys = ignoreFilter ? this.rowKeys : this.displayKeys();
    const values = new Set<unknown>();
    for (const key of keys) {
      values.add(ownValue(this.rowForKey(key), bind));
    }
    const type = this.columnDataType.get(bind);
    return sortFilterValues(values, type);
  }

  /** Registers in order; returned cleanup removes this registration only. Exceptions propagate. */
  on<K extends keyof HGridXStoreEventMap>(name: K, listener: HGridXStoreEventListener<K, T>): () => void {
    if (this.disposed || typeof listener !== "function") return () => {};
    const entry = {listener: listener as (store: HGridXStore<T>, event: HGridXStoreValueChangeEvent | void) => unknown};
    const entries = this.eventHandlers.get(name) ?? [];
    entries.push(entry);
    this.eventHandlers.set(name, entries);
    return () => {
      const current = this.eventHandlers.get(name);
      if (current) this.eventHandlers.set(name, current.filter(candidate => candidate !== entry));
    };
  }

  /** Removes all registrations of the same listener, matching Grid.off(). */
  off<K extends keyof HGridXStoreEventMap>(name: K, listener: HGridXStoreEventListener<K, T>): void {
    const entries = this.eventHandlers.get(name);
    if (entries) this.eventHandlers.set(name, entries.filter(entry => entry.listener !== listener));
  }

  private emitEvent(name: keyof HGridXStoreEventMap, event?: HGridXStoreValueChangeEvent): boolean | void {
    // beforeValueChange is already inside the validation guard. Nested public callbacks stay suppressed.
    if (this.disposed || (name !== "beforeAppend" && (!this.enableEvent || (this.validatingColumnChange && name !== "beforeValueChange")))) return;
    for (const {listener} of [...(this.eventHandlers.get(name) ?? [])]) {
      if (this.disposed || (name !== "beforeAppend" && !this.enableEvent)) break;
      const result = listener(this, event ? {...event} : undefined);
      if ((name === "beforeValueChange" || name === "beforeAppend") && result === false) return false;
    }
  }

  /** Registers a synchronous Grid-Store observer and returns an unsubscribe function.
   * @internal
   */
  subscribe(listener: (store: HGridXStore<T>, event: HGridXStoreChangeEvent) => void): () => void {
    if (this.disposed) return () => {};
    const subscription = {listener};
    this.subscribers.add(subscription);
    return () => {this.subscribers.delete(subscription);};
  }

  /**
   * Runs synchronous work with notifications suspended, preserving the event state.
   * Promises are returned without waiting; async work and direct event toggles inside
   * the callback are unsupported. After disposal the callback receives an inert store.
   */
  batch<R>(fn: (store: this) => R): R {
    if (!this.enableEvent || this.disposed) return fn(this);
    this.suspendEvents();
    let failed = false;
    try {
      return fn(this);
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      try {
        this.resumeEvents();
      } catch (error) {
        if (!failed) throw error;
      }
    }
  }

  /** Permanently releases data and callbacks. Future mutations and subscriptions are ignored. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.structureVersion++;
    this.rowReferenceVersion++;
    this.disabledKeys = null; this.pendingAppend = false; this.filterPredicate = null;
    this.subscribers.clear();
    this.eventHandlers.clear();
    this.rows = [];
    this.rowCount = 0;
    this.rowKeys = [];
    this.filteredKeys = this.sortedKeys = null;
    this.sortDescriptors = [];
    this.updates.clear();
    this.dirtyFields.clear();
    this.created.clear();
    this.deleted.clear();
    this.orderedCreated = this.orderedUpdates = this.orderedDeleted = null;
    this.columnDataType.clear();
    this.binds.clear();
    this.rowPosition = -1;
    this.enableEvent = false;
    this.pendingChanges = 0;
    this.pendingLoad = false;
    this.disabledRowCountStart = null;
  }

  /** Suspends validation callbacks and notifications until resumeEvents(). Repeated calls do not nest. beforeAppend still runs. */
  suspendEvents(): void {this.setEventSuspensionState(false);}

  /** Resumes callbacks and flushes pending notifications after suspension. */
  resumeEvents(): void {this.setEventSuspensionState(true);}

  private setEventSuspensionState(flag: boolean): void {
    if (this.disposed) return;
    if (flag === this.enableEvent) return;
    this.enableEvent = flag;
    if (!flag) {
      this.disabledKeys = this.displayKeys();
      this.pendingAppend = false;
      this.disabledRowCountStart = this.getRowCount();
      this.pendingChanges = 0;
      this.pendingLoad = false;
      return;
    }
    const previousKeys = this.disabledKeys;
    const rowMapping = this.pendingAppend && !this.pendingLoad && previousKeys ? this.mapRows(previousKeys, this.displayKeys()) : undefined;
    this.disabledKeys = null; this.pendingAppend = false;
    const pending = this.pendingChanges;
    const loaded = this.pendingLoad;
    const before = this.disabledRowCountStart;
    this.pendingChanges = 0;
    this.pendingLoad = false;
    this.disabledRowCountStart = null;
    if (pending > 0) this.notify({
      type: "batchChanged",
      row: this.rowPosition,
      ...(loaded ? {loaded: true as const} : {}),
      ...(rowMapping ? {rowMapping} : {})
    }, rowMapping ? previousKeys ?? undefined : undefined);
    if (before !== null) this.notifyCount(before);
  }

  private valueChange(event: HGridXStoreValueChangeEvent): void {
    this.emitEvent("valueChange", event);
    this.notify({type: "valueChange", ...event});
  }

  private notify(event: HGridXStoreChangeEvent, before?: readonly (number | T)[]): void {
    if (this.disposed) return;
    this.appendEpoch++;
    if (!this.enableEvent) {
      this.pendingChanges++;
      if (event.type === "appendChanged") this.pendingAppend = true;
      if (event.type === "load") this.pendingLoad = true;
      return;
    }
    const observers = [...this.subscribers], epoch = this.appendEpoch;
    if (!before && this.appendNotifications.length === 0) {
      for (const {listener} of observers) {if (this.disposed) break; listener(this, {...event});}
      return;
    }
    const frame = before ? {before, pending: new Set<unknown>(observers)} : undefined;
    if (frame) this.appendNotifications.push(frame);
    // Nested append/view notifications may reach a subscriber before the outer append does.
    // Map from that subscriber's earliest unseen append, then treat delayed outer delivery as identity.
    let cachedEpoch = -1;
    let cachedKeys: readonly (number | T)[] = [], cachedPositions = new Map<number | T, number>();
    try {
      for (const observer of observers) {
        if (this.disposed) break;
        let delivered = {...event};
        if (frame && (event.type === "appendChanged" || event.type === "batchChanged")) {
          const unseen = this.appendNotifications.find(entry => entry.pending.has(observer));
          if (unseen !== frame || epoch !== this.appendEpoch) {
            if (cachedEpoch !== this.appendEpoch) {
              cachedKeys = this.displayKeys(); cachedPositions = new Map(cachedKeys.map((key, index) => [key, index])); cachedEpoch = this.appendEpoch;
            }
            const mapping = Object.freeze((unseen?.before ?? cachedKeys).map(key => cachedPositions.get(key) ?? -1));
            delivered = {...event, rowMapping: mapping, ...(event.type === "appendChanged" ? {viewRowCount: cachedKeys.length} : {})};
          }
        }
        if (event.type !== "valueChange") for (const entry of this.appendNotifications) entry.pending.delete(observer);
        observer.listener(this, delivered);
      }
    } finally {if (frame) this.appendNotifications.pop();}
  }

  private notifyCount(previousCount: number): void {
    if (this.enableEvent && !this.validatingColumnChange && previousCount !== this.getRowCount()) {
      this.emitEvent("rowCountChange");
    }
  }

  private initialKeys(count: number): number[] {
    const keys = new Array<number>(count);
    for (let index = 0; index < count; index++) keys[index] = index;
    return keys;
  }

  private displayKeys(): Array<number | T> {
    return this.sortedKeys ?? this.filteredKeys ?? this.rowKeys;
  }

  private rowForKey(key: number | T): T | null {
    return typeof key === "number" ? this.updates.get(key) ?? this.rows[key] ?? null : key;
  }

  private isValidIndex(rowIndex: number): boolean {
    return Number.isInteger(rowIndex) && rowIndex >= 0 && rowIndex < this.getRowCount();
  }
}
