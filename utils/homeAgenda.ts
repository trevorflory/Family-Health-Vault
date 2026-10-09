import { getHousehold } from '../data/caregiverHousehold';
import type {
  CaregiverTodo,
  DailyDigestPayload,
  WeeklyDigestPayload,
  WeeklyScheduleItem,
} from '../types/digest';

export type HomeAgendaItemKind = 'med' | 'appt' | 'task' | 'prompt';

export interface HomeAgendaItem {
  id: string;
  label: string;
  kind: HomeAgendaItemKind;
  done: boolean;
  /** Lower sorts first (system priority). */
  priority: number;
  patientId?: string;
  nickname?: string;
  medicationId?: string;
  /** Deep link when the item is an actionable prompt. */
  href?: string;
}

export interface HomeAgenda {
  today: HomeAgendaItem[];
  week: HomeAgendaItem[];
}

export interface HomeAgendaDoneMaps {
  /** Agenda item ids marked done for today (non-med). */
  agendaDoneIds?: ReadonlySet<string> | string[];
}

function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toDoneSet(
  ids: HomeAgendaDoneMaps['agendaDoneIds'],
): Set<string> {
  if (!ids) return new Set();
  return ids instanceof Set ? ids : new Set(ids);
}

function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-CA', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** e.g. Wed 17 Sep · 2:00 p.m. */
export function formatWeekWhen(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const weekday = d.toLocaleDateString('en-CA', { weekday: 'short' });
  const dayMonth = d.toLocaleDateString('en-CA', {
    day: 'numeric',
    month: 'short',
  });
  const time = formatClock(iso);
  const todayKey = localDateKey(now);
  const itemKey = localDateKey(d);
  if (itemKey === todayKey) return `Today · ${time}`;
  return `${weekday} ${dayMonth} · ${time}`;
}

function shortName(item: WeeklyScheduleItem): string {
  const first = item.displayName.split(' ')[0] ?? item.displayName;
  return first === 'You' ? 'Myself' : first;
}

/**
 * Build home Today / My Week lists from digest payloads.
 * Pure — injectable `now` and done maps for tests.
 * @see services/todoConnector.ts for future Todoist/Asana sync.
 */
