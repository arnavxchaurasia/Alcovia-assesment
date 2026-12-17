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

export function parseTimestampMs(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? null : ms;
}
