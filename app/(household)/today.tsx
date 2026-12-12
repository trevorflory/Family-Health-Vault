import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { PersonDayChecklist } from '../../components/PersonDayChecklist';
import { HouseholdChrome } from '../../components/ui/HouseholdChrome';
import { ListRow, SectionLabel } from '../../components/ui/ListRow';
import { Screen, ScreenHeader } from '../../components/ui/Screen';
import { DEMO_CAREGIVER_ID } from '../../data/caregiverHousehold';
import { listAgendaItemsDone, setAgendaItemDone } from '../../db/agendaMarks';
import { setMedDoseGiven } from '../../db/medDoses';
import { useHouseholdScope } from '../../hooks/useHouseholdScope';
import {
  disableDigestNotifications,
  enableDigestNotifications,
  hasDigestNotificationConsent,
} from '../../services/digestNotificationConsent';
import {
  compileDailyDigest,
  createLiveDigestLoaders,
} from '../../services/digestEngine';
import {
  buildHouseholdTodayPriorities,
  type HouseholdPriorityItem,
} from '../../services/householdPriority';
import { pinHouseholdScopeToPatient } from '../../services/householdScope';
import type { DailyDependantSection, DailyDigestPayload } from '../../types/digest';
import { colors, radius, space, type } from '../../theme/tokens';

function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function HouseholdTodayScreen() {
  const router = useRouter();
  const { scopeId, isAll } = useHouseholdScope();
  const [digest, setDigest] = useState<DailyDigestPayload | null>(null);
  const [priorities, setPriorities] = useState<HouseholdPriorityItem[]>([]);
  const [personSection, setPersonSection] =
    useState<DailyDependantSection | null>(null);
  const [agendaDone, setAgendaDone] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(true);
  const [digestAlertsOn, setDigestAlertsOn] = useState(
    hasDigestNotificationConsent(),
  );

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const now = new Date();
      const payload = await compileDailyDigest(
        DEMO_CAREGIVER_ID,
        now,
        createLiveDigestLoaders(),
      );
      setDigest(payload);
      const done = await listAgendaItemsDone(localDateKey(now));
      setAgendaDone(new Set(done));

      if (scopeId === 'ALL') {
        setPersonSection(null);
        setPriorities(buildHouseholdTodayPriorities(payload));
      } else {
        const section =
          payload.sections.find((s) => s.dependant.patientId === scopeId) ??
          null;
        setPersonSection(section);
        setPriorities(
          buildHouseholdTodayPriorities(payload, { patientIds: [scopeId] }),
        );
      }
      setDigestAlertsOn(hasDigestNotificationConsent());
    } finally {
      setBusy(false);
    }
  }, [scopeId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function toggleMed(
    patientId: string,
    medicationId: string,
    given: boolean,
  ) {
    try {
      await setMedDoseGiven({
        patientId,
        medicationId,
        dateKey: localDateKey(),
        given,
      });
      await load();
    } catch (err) {
      Alert.alert(
        'Could not save med',
        err instanceof Error ? err.message : 'Retry',
      );
    }
  }

  async function toggleAgenda(itemId: string, done: boolean) {
    try {
      await setAgendaItemDone({
        itemId,
        dateKey: localDateKey(),
        done,
      });
      setAgendaDone((prev) => {
        const next = new Set(prev);
        if (done) next.add(itemId);
        else next.delete(itemId);
        return next;
      });
    } catch (err) {
      Alert.alert(
        'Could not save',
        err instanceof Error ? err.message : 'Retry',
      );
    }
  }

  async function toggleDigestAlerts() {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Phone alerts only',
        'Morning digest alerts schedule on the phone app.',
      );
      return;
    }
    try {
      if (digestAlertsOn) {
        await disableDigestNotifications();
        setDigestAlertsOn(false);
      } else {
        await enableDigestNotifications(DEMO_CAREGIVER_ID);
        setDigestAlertsOn(true);
      }
    } catch (err) {
      Alert.alert(
        'Alerts',
        err instanceof Error ? err.message : 'Permission needed',
      );
    }
  }

  function openItem(item: HouseholdPriorityItem) {
    pinHouseholdScopeToPatient(item.patientId);
    if (item.href) router.push(item.href as never);
  }

  if (busy && !digest) {
    return (
      <HouseholdChrome>
        <View style={styles.centered}>
          <ActivityIndicator color={colors.brand} />
          <Text style={styles.meta}>Compiling household today…</Text>
        </View>
      </HouseholdChrome>
    );
  }

  return (
    <HouseholdChrome>
      <Screen>
        <ScreenHeader
          kicker="Sandwich household"
          title="Today"
          lede={
            isAll
              ? 'Parents, kids, and you — ranked by what needs attention.'
              : `Focused on ${priorities[0]?.nickname ?? 'this person'}.`
          }
        />

        <Pressable onPress={() => void toggleDigestAlerts()}>
          <Text style={styles.link}>
            {digestAlertsOn
              ? 'Digest alerts on · tap to turn off'
              : 'Enable 07:00 + Sunday digest alerts'}
          </Text>
        </Pressable>

        {digest ? (
          <View style={styles.summaryRow}>
            <Text style={styles.chip}>{digest.totalMedsDue} meds</Text>
            <Text style={styles.chip}>{digest.totalAppointments} visits</Text>
            <Text style={styles.chip}>{digest.totalOverdue} overdue</Text>
          </View>
        ) : null}

        {isAll ? (
          <>
            <SectionLabel>Priority across household</SectionLabel>
            {priorities.length === 0 ? (
              <Text style={styles.meta}>Nothing urgent right now.</Text>
            ) : (
              priorities.slice(0, 24).map((item) => (
                <ListRow
                  key={item.id}
                  title={`${item.nickname}: ${item.label}`}
                  meta={item.kind}
                  tone={
                    item.kind === 'FOI' || item.kind === 'VISIT'
                      ? 'priority'
                      : 'default'
                  }
                  onPress={() => openItem(item)}
                  trailing={
                    item.kind === 'MED' && item.medicationId ? (
                      <Pressable
                        onPress={() =>
                          void toggleMed(
                            item.patientId,
                            item.medicationId!,
                            !item.done,
                          )
                        }
                        hitSlop={8}
                      >
                        <Text style={styles.tick}>
                          {item.done ? '✓' : '○'}
                        </Text>
                      </Pressable>
                    ) : undefined
                  }
                />
              ))
            )}
          </>
        ) : personSection ? (
          <>
            <SectionLabel>{`${personSection.dependant.nickname} · day`}</SectionLabel>
            <PersonDayChecklist
              section={personSection}
              agendaDone={agendaDone}
              onToggleMed={toggleMed}
              onToggleAgenda={toggleAgenda}
            />
          </>
        ) : (
          <Text style={styles.meta}>No day checklist for this person.</Text>
        )}
      </Screen>
    </HouseholdChrome>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    backgroundColor: colors.canvas,
  },
  meta: { ...type.meta },
  link: {
    color: colors.brandMuted,
    fontWeight: '600',
    fontSize: 14,
  },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    backgroundColor: colors.brandSoft,
    color: colors.ink,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
    fontWeight: '600',
    overflow: 'hidden',
  },
  tick: {
    fontSize: 20,
    color: colors.brand,
    paddingHorizontal: space.sm,
  },
});
