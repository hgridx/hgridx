export type ColumnBand = [number, number];
export type RowBand = {r0: number; r1: number; cols: ColumnBand[]};
export type CellCoordinate = [number, number];

const copyBand = (band: RowBand): RowBand => ({r0: band.r0, r1: band.r1, cols: band.cols.map(([a, b]) => [a, b])});
const normalizeCols = (cols: ColumnBand[]): ColumnBand[] => {
  const sorted = cols.filter(([a, b]) => a <= b).map(([a, b]) => [a, b] as ColumnBand).sort((a, b) => a[0] - b[0]);
  const result: ColumnBand[] = [];
  for (const [a, b] of sorted) {
    const last = result.at(-1);
    if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b);
    else result.push([a, b]);
  }
  return result;
};
const area = (band: RowBand): number => (band.r1 - band.r0 + 1) * band.cols.reduce((n, [a, b]) => n + b - a + 1, 0);
const sameCols = (left: ColumnBand[], right: ColumnBand[]): boolean => left.length === right.length &&
  left.every(([a, b], index) => a === right[index][0] && b === right[index][1]);

function containsColumn(cols: ColumnBand[] | undefined, col: number): boolean {
  let low = 0, high = (cols?.length ?? 0) - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const [start, end] = cols![middle];
    if (col < start) high = middle - 1;
    else if (col <= end) return true;
    else low = middle + 1;
  }
  return false;
}

/** The lookup index is row-disjoint; insertion-order batches are kept separately. */
function addLookupBand(source: RowBand[], added: RowBand): RowBand[] {
  const result: RowBand[] = [];
  const append = (band: RowBand): void => {
    const last = result.at(-1);
    if (last && last.r1 + 1 === band.r0 && sameCols(last.cols, band.cols)) {
      // Unchanged bands can be shared with source; never mutate one in place.
      result[result.length - 1] = {...last, r1: band.r1};
    } else result.push(band);
  };
  let next = added.r0;
  for (const band of source) {
    if (band.r1 < added.r0) { append(band); continue; }
    if (band.r0 > added.r1) {
      if (next <= added.r1) append({r0: next, r1: added.r1, cols: added.cols});
      next = added.r1 + 1;
      append(band);
      continue;
    }
    if (band.r0 < added.r0) append({...band, r1: added.r0 - 1});
    if (next < band.r0) append({r0: next, r1: band.r0 - 1, cols: added.cols});
    const end = Math.min(band.r1, added.r1);
    append({r0: Math.max(band.r0, added.r0), r1: end, cols: normalizeCols([...band.cols, ...added.cols])});
    next = end + 1;
    if (band.r1 > added.r1) append({...band, r0: added.r1 + 1});
  }
  if (next <= added.r1) append({r0: next, r1: added.r1, cols: added.cols});
  return result;
}

function subtractCols(source: ColumnBand[], cut: ColumnBand[]): ColumnBand[] {
  let current = normalizeCols(source);
  for (const [c0, c1] of normalizeCols(cut)) {
    const next: ColumnBand[] = [];
    for (const [a, b] of current) {
      if (b < c0 || a > c1) next.push([a, b]);
      else {
        if (a < c0) next.push([a, c0 - 1]);
        if (b > c1) next.push([c1 + 1, b]);
      }
    }
    current = next;
  }
  return current;
}

function subtractBands(source: RowBand[], cuts: RowBand[]): RowBand[] {
  const result: RowBand[] = [];
  for (const sourceBand of source) {
    let pieces: RowBand[] = [copyBand(sourceBand)];
    for (const cut of cuts) {
      const next: RowBand[] = [];
      for (const piece of pieces) {
        if (piece.r1 < cut.r0 || piece.r0 > cut.r1) { next.push(piece); continue; }
        if (piece.r0 < cut.r0) next.push({r0: piece.r0, r1: cut.r0 - 1, cols: piece.cols});
        const overlap = subtractCols(piece.cols, cut.cols);
        const r0 = Math.max(piece.r0, cut.r0), r1 = Math.min(piece.r1, cut.r1);
        if (overlap.length) next.push({r0, r1, cols: overlap});
        if (piece.r1 > cut.r1) next.push({r0: cut.r1 + 1, r1: piece.r1, cols: piece.cols});
      }
      pieces = next;
    }
    result.push(...pieces);
  }
  return mergeBands(result);
}

function mergeBands(input: RowBand[]): RowBand[] {
  const sorted = input.filter(b => b.r0 <= b.r1 && b.cols.length).map(b => ({r0: b.r0, r1: b.r1, cols: normalizeCols(b.cols)})).sort((a, b) => a.r0 - b.r0);
  const result: RowBand[] = [];
  for (const band of sorted) {
    const last = result.at(-1);
    if (last && last.r1 + 1 >= band.r0 && sameCols(last.cols, band.cols)) last.r1 = Math.max(last.r1, band.r1);
    else result.push(band);
  }
  return result;
}

