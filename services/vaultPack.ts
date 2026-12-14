/**
 * Encrypted-at-rest optional; plain JSON pack for home-LAN dogfood handoff.
 * Never commit packs with PHI.
 *
 * Domain export/import lives in vaultPackSlices.ts so storage backends can swap later.
 */

import {
  DEMO_CAREGIVER_ID,
  getHousehold,
} from '../data/caregiverHousehold';
import type { VisitIdentity, PatientStory } from '../types/clinicIntake';
import type { MedicalEventRecord } from '../types/db';
import type { DigestAppointment } from '../types/digest';
import type { FOIRequestRecord } from '../types/foiPayload';
import type { MedicationRecord } from '../types/triage811';
import type { ProfileOverride } from '../db/profileOverrides';
import type { MedDoseClearedMark, MedDoseMark } from '../db/medDoses';
import type { AppointmentTombstone } from '../db/appointments';
import type { AgendaClearedMark, AgendaDoneMark } from '../db/agendaMarks';
import type { VisitGoalDraft } from '../db/visitGoals';
import type { CaregiverUploadGrant } from './caregiverUploadLink';
import type { WearableDailyAggregate } from './wearables/retentionPolicy';
import {
  getOrCreateVaultDeviceId,
  recordVaultPullDebug,
} from './vaultPackDebug';
import {
  exportPackDomainSlices,
  importPackDomainSlices,
  summarizeAppliedTags,
} from './vaultPackSlices';
import {
  fetchVaultPackFromHost,
  putVaultPackToHost,
  resolveVaultHostUrl,
} from './vaultHostClient';

/** Additive pack revision — parsers tolerate missing optional meta. */
export const VAULT_PACK_REVISION = 1;

export interface VaultPackV1 {
  version: 1;
  exportedAt: string;
  caregiverId: string;
  /** Optional additive metadata — safe to ignore on older clients. */
  exportedByDeviceId?: string;
  packRevision?: number;
  visitIdentities: VisitIdentity[];
  stories: PatientStory[];
  profileOverrides: ProfileOverride[];
  medOverrides: Array<{ patientId: string; meds: MedicationRecord[] }>;
  appointments: Array<
    DigestAppointment & { patientId: string; updatedAt?: string }
  >;
  wearables: Array<{ patientId: string; rows: WearableDailyAggregate[] }>;
  agendaDoneToday: string[];
  /** Full done-marks with original timestamps — LWW on import. Optional for old packs. */
  agendaDoneMarks?: AgendaDoneMark[];
  /** FOI request rows (payloadJson may contain PHI — local LAN only). */
  foiRequests: FOIRequestRecord[];
  /** Today's med-dose given marks. */
  medDoseMarksToday: MedDoseMark[];
  /** MedicalEvents for household patients (PHI — local LAN only). */
  medicalEvents: MedicalEventRecord[];
  /**
   * Optional. Export only when EXPO_PUBLIC_VAULT_PACK_VISIT_GOALS=1.
   * Import always applies when present.
   */
  visitGoals?: VisitGoalDraft[];
  /** Deletion markers — applied on import so removes propagate. */
  appointmentTombstones?: AppointmentTombstone[];
  agendaClearedToday?: AgendaClearedMark[];
  medDoseClearedToday?: MedDoseClearedMark[];
  /** Live upload-link grants — forwarded links resolve on paired devices. */
  uploadGrants?: CaregiverUploadGrant[];
}

function localDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function householdPatientIds(): string[] {
  const household = getHousehold(DEMO_CAREGIVER_ID);
  return household?.dependants.map((d) => d.dependant.patientId) ?? [];
}

export async function exportVaultPack(): Promise<VaultPackV1> {
  const patientIds = householdPatientIds();
  const dateKey = localDateKey();
  const slices = await exportPackDomainSlices(patientIds, dateKey);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    caregiverId: DEMO_CAREGIVER_ID,
    exportedByDeviceId: getOrCreateVaultDeviceId(),
    packRevision: VAULT_PACK_REVISION,
    ...slices,
  };
}

export function vaultPackToJson(pack: VaultPackV1): string {
  return JSON.stringify(pack, null, 2);
}

