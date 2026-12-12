/**
 * Visit Identity — registration fields for clinic / 811 prep.
 * Native: SQLite. Web: session/localStorage map (see .web.ts).
 */

import { getHealthcareDb } from './client';
import type { VisitIdentity } from '../types/clinicIntake';

const DDL = `
CREATE TABLE IF NOT EXISTS VisitIdentity (
  patientId TEXT PRIMARY KEY NOT NULL,
  payloadJson TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
`;

async function ensureTable(): Promise<void> {
  const db = await getHealthcareDb();
  await db.execAsync(DDL);
}

export async function getVisitIdentity(
  patientId: string,
): Promise<VisitIdentity | null> {
  await ensureTable();
  const db = await getHealthcareDb();
  const row = await db.getFirstAsync<{ payloadJson: string }>(
    'SELECT payloadJson FROM VisitIdentity WHERE patientId = ?',
    [patientId],
  );
  if (!row?.payloadJson) return null;
  try {
    return JSON.parse(row.payloadJson) as VisitIdentity;
  } catch {
    return null;
  }
}

export async function setVisitIdentity(
  input: Omit<VisitIdentity, 'updatedAt'> & { updatedAt?: string },
): Promise<VisitIdentity> {
  await ensureTable();
  const row: VisitIdentity = {
    ...input,
    healthCardNumber: input.healthCardNumber?.trim() || undefined,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
  };
  const db = await getHealthcareDb();
  await db.runAsync(
    `INSERT INTO VisitIdentity (patientId, payloadJson, updatedAt)
     VALUES (?, ?, ?)
     ON CONFLICT(patientId) DO UPDATE SET
       payloadJson = excluded.payloadJson,
       updatedAt = excluded.updatedAt`,
    [row.patientId, JSON.stringify(row), row.updatedAt],
  );
  return row;
}

export async function listVisitIdentities(): Promise<VisitIdentity[]> {
  await ensureTable();
  const db = await getHealthcareDb();
  const rows = await db.getAllAsync<{ payloadJson: string }>(
    'SELECT payloadJson FROM VisitIdentity',
  );
  const out: VisitIdentity[] = [];
  for (const r of rows) {
    try {
      out.push(JSON.parse(r.payloadJson) as VisitIdentity);
    } catch {
      // skip corrupt
    }
  }
  return out;
}
