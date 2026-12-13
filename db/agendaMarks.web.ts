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
  memoryStore.set(id, row);
  tombstoneStore.delete(id);
  persist();
  scheduleVaultHostPushFromStore();
  return row;
}

export async function clearAgendaItemDone(
  itemId: string,
  dateKey: string,
): Promise<void> {
  const id = rowId(itemId, dateKey);
  memoryStore.delete(id);
  tombstoneStore.set(id, {
    itemId,
    dateKey,
    clearedAt: new Date().toISOString(),
  });
  persist();
  scheduleVaultHostPushFromStore();
}

export async function listAgendaItemsCleared(
  dateKey: string,
): Promise<Array<{ itemId: string; dateKey: string; clearedAt: string }>> {
  return [...tombstoneStore.values()].filter((r) => r.dateKey === dateKey);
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