export function parseVaultPack(raw: unknown): VaultPackV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<VaultPackV1>;
  if (o.version !== 1) return null;
  return {
    version: 1,
    exportedAt: o.exportedAt ?? new Date().toISOString(),
    caregiverId: o.caregiverId ?? DEMO_CAREGIVER_ID,
    exportedByDeviceId:
      typeof o.exportedByDeviceId === 'string'
        ? o.exportedByDeviceId
        : undefined,
    packRevision:
      typeof o.packRevision === 'number' ? o.packRevision : undefined,
    visitIdentities: Array.isArray(o.visitIdentities) ? o.visitIdentities : [],
    stories: Array.isArray(o.stories) ? o.stories : [],
    profileOverrides: Array.isArray(o.profileOverrides)
      ? o.profileOverrides
      : [],
    medOverrides: Array.isArray(o.medOverrides) ? o.medOverrides : [],
    appointments: Array.isArray(o.appointments) ? o.appointments : [],
    wearables: Array.isArray(o.wearables) ? o.wearables : [],
    agendaDoneToday: Array.isArray(o.agendaDoneToday) ? o.agendaDoneToday : [],
    agendaDoneMarks: Array.isArray(o.agendaDoneMarks)
      ? o.agendaDoneMarks
      : undefined,
    foiRequests: Array.isArray(o.foiRequests) ? o.foiRequests : [],
    medDoseMarksToday: Array.isArray(o.medDoseMarksToday)
      ? o.medDoseMarksToday
      : [],
    medicalEvents: Array.isArray(o.medicalEvents) ? o.medicalEvents : [],
    visitGoals: Array.isArray(o.visitGoals) ? o.visitGoals : undefined,
    appointmentTombstones: Array.isArray(o.appointmentTombstones)
      ? o.appointmentTombstones
      : undefined,
    agendaClearedToday: Array.isArray(o.agendaClearedToday)
      ? o.agendaClearedToday
      : undefined,
    medDoseClearedToday: Array.isArray(o.medDoseClearedToday)
      ? o.medDoseClearedToday
      : undefined,
    uploadGrants: Array.isArray(o.uploadGrants) ? o.uploadGrants : undefined,
  };
}

/** Apply a pack into local stores (merge / overwrite by id). */
export async function importVaultPack(raw: unknown): Promise<{
  ok: boolean;
  applied: string[];
}> {
  const pack = parseVaultPack(raw);
  if (!pack) return { ok: false, applied: [] };
  const applied = await importPackDomainSlices(pack, {
    exportedAt: pack.exportedAt,
    dateKey: localDateKey(),
  });
  return { ok: true, applied };
}

let pushTimer: ReturnType<typeof setTimeout> | null = null;
let suppressPush = false;

/** Debounced push of full local pack to mini PC vault host. */
export function scheduleVaultHostPush(delayMs = 800): void {
  if (suppressPush) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    void (async () => {
      const url = resolveVaultHostUrl();
      if (!url) return;
      try {
        const pack = await exportVaultPack();
        await putVaultPackToHost(pack, url);
      } catch {
        // Host down — local stores remain source of truth for this device.
      }
    })();
  }, delayMs);
}

/** Pull pack from host and hydrate local stores (web multi-device dogfood). */
export async function pullVaultPackFromHost(): Promise<{
  ok: boolean;
  applied: string[];
  host: string | null;
}> {
  const host = resolveVaultHostUrl();
  if (!host) {
    recordVaultPullDebug({
      host: null,
      ok: false,
      applied: [],
      appliedKinds: {},
    });
    return { ok: false, applied: [], host: null };
  }
  const raw = await fetchVaultPackFromHost(host);
  if (!raw || !(raw as { version?: number }).version) {
    recordVaultPullDebug({
      host,
      ok: false,
      applied: [],
      appliedKinds: {},
    });
    return { ok: false, applied: [], host };
  }
  suppressPush = true;
  try {
    const result = await importVaultPack(raw);
    const pack = parseVaultPack(raw);
    recordVaultPullDebug({
      host,
      ok: result.ok,
      applied: result.applied,
      packExportedAt: pack?.exportedAt ?? null,
      appliedKinds: summarizeAppliedTags(result.applied),
    });
    return { ...result, host };
  } finally {
    suppressPush = false;
  }
}
