/** Value format and output options for grid.exportCsv. */
export interface HGridXCsvOptions {
  /** Uses raw values or the text formatted for display. @default "raw" */
  values?: "raw" | "display";
  /** Writes column names on the first line. @default true */
  header?: boolean;
  /** Prepends a UTF-8 BOM. @default true */
  bom?: boolean;
  /** Field delimiter. @default "," */
  delimiter?: string;
  /** Line break between records. @default "\r\n" */
  lineEnding?: "\r\n" | "\n";
  /** Prefixes strings that could be interpreted as formulas with an apostrophe. @default true */
  sanitizeFormula?: boolean;
}

/** Downloads previously generated CSV in the browser with the given filename. */
export function downloadCsv(csv: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"}));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  try {
    document.body.append(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
