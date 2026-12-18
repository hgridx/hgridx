import type {HGridXCellEditor, HGridXEditorFactory, HGridXEditorParams} from "./types.js";
import {isValidComboOption, labelWithComboCode, type HGridXComboOption} from "../comboOptions.js";
import {formatEditorDate, numberEditValue, parseEditorDate} from "./rules.js";

/** Built-in text editor factory. Supports placeholder and maxLength. */
export function createTextEditor<T extends object>(params: HGridXEditorParams<T>): HGridXCellEditor {
  const element = document.createElement("input"); element.type = "text";
  element.value = params.initialInput ?? String(params.value ?? "");
  const initialValue = element.value;
  if (typeof params.options.placeholder === "string") element.placeholder = params.options.placeholder;
  let composing = false, previous = element.value;
  const check = () => {
    if (composing) return;
    if (typeof params.options.maxLength === "number" && element.value.length > params.options.maxLength) element.value = previous;
    else previous = element.value;
  };
  element.addEventListener("compositionstart", () => { composing = true; });
  element.addEventListener("compositionend", () => { composing = false; check(); });
  element.addEventListener("input", check);
  return {element, getValue: () => params.initialInput === undefined && element.value === initialValue ? params.value : element.value, focus() {
    element.focus({preventScroll: true});
    if (params.initialInput === undefined) element.select();
    else element.setSelectionRange(element.value.length, element.value.length);
  }};
}
/** Built-in decimal editor factory. Treats empty input as null. */
export function createNumberEditor<T extends object>(params: HGridXEditorParams<T>): HGridXCellEditor {
  const editor = createTextEditor({...params, options: {...params.options, maxLength: undefined}});
  const element = editor.element as HTMLInputElement; element.inputMode = "decimal";
  const initialValue = element.value;
  let previous = element.value;
  element.addEventListener("input", () => {
    if (/^-?\d*(?:\.\d*)?$/.test(element.value)) previous = element.value;
    else { element.value = previous; params.showMessage("invalidNumber"); }
  });
  return {...editor, getValue: () => {
    if (params.initialInput === undefined && element.value === initialValue) return params.value;
    const parsed = numberEditValue(element.value);
    return parsed === undefined ? element.value === String(params.value ?? "") ? params.value : element.value : parsed;
  }};
}
/** Built-in date editor factory. Defaults to YYYY-MM-DD when dateFormat is omitted. */
export function createDateEditor<T extends object>(params: HGridXEditorParams<T>): HGridXCellEditor | null {
  const format = typeof params.options.dateFormat === "string" ? params.options.dateFormat : "YYYY-MM-DD";
  const value = params.value == null || params.value === "" ? "" : parseEditorDate(params.value, format);
  if (value === null) { params.showMessage("invalidDate"); return null; }
  const element = document.createElement("input"); element.type = "date"; element.value = value;
  return {element, focus: () => element.focus({preventScroll: true}),
    validate: () => element.validity.badInput ? "invalidDate" : true,
    getValue: () => element.value ? formatEditorDate(element.value, format) ?? element.value : null};
}
export const defaultEditors: Record<string, HGridXEditorFactory<any>> = {text: createTextEditor, number: createNumberEditor, date: createDateEditor};

export function createComboEditor(source: readonly HGridXComboOption[] | undefined, value: unknown): HGridXCellEditor | null {
  if (!source?.length) return null;
  // Preserve the codes associated with the dropdown items for this edit session.
  const options: HGridXComboOption[] = [];
  const codes = new Set<string | number>();
  for (const option of source) {
    if (!isValidComboOption(option) || codes.has(option.code)) continue;
    codes.add(option.code);
    options.push({code: option.code, label: option.label});
  }
  if (!options.length) return null;
  const element = document.createElement("select");
  const labelCounts = new Map<string, number>();
  for (const {label} of options) labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
  for (const {code, label} of options) {
    const text = (labelCounts.get(label) ?? 0) > 1 ? labelWithComboCode(label, code) : label;
    element.add(new Option(text, String(code)));
  }
  const index = options.findIndex(option => option.code === value);
  if (index < 0) {
    const current = new Option(String(value ?? ""), String(value ?? ""));
    current.disabled = true;
    element.add(current);
  }
  element.selectedIndex = index < 0 ? options.length : index;
  return {element, getValue: () => options[element.selectedIndex]?.code ?? value};
}
