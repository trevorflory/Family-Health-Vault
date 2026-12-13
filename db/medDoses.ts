import { getHealthcareDb } from './client';

export interface MedDoseMark {
  id: string;
  patientId: string;
  medicationId: string;
  /** YYYY-MM-DD local */
  dateKey: string;
  markedAt: string;
}

const MED_DOSES_DDL = `
CREATE TABLE IF NOT EXISTS MedDoseMarks (
  id TEXT PRIMARY KEY NOT NULL,
  patientId TEXT NOT NULL,
  medicationId TEXT NOT NULL,
  dateKey TEXT NOT NULL,
  markedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_med_doses_patient_date
  ON MedDoseMarks(patientId, dateKey);
`;

const MED_DOSE_TOMBSTONES_DDL = `
CREATE TABLE IF NOT EXISTS MedDoseTombstones (
  id TEXT PRIMARY KEY NOT NULL,
  patientId TEXT NOT NULL,
  medicationId TEXT NOT NULL,
  dateKey TEXT NOT NULL,
  clearedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_med_dose_tombstones_date
  ON MedDoseTombstones(dateKey);
`;

async function ensureTable(): Promise<void> {
  const db = await getHealthcareDb();
  await db.execAsync(`${MED_DOSES_DDL}\n${MED_DOSE_TOMBSTONES_DDL}`);
}

export interface MedDoseClearedMark {
  patientId: string;
  medicationId: string;
  dateKey: string;
  clearedAt: string;
}

function markId(
  patientId: string,
  medicationId: string,
  dateKey: string,
): string {
  return `${patientId}::${dateKey}::${medicationId}`;
}

export async function markMedDosesGiven(input: {
  patientId: string;
  medicationIds: string[];
  dateKey: string;
  markedAt?: string;
}): Promise<MedDoseMark[]> {
  await ensureTable();
  const db = await getHealthcareDb();
  const markedAt = input.markedAt ?? new Date().toISOString();
  const saved: MedDoseMark[] = [];

  for (const medicationId of input.medicationIds) {
    const id = markId(input.patientId, medicationId, input.dateKey);
    const row: MedDoseMark = {
      id,
      patientId: input.patientId,
      medicationId,
      dateKey: input.dateKey,
      markedAt,
    };
    // A newer clear wins over a stale dose mark arriving via sync.
    const tombstone = await db.getFirstAsync<{ clearedAt: string }>(
      `SELECT clearedAt FROM MedDoseTombstones WHERE id = ?`,
      [id],
    );
    if (tombstone && tombstone.clearedAt > markedAt) {
      continue;
    }
    await db.runAsync(
      `INSERT OR REPLACE INTO MedDoseMarks
        (id, patientId, medicationId, dateKey, markedAt)
       VALUES (?, ?, ?, ?, ?)`,
      [row.id, row.patientId, row.medicationId, row.dateKey, row.markedAt],
    );
    await db.runAsync(`DELETE FROM MedDoseTombstones WHERE id = ?`, [
      row.id,
    ]);
    saved.push(row);
  }
  return saved;
}

export async function listMedDosesGiven(
  patientId: string,
  dateKey: string,
): Promise<string[]> {
  await ensureTable();
  const db = await getHealthcareDb();
  const rows = await db.getAllAsync<{ medicationId: string }>(
    `SELECT medicationId FROM MedDoseMarks
     WHERE patientId = ? AND dateKey = ?`,
    [patientId, dateKey],
  );
  return rows.map((r) => r.medicationId);
}

export async function listMedDosesGivenBetween(
  patientId: string,
  fromDateKey: string,
  toDateKey: string,
): Promise<MedDoseMark[]> {
  await ensureTable();
  const db = await getHealthcareDb();
  return db.getAllAsync<MedDoseMark>(
    `SELECT id, patientId, medicationId, dateKey, markedAt
     FROM MedDoseMarks
     WHERE patientId = ? AND dateKey >= ? AND dateKey <= ?
     ORDER BY dateKey ASC`,
    [patientId, fromDateKey, toDateKey],
  );
}

export async function listMedDoseMarksForDate(
  dateKey: string,
): Promise<MedDoseMark[]> {
  await ensureTable();
  const db = await getHealthcareDb();
  return db.getAllAsync<MedDoseMark>(
    `SELECT id, patientId, medicationId, dateKey, markedAt
     FROM MedDoseMarks WHERE dateKey = ? ORDER BY patientId ASC`,
    [dateKey],
  );
}

export async function clearMedDoseGiven(
  patientId: string,
  medicationId: string,
  dateKey: string,
  clearedAt?: string,
): Promise<void> {
  await ensureTable();
  const db = await getHealthcareDb();
  const id = markId(patientId, medicationId, dateKey);
  await db.runAsync(`DELETE FROM MedDoseMarks WHERE id = ?`, [id]);
  await db.runAsync(
    `INSERT OR REPLACE INTO MedDoseTombstones
      (id, patientId, medicationId, dateKey, clearedAt) VALUES (?, ?, ?, ?, ?)`,
    [id, patientId, medicationId, dateKey, clearedAt ?? new Date().toISOString()],
  );
}

/**
 * Apply a cleared dose mark received via vault-pack sync
 * (last-writer-wins). Skipped when the local mark is newer than the clear.
 */
export async function applyMedDoseClearedMark(
  cleared: MedDoseClearedMark,
): Promise<boolean> {
  await ensureTable();
  const db = await getHealthcareDb();
  const id = markId(cleared.patientId, cleared.medicationId, cleared.dateKey);
  const existing = await db.getFirstAsync<{ markedAt: string }>(
    `SELECT markedAt FROM MedDoseMarks WHERE id = ?`,
    [id],
  );
  if (existing && existing.markedAt > cleared.clearedAt) {
    return false;
  }
  const tombstone = await db.getFirstAsync<{ clearedAt: string }>(
    `SELECT clearedAt FROM MedDoseTombstones WHERE id = ?`,
    [id],
  );
  if (tombstone && tombstone.clearedAt >= cleared.clearedAt) {
    return true;
  }
  await clearMedDoseGiven(
    cleared.patientId,
    cleared.medicationId,
    cleared.dateKey,
    cleared.clearedAt,
  );
  return true;
}

export async function listMedDoseMarksCleared(
  sinceISO?: string,
): Promise<MedDoseClearedMark[]> {
  await ensureTable();
  const db = await getHealthcareDb();
  return db.getAllAsync<MedDoseClearedMark>(
    sinceISO
      ? `SELECT patientId, medicationId, dateKey, clearedAt
         FROM MedDoseTombstones WHERE clearedAt >= ?`
      : `SELECT patientId, medicationId, dateKey, clearedAt
         FROM MedDoseTombstones`,
    sinceISO ? [sinceISO] : [],
  );
}

export async function setMedDoseGiven(input: {
  patientId: string;
  medicationId: string;
  dateKey: string;
  given: boolean;
}): Promise<void> {
  if (input.given) {
    await markMedDosesGiven({
      patientId: input.patientId,
      medicationIds: [input.medicationId],
      dateKey: input.dateKey,
    });
  } else {
    await clearMedDoseGiven(
      input.patientId,
      input.medicationId,
      input.dateKey,
    );
  }
}

export function __resetMedDosesForTests(): void {
  // Native tests should reset via shared healthcare DB helper when needed.
}
