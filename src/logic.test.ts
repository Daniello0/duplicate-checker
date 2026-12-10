import { extractDonor, parseLines } from "./domain";
import {
  computeStats,
  processCompare,
  processNormalList,
  rowsToFullCsv,
  rowsToUrlOnlyExport,
  type ResultRow,
} from "./logic";

function assert(condition: boolean, msg: string): void {
  if (!condition) throw new Error(msg);
}

/** Excel-style read after sep=; hint (one column per line). */
function excelSingleColumnRows(exportText: string): string[] {
  const normalized = exportText.replace(/^\uFEFF/, "");
  const lines = normalized.split(/\r?\n/);
  assert(lines[0] === "sep=;", "export must start with Excel sep hint");
  return lines.slice(1).filter((l) => l.length > 0);
}

const base = `https://base-first.ru/a
https://shared-donor.com/x`;

const second = `https://shared-donor.com/y
https://only-in-second.net/z
https://only-in-second.net/w`;

const rows = processCompare(base, second, 1);
assert(rows.length === 3, "compare mode: row count = second list only");
assert(
  rows.every((r) => !r.url.includes("base-first")),
  "compare mode: no URLs from first list in results"
);
assert(
  rows.some((r) => r.url.includes("shared-donor") && r.status === "duplicate"),
  "donor in base → Повтор"
);
assert(
  rows.filter((r) => r.url.includes("only-in-second")).length === 2,
  "both second-list-only URLs present"
);
assert(
  rows
    .filter((r) => r.url.includes("only-in-second"))
    .every((r) => r.status === "duplicate"),
  "same donor twice in new list → both Повтор when allowed=1"
);

const normal = processNormalList(
  `https://a.ru/1\nhttps://b.ru/2\nhttps://a.ru/3`,
  1
);
assert(normal.length === 3, "normal mode lists all input lines");
assert(
  normal.filter((r) => r.donor === "a").every((r) => r.status === "duplicate"),
  "repeated donor marks all rows as duplicate"
);
assert(
  normal.find((r) => r.donor === "b")?.status === "unique",
  "single-occurrence donor stays unique"
);

const commaUrl = parseLines(
  "https://example.com/page,-registration-and-official-channels&p=5"
);
assert(commaUrl.length === 1, "comma inside URL stays one row");
assert(
  commaUrl[0]!.includes("-registration-and-official-channels"),
  "comma inside URL preserved"
);

const legacy = parseLines(
  '50,"https://example.com/foo,bar",donor,1,Уникальная'
);
assert(
  legacy.length === 1 && legacy[0] === "https://example.com/foo,bar",
  "legacy CSV row parses quoted URL with comma"
);

const multiOnLine = parseLines("https://a.ru/1, https://b.ru/2");
assert(
  multiOnLine.length === 2,
  "comma-separated URLs on one line → two platforms"
);
assert(
  multiOnLine[0]!.includes("a.ru") && multiOnLine[1]!.includes("b.ru"),
  "both URLs extracted"
);

const csvRoundtrip = rowsToFullCsv(
  processNormalList("https://x.ru/a\nhttps://y.ru/b", 1)
);
const reimported = processNormalList(csvRoundtrip, 1);
assert(
  reimported.length === 2,
  "re-import full CSV ignores header and junk cells"
);
assert(
  reimported.map((r) => r.donor).sort().join() === ["x", "y"].sort().join(),
  "re-import full CSV keeps donors"
);

const unquotedRow = parseLines("3,https://z.ru/path,z,1,Уникальная");
assert(
  unquotedRow.length === 1 && unquotedRow[0] === "https://z.ru/path",
  "unquoted export row parses URL"
);

assert(
  extractDonor("https://forum.yorkbbs.ca/x") === "forum.yorkbbs",
  "donor strips TLD"
);

const stats = computeStats(normal, 1);
assert(
  stats.totalLines === 3 && stats.linesOverLimit === 2,
  "stats count over-limit lines"
);

const withComma: ResultRow[] = [
  {
    index: 1,
    url: "https://example.com/page,-registration&p=5",
    donor: "example",
    repeats: 2,
    status: "duplicate",
  },
  {
    index: 2,
    url: "https://b.ru/y",
    donor: "b",
    repeats: 1,
    status: "unique",
  },
];

const dupOnly = rowsToUrlOnlyExport(
  withComma.filter((r) => r.status === "duplicate")
);
const dupRows = excelSingleColumnRows(dupOnly);
assert(dupRows.length === 1, "duplicates export: one row per duplicate URL");
assert(
  dupRows[0] === "https://example.com/page,-registration&p=5",
  "duplicates export keeps comma inside URL"
);
assert(!dupOnly.includes("Повтор"), "duplicates export has no status column");
assert(!dupOnly.includes('"'), "url-only export has no quotes");

const donorDedup = rowsToUrlOnlyExport(
  [
    ...new Map(
      processNormalList(
        "https://a.ru/1\nhttps://a.ru/2\nhttps://b.ru/3",
        1
      ).map((r) => [r.donor, r])
    ).values(),
  ]
);
const donorRows = excelSingleColumnRows(donorDedup);
assert(donorRows.length === 2, "donors export: one URL per unique donor");
assert(
  donorRows.every((u) => u.startsWith("https://")),
  "donors export: values are URLs not donor keys"
);

const uniqueExport = rowsToUrlOnlyExport(
  normal.filter((r) => r.status === "unique")
);
const uniqueRows = excelSingleColumnRows(uniqueExport);
assert(
  uniqueRows.length === 1 && uniqueRows[0] === "https://b.ru/2",
  "unique export: single unique URL"
);

const full = rowsToFullCsv(withComma);
assert(full.startsWith("строка,площадка"), "full csv keeps metadata header");
assert(full.includes(",example,"), "full csv still has donor column");

assert(
  rowsToUrlOnlyExport([]) === "sep=;\r\n",
  "empty url export is still valid single-column sheet"
);

console.log("logic tests ok");