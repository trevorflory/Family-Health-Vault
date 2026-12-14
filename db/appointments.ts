/**
 * Vault appointments (manual + calendar ICS import).
 * Native: SQLite; Web: appointments.web.ts.
 */

import type { DigestAppointment } from '../types/digest';
import { getHealthcareDb } from './client';

export interface AppointmentRecord extends DigestAppointment {
  patientId: string;
  updatedAt: string;
}

const APPOINTMENTS_DDL = `
CREATE TABLE IF NOT EXISTS Appointments (
  appointmentId TEXT PRIMARY KEY NOT NULL,
  patientId TEXT NOT NULL,
  title TEXT NOT NULL,
  startsAt TEXT NOT NULL,
  endsAt TEXT,
  location TEXT NOT NULL,
  preparationAlert TEXT NOT NULL,
  clinicianName TEXT,
  source TEXT NOT NULL,
  externalCalendarEventId TEXT,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_appointments_patient
  ON Appointments(patientId);
CREATE INDEX IF NOT EXISTS idx_appointments_starts
  ON Appointments(startsAt);
`;

const APPOINTMENT_TOMBSTONES_DDL = `
CREATE TABLE IF NOT EXISTS AppointmentTombstones (
  appointmentId TEXT NOT NULL,
  patientId TEXT NOT NULL,
  deletedAt TEXT NOT NULL,
  PRIMARY KEY (patientId, appointmentId)
);
`;

let tombstonesSchemaChecked = false;

async function ensureTable(): Promise<void> {
  const db = await getHealthcareDb();
  await db.execAsync(`${APPOINTMENTS_DDL}\n${APPOINTMENT_TOMBSTONES_DDL}`);
  if (tombstonesSchemaChecked) return;
  tombstonesSchemaChecked = true;
  // One-time migration: early tombstone builds used appointmentId as the
  // sole PK, which cannot hold deletions for two patients sharing an id.
  const cols = await db.getAllAsync<{ name: string; pk: number }>(
    `PRAGMA table_info(AppointmentTombstones)`,
  );
  const pkCols = cols.filter((c) => c.pk > 0).map((c) => c.name);
  if (!(pkCols.includes('patientId') && pkCols.length === 2)) {
    await db.execAsync(
      `DROP TABLE AppointmentTombstones;\n${APPOINTMENT_TOMBSTONES_DDL}`,
    );
  }
}

export interface AppointmentTombstone {
  appointmentId: string;
  patientId: string;
  deletedAt: string;
}

function rowToAppointment(row: AppointmentRecord): DigestAppointment {
  return {
    appointmentId: row.appointmentId,
    title: row.title,
    startsAt: row.startsAt,
    endsAt: row.endsAt ?? undefined,
    location: row.location,
    preparationAlert: row.preparationAlert,
    clinicianName: row.clinicianName ?? undefined,
    source: row.source as DigestAppointment['source'],
    externalCalendarEventId: row.externalCalendarEventId ?? undefined,
  };
}

