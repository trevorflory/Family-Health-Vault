import {
  groupWeekViewRows,
  splitTodayBySelf,
  type HomeAgendaItem,
  type WeekViewRow,
} from '../utils/homeAgenda';

describe('splitTodayBySelf', () => {
  const items: HomeAgendaItem[] = [
    {
      id: '1',
      label: 'Myself: take Vitamin D',
      kind: 'med',
      done: false,
      priority: 1,
      patientId: 'pt-self-01',
      nickname: 'Myself',
    },
    {
      id: '2',
      label: 'Dad: take Metformin',
      kind: 'med',
      done: false,
      priority: 1,
      patientId: 'pt-7801',
      nickname: 'Dad',
    },
  ];

  it('puts self items in My Health bucket', () => {
    const { self, household } = splitTodayBySelf(items, 'pt-self-01');
    expect(self).toHaveLength(1);
    expect(self[0]?.patientId).toBe('pt-self-01');
    expect(household).toHaveLength(1);
    expect(household[0]?.nickname).toBe('Dad');
  });
});

describe('groupWeekViewRows', () => {
  const rows: WeekViewRow[] = [
    {
      id: 'a',
      label: 'Dad visit',
      coreLabel: 'visit',
      patientId: 'pt-7801',
      nickname: 'Dad',
      startsAt: '2026-09-30T15:00:00.000Z',
      priority: 1,
    },
    {
      id: 'b',
      label: 'Myself task',
      coreLabel: 'task',
      patientId: 'pt-self-01',
      nickname: 'Myself',
      dueDateKey: '2026-10-01',
      priority: 2,
    },
  ];

  it('sections by person', () => {
    const sections = groupWeekViewRows(rows, 'person');
    expect(sections.map((s) => s.title).sort()).toEqual(['Dad', 'Myself']);
  });

  it('sections by priority band', () => {
    const sections = groupWeekViewRows(rows, 'priority');
    expect(sections.length).toBeGreaterThanOrEqual(1);
    expect(sections.some((s) => s.title.includes('soon') || s.title.includes('Later'))).toBe(
      true,
    );
  });
});
