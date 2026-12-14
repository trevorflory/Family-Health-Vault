/**
 * Vault pack domain slices — seams for export/import so backends can swap later.
 * Current adapters call existing db/* modules; keep VaultPackV1 JSON stable.
 */

import {
  applyAgendaClearedMark,
  listAgendaDoneMarks,
  listAgendaItemsCleared,
  markAgendaItemDone,
  type AgendaClearedMark,
  type AgendaDoneMark,
} from '../db/agendaMarks';
import {
  applyAppointmentTombstone,
  listAppointmentRowsForPatient,
  listAppointmentTombstones,
  upsertAppointment,
  type AppointmentTombstone,
} from '../db/appointments';
import { listAllFOIRequests, saveFOIRequest } from '../db/foiRequests';
import {
  listAllMedicalEvents,
  upsertMedicalEventRecord,
} from '../db/medicalEvents';
import {
  applyMedDoseClearedMark,
  listMedDoseMarksCleared,
  listMedDoseMarksForDate,
  markMedDosesGiven,
  type MedDoseClearedMark,
  type MedDoseMark,
} from '../db/medDoses';
import {
  listUploadGrants,
  registerUploadGrant,
  type CaregiverUploadGrant,
} from './caregiverUploadLink';
import { listPatientStories, setPatientStory } from '../db/patientStory';
import {
  getProfileOverride,
  setProfileOverride,
  type ProfileOverride,
} from '../db/profileOverrides';
import {
  getVaultMedOverrides,
  setVaultMedOverrides,
} from '../db/vaultMedOverrides';
import {
  listVisitGoals,
  setVisitGoals,
  type VisitGoalDraft,
} from '../db/visitGoals';
import { listVisitIdentities, setVisitIdentity } from '../db/visitIdentity';
import {
  listWearableAggregates,
  upsertWearableAggregates,
} from '../db/wearableSummaries';
import type { PatientStory, VisitIdentity } from '../types/clinicIntake';
import type { MedicalEventRecord } from '../types/db';
import type { DigestAppointment } from '../types/digest';
import type { FOIRequestPayload, FOIRequestRecord } from '../types/foiPayload';
import type { MedicationRecord } from '../types/triage811';
import type { WearableDailyAggregate } from './wearables/retentionPolicy';

export type PackAppliedTag = string;

/** Opt-in: set EXPO_PUBLIC_VAULT_PACK_VISIT_GOALS=1 to include goals on export. */
export function includeVisitGoalsInPackExport(): boolean {
  return (
    typeof process !== 'undefined' &&
    process.env.EXPO_PUBLIC_VAULT_PACK_VISIT_GOALS === '1'
  );
}

export interface VaultPackDomainSlices {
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
  foiRequests: FOIRequestRecord[];
  medDoseMarksToday: MedDoseMark[];
  medicalEvents: MedicalEventRecord[];
  /** Optional — absent on older packs; import always tolerates. */
  visitGoals?: VisitGoalDraft[];
  /** Deletion markers so removes propagate instead of resurrecting. */
  appointmentTombstones?: AppointmentTombstone[];
  agendaClearedToday?: AgendaClearedMark[];
  medDoseClearedToday?: MedDoseClearedMark[];
  /** Live upload-link grants so forwarded links resolve on paired devices. */
  uploadGrants?: CaregiverUploadGrant[];
}

/** Cleared-mark tombstones younger than this still ship in packs. */
const CLEARED_TOMBSTONE_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

export async function exportPackDomainSlices(
  patientIds: string[],
  dateKey: string,
): Promise<VaultPackDomainSlices> {
  const profileOverrides: ProfileOverride[] = [];
  const medOverrides: Array<{ patientId: string; meds: MedicationRecord[] }> =
    [];
  const appointments: Array<DigestAppointment & { patientId: string }> = [];
  const wearables: Array<{ patientId: string; rows: WearableDailyAggregate[] }> =
    [];

  for (const patientId of patientIds) {
    const ov = await getProfileOverride(patientId);
    if (ov) profileOverrides.push(ov);
    const meds = await getVaultMedOverrides(patientId);
    if (meds) medOverrides.push({ patientId, meds });
    const appts = await listAppointmentRowsForPatient(patientId);
    for (const a of appts) {
      appointments.push({ ...a, patientId });
    }
    const rows = await listWearableAggregates(patientId);
    if (rows.length) wearables.push({ patientId, rows });
  }

  const clearedSinceISO = new Date(
    Date.now() - CLEARED_TOMBSTONE_WINDOW_MS,
  ).toISOString();
  const agendaDoneMarks = await listAgendaDoneMarks(dateKey);
  const slices: VaultPackDomainSlices = {
    visitIdentities: await listVisitIdentities(),
    stories: await listPatientStories(),
    profileOverrides,
    medOverrides,
    appointments,
    wearables,
    agendaDoneToday: agendaDoneMarks.map((m) => m.itemId),
    agendaDoneMarks,
    foiRequests: await listAllFOIRequests(),
    medDoseMarksToday: await listMedDoseMarksForDate(dateKey),
    medicalEvents: (await listAllMedicalEvents()).filter((e) =>
      patientIds.includes(e.patientId),
    ),
    appointmentTombstones: await listAppointmentTombstones(),
    agendaClearedToday: await listAgendaItemsCleared(clearedSinceISO),
    medDoseClearedToday: await listMedDoseMarksCleared(clearedSinceISO),
    uploadGrants: listUploadGrants(),
  };
  if (includeVisitGoalsInPackExport()) {
    slices.visitGoals = (await listVisitGoals()).filter((g) =>
      patientIds.includes(g.patientId),
    );
  }
  return slices;
}