export class RowBandSelectionModel {
  private bands: RowBand[] = [];
  private order: RowBand[][] = [];
  private selectedCount = 0;

  get count(): number { return this.selectedCount; }
  get size(): number { return this.selectedCount; }
  getBands(): RowBand[] { return this.bands.map(copyBand); }
  getOrder(): RowBand[][] { return this.order.map(batch => batch.map(copyBand)); }

  getFirstCell(): CellCoordinate | undefined {
    const band = this.order[0]?.[0];
    const col = band?.cols[0];
    return band && col ? [band.r0, col[0]] : undefined;
  }

  getLastCell(): CellCoordinate | undefined {
    const band = this.order.at(-1)?.at(-1);
    const col = band?.cols.at(-1);
    return band && col ? [band.r1, col[1]] : undefined;
  }

  contains(row: number, col: number): boolean {
    return containsColumn(this.findRowColumns(row), col);
  }

  getRowSelector(row: number): (col: number) => boolean {
    let source = this.bands;
    let cols = this.findRowColumns(row);
    return col => {
      // Mutations replace the lookup array. A style callback may change selection
      // while a row is being rendered, so refresh only when that array changes.
      if (source !== this.bands) {
        source = this.bands;
        cols = this.findRowColumns(row);
      }
      return containsColumn(cols, col);
    };
  }

  private findRowColumns(row: number): ColumnBand[] | undefined {
    let low = 0, high = this.bands.length - 1;
    while (low <= high) {
      const middle = Math.floor((low + high) / 2);
      const band = this.bands[middle];
      if (row < band.r0) high = middle - 1;
      else if (row <= band.r1) return band.cols;
      else low = middle + 1;
    }
    return undefined;
  }

  add(rect: RowBand): void {
    const candidate = mergeBands([copyBand(rect)]);
    const fresh = subtractBands(candidate, this.bands);
    if (!fresh.length) return;
    this.bands = addLookupBand(this.bands, candidate[0]);
    this.order.push(fresh.map(copyBand));
    this.recount();
  }

  replace(rect: RowBand): void { this.clear(); this.add(rect); }

  remove(rect: RowBand): void {
    const cut = mergeBands([rect]);
    this.bands = subtractBands(this.bands, cut);
    this.order = this.order.map(batch => subtractBands(batch, cut)).filter(Boolean).filter(batch => batch.length);
    this.recount();
  }

  toggle(row: number, col: number): void {
    if (this.contains(row, col)) this.remove({r0: row, r1: row, cols: [[col, col]]});
    else this.add({r0: row, r1: row, cols: [[col, col]]});
  }

  clear(): void { this.bands = []; this.order = []; this.selectedCount = 0; }

  /** Remaps identities without allocating one tuple per selected cell. Mapping is injective. */
  remapRows(mapping: readonly number[]): void {
    const remap = (source: RowBand[]): RowBand[] => {
      const result: RowBand[] = [];
      for (const band of source) for (let old = band.r0; old <= band.r1; old++) {
        const row = mapping[old];
        if (row === undefined || row < 0) continue;
        const previous = result.at(-1);
        if (previous && previous.r1 + 1 === row && sameCols(previous.cols, band.cols)) previous.r1 = row;
        else result.push({r0: row, r1: row, cols: band.cols.map(([a, b]) => [a, b])});
      }
      return result;
    };
    this.bands = mergeBands(remap(this.bands));
    this.order = this.order.map(remap).filter(batch => batch.length);
    this.recount();
  }

  reconcile(rowCount: number, allowedColumns: ColumnBand[]): void {
    const maxRow = rowCount - 1;
    const allowed = mergeBands([{r0: 0, r1: 0, cols: allowedColumns}]).at(0)?.cols ?? [];
    const clip = (list: RowBand[]) => list.flatMap(b => {
      if (maxRow < 0 || b.r0 > maxRow || b.r1 < 0) return [];
      const cols = subtractCols(b.cols, subtractCols([[0, Number.MAX_SAFE_INTEGER]], allowed));
      return cols.length ? [{r0: Math.max(0, b.r0), r1: Math.min(maxRow, b.r1), cols}] : [];
    });
    this.bands = mergeBands(clip(this.bands));
    this.order = this.order.map(clip).filter(batch => batch.length);
    this.recount();
  }

  getSelectedCells(): CellCoordinate[] {
    const result: CellCoordinate[] = [];
    for (const batch of this.order) for (const band of batch)
      for (let row = band.r0; row <= band.r1; row++) for (const [a, b] of band.cols)
        for (let col = a; col <= b; col++) result.push([row, col]);
    return result;
  }

  private recount(): void { this.selectedCount = this.bands.reduce((n, b) => n + area(b), 0); }
}
