export function normalizeId(id: string): string {
  return id.trim().toUpperCase();
}

export function normalizeText(value: string): string {
  return value.trim();
}

/**
 * Normalizes a date string to ISO YYYY-MM-DD.
 * Handles both YYYY-MM-DD and DD/MM/YYYY (found in progress_logs.json).
 */
export function normalizeDateString(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const ddmmyyyy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    return `${yyyy}-${mm}-${dd}`;
  }
  return trimmed;
}

export function hasExplicitOffset(raw: string): boolean {
  return /T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}(?::?\d{2})?)$/.test(raw.trim());
}

/**
 * Canonicalizes the timezone offset spelling of an ISO-8601 datetime that
 * already passed hasExplicitOffset: ±HHMM -> ±HH:MM, ±HH -> ±HH:00, Z -> Z.
 * Preserves wall-clock time and offset without converting zones.
 */
export function canonicalizeDatetime(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.endsWith('Z')) {
    return trimmed;
  }
  const hhmm = /([+-]\d{2})(\d{2})$/.exec(trimmed);
  if (hhmm) {
    return `${trimmed.slice(0, hhmm.index)}${hhmm[1]}:${hhmm[2]}`;
  }
  const hhOnly = /([+-]\d{2})$/.exec(trimmed);
  if (hhOnly) {
    return `${trimmed.slice(0, hhOnly.index)}${hhOnly[1]}:00`;
  }
  return trimmed;
}

export function parseTimestampMs(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? null : ms;
}
