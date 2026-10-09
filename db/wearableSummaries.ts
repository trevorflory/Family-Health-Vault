/**
 * Wearable daily aggregates — SQLite on native; memory when Jest / DB unavailable.
 * Opt-in import only — never silent sync.
 */

import {
  pruneWearableAggregates,
  wearableSbarBullets,
  type WearableDailyAggregate,
} from '../services/wearables/retentionPolicy';

const store = new Map<string, WearableDailyAggregate[]>();

function isJest(): boolean {
  return typeof process !== 'undefined' && Boolean(process.env.JEST_WORKER_ID);
}

async function getDb() {
  if (isJest()) return null;
  try {
    const { getHealthcareDb } = await import('./client');
    const db = await getHealthcareDb();
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS WearableAggregates (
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

async function loadFromDb(patientId: string): Promise<WearableDailyAggregate[]> {
  if (store.has(patientId)) {
    return pruneWearableAggregates(store.get(patientId) ?? [], new Date());
  }
  const db = await getDb();
  if (!db) return [];
  const row = await db.getFirstAsync<{ payloadJson: string }>(
    'SELECT payloadJson FROM WearableAggregates WHERE patientId = ?',
    [patientId],
  );
  if (!row?.payloadJson) return [];
  try {
    const rows = JSON.parse(row.payloadJson) as WearableDailyAggregate[];
    const pruned = pruneWearableAggregates(rows, new Date());
    store.set(patientId, pruned);
    return pruned;
  } catch {
    return [];
  }
}

async function persist(patientId: string, rows: WearableDailyAggregate[]) {
  store.set(patientId, rows);
  const db = await getDb();
  if (!db) return;
  await db.runAsync(
    `INSERT INTO WearableAggregates (patientId, payloadJson, updatedAt)
     VALUES (?, ?, ?)
     ON CONFLICT(patientId) DO UPDATE SET
       payloadJson = excluded.payloadJson,
       updatedAt = excluded.updatedAt`,
    [patientId, JSON.stringify(rows), new Date().toISOString()],
  );
}

export async function listWearableAggregates(
  patientId: string,
): Promise<WearableDailyAggregate[]> {
  return loadFromDb(patientId);
}

export async function upsertWearableAggregates(
  patientId: string,
  rows: WearableDailyAggregate[],
): Promise<WearableDailyAggregate[]> {
  const existing = await loadFromDb(patientId);
  const merged = [...existing];
  for (const row of rows) {
    const idx = merged.findIndex(
      (r) => r.metric === row.metric && r.dayKey === row.dayKey,
    );
    if (idx >= 0) merged[idx] = row;
    else merged.push(row);
  }
  const pruned = pruneWearableAggregates(merged, new Date());
  await persist(patientId, pruned);
  return pruned;
}

export async function clearWearableAggregates(patientId: string): Promise<void> {
  store.delete(patientId);
  const db = await getDb();
  if (!db) return;
  await db.runAsync('DELETE FROM WearableAggregates WHERE patientId = ?', [
    patientId,
  ]);
}

export async function wearableBulletsForPatient(
  patientId: string,
): Promise<string[]> {
  const rows = await listWearableAggregates(patientId);
  return wearableSbarBullets(rows, new Date());
}

export function __resetWearableStoreForTests(): void {
  store.clear();
}
