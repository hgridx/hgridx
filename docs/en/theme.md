# Themes and typography

[한국어](../theme.md)

## Fonts

The Grid inherits the wrapper's font by default. Use `theme.fontFamily` or `--hgx-font-family` to supply a CSS font-family list. Load webfonts in the host app. Header and body font weights are independent.

## Set a theme

Choose a preset or a hex primary color to generate a palette for light backgrounds. Use [public CSS variables](css-variables.md) to override individual colors. The app owns persistence.

```ts
import {HGridX} from "@hgridx/core";

const grid = new HGridX(columns, store, {
  theme: {preset: "teal", headerFontWeight: 600, cellFontWeight: 400}
});
grid.mount(wrapper);
grid.setTheme({primaryColor: "#7C3AED", headerFontWeight: 700, cellFontWeight: 500});
grid.setTheme();
```

Presets are `blue` (`#2563EB`), `teal` (`#0F766E`), `indigo` (`#4F46E5`), `violet` (`#7C3AED`), and `slate` (`#475569`). `primaryColor` accepts opaque `#RGB` or `#RRGGBB`, normalizes to six uppercase digits, and takes precedence over `preset`. Weights accept finite numbers from 1 to 1000, including fractions. Invalid weights throw `TypeError` and preserve the current settings. Actual font weight depends on the browser and font. Header weight defaults to 600, while body and empty-state text inherit their weight. Body weight applies to cells and the empty state.

`setTheme()` replaces the entire theme. Call it with no argument or an empty object to clear it. Unknown fields and invalid values throw `TypeError` without a partial update. The Grid copies the settings and applies them at mount or immediately to a mounted Grid, including open popups. Calls after destruction have no effect. The wrapper, Store, and other grids keep their own settings.

## CSS variables and precedence

Public CSS overrides take priority over generated colors and built-in defaults. Column color and background options or callbacks override the base cell theme. Selection styling takes priority, with `selectionBackgroundColor` and `selectionTextColor` options ahead of public selection variables.

Set variables on the wrapper, an ancestor, or the Grid root. Generated `--hgx-theme-*` variables belong to the Grid or Widget root. Set overrides on the Widget or an ancestor to style its filter controls and summary together with the grid. Clearing the theme removes the generated variables.

The editor background falls back through `--hgx-edit-background-color`, `--hgx-background-color`, `--hgx-theme-background-color`, and white. Editor text follows the equivalent text-color order. Its inset border uses `--hgx-focus-color`, `--hgx-theme-accent-color`, then the built-in blue. These overrides also apply to an open editor.

| JavaScript color key | Public CSS variable suffix after `--hgx-` |
| --- | --- |
| `backgroundColor` | `background-color` |
| `textColor` | `text-color` |
| `mutedTextColor` | `muted-text-color` |
| `headerTextColor` | `header-text-color` |
| `inverseTextColor` | `inverse-text-color` |
| `headerBackgroundColor` | `header-background-color` |
| `summaryBackgroundColor` | `summary-background-color` |
| `surfaceBackgroundColor` | `surface-background-color` |
| `hoverBackgroundColor` | `hover-background-color` |
| `pressedBackgroundColor` | `pressed-background-color` |
| `borderColor` | `border-color` |
| `strongBorderColor` | `strong-border-color` |
| `controlBorderColor` | `control-border-color` |
| `iconColor` | `icon-color` |
| `accentColor` | `accent-color` |
| `strongAccentColor` | `strong-accent-color` |
| `softAccentColor` | `soft-accent-color` |
| `accentBorderColor` | `accent-border-color` |
| `selectionBackgroundColor` | `selection-background-color` |
| `selectionTextColor` | `selection-text-color` |
| `selectionHeaderBackgroundColor` | `selection-header-background-color` |
| `selectionHeaderTextColor` | `selection-header-text-color` |
| `focusColor` | `focus-color` |
| `toastBackgroundColor` | `toast-background-color` |
| `disabledTextColor` | `disabled-text-color` |
| `scrollbarThumbColor` | `scrollbar-thumb-color` |
| `scrollbarTrackColor` | `scrollbar-track-color` |

The header background uses the public header override, public surface override, generated header color, generated surface color, then the built-in color. The header override only affects headers. Both generated surface and header colors use the same base value. The focus ring mixes the focus color with transparency at 18% opacity. See the [CSS variable guide](css-variables.md) for typography and padding.

The fixed-column pin is a 10px outline, 3px from the top and 6px from the right by default. A header options button shifts it left. The pin takes no space in the title layout and receives no pointer events. Its color follows header text at 50% opacity, including during selection. A 1px strong border marks the last visible fixed column in the header. `showFixedHeaderIndicator: false` hides the pin and border while keeping columns sticky.

## Palette generation

Colors are interpolated per 8-bit sRGB channel and rounded once with `Math.round`. Accent starts from the primary color and mixes in black in 1% increments until it reaches 5:1 contrast with white. The primary color supplies the hue for a light palette.

| Role | Mix |
| --- | --- |
| Background, inverse text, and selected cell text | White |
| Body, muted, and header text | Primary plus 85%, 65%, and 80% black |
| Header, hover, and pressed backgrounds | Primary plus 95%, 90%, and 82% white |
| Border, strong border, and control border | Primary plus 72%, 40%, and 60% white |
| Icon | Primary plus 60% black |
| Strong accent, soft accent, and accent border | Accent plus 15% black, primary plus 94% and 55% white |
| Selected cell background, selected header background, and selected header text | Accent, primary plus 85% white, and primary plus 80% black |
| Focus and toast background | Accent and primary plus 80% black |
| Disabled text, scrollbar thumb, and scrollbar track | Primary plus 40%, 55%, and 97% white |

`createHGridXTheme()` returns independent `primaryColor`, `colors`, and `variables` results without a DOM. The package also exports `HGRIDX_THEME_PRESETS`, `HGRIDX_THEME_COLOR_VARIABLES`, and `getHGridXColorContrast()`. Generated palettes are checked for 4.5:1 contrast for body, header, selected cell, selected header, and toast text, and 3:1 focus contrast against adjacent light backgrounds. Check contrast in any app CSS overrides.

## Grid role selectors

| Element | Selector |
| --- | --- |
| Layout container | `.hgx__table` |
| Header group and cells | `.hgx__head`, `.hgx__header-cell` |
| Data rows and cells | `.hgx__data-row`, `.hgx__cell` |
| Filter row and cells | `.hgx__filter-row`, `.hgx__filter-cell` |
| Empty-state cell | `.hgx__empty-cell` |

The div-based grid exposes selected, active, fixed, and suppressed cell classes as `.hgx__cell--selected`, `.hgx__cell--active`, `.hgx__cell--fixed`, and `.hgx__cell--suppressed`. Use the column APIs to update widths and pinned column layout.
