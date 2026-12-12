/**
 * Web: localStorage-backed My Story.
 */

import type { PatientStory } from '../types/clinicIntake';
import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
  scheduleVaultHostPushFromStore,
} from './webLocalMap';

const KEY = 'healthcare.web.patientStory.v1';
const map = loadWebLocalMap<PatientStory>(KEY);

function persist(): void {
  persistWebLocalMap(KEY, map);
}

export async function getPatientStory(
  patientId: string,
): Promise<PatientStory | null> {
  return map.get(patientId) ?? null;
}

export async function setPatientStory(input: {
  patientId: string;
  body: string;
  sourceSummary?: string;
  version?: number;
}): Promise<PatientStory> {
  const existing = map.get(input.patientId);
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
  map.set(row.patientId, row);
  persist();
  scheduleVaultHostPushFromStore();
  return row;
}

export async function listPatientStories(): Promise<PatientStory[]> {
  return [...map.values()];
}

export function __resetPatientStoriesForTests(): void {
  map.clear();
  clearWebLocalMap(KEY);
}
