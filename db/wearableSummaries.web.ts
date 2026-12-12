/**
 * Web wearable store — localStorage + optional vault host push.
 */

import {
  pruneWearableAggregates,
  wearableSbarBullets,
  type WearableDailyAggregate,
} from '../services/wearables/retentionPolicy';
import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
  scheduleVaultHostPushFromStore,
} from './webLocalMap';

const KEY = 'healthcare.web.wearableAggregates.v1';
const store = loadWebLocalMap<WearableDailyAggregate[]>(KEY);

function persist(): void {
  persistWebLocalMap(KEY, store);
}

export async function listWearableAggregates(
  patientId: string,
): Promise<WearableDailyAggregate[]> {
  return pruneWearableAggregates(store.get(patientId) ?? [], new Date());
}

export async function upsertWearableAggregates(
  patientId: string,
  rows: WearableDailyAggregate[],
): Promise<WearableDailyAggregate[]> {
  const existing = store.get(patientId) ?? [];
  const merged = [...existing];
  for (const row of rows) {
    const idx = merged.findIndex(
      (r) => r.metric === row.metric && r.dayKey === row.dayKey,
    );
    if (idx >= 0) merged[idx] = row;
    else merged.push(row);
  }
  const pruned = pruneWearableAggregates(merged, new Date());
  store.set(patientId, pruned);
  persist();
  scheduleVaultHostPushFromStore();
  return pruned;
}

export async function clearWearableAggregates(patientId: string): Promise<void> {
  store.delete(patientId);
  persist();
  scheduleVaultHostPushFromStore();
}

export async function wearableBulletsForPatient(
  patientId: string,
): Promise<string[]> {
  const rows = await listWearableAggregates(patientId);
  return wearableSbarBullets(rows, new Date());
}

export function __resetWearableStoreForTests(): void {
  store.clear();
  clearWebLocalMap(KEY);
}
