import { useRouter } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { HouseholdChrome } from '../../components/ui/HouseholdChrome';
import { ListRow, SectionLabel } from '../../components/ui/ListRow';
import { Screen, ScreenHeader } from '../../components/ui/Screen';
import { useHouseholdScope } from '../../hooks/useHouseholdScope';
import { pinHouseholdScopeToPatient } from '../../services/householdScope';
import { type } from '../../theme/tokens';

export default function HouseholdEmergencyScreen() {
  const router = useRouter();
  const { scopeId, isAll, people } = useHouseholdScope();

  const targets = people.filter((p) =>
    isAll ? p.id !== 'ALL' : p.id === scopeId,
  );

  function openPass(patientId: string) {
    pinHouseholdScopeToPatient(patientId);
    router.push(`/patient/${patientId}/emergencyPass` as never);
  }

  return (
    <HouseholdChrome>
      <Screen>
        <ScreenHeader
          kicker="Seconds matter"
          title="Emergency"
          lede={
            isAll
              ? 'Pick the right person first — then open their pass.'
              : 'Encrypted QR and wallet card for this person only.'
          }
        />

        <SectionLabel>Emergency Pass</SectionLabel>
        {targets.length === 0 ? (
          <Text style={styles.meta}>No people in household scope.</Text>
        ) : (
          targets.map((p) => (
            <ListRow
              key={p.id}
              title={p.label}
              meta={
                p.role === 'aging_parent'
                  ? 'Aging parent'
                  : p.role === 'child'
                    ? 'Child'
                    : p.role === 'self'
                      ? 'You'
                      : 'Household member'
              }
              tone="emergency"
              onPress={() => openPass(p.patientId!)}
            />
          ))
        )}

        <SectionLabel>After you know who</SectionLabel>
        <Text style={styles.meta}>
          For nurse triage scripts, use Today → Symptom Checker on that person,
          or open their care tools after selecting their chip.
        </Text>
        {!isAll && scopeId !== 'ALL' ? (
          <ListRow
            title="811 / Symptom Checker"
            meta="Educational script only"
            onPress={() => {
              pinHouseholdScopeToPatient(scopeId);
              router.push(`/patient/${scopeId}/call811Prep` as never);
            }}
          />
        ) : null}
      </Screen>
    </HouseholdChrome>
  );
}

const styles = StyleSheet.create({
  meta: { ...type.meta },
});
