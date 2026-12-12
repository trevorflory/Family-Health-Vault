/**
 * Rank household "Today" items for sandwich caregivers (All scope).
 * Pure helpers — injectable digest payload for tests.
 */

import type {
  DailyDigestPayload,
  DailyDependantSection,
} from '../types/digest';

export type HouseholdPriorityKind =
  | 'FOI'
  | 'VISIT'
  | 'MED'
  | 'LAB'
  | 'PROMPT'
  | 'OTHER';

export interface HouseholdPriorityItem {
  id: string;
  patientId: string;
  nickname: string;
  kind: HouseholdPriorityKind;
  label: string;
  /** Lower = higher impact. */
  priority: number;
  href?: string;
  medicationId?: string;
  done?: boolean;
}

function kindPriority(kind: HouseholdPriorityKind): number {
  switch (kind) {
    case 'FOI':
      return 10;
    case 'VISIT':
      return 20;
    case 'LAB':
      return 30;
    case 'MED':
      return 40;
    case 'PROMPT':
      return 50;
    default:
      return 60;
  }
}

function nick(section: DailyDependantSection): string {
  if (section.dependant.role === 'self') return 'Me';
  return section.dependant.nickname || section.dependant.displayName;
}

/**
 * Flatten daily digest sections into a single ranked household list.
 */
export function buildHouseholdTodayPriorities(
  digest: DailyDigestPayload,
  options?: { patientIds?: string[] },
): HouseholdPriorityItem[] {
  const allow = options?.patientIds
    ? new Set(options.patientIds)
    : null;
  const items: HouseholdPriorityItem[] = [];

  for (const section of digest.sections) {
    const patientId = section.dependant.patientId;
    if (allow && !allow.has(patientId)) continue;
    const nickname = nick(section);

    for (const task of section.overdueTasks) {
      const kind: HouseholdPriorityKind =
        task.kind === 'FOI_PENDING'
          ? 'FOI'
          : task.kind === 'MISSING_LAB_UPLOAD'
            ? 'LAB'
            : 'OTHER';
      items.push({
        id: `task-${patientId}-${task.taskId}`,
        patientId,
        nickname,
        kind,
        label: task.label,
        // Older overdue tasks sort earlier (still above Visit/Med bands).
        priority: kindPriority(kind) - Math.min(task.ageDays, 9),
        href:
          kind === 'FOI'
            ? `/patient/${patientId}/foiStatus`
            : `/patient/${patientId}/portalSync`,
      });
    }

    for (const appt of section.appointmentsWithin72h) {
      items.push({
        id: `appt-${patientId}-${appt.appointmentId}`,
        patientId,
        nickname,
        kind: 'VISIT',
        label: appt.title,
        priority: kindPriority('VISIT'),
        href: `/patient/${patientId}/appointmentPrep?appointmentId=${encodeURIComponent(appt.appointmentId)}`,
      });
    }

    for (const med of section.medsToday) {
      items.push({
        id: `med-${patientId}-${med.medicationId}-${med.scheduledTime}`,
        patientId,
        nickname,
        kind: 'MED',
        label: `${med.name}${med.dose ? ` · ${med.dose}` : ''} · ${med.scheduledTime}`,
        priority: kindPriority('MED') + (med.given ? 80 : 0),
        medicationId: med.medicationId,
        done: med.given,
        href: `/patient/${patientId}/prescriptions`,
      });
    }

    for (const prompt of section.prompts ?? []) {
      items.push({
        id: `prompt-${prompt.promptId}`,
        patientId,
        nickname,
        kind: 'PROMPT',
        label: prompt.label,
        priority: kindPriority('PROMPT') + prompt.priority,
        href: prompt.href,
      });
    }
  }

  return items.sort((a, b) => {
    const aDone = Boolean(a.done);
    const bDone = Boolean(b.done);
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.nickname.localeCompare(b.nickname);
  });
}