export async function importPackDomainSlices(
  slices: VaultPackDomainSlices,
  options: { exportedAt: string; dateKey: string },
): Promise<PackAppliedTag[]> {
  const applied: PackAppliedTag[] = [];

  for (const id of slices.visitIdentities) {
    if (id?.patientId) {
      await setVisitIdentity(id);
      applied.push(`identity:${id.patientId}`);
    }
  }
  for (const s of slices.stories) {
    if (s?.patientId && typeof s.body === 'string') {
      await setPatientStory({
        patientId: s.patientId,
        body: s.body,
        sourceSummary: s.sourceSummary ?? `Imported pack ${options.exportedAt}`,
        version: s.version,
      });
      applied.push(`story:${s.patientId}`);
    }
  }
  for (const ov of slices.profileOverrides) {
    if (ov?.patientId) {
      await setProfileOverride(ov);
      applied.push(`profile:${ov.patientId}`);
    }
  }
  for (const m of slices.medOverrides) {
    if (m?.patientId && Array.isArray(m.meds)) {
      await setVaultMedOverrides(m.patientId, m.meds);
      applied.push(`meds:${m.patientId}`);
    }
  }
  for (const a of slices.appointments) {
    if (a?.patientId && a.appointmentId) {
      const { patientId, ...rest } = a;
      await upsertAppointment(patientId, rest);
      applied.push(`appt:${a.appointmentId}`);
    }
  }
  for (const t of slices.appointmentTombstones ?? []) {
    if (t?.appointmentId) {
      await applyAppointmentTombstone(t);
      applied.push(`apptTombstone:${t.appointmentId}`);
    }
  }
  for (const w of slices.wearables) {
    if (w?.patientId && Array.isArray(w.rows) && w.rows.length) {
      await upsertWearableAggregates(w.patientId, w.rows);
      applied.push(`wear:${w.patientId}`);
    }
  }
  if (slices.agendaDoneMarks?.length) {
    for (const m of slices.agendaDoneMarks) {
      if (!m?.itemId) continue;
      await markAgendaItemDone({
        itemId: m.itemId,
        dateKey: m.dateKey || options.dateKey,
        markedAt: m.markedAt,
      });
    }
    applied.push('agendaDone');
  } else {
    for (const itemId of slices.agendaDoneToday) {
      await markAgendaItemDone({ itemId, dateKey: options.dateKey });
    }
    if (slices.agendaDoneToday.length) applied.push('agendaDone');
  }
  for (const cleared of slices.agendaClearedToday ?? []) {
    if (cleared?.itemId && cleared.dateKey) {
      await applyAgendaClearedMark(cleared);
      applied.push(`agendaCleared:${cleared.itemId}`);
    }
  }

  for (const row of slices.foiRequests) {
    if (!row?.id || !row.patientId || !row.payloadJson) continue;
    try {
      const payload = JSON.parse(row.payloadJson) as FOIRequestPayload;
      await saveFOIRequest({
        id: row.id,
        patientId: row.patientId,
        payload,
        pdfUri: row.pdfUri,
        status: row.status,
      });
      applied.push(`foi:${row.id}`);
    } catch {
      // skip corrupt FOI rows
    }
  }

  for (const mark of slices.medDoseMarksToday) {
    if (!mark?.patientId || !mark.medicationId || !mark.dateKey) continue;
    await markMedDosesGiven({
      patientId: mark.patientId,
      medicationIds: [mark.medicationId],
      dateKey: mark.dateKey,
      markedAt: mark.markedAt,
    });
    applied.push(`medDose:${mark.id ?? mark.medicationId}`);
  }
  for (const cleared of slices.medDoseClearedToday ?? []) {
    if (cleared?.patientId && cleared.medicationId && cleared.dateKey) {
      await applyMedDoseClearedMark(cleared);
      applied.push(`medDoseCleared:${cleared.medicationId}`);
    }
  }

  for (const grant of slices.uploadGrants ?? []) {
    if (registerUploadGrant(grant)) {
      applied.push('uploadGrant');
    }
  }

  for (const ev of slices.medicalEvents) {
    if (!ev?.id || !ev.patientId || typeof ev.rawText !== 'string') continue;
    if (typeof ev.parsedJson !== 'string' || !ev.kind || !ev.status) continue;
    await upsertMedicalEventRecord({
      id: ev.id,
      patientId: ev.patientId,
      kind: ev.kind,
      sourceUri: ev.sourceUri ?? null,
      rawText: ev.rawText,
      parsedJson: ev.parsedJson,
      status: ev.status,
      sourceType: ev.sourceType ?? 'OCR',
      sourceAuthorityId: ev.sourceAuthorityId ?? null,
      externalId: ev.externalId ?? null,
      lastSyncedAt: ev.lastSyncedAt ?? null,
      createdAt: ev.createdAt ?? new Date().toISOString(),
      updatedAt: ev.updatedAt ?? new Date().toISOString(),
    });
    applied.push(`event:${ev.id}`);
  }

  // Optional slice — always import when present (export is flag-gated).
  for (const g of slices.visitGoals ?? []) {
    if (!g?.patientId || !g.appointmentId || typeof g.goalsText !== 'string') {
      continue;
    }
    await setVisitGoals({
      patientId: g.patientId,
      appointmentId: g.appointmentId,
      goalsText: g.goalsText,
    });
    applied.push(`visitGoal:${g.appointmentId}`);
  }

  return applied;
}

/** Count applied tags by kind prefix (no PHI / ids in debug output). */
export function summarizeAppliedTags(
  applied: PackAppliedTag[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const tag of applied) {
    const kind = tag.split(':')[0] || tag;
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
  return counts;
}
