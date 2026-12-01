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

export function parseLines(text: string): string[] {
  const lines: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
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