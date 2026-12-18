// A Widget shares its theme with the controls surrounding its Grid.
export const themeScopes = new WeakMap<HTMLElement, HTMLElement>();

/** Built-in theme colors available by name. */
export const HGRIDX_THEME_PRESETS = Object.freeze({
  blue: "#2563EB", teal: "#0F766E", indigo: "#4F46E5", violet: "#7C3AED", slate: "#475569"
});

/** CSS variable suffixes for the roles in a theme palette. */
export const HGRIDX_THEME_COLOR_VARIABLES = Object.freeze({
  backgroundColor: "background-color",
  textColor: "text-color",
  mutedTextColor: "muted-text-color",
  headerTextColor: "header-text-color",
  inverseTextColor: "inverse-text-color",
  headerBackgroundColor: "header-background-color",
  summaryBackgroundColor: "summary-background-color",
  surfaceBackgroundColor: "surface-background-color",
  hoverBackgroundColor: "hover-background-color",
  pressedBackgroundColor: "pressed-background-color",
  borderColor: "border-color",
  strongBorderColor: "strong-border-color",
  controlBorderColor: "control-border-color",
  iconColor: "icon-color",
  accentColor: "accent-color",
  strongAccentColor: "strong-accent-color",
  softAccentColor: "soft-accent-color",
  accentBorderColor: "accent-border-color",
  selectionBackgroundColor: "selection-background-color",
  selectionTextColor: "selection-text-color",
  selectionHeaderBackgroundColor: "selection-header-background-color",
  selectionHeaderTextColor: "selection-header-text-color",
  focusColor: "focus-color",
  toastBackgroundColor: "toast-background-color",
  disabledTextColor: "disabled-text-color",
  scrollbarThumbColor: "scrollbar-thumb-color",
  scrollbarTrackColor: "scrollbar-track-color"
});

/** Name of a built-in color theme. */
export type HGridXThemePreset = keyof typeof HGRIDX_THEME_PRESETS;
/** Colors assigned to each role in the theme palette. */
export type HGridXThemeColors = Record<keyof typeof HGRIDX_THEME_COLOR_VARIABLES, string>;
/** Colors and typography for the initial theme and setTheme. */
export interface HGridXThemeOptions {
  /** Selects a built-in palette by name. */
  preset?: HGridXThemePreset;
  /** Three- or six-digit hex primary color. Takes precedence over preset. */
  primaryColor?: string;
  /** CSS font-family list. Defaults to the parent's font. Load any webfonts in the consuming page. */
  fontFamily?: string;
  /** Header font weight as a finite value from 1 through 1000. */
  headerFontWeight?: number;
  /** Body font weight as a finite value from 1 through 1000. */
  cellFontWeight?: number;
}

function hex(value: unknown): string {
  if (typeof value !== "string" || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) {
    throw new TypeError("Theme colors require an opaque #RGB or #RRGGBB value.");
  }
  return (value.length === 4 ? "#" + [...value.slice(1)].map(char => char + char).join("") : value).toUpperCase();
}

function channels(color: string): number[] {
  return [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16));
}

