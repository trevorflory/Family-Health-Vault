import {
  getHouseholdScopeId,
  listHouseholdScopePeople,
  resolveScopePatientIds,
  setHouseholdScopeId,
} from '../services/householdScope';

describe('householdScope', () => {
  beforeEach(() => {
    setHouseholdScopeId('ALL');
  });

  it('lists All plus sandwich household people', () => {
    const people = listHouseholdScopePeople();
    expect(people[0]?.id).toBe('ALL');
    expect(people.some((p) => p.label === 'Me')).toBe(true);
    expect(people.some((p) => p.label === 'Dad' || p.id === 'pt-7801')).toBe(
      true,
    );
  });

  it('resolves ALL to multiple patient ids', () => {
    const ids = resolveScopePatientIds('ALL');
    expect(ids.length).toBeGreaterThan(2);
  });

  it('pins and reads scope id', () => {
    setHouseholdScopeId('pt-7801');
    expect(getHouseholdScopeId()).toBe('pt-7801');
    expect(resolveScopePatientIds()).toEqual(['pt-7801']);
  });
});
