/**
 * Non-med Today checklist done marks.
 * Web: localStorage + vault host push; Native: SQLite (see agendaMarks.ts).
 */

import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
  scheduleVaultHostPushFromStore,
} from './webLocalMap';

export interface AgendaDoneMark {
  id: string;
  itemId: string;
  dateKey: string;
  markedAt: string;
}

const STORAGE_KEY = 'healthcare.web.agendaMarks.v1';
const TOMBSTONE_KEY = 'healthcare.web.agendaTombstones.v1';
const memoryStore = loadWebLocalMap<AgendaDoneMark>(STORAGE_KEY);
const tombstoneStore = loadWebLocalMap<{
  itemId: string;
  dateKey: string;
  clearedAt: string;
}>(TOMBSTONE_KEY);

function persist(): void {
  persistWebLocalMap(STORAGE_KEY, memoryStore);
  persistWebLocalMap(TOMBSTONE_KEY, tombstoneStore);
}

function rowId(itemId: string, dateKey: string): string {
  return `${dateKey}::${itemId}`;
}

export async function markAgendaItemDone(input: {
  itemId: string;
  dateKey: string;
  markedAt?: string;
}): Promise<AgendaDoneMark> {
  const markedAt = input.markedAt ?? new Date().toISOString();
  const id = rowId(input.itemId, input.dateKey);
  const row: AgendaDoneMark = {
    id,
    itemId: input.itemId,
    dateKey: input.dateKey,
    markedAt,
  };
  const tombstone = tombstoneStore.get(id);
  if (tombstone && tombstone.clearedAt > markedAt) {
    return row;
  }
  memoryStore.set(id, row);
  tombstoneStore.delete(id);
  persist();
  scheduleVaultHostPushFromStore();
  return row;
}

export async function clearAgendaItemDone(
  itemId: string,
  dateKey: string,
  clearedAt?: string,
): Promise<void> {
  const id = rowId(itemId, dateKey);
  memoryStore.delete(id);
  tombstoneStore.set(id, {
    itemId,
    dateKey,
    clearedAt: clearedAt ?? new Date().toISOString(),
  });
  persist();
  scheduleVaultHostPushFromStore();
}

/**
 * Apply a cleared mark received via vault-pack sync (last-writer-wins).
 * Skipped when the local done-mark is newer than the clear.
 */
export async function applyAgendaClearedMark(cleared: {
  itemId: string;
  dateKey: string;
  clearedAt: string;
}): Promise<boolean> {
  const id = rowId(cleared.itemId, cleared.dateKey);
  const existing = memoryStore.get(id);
  if (existing && existing.markedAt > cleared.clearedAt) {
    return false;
  }
  const tombstone = tombstoneStore.get(id);
  if (tombstone && tombstone.clearedAt >= cleared.clearedAt) {
    return true;
  }
  memoryStore.delete(id);
  tombstoneStore.set(id, {
    itemId: cleared.itemId,
    dateKey: cleared.dateKey,
    clearedAt: cleared.clearedAt,
  });
  persist();
  scheduleVaultHostPushFromStore();
  return true;
}

export async function listAgendaItemsCleared(
  sinceISO?: string,
): Promise<Array<{ itemId: string; dateKey: string; clearedAt: string }>> {
  return [...tombstoneStore.values()].filter(
    (r) => !sinceISO || r.clearedAt >= sinceISO,
  );
}

/** Full done-mark rows including markedAt — vault-pack export. */
export async function listAgendaDoneMarks(
  dateKey: string,
): Promise<AgendaDoneMark[]> {
  return [...memoryStore.values()].filter((r) => r.dateKey === dateKey);
}

export async function listAgendaItemsDone(dateKey: string): Promise<string[]> {
  return [...memoryStore.values()]
    .filter((r) => r.dateKey === dateKey)
    .map((r) => r.itemId);
}

export async function setAgendaItemDone(input: {
  itemId: string;
  dateKey: string;
  done: boolean;
}): Promise<void> {
  if (input.done) {
    await markAgendaItemDone(input);
  } else {
    await clearAgendaItemDone(input.itemId, input.dateKey);
  }
}

export function __resetAgendaMarksForTests(): void {
  memoryStore.clear();
  tombstoneStore.clear();
  clearWebLocalMap(STORAGE_KEY);
  clearWebLocalMap(TOMBSTONE_KEY);
}
