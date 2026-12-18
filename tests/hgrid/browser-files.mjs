// Public regression registrations. The historical subset also has an individual entry point.
export const historicalBrowserFiles = [
  './header-options/popup-resize-cleanup.browser.mjs',
  './header-options/text-filter-reload.browser.mjs',
  './header-options/column-reset-identity.browser.mjs',
  './header-options/checkbox-filter-callback.browser.mjs',
  './header-options/filter-popup-paging.browser.mjs',
  './selection/selection-color-initialization.browser.mjs',
  './selection/input-keyboard-boundary.browser.mjs',
  './selection/fixed-column-reveal.browser.mjs',
  './selection/selection-validity.browser.mjs',
  './selection/no-select-columns.browser.mjs',
  './selection/selection-state-notification.browser.mjs',
  './selection/modified-arrow-boundaries.browser.mjs',
  './selection/select-all.browser.mjs',
  './selection/structural-row-position.browser.mjs',
  './events/cell-ids-active-descendant.browser.mjs',
  './events/delegated-cell-events.browser.mjs',
  './events/event-enable-boundary.browser.mjs',
  './events/scroll-axis-callbacks.browser.mjs',
  './events/column-resize-callback.browser.mjs',
  './events/readonly-event-snapshots.browser.mjs',
  './header-option-design.browser.mjs', './header-option-toasts.browser.mjs'
];

export const productBrowserFiles = [
  './localization-csv.browser.mjs',
  './combo.browser.mjs',
  './infinite.browser.mjs',
  './widgets.browser.mjs',
  ...historicalBrowserFiles,
  './cell-customization.browser.mjs',
  './hide-show-store-scroll.browser.mjs',
  './scroll-resize-lifecycle.browser.mjs',
  './render-failure-recovery.browser.mjs',
  './render-invalidation.browser.mjs',
  './large-row-scroll.browser.mjs',
  './editing-value-preservation.browser.mjs', './selection-pointer.browser.mjs',
  './selection-reconciliation-contracts.browser.mjs', './header-layout.browser.mjs',
  './column-binding.browser.mjs', './layout-scale.browser.mjs', './editor-theme.browser.mjs',
  './clipboard-contracts.browser.mjs', './display-contracts.browser.mjs',
  './header-filter-contracts.browser.mjs', './notifications.browser.mjs', './render-style-recovery.browser.mjs',
  './editing.browser.mjs', './editing-ime.browser.mjs',
  './core-reentrancy.browser.mjs',
  './filter-copy-reentrancy.browser.mjs', './filter-copy-fallback.browser.mjs',
  './column-virtual.browser.mjs', './theme.browser.mjs',
  './cross-browser-pointer.browser.mjs', './scrollfix.browser.mjs',
  './display/number-format.browser.mjs',
  './div-basic-resize.browser.mjs', './div-grouped-columns.browser.mjs', './div-display-store.browser.mjs',
  './div-nested-targets.browser.mjs', './div-accessibility-lifecycle.browser.mjs',
  './active-cell-attributes.browser.mjs', './row-recycling.browser.mjs',
  './directional-overscan.browser.mjs', './selection-reconciliation.browser.mjs',
  './store-integration/validation-side-effects.browser.mjs', './store-integration/inferred-sorting.browser.mjs',
  './datastore-upgrade.browser.mjs', './filter-indicators.browser.mjs'
];

// Long-running explicit-mode exploration; check:all runs it once.
export const fuzzBrowserFiles = ['./editing-fuzz.browser.mjs'];
