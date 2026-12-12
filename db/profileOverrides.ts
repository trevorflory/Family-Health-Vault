/**
 * Local profile overrides for full-test (not EHR source of truth).
 * Includes household tile fields so caregivers can rename demo people
 * to match their own family for dogfood review.
 *
 * In-memory Map (Jest-safe). Web uses profileOverrides.web.ts (local/session storage).
 * Refresh from Visit Identity / Profile UI each session on native Expo.
 */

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

const store = new Map<string, ProfileOverride>();

export function getProfileOverrideSync(
  patientId: string,
): ProfileOverride | null {
  return store.get(patientId) ?? null;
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
  store.set(input.patientId, row);
  return row;
}

export async function clearProfileOverride(patientId: string): Promise<void> {
  store.delete(patientId);
}

export function __resetProfileOverridesForTests(): void {
  store.clear();
}