export function buildHomeAgenda(
  daily: DailyDigestPayload,
  weekly: WeeklyDigestPayload,
  now: Date = new Date(),
  doneMaps: HomeAgendaDoneMaps = {},
): HomeAgenda {
  const agendaDone = toDoneSet(doneMaps.agendaDoneIds);
  const today: HomeAgendaItem[] = [];

  for (const section of daily.sections) {
    const nick = section.dependant.nickname;
    for (const p of section.prompts) {
      const id = `prompt-${p.promptId}`;
      // Prep / check-ins = must-do today (after morning meds).
      const prepBoost = p.kind === 'PREP_VISIT' ? 2 : 3;
      today.push({
        id,
        kind: 'prompt',
        label: p.label,
        done: agendaDone.has(id),
        priority: p.priority ?? prepBoost,
        patientId: p.patientId,
        nickname: p.nickname,
        href: p.href,
      });
    }
    for (const m of section.medsToday) {
      const id = `med-${section.dependant.patientId}-${m.medicationId}`;
      const when =
        m.scheduledTime <= '10:00'
          ? 'in the morning after breakfast'
          : m.scheduledTime >= '17:00'
            ? 'this evening'
            : `at ${m.scheduledTime}`;
      // Morning first → daytime → evening later.
      const timePri =
        m.scheduledTime <= '10:00' ? 1 : m.scheduledTime >= '17:00' ? 5 : 3;
      today.push({
        id,
        kind: 'med',
        label: `${nick}: take ${m.name}${m.dose ? ` ${m.dose}` : ''} ${when}`,
        done: Boolean(m.given),
        priority: timePri,
        patientId: section.dependant.patientId,
        nickname: nick,
        medicationId: m.medicationId,
      });
    }
    for (const t of section.overdueTasks) {
      const id = `task-${t.taskId}`;
      today.push({
        id,
        kind: 'task',
        label: `${nick}: ${t.label}`,
        done: agendaDone.has(id),
        // Must-do today (after morning meds); FOI slightly ahead of other tasks.
        priority: t.kind === 'FOI_PENDING' ? 2 : 4,
        patientId: section.dependant.patientId,
        nickname: nick,
      });
    }
  }

  today.sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      a.priority - b.priority ||
      a.label.localeCompare(b.label),
  );

  const week: HomeAgendaItem[] = [];
  const seen = new Set<string>();
  const pushWeek = (item: HomeAgendaItem) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    week.push(item);
  };

  const household = getHousehold(daily.caregiverId, now);
  if (household) {
    for (const dep of household.dependants) {
      const nick = dep.dependant.nickname;
      for (const a of dep.appointments) {
        const id = `wk-appt-${a.appointmentId}`;
        const withDr = a.clinicianName ? ` with ${a.clinicianName}` : '';
        pushWeek({
          id,
          kind: 'appt',
          label: `${formatWeekWhen(a.startsAt, now)} · ${nick} — ${a.title}${withDr}`,
          done: agendaDone.has(id),
          priority: 2,
          patientId: dep.dependant.patientId,
          nickname: nick,
        });
      }
    }
  }

  for (const t of weekly.caregiverTodos) {
    const when = t.dueDateKey
      ? `${t.dueDateKey} · `
      : '';
    const nick =
      household?.dependants.find((d) => d.dependant.patientId === t.patientId)
        ?.dependant.nickname ??
      (t.patientId === 'pt-self-01' ? 'Myself' : undefined);
    pushWeek({
      id: `todo-${t.todoId}`,
      kind: 'task',
      label: `${when}${t.label}`,
      done: agendaDone.has(`todo-${t.todoId}`),
      priority: t.dueDateKey && t.dueDateKey < localDateKey(now) ? 0 : 1,
      patientId: t.patientId,
      nickname: nick,
      href: t.href,
    });
  }

  for (const item of weekly.upcomingWeek) {
    const id = `wk-${item.patientId}-${item.startsAt}-${item.title}`;
    if (seen.has(id)) continue;
    pushWeek({
      id,
      kind: 'appt',
      label: `${formatWeekWhen(item.startsAt, now)} · ${shortName(item)} — ${item.title}`,
      done: agendaDone.has(id),
      priority: 2,
      patientId: item.patientId,
      nickname: shortName(item),
    });
  }

  week.sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.nickname ?? '').localeCompare(b.nickname ?? '') ||
      a.priority - b.priority ||
      a.label.localeCompare(b.label),
  );

  return { today, week };
}

export function filterTodosInWindow(
  todos: CaregiverTodo[],
  windowStart: string,
  windowEnd: string,
): CaregiverTodo[] {
  return todos.filter((t) => {
    if (!t.dueDateKey) return true;
    return t.dueDateKey >= windowStart && t.dueDateKey <= windowEnd;
  });
}

export type WeekViewSort = 'priority' | 'day' | 'person';

export interface WeekViewRow {
  id: string;
  /** Full default label (priority view). */
  label: string;
  /** Task / visit title without person or calendar date prefix. */
  coreLabel: string;
  patientId?: string;
  nickname?: string;
  startsAt?: string;
  dueDateKey?: string;
  href?: string;
  /** Lower = higher priority for system sort. */
  priority: number;
  /** Optional checklist state (weekly overview). */
  done?: boolean;
}

/**
 * Label for a week row depending on sort context (avoid repeating section headers).
 * - person: omit nickname (section title)
 * - day: omit calendar date (section title); include person + clock time
 * - priority: person + concise when + core (consistent across bands)
 */
