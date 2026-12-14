import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { HouseholdChrome } from '../../components/ui/HouseholdChrome';
import { ListRow, SectionLabel } from '../../components/ui/ListRow';
import { Screen, ScreenHeader } from '../../components/ui/Screen';
import { DEMO_CAREGIVER_ID } from '../../data/caregiverHousehold';
import { useHouseholdScope } from '../../hooks/useHouseholdScope';
import {
  issueCaregiverUploadLink,
  uploadLinkPath,
} from '../../services/caregiverUploadLink';
import { scheduleVaultHostPush } from '../../services/vaultPack';
import { issueDelegateGrant } from '../../services/delegateAccess';
import {
  listHouseholdScopePeople,
  pinHouseholdScopeToPatient,
} from '../../services/householdScope';
import {
  evaluateAgeOut,
  listProxyGrants,
} from '../../services/proxyAccessEngine';
import { colors, type } from '../../theme/tokens';
import type { ProxyGrant } from '../../types/proxyAccess';

export default function HouseholdShareScreen() {
  const router = useRouter();
  const { scopeId, isAll, people } = useHouseholdScope();
  const [grants, setGrants] = useState<
    { patientId: string; nickname: string; grant: ProxyGrant }[]
  >([]);
  const [ageOutNotes, setAgeOutNotes] = useState<string[]>([]);
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const scopePeople = listHouseholdScopePeople().filter((p) => p.id !== 'ALL');
      const targets =
        scopeId === 'ALL'
          ? scopePeople
          : scopePeople.filter((p) => p.id === scopeId);

      const rows: { patientId: string; nickname: string; grant: ProxyGrant }[] =
        [];
      const notes: string[] = [];
      for (const p of targets) {
        const list = await listProxyGrants(p.patientId!);
        for (const g of list.filter((x) => x.status === 'ACTIVE')) {
          rows.push({
            patientId: p.patientId!,
            nickname: p.label,
            grant: g,
          });
        }
        try {
          const age = evaluateAgeOut(p.patientId!);
          if (age.due) notes.push(`${p.label}: ${age.message}`);
        } catch {
          /* profile missing in demo — skip */
        }
      }
      setGrants(rows);
      setAgeOutNotes(notes);
    } finally {
      setBusy(false);
    }
  }, [scopeId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function go(patientId: string, path: string) {
    pinHouseholdScopeToPatient(patientId);
    router.push(path as never);
  }

  async function issueAide(patientId: string, nickname: string) {
    try {
      const grant = await issueDelegateGrant({
        patientId,
        recipientName: `Aide · ${nickname}`,
        grantedScopes: ['LOG_HANDOVER', 'LOG_VITALS', 'LOG_MEALS'],
        issuedBy: DEMO_CAREGIVER_ID,
      });
      pinHouseholdScopeToPatient(patientId);
      Alert.alert('Aide link ready', `Open gate for ${nickname}?`, [
        {
          text: 'Open',
          onPress: () => router.push(`/delegate/${grant.tokenId}` as never),
        },
        { text: 'OK' },
      ]);
    } catch (err) {
      Alert.alert(
        'Aide link',
        err instanceof Error ? err.message : 'Failed',
      );
    }
  }

  function issueUpload(patientId: string, nickname: string) {
    const grant = issueCaregiverUploadLink({
      patientId,
      issuedByCaregiverId: DEMO_CAREGIVER_ID,
      label: `Lab drop · ${nickname}`,
    });
    scheduleVaultHostPush();
    pinHouseholdScopeToPatient(patientId);
    Alert.alert('Lab drop link', `Share with someone helping ${nickname}.`, [
      {
        text: 'Open drop page',
        onPress: () =>
          router.push(uploadLinkPath(grant.tokenId) as never),
      },
      { text: 'OK' },
    ]);
  }

  const personLabel =
    people.find((p) => p.id === scopeId)?.label ?? 'Household';
  const targets = people.filter((p) =>
    isAll ? p.id !== 'ALL' : p.id === scopeId,
  );

  return (
    <HouseholdChrome>
      <Screen>
        <ScreenHeader
          kicker="Coordination"
          title="Share"
          lede={
            isAll
              ? 'Proxies, aides, and drop links across the sandwich.'
              : `Who can help with ${personLabel}.`
          }
        />

        {busy ? <ActivityIndicator color={colors.brand} /> : null}

        {ageOutNotes.length > 0 ? (
          <>
            <SectionLabel>Age-out</SectionLabel>
            {ageOutNotes.map((n) => (
              <ListRow key={n} title={n} tone="priority" />
            ))}
          </>
        ) : null}

        <SectionLabel>Active access</SectionLabel>
        {grants.length === 0 ? (
          <Text style={styles.meta}>No active proxy grants in scope.</Text>
        ) : (
          grants.map(({ patientId, nickname, grant }) => (
            <ListRow
              key={grant.grantId}
              title={`${nickname}: ${grant.granteeDisplayName}`}
              meta={`${grant.role} · ${grant.status}`}
              onPress={() =>
                go(patientId, `/patient/${patientId}/proxyAccess`)
              }
            />
          ))
        )}

        <SectionLabel>Issue a link</SectionLabel>
        {targets.map((p) => (
          <ListRow
            key={`aide-${p.id}`}
            title={`Aide handover · ${p.label}`}
            meta="Shift log — no full chart"
            onPress={() => void issueAide(p.patientId!, p.label)}
          />
        ))}
        {targets.map((p) => (
          <ListRow
            key={`upl-${p.id}`}
            title={`Lab drop · ${p.label}`}
            meta="Paste a report without installing the app"
            onPress={() => issueUpload(p.patientId!, p.label)}
          />
        ))}

        {!isAll && scopeId !== 'ALL' ? (
          <>
            <SectionLabel>Manage</SectionLabel>
            <ListRow
              title="Proxy, age-out & delegates"
              onPress={() =>
                go(scopeId, `/patient/${scopeId}/proxyAccess`)
              }
            />
            <ListRow
              title="Share clinic packet / story"
              onPress={() =>
                go(scopeId, `/patient/${scopeId}/shareStory`)
              }
            />
          </>
        ) : null}
      </Screen>
    </HouseholdChrome>
  );
}

const styles = StyleSheet.create({
  meta: { ...type.meta },
});
