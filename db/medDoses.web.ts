/**
 * Local med-dose “given” marks for digest Mark Meds Given.
 * Web: localStorage + vault host push; Native: SQLite (see medDoses.ts).
 */

import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
  scheduleVaultHostPushFromStore,
} from './webLocalMap';

export interface MedDoseMark {
  id: string;
  patientId: string;
  medicationId: string;
  /** YYYY-MM-DD local */
  dateKey: string;
  markedAt: string;
}

const STORAGE_KEY = 'healthcare.web.medDoses.v1';
const TOMBSTONE_KEY = 'healthcare.web.medDoseTombstones.v1';
const memoryStore = loadWebLocalMap<MedDoseMark>(STORAGE_KEY);
const tombstoneStore = loadWebLocalMap<{
  patientId: string;
  medicationId: string;
  dateKey: string;
  clearedAt: string;
}>(TOMBSTONE_KEY);

function persist(): void {
  persistWebLocalMap(STORAGE_KEY, memoryStore);
  persistWebLocalMap(TOMBSTONE_KEY, tombstoneStore);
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
    const tombstone = tombstoneStore.get(id);
    if (tombstone && tombstone.clearedAt > markedAt) {
      continue;
    }
    memoryStore.set(id, row);
    tombstoneStore.delete(id);
    saved.push(row);
  }
  persist();
  scheduleVaultHostPushFromStore();
  return saved;
}

export async function listMedDosesGiven(
  patientId: string,
  dateKey: string,
): Promise<string[]> {
  return [...memoryStore.values()]
    .filter((r) => r.patientId === patientId && r.dateKey === dateKey)
    .map((r) => r.medicationId);
}

export async function listMedDosesGivenBetween(
  patientId: string,
  fromDateKey: string,
  toDateKey: string,
): Promise<MedDoseMark[]> {
  return [...memoryStore.values()].filter(
    (r) =>
      r.patientId === patientId &&
      r.dateKey >= fromDateKey &&
      r.dateKey <= toDateKey,
  );
}

export async function listMedDoseMarksForDate(
  dateKey: string,
): Promise<MedDoseMark[]> {
  return [...memoryStore.values()].filter((r) => r.dateKey === dateKey);
}

export async function clearMedDoseGiven(
  patientId: string,
  medicationId: string,
  dateKey: string,
  clearedAt?: string,
): Promise<void> {
  const id = markId(patientId, medicationId, dateKey);
  memoryStore.delete(id);
  tombstoneStore.set(id, {
    patientId,
    medicationId,
    dateKey,
    clearedAt: clearedAt ?? new Date().toISOString(),
  });
  persist();
  scheduleVaultHostPushFromStore();
}

/**
 * Apply a cleared dose mark received via vault-pack sync
 * (last-writer-wins). Skipped when the local mark is newer than the clear.
 */
export async function applyMedDoseClearedMark(cleared: {
  patientId: string;
  medicationId: string;
  dateKey: string;
  clearedAt: string;
}): Promise<boolean> {
  const id = markId(cleared.patientId, cleared.medicationId, cleared.dateKey);
  const existing = memoryStore.get(id);
  if (existing && existing.markedAt > cleared.clearedAt) {
    return false;
  }
  const tombstone = tombstoneStore.get(id);
  if (tombstone && tombstone.clearedAt >= cleared.clearedAt) {
    return true;
  }
  memoryStore.delete(id);
  tombstoneStore.set(id, {
    patientId: cleared.patientId,
    medicationId: cleared.medicationId,
    dateKey: cleared.dateKey,
    clearedAt: cleared.clearedAt,
  });
  persist();
  scheduleVaultHostPushFromStore();
  return true;
}

export async function listMedDoseMarksCleared(
  sinceISO?: string,
): Promise<
  Array<{ patientId: string; medicationId: string; dateKey: string; clearedAt: string }>
> {
  return [...tombstoneStore.values()].filter(
    (r) => !sinceISO || r.clearedAt >= sinceISO,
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
  memoryStore.clear();
  tombstoneStore.clear();
  clearWebLocalMap(STORAGE_KEY);
  clearWebLocalMap(TOMBSTONE_KEY);
}
