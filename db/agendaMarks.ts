import { getHealthcareDb } from './client';

export interface AgendaDoneMark {
  id: string;
  itemId: string;
  dateKey: string;
  markedAt: string;
}

const AGENDA_MARKS_DDL = `
CREATE TABLE IF NOT EXISTS AgendaDoneMarks (
  id TEXT PRIMARY KEY NOT NULL,
  itemId TEXT NOT NULL,
  dateKey TEXT NOT NULL,
  markedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agenda_marks_date
  ON AgendaDoneMarks(dateKey);
`;

const AGENDA_TOMBSTONES_DDL = `
CREATE TABLE IF NOT EXISTS AgendaDoneTombstones (
  id TEXT PRIMARY KEY NOT NULL,
  itemId TEXT NOT NULL,
  dateKey TEXT NOT NULL,
  clearedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agenda_tombstones_date
  ON AgendaDoneTombstones(dateKey);
`;

async function ensureTable(): Promise<void> {
  const db = await getHealthcareDb();
  await db.execAsync(`${AGENDA_MARKS_DDL}\n${AGENDA_TOMBSTONES_DDL}`);
}

export interface AgendaClearedMark {
  itemId: string;
  dateKey: string;
  clearedAt: string;
}

function rowId(itemId: string, dateKey: string): string {
  return `${dateKey}::${itemId}`;
}

export async function markAgendaItemDone(input: {
  itemId: string;
  dateKey: string;
  markedAt?: string;
}): Promise<AgendaDoneMark> {
  await ensureTable();
  const db = await getHealthcareDb();
  const markedAt = input.markedAt ?? new Date().toISOString();
  const id = rowId(input.itemId, input.dateKey);
  const row: AgendaDoneMark = {
    id,
    itemId: input.itemId,
    dateKey: input.dateKey,
    markedAt,
  };
  // A newer clear wins over a stale done-mark arriving via sync.
  const tombstone = await db.getFirstAsync<{ clearedAt: string }>(
    `SELECT clearedAt FROM AgendaDoneTombstones WHERE id = ?`,
    [id],
  );
  if (tombstone && tombstone.clearedAt > markedAt) {
    return row;
  }
  await db.runAsync(
    `INSERT OR REPLACE INTO AgendaDoneMarks (id, itemId, dateKey, markedAt)
     VALUES (?, ?, ?, ?)`,
    [row.id, row.itemId, row.dateKey, row.markedAt],
  );
  await db.runAsync(
    `DELETE FROM AgendaDoneTombstones WHERE id = ?`,
    [id],
  );
  return row;
}

export async function clearAgendaItemDone(
  itemId: string,
  dateKey: string,
  clearedAt?: string,
): Promise<void> {
  await ensureTable();
  const db = await getHealthcareDb();
  const id = rowId(itemId, dateKey);
  await db.runAsync(`DELETE FROM AgendaDoneMarks WHERE id = ?`, [id]);
  await db.runAsync(
    `INSERT OR REPLACE INTO AgendaDoneTombstones
      (id, itemId, dateKey, clearedAt) VALUES (?, ?, ?, ?)`,
    [id, itemId, dateKey, clearedAt ?? new Date().toISOString()],
  );
}

/**
 * Apply a cleared mark received via vault-pack sync (last-writer-wins).
 * Skipped when the local done-mark is newer than the clear.
 */
export async function applyAgendaClearedMark(
  cleared: AgendaClearedMark,
): Promise<boolean> {
  await ensureTable();
  const db = await getHealthcareDb();
  const id = rowId(cleared.itemId, cleared.dateKey);
  const existing = await db.getFirstAsync<{ markedAt: string }>(
    `SELECT markedAt FROM AgendaDoneMarks WHERE id = ?`,
    [id],
  );
  if (existing && existing.markedAt > cleared.clearedAt) {
    return false;
  }
  const tombstone = await db.getFirstAsync<{ clearedAt: string }>(
    `SELECT clearedAt FROM AgendaDoneTombstones WHERE id = ?`,
    [id],
  );
  if (tombstone && tombstone.clearedAt >= cleared.clearedAt) {
    return true;
  }
  await clearAgendaItemDone(cleared.itemId, cleared.dateKey, cleared.clearedAt);
  return true;
}

export async function listAgendaItemsCleared(
  sinceISO?: string,
): Promise<AgendaClearedMark[]> {
  await ensureTable();
  const db = await getHealthcareDb();
  const rows = await db.getAllAsync<{
    itemId: string;
    dateKey: string;
    clearedAt: string;
  }>(
    sinceISO
      ? `SELECT itemId, dateKey, clearedAt FROM AgendaDoneTombstones
         WHERE clearedAt >= ?`
      : `SELECT itemId, dateKey, clearedAt FROM AgendaDoneTombstones`,
    sinceISO ? [sinceISO] : [],
  );
  return rows;
}

/** Full done-mark rows including markedAt — vault-pack export. */
export async function listAgendaDoneMarks(
  dateKey: string,
): Promise<AgendaDoneMark[]> {
  await ensureTable();
  const db = await getHealthcareDb();
  return db.getAllAsync<AgendaDoneMark>(
    `SELECT id, itemId, dateKey, markedAt FROM AgendaDoneMarks
     WHERE dateKey = ?`,
    [dateKey],
  );
}

export async function listAgendaItemsDone(dateKey: string): Promise<string[]> {
  await ensureTable();
  const db = await getHealthcareDb();
  const rows = await db.getAllAsync<{ itemId: string }>(
    `SELECT itemId FROM AgendaDoneMarks WHERE dateKey = ?`,
    [dateKey],
  );
  return rows.map((r) => r.itemId);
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
