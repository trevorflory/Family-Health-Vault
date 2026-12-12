/**
 * Longitudinal My Story — native SQLite.
 */

import { getHealthcareDb } from './client';
import type { PatientStory } from '../types/clinicIntake';

const DDL = `
CREATE TABLE IF NOT EXISTS PatientStories (
  patientId TEXT PRIMARY KEY NOT NULL,
  body TEXT NOT NULL,
  sourceSummary TEXT,
  version INTEGER NOT NULL,
  updatedAt TEXT NOT NULL
);
`;

async function ensureTable(): Promise<void> {
  const db = await getHealthcareDb();
  await db.execAsync(DDL);
}

export async function getPatientStory(
  patientId: string,
): Promise<PatientStory | null> {
  await ensureTable();
  const db = await getHealthcareDb();
  const row = await db.getFirstAsync<{
    body: string;
    sourceSummary: string | null;
    version: number;
    updatedAt: string;
  }>('SELECT body, sourceSummary, version, updatedAt FROM PatientStories WHERE patientId = ?', [
    patientId,
  ]);
  if (!row) return null;
  return {
    patientId,
    body: row.body,
    sourceSummary: row.sourceSummary ?? undefined,
    version: row.version,
    updatedAt: row.updatedAt,
  };
}

export async function setPatientStory(input: {
  patientId: string;
  body: string;
  sourceSummary?: string;
  /** When set, use absolute version (import); else increment. */
  version?: number;
}): Promise<PatientStory> {
  await ensureTable();
  const existing = await getPatientStory(input.patientId);
  const row: PatientStory = {
    patientId: input.patientId,
    body: input.body.trim(),
    sourceSummary: input.sourceSummary?.trim() || undefined,
    version:
      typeof input.version === 'number'
        ? input.version
        : (existing?.version ?? 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  const db = await getHealthcareDb();
  await db.runAsync(
    `INSERT INTO PatientStories (patientId, body, sourceSummary, version, updatedAt)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(patientId) DO UPDATE SET
       body = excluded.body,
       sourceSummary = excluded.sourceSummary,
       version = excluded.version,
       updatedAt = excluded.updatedAt`,
    [
      row.patientId,
      row.body,
      row.sourceSummary ?? null,
      row.version,
      row.updatedAt,
    ],
  );
  return row;
}

export async function listPatientStories(): Promise<PatientStory[]> {
  await ensureTable();
  const db = await getHealthcareDb();
  const rows = await db.getAllAsync<{
    patientId: string;
    body: string;
    sourceSummary: string | null;
    version: number;
    updatedAt: string;
  }>('SELECT patientId, body, sourceSummary, version, updatedAt FROM PatientStories');
  return rows.map((r) => ({
    patientId: r.patientId,
    body: r.body,
    sourceSummary: r.sourceSummary ?? undefined,
    version: r.version,
    updatedAt: r.updatedAt,
  }));
}
