import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { pinHouseholdScopeToPatient } from '../../../services/householdScope';

/**
 * Person "care hub" redirects into the household shell with scope pinned.
 * Tools live under Today / Visit / History / Share / Emergency.
 */
export default function PatientHubRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();

  useEffect(() => {
    if (id) pinHouseholdScopeToPatient(id);
  }, [id]);

  return <Redirect href="/(household)/today" />;
}