export function formatWeekRowLabel(
  row: WeekViewRow,
  sort: WeekViewSort,
  now: Date = new Date(),
): string {
  const who = row.nickname?.trim();
  const core = row.coreLabel.trim() || row.label.trim();
  const clock = row.startsAt ? formatClock(row.startsAt) : null;

  if (sort === 'person') {
    if (clock) return `${clock} · ${core}`;
    return core;
  }
  if (sort === 'day') {
    const prefix = who ? `${who} · ` : '';
    if (clock) return `${prefix}${clock} · ${core}`;
    return `${prefix}${core}`;
  }
  // priority — concise + consistent
  const when = row.startsAt
    ? formatWeekWhen(row.startsAt, now)
    : row.dueDateKey
      ? row.dueDateKey === localDateKey(now)
        ? 'Today'
        : new Date(`${row.dueDateKey}T12:00:00`).toLocaleDateString('en-CA', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          })
      : null;
  const bits = [who, when, core].filter(Boolean);
  return bits.join(' · ');
}

/** Flatten weekly digest into filterable rows for Weekly Overview controls. */
export function buildWeekViewRows(
  weekly: WeeklyDigestPayload,
  now: Date = new Date(),
): WeekViewRow[] {
  const todayKey = localDateKey(now);
  const household = getHousehold(weekly.caregiverId, now);
  const nickFor = (patientId?: string): string | undefined => {
    if (!patientId) return undefined;
    if (patientId === 'pt-self-01') return 'Myself';
    return household?.dependants.find((d) => d.dependant.patientId === patientId)
      ?.dependant.nickname;
  };
  const rows: WeekViewRow[] = [];

  for (const t of weekly.caregiverTodos) {
    const overdue =
      t.dueDateKey && t.dueDateKey < todayKey
        ? 0
        : t.dueDateKey === todayKey
          ? 1
          : 2;
    const nick = nickFor(t.patientId);
    const core = coreWithoutPerson(t.label, nick);
    rows.push({
      id: `todo-${t.todoId}`,
      coreLabel: core,
      label: formatWeekRowLabel(
        {
          id: `todo-${t.todoId}`,
          coreLabel: core,
          label: core,
          patientId: t.patientId,
          nickname: nick,
          dueDateKey: t.dueDateKey,
          priority: overdue,
        },
        'priority',
        now,
      ),
      patientId: t.patientId,
      nickname: nick,
      dueDateKey: t.dueDateKey,
      href: t.href,
      priority: overdue,
    });
  }

  for (const item of weekly.upcomingWeek) {
    const ms = new Date(item.startsAt).getTime() - now.getTime();
    const soonBoost = ms >= 0 && ms < 48 * 3600 * 1000 ? 1 : 3;
    const who = shortName(item);
    const core = coreWithoutPerson(item.title.trim(), who);
    const draft: WeekViewRow = {
      id: `wk-${item.patientId}-${item.startsAt}-${item.title}`,
      coreLabel: core,
      label: core,
      patientId: item.patientId,
      nickname: who,
      startsAt: item.startsAt,
      priority: soonBoost,
    };
    rows.push({
      ...draft,
      label: formatWeekRowLabel(draft, 'priority', now),
    });
  }

  return rows;
}

export function filterWeekViewRows(
  rows: WeekViewRow[],
  opts: {
    sort: WeekViewSort;
    dayKey?: string | null;
    patientId?: string | null;
  },
): WeekViewRow[] {
  let filtered = [...rows];
  if (opts.patientId) {
    filtered = filtered.filter((r) => r.patientId === opts.patientId);
  }
  if (opts.dayKey) {
    filtered = filtered.filter((r) => {
      if (r.dueDateKey) return r.dueDateKey === opts.dayKey;
      if (r.startsAt) return localDateKey(new Date(r.startsAt)) === opts.dayKey;
      return false;
    });
  }

  if (opts.sort === 'priority') {
    filtered.sort(
      (a, b) =>
        a.priority - b.priority ||
        (a.startsAt ?? a.dueDateKey ?? '').localeCompare(
          b.startsAt ?? b.dueDateKey ?? '',
        ),
    );
  } else if (opts.sort === 'day') {
    filtered.sort((a, b) =>
      (a.startsAt ?? a.dueDateKey ?? '').localeCompare(
        b.startsAt ?? b.dueDateKey ?? '',
      ),
    );
  } else {
    filtered.sort((a, b) =>
      (a.nickname ?? a.patientId ?? '').localeCompare(
        b.nickname ?? b.patientId ?? '',
      ),
    );
  }
  return filtered;
}

