import { extractDonor, parseLines } from "./domain";

export type RowStatus = "duplicate" | "unique";

export interface ResultRow {
  index: number;
  url: string;
  donor: string;
  repeats: number;
  status: RowStatus;
  /** In compare mode: donor also in base list */
  inBase?: boolean;
}

export interface Stats {
  totalLines: number;
  totalDonors: number;
  uniqueExport: number;
  groupsOverLimit: number;
  linesOverLimit: number;
}

export function computeStats(
  rows: ResultRow[],
  allowedRepeats: number
): Stats {
  const donorMax = new Map<string, number>();
  for (const r of rows) {
    const prev = donorMax.get(r.donor) ?? 0;
    donorMax.set(r.donor, Math.max(prev, r.repeats));
  }
  let groupsOver = 0;
  let linesOver = 0;
  for (const [, max] of donorMax) {
    if (max > allowedRepeats) groupsOver += 1;
  }
  for (const r of rows) {
    if (r.repeats > allowedRepeats) linesOver += 1;
  }

  const uniqueDonors = new Set(rows.map((r) => r.donor)).size;
  const uniqueRows = rows.filter((r) => r.status === "unique").length;

  return {
    totalLines: rows.length,
    totalDonors: uniqueDonors,
    uniqueExport: uniqueRows,
    groupsOverLimit: groupsOver,
    linesOverLimit: linesOver,
  };
}

export function processNormalList(
  text: string,
  allowedRepeats: number
): ResultRow[] {
  const urls = parseLines(text);
  const donorTotals = new Map<string, number>();
  for (const url of urls) {
    const donor = extractDonor(url);
    if (!donor) continue;
    donorTotals.set(donor, (donorTotals.get(donor) ?? 0) + 1);
  }

  const rows: ResultRow[] = [];
  let index = 0;
  for (const url of urls) {
    const donor = extractDonor(url);
    if (!donor) continue;
    index += 1;
    const repeats = donorTotals.get(donor) ?? 1;
    const status: RowStatus =
      repeats > allowedRepeats ? "duplicate" : "unique";
    rows.push({ index, url, donor, repeats, status });
  }
  return rows;
}

/** Results contain only URLs from `newText` (second list); `baseText` is reference only. */
export function processCompare(
  baseText: string,
  newText: string,
  allowedRepeats: number
): ResultRow[] {
  const newUrls = parseLines(newText);
  if (newUrls.length === 0) return [];

  const baseDonors = new Set<string>();
  for (const url of parseLines(baseText)) {
    const d = extractDonor(url);
    if (d) baseDonors.add(d);
  }

  const donorTotals = new Map<string, number>();
  for (const url of newUrls) {
    const donor = extractDonor(url);
    if (!donor) continue;
    donorTotals.set(donor, (donorTotals.get(donor) ?? 0) + 1);
  }

  const rows: ResultRow[] = [];
  let index = 0;
  for (const url of newUrls) {
    const donor = extractDonor(url);
    if (!donor) continue;
    index += 1;
    const repeats = donorTotals.get(donor) ?? 1;
    const inBase = baseDonors.has(donor);
    const status: RowStatus =
      inBase || repeats > allowedRepeats ? "duplicate" : "unique";
    rows.push({ index, url, donor, repeats, status, inBase });
  }
  return rows;
}

/**
 * Single-column export for Excel: sep hint + one URL per line (CRLF).
 * Commas inside URLs stay in one cell when Excel opens the file.
 */
export function rowsToUrlOnlyExport(rows: ResultRow[]): string {
  const lines = rows.map((r) => r.url.trim()).filter(Boolean);
  return `sep=;\r\n${lines.join("\r\n")}`;
}

export function rowsToFullCsv(rows: ResultRow[]): string {
  const header = "строка,площадка,донор,повторов,статус";
  const lines = rows.map((r) =>
    [
      r.index,
      `"${r.url.replace(/"/g, '""')}"`,
      r.donor,
      r.repeats,
      r.status === "duplicate" ? "Повтор" : "Уникальная",
    ].join(",")
  );
  return [header, ...lines].join("\n");
}