// Interpolate 8-bit sRGB channels; round each channel once.
function mix(base: string, target: string, amount: number): string {
  const end = channels(target);
  return "#" + channels(base).map((value, index) =>
    Math.round(value + (end[index] - value) * amount).toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** Returns the contrast ratio between two hex colors. */
export function getHGridXColorContrast(first: string, second: string): number {
  const luminance = (color: string) => channels(hex(color)).map(value => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  const a = luminance(first), b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function palette(primaryColor: string): HGridXThemeColors {
  let accent = primaryColor;
  for (let step = 1; getHGridXColorContrast(accent, "#FFFFFF") < 5 && step <= 100; step++) {
    accent = mix(primaryColor, "#000000", step / 100);
  }
  return {
    backgroundColor: "#FFFFFF", textColor: mix(primaryColor, "#000000", 0.85), mutedTextColor: mix(primaryColor, "#000000", 0.65),
    headerTextColor: mix(primaryColor, "#000000", 0.8), inverseTextColor: "#FFFFFF",
    headerBackgroundColor: mix(primaryColor, "#FFFFFF", 0.95), summaryBackgroundColor: mix(primaryColor, "#FFFFFF", 0.96),
    surfaceBackgroundColor: mix(primaryColor, "#FFFFFF", 0.95), hoverBackgroundColor: mix(primaryColor, "#FFFFFF", 0.9),
    pressedBackgroundColor: mix(primaryColor, "#FFFFFF", 0.82), borderColor: mix(primaryColor, "#FFFFFF", 0.72),
    strongBorderColor: mix(primaryColor, "#FFFFFF", 0.4), controlBorderColor: mix(primaryColor, "#FFFFFF", 0.6),
    iconColor: mix(primaryColor, "#000000", 0.6), accentColor: accent, strongAccentColor: mix(accent, "#000000", 0.15),
    softAccentColor: mix(primaryColor, "#FFFFFF", 0.94), accentBorderColor: mix(primaryColor, "#FFFFFF", 0.55),
    selectionBackgroundColor: accent, selectionTextColor: "#FFFFFF", selectionHeaderBackgroundColor: mix(primaryColor, "#FFFFFF", 0.85),
    selectionHeaderTextColor: mix(primaryColor, "#000000", 0.8), focusColor: accent,
    toastBackgroundColor: mix(primaryColor, "#000000", 0.8), disabledTextColor: mix(primaryColor, "#FFFFFF", 0.4),
    scrollbarThumbColor: mix(primaryColor, "#FFFFFF", 0.55), scrollbarTrackColor: mix(primaryColor, "#FFFFFF", 0.97)
  };
}

/** Pure calculation shared by Grid, previews and consumers. No DOM or retained input references. */
export function createHGridXTheme(options: HGridXThemeOptions = {}): {
  primaryColor?: string; colors: Partial<HGridXThemeColors>; variables: Record<string, string>;
} {
  return resolveGridTheme(options).theme;
}

export function resolveGridTheme(options: HGridXThemeOptions = {}) {
  if (!options || typeof options !== "object" || Array.isArray(options)) throw new TypeError("Invalid theme options.");
  const allowed = ["preset", "primaryColor", "fontFamily", "headerFontWeight", "cellFontWeight"];
  if (Object.keys(options).some(key => !allowed.includes(key))) throw new TypeError("Unknown theme option.");
  const {preset, primaryColor: inputColor, fontFamily} = options;
  const normalized: HGridXThemeOptions = {};
  if (preset !== undefined) {
    if (!Object.hasOwn(HGRIDX_THEME_PRESETS, preset)) throw new TypeError("Unknown theme preset.");
    normalized.preset = preset;
  }
  // Validate even a preset overridden by primaryColor. Nothing is applied until all fields are valid.
  if (inputColor !== undefined) normalized.primaryColor = hex(inputColor);
  const primaryColor = normalized.primaryColor ?? (preset === undefined ? undefined : HGRIDX_THEME_PRESETS[preset]);
  const variables: Record<string, string> = {};
  if (fontFamily !== undefined) {
    if (typeof fontFamily !== "string" || !fontFamily.trim()) {
      throw new TypeError("Theme font family must be a non-empty CSS font-family string.");
    }
    normalized.fontFamily = fontFamily.trim();
    variables["--hgx-theme-font-family"] = normalized.fontFamily;
  }
  for (const [field, suffix] of [["headerFontWeight", "header"], ["cellFontWeight", "cell"]] as const) {
    const weight = options[field];
    if (weight !== undefined) {
      if (typeof weight !== "number" || !Number.isFinite(weight) || weight < 1 || weight > 1000) {
        throw new TypeError("Theme font weight must be a finite number between 1 and 1000.");
      }
      normalized[field] = weight;
      variables[`--hgx-theme-font-weight-${suffix}`] = String(weight);
    }
  }
  const colors: Partial<HGridXThemeColors> = primaryColor ? palette(primaryColor) : {};
  for (const [role, suffix] of Object.entries(HGRIDX_THEME_COLOR_VARIABLES)) {
    const value = colors[role as keyof HGridXThemeColors];
    if (value) variables[`--hgx-theme-${suffix}`] = value;
  }
  return {options: normalized, theme: {primaryColor, colors, variables}};
}
