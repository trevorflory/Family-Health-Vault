/**
 * Web appointments store — localStorage + vault host push for multi-device dogfood.
 */

import type { DigestAppointment } from '../types/digest';
import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
  scheduleVaultHostPushFromStore,
} from './webLocalMap';

interface AppointmentRow extends DigestAppointment {
  patientId: string;
  updatedAt: string;
}

const STORAGE_KEY = 'healthcare.web.appointments.v1';
const TOMBSTONE_KEY = 'healthcare.web.appointmentTombstones.v1';
const memoryStore = loadWebLocalMap<AppointmentRow>(STORAGE_KEY);
const tombstoneStore = loadWebLocalMap<{
  appointmentId: string;
  patientId: string;
  deletedAt: string;
}>(TOMBSTONE_KEY);

function persist(): void {
  persistWebLocalMap(STORAGE_KEY, memoryStore);
  persistWebLocalMap(TOMBSTONE_KEY, tombstoneStore);
}

function tombstoneKey(appointmentId: string, patientId: string): string {
  return `${patientId}::${appointmentId}`;
}

export async function upsertAppointment(
  patientId: string,
  appointment: DigestAppointment & { updatedAt?: string },
): Promise<DigestAppointment> {
  const incomingUpdatedAt = appointment.updatedAt;
  const existing = memoryStore.get(appointment.appointmentId);
  if (
    incomingUpdatedAt &&
    existing &&
    existing.patientId === patientId &&
    existing.updatedAt > incomingUpdatedAt
  ) {
    return { ...appointment, source: appointment.source ?? 'VAULT' };
  }
  const updatedAt = incomingUpdatedAt ?? new Date().toISOString();
  const source = appointment.source ?? 'VAULT';
  const row: AppointmentRow = {
    ...appointment,
    source,
    patientId,
    updatedAt,
  };
  memoryStore.set(appointment.appointmentId, row);
  tombstoneStore.delete(tombstoneKey(appointment.appointmentId, patientId));
  persist();
  scheduleVaultHostPushFromStore();
  return { ...appointment, source };
}

export async function upsertAppointments(
  patientId: string,
  appointments: DigestAppointment[],
): Promise<DigestAppointment[]> {
  const out: DigestAppointment[] = [];
  for (const a of appointments) {
    out.push(await upsertAppointment(patientId, a));
  }
  return out;
}

export async function listAppointmentsForPatient(
  patientId: string,
): Promise<DigestAppointment[]> {
  return [...memoryStore.values()]
    .filter((r) => r.patientId === patientId)
    .sort(
      (a, b) =>
        new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    )
    .map(({ patientId: _p, updatedAt: _u, ...appt }) => appt);
}

export async function deleteAppointment(appointmentId: string): Promise<void> {
  const existing = memoryStore.get(appointmentId);
  memoryStore.delete(appointmentId);
  const patientId = existing?.patientId ?? '';
  tombstoneStore.set(tombstoneKey(appointmentId, patientId), {
    appointmentId,
    patientId,
    deletedAt: new Date().toISOString(),
  });
  persist();
  scheduleVaultHostPushFromStore();
}

/**
 * Apply a tombstone received via vault-pack sync (last-writer-wins,
 * patient-scoped). A tombstone for a different patient is still recorded
 * without touching the local row.
 */
export async function applyAppointmentTombstone(tombstone: {
  appointmentId: string;
  patientId: string;
  deletedAt: string;
}): Promise<boolean> {
  const existing = memoryStore.get(tombstone.appointmentId);
  const patientId = tombstone.patientId || existing?.patientId || '';
  const key = tombstoneKey(tombstone.appointmentId, patientId);
  const prior = tombstoneStore.get(key);
  if (prior && prior.deletedAt >= tombstone.deletedAt) {
    return true;
  }
  const patientMismatch = Boolean(
    tombstone.patientId &&
      existing?.patientId &&
      existing.patientId !== tombstone.patientId,
  );
  if (
    existing &&
    !patientMismatch &&
    existing.updatedAt > tombstone.deletedAt
  ) {
    return false;
  }
  if (!patientMismatch) {
    memoryStore.delete(tombstone.appointmentId);
  }
  tombstoneStore.set(key, {
    appointmentId: tombstone.appointmentId,
    patientId,
    deletedAt: tombstone.deletedAt,
  });
  persist();
  scheduleVaultHostPushFromStore();
  return true;
}

export async function listAppointmentTombstones(): Promise<
  Array<{ appointmentId: string; patientId: string; deletedAt: string }>
> {
  return [...tombstoneStore.values()];
}

export async function clearAppointmentTombstone(
  appointmentId: string,
  patientId = '',
): Promise<void> {
  tombstoneStore.delete(tombstoneKey(appointmentId, patientId));
  persist();
}

/** Rows including updatedAt — used by vault-pack export for LWW import. */
export async function listAppointmentRowsForPatient(
  patientId: string,
): Promise<Array<DigestAppointment & { patientId: string; updatedAt: string }>> {
  return [...memoryStore.values()]
    .filter((r) => r.patientId === patientId)
    .sort(
      (a, b) =>
        new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    )
    .map((row) => ({ ...row }));
}

export function __resetAppointmentsForTests(): void {
  memoryStore.clear();
  tombstoneStore.clear();
  clearWebLocalMap(STORAGE_KEY);
  clearWebLocalMap(TOMBSTONE_KEY);
}
