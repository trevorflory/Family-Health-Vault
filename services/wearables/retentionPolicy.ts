/**
 * Wearable metric retention — keep vault tiny; clinical value is trends.
 */

export type WearableMetricKind =
  | 'RESTING_HR'
  | 'HRV'
  | 'SPO2_NIGHTLY'
  | 'SLEEP_HOURS'
  | 'STEPS'
  | 'WALKING_STEADINESS';

export interface WearableRetentionPolicy {
  /** Keep raw samples this many days, then drop. */
  rawDays: number;
  /** Keep daily aggregates this many days. */
  dailyAggregateDays: number;
  /** Keep weekly rollups this many weeks. */
  weeklyRollupWeeks: number;
  /** What SBAR / clinician packet may include. */
  sbarWindowDays: number;
}

export const WEARABLE_RETENTION: Record<WearableMetricKind, WearableRetentionPolicy> =
  {
    RESTING_HR: {
      rawDays: 7,
      dailyAggregateDays: 28,
      weeklyRollupWeeks: 12,
      sbarWindowDays: 14,
    },
    HRV: {
      rawDays: 7,
      dailyAggregateDays: 28,
      weeklyRollupWeeks: 12,
      sbarWindowDays: 14,
    },
    SPO2_NIGHTLY: {
      rawDays: 7,
      dailyAggregateDays: 28,
      weeklyRollupWeeks: 8,
      sbarWindowDays: 7,
    },
    SLEEP_HOURS: {
      rawDays: 7,
      dailyAggregateDays: 28,
      weeklyRollupWeeks: 12,
      sbarWindowDays: 14,
    },
    STEPS: {
      rawDays: 3,
      dailyAggregateDays: 28,
      weeklyRollupWeeks: 12,
      sbarWindowDays: 7,
    },
    WALKING_STEADINESS: {
      rawDays: 0,
      dailyAggregateDays: 28,
      weeklyRollupWeeks: 12,
      sbarWindowDays: 14,
    },
  };

export interface WearableDailyAggregate {
  patientId: string;
  metric: WearableMetricKind;
  dayKey: string;
  value: number;
  unit: string;
  deviceLabel: string;
  source: 'APPLE_HEALTH' | 'HEALTH_CONNECT' | 'OURA' | 'MANUAL_IMPORT';
}

export interface WearableWeeklyRollup {
  patientId: string;
  metric: WearableMetricKind;
  weekStartKey: string;
  avg: number;
  min: number;
  max: number;
  unit: string;
  deviceLabel: string;
}

/** Pure: drop aggregates older than policy windows. */
export function pruneWearableAggregates(
  rows: WearableDailyAggregate[],
  now: Date = new Date(),
): WearableDailyAggregate[] {
  return rows.filter((r) => {
    const policy = WEARABLE_RETENTION[r.metric];
    const ageMs = now.getTime() - new Date(`${r.dayKey}T12:00:00`).getTime();
    const maxMs = policy.dailyAggregateDays * 86400_000;
    return ageMs <= maxMs;
  });
}

/** SaMD-safe SBAR bullets from recent aggregates. */
export function wearableSbarBullets(
  rows: WearableDailyAggregate[],
  now: Date = new Date(),
): string[] {
  const byMetric = new Map<WearableMetricKind, WearableDailyAggregate[]>();
  for (const r of rows) {
    const policy = WEARABLE_RETENTION[r.metric];
    const ageMs = now.getTime() - new Date(`${r.dayKey}T12:00:00`).getTime();
    if (ageMs > policy.sbarWindowDays * 86400_000) continue;
    const list = byMetric.get(r.metric) ?? [];
    list.push(r);
    byMetric.set(r.metric, list);
  }
  const out: string[] = [];
  for (const [metric, list] of byMetric) {
    const vals = list.map((x) => x.value);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    const unit = list[0]?.unit ?? '';
    const device = list[0]?.deviceLabel ?? 'wearable';
    out.push(
      `Consumer wearable (${device}) · ${metric.replace(/_/g, ' ').toLowerCase()}: avg ${avg.toFixed(1)} ${unit} over ${list.length} day(s) — not clinic-validated; for discussion only.`,
    );
  }
  return out;
}
