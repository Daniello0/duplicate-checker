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

/** Second column of legacy export: N,"url",donor,repeats,status */
function parseLegacyExportRow(line: string): string | null {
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

function parseHttpUrlLine(line: string): string | null {
  const idx = line.search(/https?:\/\//i);
  if (idx < 0) return null;
  return line.slice(idx).replace(/^["']|["']$/g, "").trim();
}

export function parseLines(text: string): string[] {
  const lines: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const legacy = parseLegacyExportRow(trimmed);
    if (legacy) {
      lines.push(legacy);
      continue;
    }

    const httpUrl = parseHttpUrlLine(trimmed);
    if (httpUrl) {
      lines.push(httpUrl);
      continue;
    }

    if (trimmed.includes(",") || trimmed.includes(";")) {
      for (const cell of trimmed.split(/[,;]/)) {
        const c = cell.trim().replace(/^["']|["']$/g, "");
        if (c) lines.push(c);
      }
    } else {
      lines.push(trimmed);
    }
  }
  return lines;
}