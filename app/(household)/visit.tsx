import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { HouseholdChrome } from '../../components/ui/HouseholdChrome';
import { ListRow, SectionLabel } from '../../components/ui/ListRow';
import { Screen, ScreenHeader } from '../../components/ui/Screen';
import { DEMO_CAREGIVER_ID } from '../../data/caregiverHousehold';
import { useHouseholdScope } from '../../hooks/useHouseholdScope';
import {
  compileDailyDigest,
  createLiveDigestLoaders,
} from '../../services/digestEngine';
import { pinHouseholdScopeToPatient } from '../../services/householdScope';
import { colors, space, type } from '../../theme/tokens';

interface VisitCard {
  patientId: string;
  nickname: string;
  appointmentId: string;
  title: string;
  when: string;
  location: string;
}

export default function HouseholdVisitScreen() {
  const router = useRouter();
  const { scopeId, isAll, people } = useHouseholdScope();
  const [cards, setCards] = useState<VisitCard[]>([]);
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const digest = await compileDailyDigest(
        DEMO_CAREGIVER_ID,
        new Date(),
        createLiveDigestLoaders(),
      );
      const next: VisitCard[] = [];
      for (const section of digest.sections) {
        if (scopeId !== 'ALL' && section.dependant.patientId !== scopeId) {
          continue;
        }
        const nickname =
          section.dependant.role === 'self'
            ? 'Me'
            : section.dependant.nickname;
        for (const appt of section.appointmentsWithin72h) {
          next.push({
            patientId: section.dependant.patientId,
            nickname,
            appointmentId: appt.appointmentId,
            title: appt.title,
            when: new Date(appt.startsAt).toLocaleString('en-CA', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            }),
            location: appt.location,
          });
        }
      }
      setCards(next);
    } finally {
      setBusy(false);
    }
  }, [scopeId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function goPerson(patientId: string, path: string) {
    pinHouseholdScopeToPatient(patientId);
    router.push(path as never);
  }

  const personLabel =
    people.find((p) => p.id === scopeId)?.label ?? 'Household';

  return (
    <HouseholdChrome>
      <Screen>
        <ScreenHeader
          kicker="Clinic moments"
          title="Visit"
          lede={
            isAll
              ? 'Upcoming visits across parents, kids, and you.'
              : `Prep and capture for ${personLabel}.`
          }
        />

        {busy ? (
          <ActivityIndicator color={colors.brand} />
        ) : cards.length === 0 ? (
          <Text style={styles.meta}>
            No visits in the next 72 hours
            {isAll ? ' for the household' : ''}.
          </Text>
        ) : (
          <>
            <SectionLabel>Next 72 hours</SectionLabel>
            {cards.map((c) => (
              <View key={`${c.patientId}-${c.appointmentId}`} style={styles.block}>
                <ListRow
                  title={`${c.nickname}: ${c.title}`}
                  meta={`${c.when} · ${c.location}`}
                  tone="priority"
                  onPress={() =>
                    goPerson(
                      c.patientId,
                      `/patient/${c.patientId}/appointmentPrep?appointmentId=${encodeURIComponent(c.appointmentId)}`,
                    )
                  }
                />
                <ListRow
                  title="Open clinic packet / SBAR"
                  meta="One page for the clinician"
                  onPress={() =>
                    goPerson(c.patientId, `/patient/${c.patientId}/sbarExport`)
                  }
                />
                <ListRow
                  title="Voice capture"
                  meta="During or after the visit"
                  onPress={() =>
                    goPerson(
                      c.patientId,
                      `/patient/${c.patientId}/voiceDebrief?mode=during`,
                    )
                  }
                />
              </View>
            ))}
          </>
        )}

        {!isAll && scopeId !== 'ALL' ? (
          <>
            <SectionLabel>{`More for ${personLabel}`}</SectionLabel>
            <ListRow
              title="Appointments"
              meta="Add or edit"
              onPress={() =>
                goPerson(scopeId, `/patient/${scopeId}/appointments`)
              }
            />
            <ListRow
              title="Insights / lab trends"
              onPress={() => goPerson(scopeId, `/patient/${scopeId}/insights`)}
            />
            <ListRow
              title="My Story"
              onPress={() => goPerson(scopeId, `/patient/${scopeId}/myStory`)}
            />
            <ListRow
              title="Family health tree cues"
              onPress={() =>
                goPerson(scopeId, `/patient/${scopeId}/familyTree`)
              }
            />
            <ListRow
              title="Ask my vault"
              onPress={() => goPerson(scopeId, `/patient/${scopeId}/askVault`)}
            />
          </>
        ) : null}
      </Screen>
    </HouseholdChrome>
  );
}

const styles = StyleSheet.create({
  meta: { ...type.meta },
  block: { gap: space.sm, marginBottom: space.sm },
});
