/**
 * Medication overrides — SQLite on native; in-memory when Jest / DB unavailable.
 */

import type { MedicationRecord } from '../types/triage811';

const store = new Map<string, MedicationRecord[]>();

function isJest(): boolean {
  return typeof process !== 'undefined' && Boolean(process.env.JEST_WORKER_ID);
}

async function getDb() {
  if (isJest()) return null;
  try {
    const { getHealthcareDb } = await import('./client');
    const db = await getHealthcareDb();
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS VaultMedOverrides (
        patientId TEXT PRIMARY KEY NOT NULL,
        payloadJson TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      );
    `);
    return db;
  } catch {
    return null;
  }
}

function normalize(meds: MedicationRecord[]): MedicationRecord[] {
  return meds
    .map((m) => ({
      name: m.name.trim(),
      dose: m.dose?.trim() || null,
      frequency: m.frequency?.trim() || null,
    }))
    .filter((m) => m.name.length > 0);
}

export async function getVaultMedOverrides(
  patientId: string,
): Promise<MedicationRecord[] | null> {
  if (store.has(patientId)) {
    return [...(store.get(patientId) ?? [])];
  }
  const db = await getDb();
  if (!db) return null;
  const row = await db.getFirstAsync<{ payloadJson: string }>(
    'SELECT payloadJson FROM VaultMedOverrides WHERE patientId = ?',
    [patientId],
  );
  if (!row?.payloadJson) return null;
  try {
    const meds = JSON.parse(row.payloadJson) as MedicationRecord[];
    store.set(patientId, meds);
    return [...meds];
  } catch {
    return null;
  }
}

export async function setVaultMedOverrides(
  patientId: string,
  meds: MedicationRecord[],
): Promise<void> {
  const next = normalize(meds);
  store.set(patientId, next);
  const db = await getDb();
  if (!db) return;
  await db.runAsync(
    `INSERT INTO VaultMedOverrides (patientId, payloadJson, updatedAt)
     VALUES (?, ?, ?)
     ON CONFLICT(patientId) DO UPDATE SET
       payloadJson = excluded.payloadJson,
       updatedAt = excluded.updatedAt`,
    [patientId, JSON.stringify(next), new Date().toISOString()],
  );
}

export async function clearVaultMedOverrides(patientId: string): Promise<void> {
  store.delete(patientId);
  const db = await getDb();
  if (!db) return;
  await db.runAsync('DELETE FROM VaultMedOverrides WHERE patientId = ?', [
    patientId,
  ]);
}

export function __resetVaultMedOverridesForTests(): void {
  store.clear();
}
