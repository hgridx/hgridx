/** Half-open display row range; all heights are CSS pixels. */
export function virtualRowRange(count: number, rowHeight: number, viewportHeight: number, scrollTop: number, overscan: number, afterOverscan = overscan) {
  const totalHeight = count * rowHeight;
  const height = Math.max(0, viewportHeight);
  const maxScrollTop = Math.max(0, totalHeight - height);
  const offset = Math.min(Math.max(0, scrollTop), maxScrollTop);
  if (count === 0 || height === 0) {
    return {start: 0, end: 0, top: 0, bottom: totalHeight, scrollTop: offset, maxScrollTop};
  }
  const start = Math.max(0, Math.floor(offset / rowHeight) - overscan);
  const end = Math.min(count, Math.ceil((offset + height) / rowHeight) + afterOverscan);
  return {start, end, top: start * rowHeight, bottom: (count - end) * rowHeight, scrollTop: offset, maxScrollTop};
}

/** Structural row-event hit testing uses a fixed buffer independent of the DOM window. */
export function structuralHitTestRowRange(count: number, rowHeight: number, viewportHeight: number, scrollTop: number, overscan: number) {
  if (count === 0) return {start: 0, end: 0};
  const capacity = Math.min(Math.floor(Math.max(0, viewportHeight) / rowHeight) + overscan * 2, count);
  const start = Math.min(Math.max(Math.floor(Math.max(0, scrollTop) / rowHeight) - overscan, 0), count - capacity);
  // The structural hit test includes the final buffered row; return a half-open range.
  return {start, end: Math.min(start + capacity, count - 1) + 1};
}
