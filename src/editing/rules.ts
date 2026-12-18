import type {HGridXStoreDataType} from "../HGridXStore.js";
import type {HGridXEditConfig, ResolvedEditType} from "./types.js";

export const equalEditValues = (a: unknown, b: unknown): boolean =>
  (a == null || a === "") && (b == null || b === "") || a === b || Number.isNaN(a) && Number.isNaN(b);
export const checkboxChecked = (value: unknown): boolean =>
  typeof value === "string" && ["", "0", "false"].includes(value.trim().toLowerCase()) ? false : Boolean(value);
export function toggleCheckboxValue(value: unknown): unknown {
  const checked = !checkboxChecked(value);
  if (typeof value === "string") return ["true", "false"].includes(value.trim().toLowerCase()) ? String(checked) : checked ? "1" : "0";
  return typeof value === "number" ? Number(checked) : checked;
}
export function resolveEditType<T extends object>(config: HGridXEditConfig<T> | null | undefined): ResolvedEditType<T> | null {
  if (!config) return null;
  const value = typeof config === "string" ? {type: config} : config;
  if (typeof value !== "object" || typeof value.type !== "string" || !value.type.trim()) return null;
  const {type, editor, ...options} = value;
  if (editor !== undefined && typeof editor !== "function" || type === "custom" && !editor) return null;
  return {type, editor, options: Object.freeze({...options})};
}
export function storedEditValue(value: unknown, type: HGridXStoreDataType | undefined): unknown {
  if (type === "boolean") return value == null ? null : checkboxChecked(value);
  if (type === "string" && value != null) return String(value);
  if (type === "number") return value == null || typeof value === "string" && !value.trim() ? null :
    typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? Number(value) : value;
  return value;
}
const decimal = /^-?(?:\d+(?:\.\d*)?|\.\d+)$/;
export function numberEditValue(value: unknown): number | null | undefined {
  if (value == null || typeof value === "string" && ["", "-", ".", "-."].includes(value)) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value !== "string" || !decimal.test(value)) return undefined;
  const result = Number(value);
  return Number.isFinite(result) ? result : undefined;
}
function dateParts(format: string): {tokens: string[]; expression: RegExp} | null {
  const tokens = format.match(/YYYY|YY|MM|DD/g) ?? [];
  if (tokens.length !== 3 || tokens.filter(t => t === "YYYY" || t === "YY").length !== 1 || !tokens.includes("MM") || !tokens.includes("DD")) return null;
  const rest = format.replace(/YYYY|YY|MM|DD/g, "");
  if (/[A-Za-z0-9]/.test(rest)) return null;
  const expression = format.split(/(YYYY|YY|MM|DD)/).map(part => tokens.includes(part)
    ? part === "YYYY" ? "(\\d{4})" : "(\\d{2})" : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("");
  return {tokens, expression: new RegExp(`^${expression}$`)};
}
/**
 * Converts a date in the given format to YYYY-MM-DD. Returns null for invalid input.
 * @example parseEditorDate("31/12/2026", "DD/MM/YYYY");
 */
export function parseEditorDate(value: unknown, format = "YYYY-MM-DD"): string | null {
  const parts = dateParts(format);
  if (!parts || typeof value !== "string") return null;
  const match = parts.expression.exec(value);
  if (!match) return null;
  let year = 0, month = 0, day = 0;
  parts.tokens.forEach((token, i) => {
    const n = Number(match[i + 1]);
    if (token === "YYYY") year = n;
    else if (token === "YY") year = 2000 + n;
    else if (token === "MM") month = n;
    else day = n;
  });
  const days = [31, year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1]) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
/**
 * Formats a YYYY-MM-DD date. Returns null if the date is invalid or the format cannot represent it.
 * @example formatEditorDate("2026-12-31", "DD/MM/YYYY");
 */
export function formatEditorDate(iso: string, format = "YYYY-MM-DD"): string | null {
  if (!dateParts(format) || !parseEditorDate(iso)) return null;
  const [year, month, day] = iso.split("-");
  if (format.includes("YY") && !format.includes("YYYY") && (Number(year) < 2000 || Number(year) > 2099)) return null;
  return format.replace(/YYYY|YY|MM|DD/g, token => ({YYYY: year, YY: year.slice(-2), MM: month, DD: day})[token]!);
}
export function editRuleMessage(type: string, value: unknown, options: Readonly<Record<string, unknown>>): string | null {
  if (value == null || value === "") return null;
  if (type === "number") {
    const n = numberEditValue(value);
    if (n === undefined) return "invalidNumber";
    if (n !== null && (typeof options.min === "number" && n < options.min || typeof options.max === "number" && n > options.max)) return "valueOutOfRange";
  } else if (type === "text") {
    const text = String(value);
    if (typeof options.maxLength === "number" && text.length > options.maxLength) return "invalidFormat";
    if (options.pattern instanceof RegExp) {
      const pattern = new RegExp(options.pattern.source, options.pattern.flags);
      if (!pattern.test(text)) return "invalidFormat";
    }
  } else if (type === "date" && !parseEditorDate(value, typeof options.dateFormat === "string" ? options.dateFormat : undefined)) return "invalidDate";
  return null;
}
