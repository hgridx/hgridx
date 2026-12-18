import type {virtualRowRange} from "./virtualRowRange.js";

/** Internal physical content budget, including Header when compressed. */
export const MAX_SCROLL_HEIGHT = 8_000_000;
export const SCROLL_GOAL_EPSILON = 1 / 64;
export interface ScrollGeometry {
  count: number; rowHeight: number; viewportHeight: number; headerHeight: number;
  large: boolean; logicalHeight: number; physicalHeight: number; logicalMax: number; physicalMax: number;
}
export interface ScrollGoal {logical: number; physical: number}
const clamp = (value: number, maximum: number) => Math.min(Math.max(0, value), maximum);

export function isLargeRowCount(count: number, rowHeight: number): boolean {
  return count * rowHeight > MAX_SCROLL_HEIGHT;
}
export function scrollGeometry(count: number, rowHeight: number, viewportHeight: number, headerHeight = 0, cap = MAX_SCROLL_HEIGHT): ScrollGeometry {
  const logicalHeight = count * rowHeight, large = logicalHeight > cap;
  const physicalHeight = large ? Math.max(0, cap - headerHeight) : logicalHeight;
  return {count, rowHeight, viewportHeight, headerHeight, large, logicalHeight, physicalHeight,
    logicalMax: Math.max(0, logicalHeight - viewportHeight), physicalMax: Math.max(0, physicalHeight - viewportHeight)};
}
export function projectScroll(g: ScrollGeometry, logical: number): number {
  return g.logicalMax > 0 ? clamp(logical, g.logicalMax) * g.physicalMax / g.logicalMax : 0;
}
export function matchesScrollGoal(physical: number, goal: ScrollGoal, epsilon = SCROLL_GOAL_EPSILON): boolean {
  return Math.abs(physical - goal.physical) <= epsilon;
}
export function logicalScroll(g: ScrollGeometry, physical: number, goal: ScrollGoal | null = null): number {
  if (goal && matchesScrollGoal(physical, goal)) return clamp(goal.logical, g.logicalMax);
  // clientHeight is an integer; a fractional native scroll extent can end just
  // below its derived maximum. Do not magnify that rounding into missing rows.
  if (g.large && g.physicalMax > 0 && physical >= g.physicalMax - 0.5) return g.logicalMax;
  return g.physicalMax > 0 ? clamp(physical, g.physicalMax) * g.logicalMax / g.physicalMax : 0;
}
export function projectRowRange(g: ScrollGeometry, range: ReturnType<typeof virtualRowRange>, physical: number): ReturnType<typeof virtualRowRange> & {marginTop: number; marginBottom: number} {
  const offset = range.scrollTop;
  const start = Math.max(range.start, Math.floor((offset - physical) / g.rowHeight + 1e-9));
  const end = Math.max(start, Math.min(range.end, Math.ceil((offset - physical + g.physicalHeight) / g.rowHeight - 1e-9)));
  const top = physical + start * g.rowHeight - offset;
  const bottom = g.physicalHeight - top - (end - start) * g.rowHeight;
  return {...range, start, end, top: Math.max(0, top), bottom: Math.max(0, bottom), marginTop: Math.min(0, top), marginBottom: Math.min(0, bottom)};
}
