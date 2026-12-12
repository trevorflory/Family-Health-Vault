/**
 * Web MedicalEvents store — localStorage + vault host push for multi-device dogfood.
 */

import type {
  MedicalEventRecord,
  SaveMedicalEventInput,
} from '../types/db';
import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
  scheduleVaultHostPushFromStore,
} from './webLocalMap';

const STORAGE_KEY = 'healthcare.web.medicalEvents.v2';
const memoryStore = loadWebLocalMap<MedicalEventRecord>(STORAGE_KEY);

function persist(): void {
  persistWebLocalMap(STORAGE_KEY, memoryStore);
}

function newId(): string {
  return `me_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeRecord(row: MedicalEventRecord): MedicalEventRecord {
  return {
    ...row,
    sourceType: row.sourceType ?? 'OCR',
    sourceAuthorityId: row.sourceAuthorityId ?? null,
    externalId: row.externalId ?? null,
    lastSyncedAt: row.lastSyncedAt ?? null,
  };
}

export async function saveMedicalEvent(
  input: SaveMedicalEventInput,
): Promise<MedicalEventRecord> {
  const now = new Date().toISOString();
  const id = input.id ?? newId();
  const existing = memoryStore.get(id);

  const record: MedicalEventRecord = normalizeRecord({
    id,
    patientId: input.patientId,
    kind: input.kind,
    sourceUri: input.sourceUri ?? null,
    rawText: input.rawText,
    parsedJson: JSON.stringify(input.parsed),
    status: input.status,
    sourceType: input.sourceType ?? 'OCR',
    sourceAuthorityId: input.sourceAuthorityId ?? null,
    externalId: input.externalId ?? null,
    lastSyncedAt: input.lastSyncedAt ?? null,
    createdAt: input.createdAt ?? existing?.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
  });

  memoryStore.set(id, record);
  persist();
  scheduleVaultHostPushFromStore();
  return record;
}

/** Upsert a full row (vault pack import — preserves parsedJson). */
export async function upsertMedicalEventRecord(
  row: MedicalEventRecord,
): Promise<MedicalEventRecord> {
  const existing = memoryStore.get(row.id);
  const record = normalizeRecord({
    ...row,
    createdAt: existing?.createdAt ?? row.createdAt,
    updatedAt: row.updatedAt || new Date().toISOString(),
  });
  memoryStore.set(record.id, record);
  persist();
  scheduleVaultHostPushFromStore();
  return record;
}

export async function listMedicalEventsForPatient(
  patientId: string,
): Promise<MedicalEventRecord[]> {
  return [...memoryStore.values()]
    .filter((r) => r.patientId === patientId)
    .map(normalizeRecord)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listAllMedicalEvents(): Promise<MedicalEventRecord[]> {
  return [...memoryStore.values()]
    .map(normalizeRecord)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getMedicalEventById(
  id: string,
): Promise<MedicalEventRecord | null> {
  const row = memoryStore.get(id);
  return row ? normalizeRecord(row) : null;
}

export async function findMedicalEventByExternalId(
  patientId: string,
  externalId: string,
): Promise<MedicalEventRecord | null> {
  for (const row of memoryStore.values()) {
    if (row.patientId === patientId && row.externalId === externalId) {
      return normalizeRecord(row);
    }
  }
  return null;
}

export function __resetMedicalEventsForTests(): void {
  memoryStore.clear();
  clearWebLocalMap(STORAGE_KEY);
}
