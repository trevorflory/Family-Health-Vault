/**
 * Pure conflict / freshness helpers for vault pack rows.
 * Scaffolding only — does not change import merge behavior yet.
 */

/** True when candidate timestamp is strictly newer than current. */
export function isIsoTimestampNewer(
  candidate: string | null | undefined,
  current: string | null | undefined,
): boolean {
  if (!candidate) return false;
  if (!current) return true;
  const a = Date.parse(candidate);
  const b = Date.parse(current);
  if (Number.isNaN(a)) return false;
  if (Number.isNaN(b)) return true;
  return a > b;
}

/**
 * Prefer the row with the newer updatedAt. Equal / missing → keep current.
 * Does not mutate; dogfood may later replace last-write-wins with this.
 */
export function preferNewerByUpdatedAt<
  T extends { updatedAt?: string | null },
>(current: T | null | undefined, candidate: T): T {
  if (!current) return candidate;
  return isIsoTimestampNewer(candidate.updatedAt, current.updatedAt)
    ? candidate
    : current;
}

/** Summarize whether a pack export is stale vs a local watermark. */
export function packFreshness(
  packExportedAt: string | null | undefined,
  localWatermarkAt: string | null | undefined,
): 'missing' | 'newer' | 'equal_or_older' {
  if (!packExportedAt) return 'missing';
  if (!localWatermarkAt) return 'newer';
  if (isIsoTimestampNewer(packExportedAt, localWatermarkAt)) return 'newer';
  return 'equal_or_older';
}
