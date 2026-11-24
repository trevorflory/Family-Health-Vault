import { useEffect, useState } from 'react';
import {
  getHouseholdScopeId,
  listHouseholdScopePeople,
  setHouseholdScopeId,
  subscribeHouseholdScope,
  type HouseholdScopeId,
  type HouseholdScopePerson,
} from '../services/householdScope';

export function useHouseholdScope(): {
  scopeId: HouseholdScopeId;
  setScopeId: (id: HouseholdScopeId) => void;
  people: HouseholdScopePerson[];
  isAll: boolean;
} {
  const [scopeId, setScopeIdState] = useState<HouseholdScopeId>(
    getHouseholdScopeId(),
  );
  const [people, setPeople] = useState<HouseholdScopePerson[]>(() =>
    listHouseholdScopePeople(),
  );

  useEffect(() => {
    return subscribeHouseholdScope(() => {
      setScopeIdState(getHouseholdScopeId());
      setPeople(listHouseholdScopePeople());
    });
  }, []);

  return {
    scopeId,
    setScopeId: setHouseholdScopeId,
    people,
    isAll: scopeId === 'ALL',
  };
}
