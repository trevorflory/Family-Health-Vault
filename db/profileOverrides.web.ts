/**
 * Web profile overrides — localStorage + vault host push for dogfood review.
 * Includes household tile fields so caregivers can rename demo people.
 */

import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
  scheduleVaultHostPushFromStore,
} from './webLocalMap';

export interface ProfileOverride {
  patientId: string;
  preferredName?: string;
  /** Short tile / digest label (e.g. Dad → Grandpa). */
  nickname?: string;
  ageYears?: number;
  city?: string;
  /** Hide from Home / My Family tiles (demo slots you are not using). */
  hidden?: boolean;
  conditionsText?: string;
  allergiesText?: string;
  updatedAt: string;
}

const KEY = 'healthcare.web.profileOverrides.v1';
const map = loadWebLocalMap<ProfileOverride>(KEY);

function persist(): void {
  persistWebLocalMap(KEY, map);
}

export function getProfileOverrideSync(
  patientId: string,
): ProfileOverride | null {
  return map.get(patientId) ?? null;
}

export async function getProfileOverride(
  patientId: string,
): Promise<ProfileOverride | null> {
  return getProfileOverrideSync(patientId);
}

export async function setProfileOverride(
  input: Omit<ProfileOverride, 'updatedAt'> & { updatedAt?: string },
): Promise<ProfileOverride> {
  const ageRaw = input.ageYears;
  const ageYears =
    typeof ageRaw === 'number' && Number.isFinite(ageRaw) && ageRaw > 0
      ? Math.round(ageRaw)
      : undefined;
  const row: ProfileOverride = {
    patientId: input.patientId,
    preferredName: input.preferredName?.trim() || undefined,
    nickname: input.nickname?.trim() || undefined,
    ageYears,
    city: input.city?.trim() || undefined,
    hidden: input.hidden === true ? true : undefined,
    conditionsText: input.conditionsText?.trim() || undefined,
    allergiesText: input.allergiesText?.trim() || undefined,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
  };
  map.set(input.patientId, row);
  persist();
  scheduleVaultHostPushFromStore();
  return row;
}

export async function clearProfileOverride(patientId: string): Promise<void> {
  map.delete(patientId);
  persist();
  scheduleVaultHostPushFromStore();
}

export function __resetProfileOverridesForTests(): void {
  map.clear();
  clearWebLocalMap(KEY);
}
