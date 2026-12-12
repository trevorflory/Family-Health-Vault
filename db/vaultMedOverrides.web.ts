/**
 * Web medication overrides — localStorage + vault host push.
 */

import type { MedicationRecord } from '../types/triage811';
import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
  scheduleVaultHostPushFromStore,
} from './webLocalMap';

const STORAGE_KEY = 'healthcare.web.vaultMedOverrides.v1';
const memoryStore = loadWebLocalMap<MedicationRecord[]>(STORAGE_KEY);

function persist(): void {
  persistWebLocalMap(STORAGE_KEY, memoryStore);
}

export async function getVaultMedOverrides(
  patientId: string,
): Promise<MedicationRecord[] | null> {
  const row = memoryStore.get(patientId);
  return row ? [...row] : null;
}

export async function setVaultMedOverrides(
  patientId: string,
  meds: MedicationRecord[],
): Promise<void> {
  memoryStore.set(
    patientId,
    meds
      .map((m) => ({
        name: m.name.trim(),
        dose: m.dose?.trim() || null,
        frequency: m.frequency?.trim() || null,
      }))
      .filter((m) => m.name.length > 0),
  );
  persist();
  scheduleVaultHostPushFromStore();
}

export async function clearVaultMedOverrides(patientId: string): Promise<void> {
  memoryStore.delete(patientId);
  persist();
  scheduleVaultHostPushFromStore();
}

export function __resetVaultMedOverridesForTests(): void {
  memoryStore.clear();
  clearWebLocalMap(STORAGE_KEY);
}