export async function upsertAppointment(
  patientId: string,
  appointment: DigestAppointment & { updatedAt?: string },
): Promise<DigestAppointment> {
  await ensureTable();
  const db = await getHealthcareDb();
  const incomingUpdatedAt = appointment.updatedAt;
  if (incomingUpdatedAt) {
    const existing = await db.getFirstAsync<{ updatedAt: string }>(
      `SELECT updatedAt FROM Appointments WHERE appointmentId = ?`,
      [appointment.appointmentId],
    );
    if (existing && existing.updatedAt > incomingUpdatedAt) {
      return { ...appointment, source: appointment.source ?? 'VAULT' };
    }
  }
  const updatedAt = incomingUpdatedAt ?? new Date().toISOString();
  const source = appointment.source ?? 'VAULT';
  await db.runAsync(
    `INSERT OR REPLACE INTO Appointments
      (appointmentId, patientId, title, startsAt, endsAt, location,
       preparationAlert, clinicianName, source, externalCalendarEventId, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      appointment.appointmentId,
      patientId,
      appointment.title,
      appointment.startsAt,
      appointment.endsAt ?? null,
      appointment.location,
      appointment.preparationAlert,
      appointment.clinicianName ?? null,
      source,
      appointment.externalCalendarEventId ?? null,
      updatedAt,
    ],
  );
  await db.runAsync(
    `DELETE FROM AppointmentTombstones WHERE appointmentId = ? AND patientId = ?`,
    [appointment.appointmentId, patientId],
  );
  return { ...appointment, source };
}

/** Rows including updatedAt — used by vault-pack export for LWW import. */
export async function listAppointmentRowsForPatient(
  patientId: string,
): Promise<Array<DigestAppointment & { patientId: string; updatedAt: string }>> {
  await ensureTable();
  const db = await getHealthcareDb();
  const rows = await db.getAllAsync<AppointmentRecord>(
    `SELECT appointmentId, patientId, title, startsAt, endsAt, location,
            preparationAlert, clinicianName, source, externalCalendarEventId, updatedAt
     FROM Appointments WHERE patientId = ? ORDER BY startsAt ASC`,
    [patientId],
  );
  return rows.map((row) => ({
    ...rowToAppointment(row),
    patientId: row.patientId,
    updatedAt: row.updatedAt,
  }));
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
  await ensureTable();
  const db = await getHealthcareDb();
  const rows = await db.getAllAsync<AppointmentRecord>(
    `SELECT appointmentId, patientId, title, startsAt, endsAt, location,
            preparationAlert, clinicianName, source, externalCalendarEventId, updatedAt
     FROM Appointments WHERE patientId = ? ORDER BY startsAt ASC`,
    [patientId],
  );
  return rows.map(rowToAppointment);
}

async function recordAppointmentTombstone(
  appointmentId: string,
  patientId: string,
  deletedAt: string,
): Promise<void> {
  const db = await getHealthcareDb();
  await db.runAsync(
    `INSERT INTO AppointmentTombstones
      (appointmentId, patientId, deletedAt) VALUES (?, ?, ?)
     ON CONFLICT(patientId, appointmentId) DO UPDATE SET
       deletedAt = excluded.deletedAt
       WHERE excluded.deletedAt > AppointmentTombstones.deletedAt`,
    [appointmentId, patientId, deletedAt],
  );
}

async function getAppointmentTombstone(
  appointmentId: string,
  patientId: string,
): Promise<{ deletedAt: string } | null> {
  const db = await getHealthcareDb();
  return db.getFirstAsync<{ deletedAt: string }>(
    `SELECT deletedAt FROM AppointmentTombstones
     WHERE appointmentId = ? AND patientId = ?`,
    [appointmentId, patientId],
  );
}

export async function deleteAppointment(appointmentId: string): Promise<void> {
  await ensureTable();
  const db = await getHealthcareDb();
  const existing = await db.getFirstAsync<{
    patientId: string;
  }>(`SELECT patientId FROM Appointments WHERE appointmentId = ?`, [
    appointmentId,
  ]);
  await db.runAsync(`DELETE FROM Appointments WHERE appointmentId = ?`, [
    appointmentId,
  ]);
  await recordAppointmentTombstone(
    appointmentId,
    existing?.patientId ?? '',
    new Date().toISOString(),
  );
}

/**
 * Apply a tombstone received via vault-pack sync.
 * Last-writer-wins per (patientId, appointmentId): skipped when the local
 * row is newer than the deletion. A tombstone for a different patient is
 * still recorded (without touching the local row) so the deletion survives
 * for the patient it actually belongs to.
 */
export async function applyAppointmentTombstone(
  tombstone: AppointmentTombstone,
): Promise<boolean> {
  await ensureTable();
  const db = await getHealthcareDb();
  const existing = await db.getFirstAsync<{
    patientId: string;
    updatedAt: string;
  }>(
    `SELECT patientId, updatedAt FROM Appointments WHERE appointmentId = ?`,
    [tombstone.appointmentId],
  );
  const patientId = tombstone.patientId || existing?.patientId || '';
  const prior = await getAppointmentTombstone(
    tombstone.appointmentId,
    patientId,
  );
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
    await db.runAsync(`DELETE FROM Appointments WHERE appointmentId = ?`, [
      tombstone.appointmentId,
    ]);
  }
  await recordAppointmentTombstone(
    tombstone.appointmentId,
    patientId,
    tombstone.deletedAt,
  );
  return true;
}

export async function clearAppointmentTombstone(
  appointmentId: string,
  patientId = '',
): Promise<void> {
  await ensureTable();
  const db = await getHealthcareDb();
  await db.runAsync(
    `DELETE FROM AppointmentTombstones WHERE appointmentId = ? AND patientId = ?`,
    [appointmentId, patientId],
  );
}

export async function listAppointmentTombstones(): Promise<
  AppointmentTombstone[]
> {
  await ensureTable();
  const db = await getHealthcareDb();
  return db.getAllAsync<AppointmentTombstone>(
    `SELECT appointmentId, patientId, deletedAt FROM AppointmentTombstones`,
  );
}

export function __resetAppointmentsForTests(): void {
  // Table cleared via db reset in integration tests; no-op for unit tests.
}
