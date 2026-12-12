import { buildHouseholdTodayPriorities } from '../services/householdPriority';
import type { DailyDigestPayload } from '../types/digest';

const digest: DailyDigestPayload = {
  caregiverId: 'cg-sandwich-01',
  compiledAt: '2026-11-24T12:00:00.000Z',
  headline: 'Test',
  totalMedsDue: 1,
  totalAppointments: 1,
  totalOverdue: 1,
  sections: [
    {
      dependant: {
        patientId: 'pt-7801',
        displayName: 'Dad',
        nickname: 'Dad',
        role: 'aging_parent',
        ageYears: 78,
        city: 'Saskatoon',
      },
      medsToday: [
        {
          medicationId: 'm1',
          name: 'Metformin',
          scheduledTime: '08:00',
          given: false,
        },
      ],
      appointmentsWithin72h: [
        {
          appointmentId: 'a1',
          title: 'Nephrology',
          startsAt: '2026-11-25T15:00:00.000Z',
          location: 'Clinic',
          preparationAlert: 'Bring SBAR',
        },
      ],
      overdueTasks: [
        {
          taskId: 'foi1',
          kind: 'FOI_PENDING',
          label: 'FOI draft aging',
          ageDays: 40,
        },
      ],
      prompts: [],
    },
    {
      dependant: {
        patientId: 'pt-leo-04',
        displayName: 'Leo',
        nickname: 'Leo',
        role: 'child',
        ageYears: 4,
        city: 'Saskatoon',
      },
      medsToday: [],
      appointmentsWithin72h: [],
      overdueTasks: [],
      prompts: [
        {
          promptId: 'p1',
          kind: 'CHECK_IN_TODAY',
          label: 'Check Leo energy',
          patientId: 'pt-leo-04',
          nickname: 'Leo',
          priority: 1,
        },
      ],
    },
  ],
};

describe('buildHouseholdTodayPriorities', () => {
  it('ranks FOI and visits above meds and prompts', () => {
    const items = buildHouseholdTodayPriorities(digest);
    expect(items[0]?.kind).toBe('FOI');
    expect(items.some((i) => i.nickname === 'Dad' && i.kind === 'VISIT')).toBe(
      true,
    );
    expect(items.some((i) => i.nickname === 'Leo')).toBe(true);
  });

  it('filters to one person when patientIds set', () => {
    const items = buildHouseholdTodayPriorities(digest, {
      patientIds: ['pt-leo-04'],
    });
    expect(items.every((i) => i.patientId === 'pt-leo-04')).toBe(true);
  });
});
