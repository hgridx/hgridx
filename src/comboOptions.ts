/** Maps a combo cell's stored value to its display label. */
export interface HGridXComboOption {
  /** String or finite numeric code stored in the Store. */
  readonly code: string | number;
  /** Display text for the code. */
  readonly label: string;
}

export function isValidComboOption(option: HGridXComboOption | undefined): option is HGridXComboOption {
  const code = option?.code;
  return typeof option?.label === "string" &&
    (typeof code === "string" || typeof code === "number" && Number.isFinite(code));
}

export function validateComboOptions(options: readonly HGridXComboOption[] | undefined): void {
  if (options === undefined) return;
  if (!Array.isArray(options)) throw new TypeError("comboOptions must be an array.");
  const codes = new Set<string | number>();
  for (const option of options) {
    if (!isValidComboOption(option)) {
      throw new TypeError("Each combo option requires a string or finite number code and a string label.");
    }
    if (codes.has(option.code)) throw new TypeError(`Duplicate combo code: ${String(option.code)}`);
    codes.add(option.code);
  }
}

export function comboLabel(options: readonly HGridXComboOption[] | undefined, code: unknown): string | undefined {
  return options?.find(option => option?.code === code && isValidComboOption(option))?.label;
}

export function labelWithComboCode(label: string, code: unknown): string {
  return `${label} (${typeof code === "string" ? JSON.stringify(code) : String(code)})`;
}
