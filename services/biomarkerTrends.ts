/**
 * Biomarker trend compilation from confirmed / pending MedicalEvents.
 * Educational context for Insights / digests — not clinical interpretation.
 */

import type { LabResultParsed, MedicalEventRecord, OcrParsedPayload } from '../types/db';
import {
  TREND_BIOMARKER_CODES,
  type LabReferenceBand,
  type TrendBiomarkerCode,
  resolveLabCode,
} from './labCodes';

export type BiomarkerFlag = 'IN_RANGE' | 'OUT_OF_RANGE' | 'UNKNOWN';

export interface BiomarkerPoint {
  code: TrendBiomarkerCode;
  displayName: string;
  value: number;
  units: string;
  observedAt: string;
  eventId: string;
  sourceType: string;
  loinc?: string;
  /** Lab-printed range when present on the OCR/FHIR payload. */
  referenceRange?: string;
  flag: BiomarkerFlag;
  direction?: 'up' | 'down' | 'flat';
}

export interface BiomarkerSeries {
  code: TrendBiomarkerCode;
  displayName: string;
  loinc?: string;
  typicalRef?: LabReferenceBand;
  points: BiomarkerPoint[];
  latestFlag: BiomarkerFlag;
}

function isOcrPayload(parsed: unknown): parsed is OcrParsedPayload {
  return (
    !!parsed &&
    typeof parsed === 'object' &&
    Array.isArray((parsed as OcrParsedPayload).labs)
  );
}

function parseLabs(event: MedicalEventRecord): LabResultParsed[] {
  try {
    const parsed = JSON.parse(event.parsedJson) as unknown;
    if (isOcrPayload(parsed)) return parsed.labs;
  } catch {
    /* ignore */
  }
  return [];
}

function toNumber(value: string): number | null {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
}

/** Parse simple "low-high" or "<x" / ">x" reference strings when present. */
export function parseReferenceRangeBounds(
  referenceRange: string | undefined,
): { low?: number; high?: number } | null {
  if (!referenceRange?.trim()) return null;
  const text = referenceRange.trim();
  const between = text.match(
    /(-?\d+(?:\.\d+)?)\s*[-–to]+\s*(-?\d+(?:\.\d+)?)/i,
  );
  if (between) {
    return {
      low: Number.parseFloat(between[1]!),
      high: Number.parseFloat(between[2]!),
    };
  }
  const lt = text.match(/[≤<]\s*(-?\d+(?:\.\d+)?)/);
  if (lt) return { high: Number.parseFloat(lt[1]!) };
  const gt = text.match(/[≥>]\s*(-?\d+(?:\.\d+)?)/);
  if (gt) return { low: Number.parseFloat(gt[1]!) };
  return null;
}

export function flagAgainstBounds(
  value: number,
  bounds: { low?: number; high?: number } | null | undefined,
): BiomarkerFlag {
  if (!bounds || (bounds.low == null && bounds.high == null)) return 'UNKNOWN';
  if (bounds.low != null && value < bounds.low) return 'OUT_OF_RANGE';
  if (bounds.high != null && value > bounds.high) return 'OUT_OF_RANGE';
  return 'IN_RANGE';
}

function directionBetween(
  prev: number | undefined,
  next: number,
): 'up' | 'down' | 'flat' | undefined {
  if (prev == null) return undefined;
  const delta = next - prev;
  if (Math.abs(delta) < 1e-6) return 'flat';
  return delta > 0 ? 'up' : 'down';
}

/**
 * Build multi-event biomarker series for visit-prep Insights.
 * Includes LAB_RESULT and PORTAL_SCREENSHOT events with structured labs.
 */
export function compileBiomarkerTrends(
  events: MedicalEventRecord[],
  options?: { codes?: readonly TrendBiomarkerCode[] },
): BiomarkerSeries[] {
  const codes = options?.codes ?? TREND_BIOMARKER_CODES;
  const usable = events.filter(
    (e) =>
      (e.status === 'CONFIRMED' || e.status === 'PENDING_REVIEW') &&
      (e.kind === 'LAB_RESULT' ||
        e.kind === 'PORTAL_SCREENSHOT' ||
        e.kind === 'UNSTRUCTURED_DOC'),
  );

  const buckets = new Map<TrendBiomarkerCode, BiomarkerPoint[]>();

  for (const event of usable) {
    for (const lab of parseLabs(event)) {
      const def = resolveLabCode(lab.code ?? lab.testName);
      if (!def) continue;
      if (!codes.includes(def.code as TrendBiomarkerCode)) continue;
      const value = toNumber(lab.value);
      if (value == null) continue;
      const code = def.code as TrendBiomarkerCode;
      const printedBounds = parseReferenceRangeBounds(lab.referenceRange);
      const typical = def.typicalRef
        ? { low: def.typicalRef.low, high: def.typicalRef.high }
        : null;
      const flag = flagAgainstBounds(value, printedBounds ?? typical);
      const point: BiomarkerPoint = {
        code,
        displayName: def.displayName,
        value,
        units: lab.units,
        observedAt: event.lastSyncedAt ?? event.updatedAt ?? event.createdAt,
        eventId: event.id,
        sourceType: event.sourceType ?? 'OCR',
        flag,
        ...(def.loinc ? { loinc: def.loinc } : {}),
        ...(lab.referenceRange ? { referenceRange: lab.referenceRange } : {}),
      };
      const list = buckets.get(code) ?? [];
      list.push(point);
      buckets.set(code, list);
    }
  }

  return codes
    .map((code) => {
      const points = (buckets.get(code) ?? []).sort((a, b) =>
        a.observedAt.localeCompare(b.observedAt),
      );
      for (let i = 0; i < points.length; i++) {
        const prev = points[i - 1]?.value;
        points[i]!.direction = directionBetween(prev, points[i]!.value);
      }
      const def = resolveLabCode(code);
      const latestFlag = points.at(-1)?.flag ?? 'UNKNOWN';
      return {
        code,
        displayName: def?.displayName ?? code,
        ...(def?.loinc ? { loinc: def.loinc } : {}),
        ...(def?.typicalRef ? { typicalRef: def.typicalRef } : {}),
        points,
        latestFlag,
      };
    })
    .filter((s) => s.points.length > 0);
}

export const BIOMARKER_TRENDS_NOTICE =
  'Lab trends are transcribed caregiver records from uploaded or synced documents — not a clinical interpretation, diagnosis, or treatment recommendation.';

/** One-line summary per series for Visit Kit / SBAR attachments. */
export function formatBiomarkerSummaryLines(
  series: BiomarkerSeries[],
): string[] {
  return series.map((s) => {
    const latest = s.points[s.points.length - 1];
    const history =
      s.points.length > 1 ? ` · ${s.points.length} values on file` : '';
    return `${s.displayName}: ${latest.value} ${latest.units}${history}`;
  });
}
