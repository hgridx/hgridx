# Public CSS variables

[한국어](../css-variables.md)

Set variables on the wrapper or an ancestor. Colors, fonts, and pin styles update through CSS inheritance without rebuilding the DOM. Supply values in the CSS syntax and range appropriate to each property.

| Public variable | Default or purpose |
| --- | --- |
| `--hgx-*` | Public overrides take precedence over the generated palette and built-in colors. See the [theme color table](theme.md#css-variables-and-precedence). |
| `--hgx-edit-background-color`, `--hgx-edit-text-color` | Editor background and text. Fall back to the grid background and text colors. |
| `--hgx-edit-dim-color` | Overlay editing shade, defaults to `rgb(15 23 42 / 6%)`. |
| `--hgx-focus-ring-color` | Focus color mixed with transparency at 18% opacity. |
| `--hgx-font-family` | Inherits the parent's font. Load webfonts in the app. |
| `--hgx-font-weight-header` | 600. |
| `--hgx-font-weight-cell` | Inherited. |
| `--hgx-font-size` | 13px for the root and inheriting body elements. |
| `--hgx-font-size-header` | 14px for headers. |
| `--hgx-cell-padding-inline` | 8px horizontal cell padding. |
| `--hgx-header-padding-inline` | Header padding, falling back to cell padding and then 8px. |
| `--hgx-overscroll-behavior` | Applies to the body and filter popup. `auto` allows scroll chaining and `contain` stops it. |
| `--hgx-header-background-color` | Header background, with the public surface color as a fallback. |
| `--hgx-surface-background-color` | Background for buttons and controls, and a shared header fallback. |
| `--hgx-fixed-pin-size` | 10px width and height. |
| `--hgx-fixed-pin-opacity` | 0.5, from 0 to 1. |
| `--hgx-fixed-pin-offset-top` | 3px from the top. |
| `--hgx-fixed-pin-offset-right` | 6px from the right. Extra space is reserved for a header options button. |

The pin uses `currentColor`, including the selected header's text color. Set `showFixedHeaderIndicator: false` to turn off the indicator or set its opacity to zero to hide the pin.

For example, `.report-page { --hgx-overscroll-behavior: auto; }` enables scroll chaining for Core grids and Widgets on that page. Without the variable, the body uses `auto` when `allowScrollChaining: true` and `contain` otherwise. The filter popup defaults to `contain`.

Font sizes and padding leave `rowHeight` and `headerHeight` at their configured values. Popup elements may supply their own font size.

Header background precedence is public header color, public surface color, generated header color, generated surface color, then the built-in color. JavaScript keys use camelCase and CSS variables use kebab-case, for example `selectionBackgroundColor` and `--hgx-selection-background-color`.

Selection options take precedence over public selection colors, the generated theme, and built-in colors. Column `color` and `backgroundColor` callbacks override the base cell theme, with selection styling applied on top.

Core owns `--hgx-theme-*`, `--hgx-option-selection-*`, `--hgx-toast-header-offset`, `--hgx-row-height`, and `--hgx-edit-dim-x/y/width/height`. Use `rowHeight`, `headerHeight`, `width`, `setColumnWidth()`, and `overscanRows` for layout so the calculations match the display.