export interface WeekViewSection {
  key: string;
  title: string;
  rows: WeekViewRow[];
}

/** Group filtered week rows into sub-sections for People / Day / Priority views. */
export function groupWeekViewRows(
  rows: WeekViewRow[],
  sort: WeekViewSort,
): WeekViewSection[] {
  const map = new Map<string, WeekViewSection>();
  const ensure = (key: string, title: string) => {
    let s = map.get(key);
    if (!s) {
      s = { key, title, rows: [] };
      map.set(key, s);
    }
    return s;
  };

  for (const row of rows) {
    if (sort === 'person') {
      const title = row.nickname ?? row.patientId ?? 'Household';
      ensure(title, title).rows.push(row);
    } else if (sort === 'day') {
      const key =
        row.dueDateKey ??
        (row.startsAt ? localDateKey(new Date(row.startsAt)) : 'unscheduled');
      const title =
        key === 'unscheduled'
          ? 'No date'
          : new Date(`${key}T12:00:00`).toLocaleDateString('en-CA', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            });
      ensure(key, title).rows.push(row);
    } else {
      const band =
        row.priority <= 0
          ? 'Overdue'
          : row.priority === 1
            ? 'Today / soon'
            : 'Later this week';
      ensure(band, band).rows.push(row);
    }
  }

  return [...map.values()];
}

/** Split today agenda into My Health (self) vs household Today. */
export function splitTodayBySelf(
  items: HomeAgendaItem[],
  selfPatientId: string,
): { self: HomeAgendaItem[]; household: HomeAgendaItem[] } {
  const self: HomeAgendaItem[] = [];
  const household: HomeAgendaItem[] = [];
  for (const item of items) {
    if (item.patientId === selfPatientId) self.push(item);
    else household.push(item);
  }
  return { self, household };
}

/** Filter home/week agenda items for one person (care hub continuity). */
export function filterAgendaForPatient(
  agenda: HomeAgenda,
  patientId: string,
): { today: HomeAgendaItem[]; week: HomeAgendaItem[] } {
  return {
    today: agenda.today.filter((i) => i.patientId === patientId),
    week: agenda.week.filter((i) => i.patientId === patientId),
  };
}

/** Escape a nickname for use in RegExp. */
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Strip leading "Nickname: " for display under a person-scoped section. */
export function stripPersonPrefix(
  label: string,
  nickname?: string,
): string {
  if (!nickname) return label;
  const re = new RegExp(`^${escapeRegExp(nickname)}\\s*[:—-]\\s*`, 'i');
  return label.replace(re, '');
}

/**
 * Concise task/visit title without repeating the person (for People view /
 * person-scoped hubs). Strips "Nickname: …" and trailing "for Nickname".
 */
export function coreWithoutPerson(
  label: string,
  nickname?: string,
): string {
  let out = stripPersonPrefix(label, nickname).trim();
  if (nickname) {
    out = out
      .replace(new RegExp(`\\s+for\\s+${escapeRegExp(nickname)}\\b`, 'i'), '')
      .replace(
        new RegExp(`\\s+[—-]\\s*${escapeRegExp(nickname)}\\b`, 'i'),
        '',
      )
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  return out;
}

/**
 * Label for a person-scoped Day/Week card (omit date + nickname prefixes).
 */
export function personScopedAgendaLabel(
  label: string,
  nickname?: string,
): string {
  let s = label
    .replace(/^\d{4}-\d{2}-\d{2}\s·\s/, '')
    .replace(/^Today\s·\s[^·]+·\s*/i, '')
    .replace(
      /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+\d+\s+\w+\s·\s[^·]+·\s*/i,
      '',
    );
  if (nickname) {
    s = s.replace(
      new RegExp(`^${escapeRegExp(nickname)}\\s*[—:\\-]\\s*`, 'i'),
      '',
    );
  }
  return coreWithoutPerson(s, nickname);
}

