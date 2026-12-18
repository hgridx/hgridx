/** Minimal movement to show an interval; an oversized interval may cover the viewport. */
export function revealScrollOffset(start: number, size: number, viewport: number, offset: number): number {
  if (viewport <= 0) return offset;
  const end = start + size;
  if (size > viewport && start <= offset && end >= offset + viewport) return offset;
  if (start < offset) return start;
  if (end > offset + viewport) return size > viewport ? start : end - viewport;
  return offset;
}
