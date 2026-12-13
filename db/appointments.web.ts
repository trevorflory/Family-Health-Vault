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

export async function upsertAppointment(
  patientId: string,
  appointment: DigestAppointment,
): Promise<DigestAppointment> {
  const updatedAt = new Date().toISOString();
  const source = appointment.source ?? 'VAULT';
  const row: AppointmentRow = {
    ...appointment,
    source,
    patientId,
    updatedAt,
  };
  memoryStore.set(appointment.appointmentId, row);
  tombstoneStore.delete(appointment.appointmentId);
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
  tombstoneStore.set(appointmentId, {
    appointmentId,
    patientId: existing?.patientId ?? '',
    deletedAt: new Date().toISOString(),
  });
  persist();
  scheduleVaultHostPushFromStore();
}

/**
 * Apply a tombstone received via vault-pack sync (last-writer-wins,
 * patient-scoped). Returns false when the local row is newer or belongs
 * to a different patient.
 */
export async function applyAppointmentTombstone(tombstone: {
  appointmentId: string;
  patientId: string;
  deletedAt: string;
}): Promise<boolean> {
  const existing = memoryStore.get(tombstone.appointmentId);
  if (existing) {
    if (
      tombstone.patientId &&
      existing.patientId &&
      existing.patientId !== tombstone.patientId
    ) {
      return false;
    }
    if (existing.updatedAt > tombstone.deletedAt) {
      return false;
    }
  }
  memoryStore.delete(tombstone.appointmentId);
  tombstoneStore.set(tombstone.appointmentId, {
    appointmentId: tombstone.appointmentId,
    patientId: tombstone.patientId || existing?.patientId || '',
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
): Promise<void> {
  tombstoneStore.delete(appointmentId);
  persist();
}

export function __resetAppointmentsForTests(): void {
  memoryStore.clear();
  tombstoneStore.clear();
  clearWebLocalMap(STORAGE_KEY);
  clearWebLocalMap(TOMBSTONE_KEY);
}
