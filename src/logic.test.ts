import { processCompare, processNormalList } from "./logic";

function assert(condition: boolean, msg: string): void {
  if (!condition) throw new Error(msg);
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

const normal = processNormalList(
  `https://a.ru/1\nhttps://b.ru/2\nhttps://a.ru/3`,
  1
);
assert(normal.length === 3, "normal mode lists all input lines");

console.log("logic tests ok");