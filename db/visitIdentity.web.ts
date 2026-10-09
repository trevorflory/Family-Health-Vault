/**
 * Web: localStorage-backed Visit Identity (survives tab reloads better than session-only).
 */

import type { VisitIdentity } from '../types/clinicIntake';
import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
  scheduleVaultHostPushFromStore,
} from './webLocalMap';

const KEY = 'healthcare.web.visitIdentity.v1';
const map = loadWebLocalMap<VisitIdentity>(KEY);

function persist(): void {
  persistWebLocalMap(KEY, map);
}

export async function getVisitIdentity(
  patientId: string,
): Promise<VisitIdentity | null> {
  return map.get(patientId) ?? null;
}

export async function setVisitIdentity(
  input: Omit<VisitIdentity, 'updatedAt'> & { updatedAt?: string },
): Promise<VisitIdentity> {
  const row: VisitIdentity = {
    ...input,
    healthCardNumber: input.healthCardNumber?.trim() || undefined,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
  };
  map.set(row.patientId, row);
  persist();
  scheduleVaultHostPushFromStore();
  return row;
}

export async function listVisitIdentities(): Promise<VisitIdentity[]> {
  return [...map.values()];
}

export function __resetVisitIdentityForTests(): void {
  map.clear();
  clearWebLocalMap(KEY);
}
