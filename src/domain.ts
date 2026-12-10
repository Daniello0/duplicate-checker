/** Host from URL (protocol, www, path ignored). */
export function extractHost(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(?:https?:\/\/)?(?:www\.)?([^/\n\s,;]+)/i);
  if (!match) return null;
  return match[1].split(":")[0].toLowerCase();
}

/**
 * Donor key: host without domain zone (TLD), per product spec.
 * forum.yorkbbs.ca → forum.yorkbbs, site.ru → site
 */
export function extractDonor(raw: string): string | null {
  const host = extractHost(raw);
  if (!host) return null;
  const parts = host.split(".");
  if (parts.length <= 1) return host;
  return parts.slice(0, -1).join(".");
}

const FULL_CSV_HEADER = "строка,площадка,донор,повторов,статус";

function isFullCsvHeader(line: string): boolean {
  return line.trim() === FULL_CSV_HEADER;
}

/** Quoted URL column: N,"url",donor,repeats,status */
function parseQuotedExportRow(line: string): string | null {
  const m = line.match(/^\d+,/);
  if (!m) return null;
  const rest = line.slice(m[0].length);
  if (!rest.startsWith('"')) return null;
  let out = "";
  for (let i = 1; i < rest.length; i++) {
    const ch = rest[i];
    if (ch === '"') {
      if (rest[i + 1] === '"') {
        out += '"';
        i++;
        continue;
      }
      return out;
    }
    out += ch;
  }
  return null;
}

/** Unquoted URL column: N,https://…,donor,repeats,status (URL without commas). */
function parseUnquotedExportRow(line: string): string | null {
  const m = line.match(
    /^(\d+),(https?:\/\/[^,]+),([^,]+),(\d+),(Повтор|Уникальная)$/
  );
  return m ? m[2] : null;
}

function looksLikePlatform(raw: string): boolean {
  const t = raw.trim().replace(/^["']|["']$/g, "");
  if (!t) return false;
  if (/^https?:\/\//i.test(t)) return true;
  return /^[\w.-]+\.[a-z]{2,}/i.test(t);
}

function findHttpIndices(line: string): number[] {
  const indices: number[] = [];
  const re = /https?:\/\//gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    indices.push(m.index);
  }
  return indices;
}

function extractHttpUrls(line: string): string[] {
  const starts = findHttpIndices(line);
  if (starts.length === 0) return [];

  if (starts.length === 1) {
    return [
      line
        .slice(starts[0])
        .replace(/^["']|["']$/g, "")
        .trim(),
    ];
  }

  const urls: string[] = [];
  for (let i = 0; i < starts.length; i++) {
    const from = starts[i];
    const to = i + 1 < starts.length ? starts[i + 1] : line.length;
    let part = line.slice(from, to).trim();
    part = part.replace(/[,;]\s*$/, "");
    if (part) urls.push(part);
  }
  return urls;
}

function parseLine(line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed || isFullCsvHeader(trimmed)) return [];

  const quoted = parseQuotedExportRow(trimmed);
  if (quoted) return [quoted];

  const unquoted = parseUnquotedExportRow(trimmed);
  if (unquoted) return [unquoted];

  const httpUrls = extractHttpUrls(trimmed);
  if (httpUrls.length > 0) return httpUrls;

  if (trimmed.includes(",") || trimmed.includes(";")) {
    const cells: string[] = [];
    for (const cell of trimmed.split(/[,;]/)) {
      const c = cell.trim().replace(/^["']|["']$/g, "");
      if (c && looksLikePlatform(c)) cells.push(c);
    }
    return cells;
  }

  return looksLikePlatform(trimmed) ? [trimmed] : [];
}

export function parseLines(text: string): string[] {
  const lines: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    lines.push(...parseLine(line));
  }
  return lines;
}