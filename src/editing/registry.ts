import type {HGridXEditorFactory} from "./types.js";

// Global registrations intentionally outlive Grid instances; active sessions keep their factory snapshot.
const editors = new Map<string, HGridXEditorFactory<any>>();
export function validateEditor(name: string, factory: unknown): asserts factory is HGridXEditorFactory<any> {
  if (typeof name !== "string" || !name.trim() || ["checkbox", "custom"].includes(name) || typeof factory !== "function") {
    throw new TypeError("An editor requires a non-reserved name and a factory function.");
  }
}
/** Registers a named editor factory. */
export function registerEditor<T extends object>(name: string, factory: HGridXEditorFactory<T>): void { validateEditor(name, factory); editors.set(name, factory); }
export function unregisterEditor(name: string): boolean { return editors.delete(name); }
export function registeredEditor(name: string): HGridXEditorFactory<any> | undefined { return editors.get(name); }
