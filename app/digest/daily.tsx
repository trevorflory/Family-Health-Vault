import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PersonDayChecklist } from '../../components/PersonDayChecklist';
import { DEMO_CAREGIVER_ID } from '../../data/caregiverHousehold';
import { listAgendaItemsDone, setAgendaItemDone } from '../../db/agendaMarks';
import { setMedDoseGiven } from '../../db/medDoses';
import { compileCareImpactSummary } from '../../services/careImpact';
import {
  disableDigestNotifications,
  enableDigestNotifications,
  hasDigestNotificationConsent,
} from '../../services/digestNotificationConsent';
import {
  compileDailyDigest,
  createLiveDigestLoaders,
} from '../../services/digestEngine';
import type { CareImpactSummary } from '../../types/careObservation';
import type { DailyDigestPayload } from '../../types/digest';
import { colors, radius } from '../../theme/tokens';

function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Household Today — composed of the same PersonDayChecklist modules used on
 * each care hub (ticks sync via med doses + agenda marks).
 */
export default function DailyDigestScreen() {
  const params = useLocalSearchParams<{ caregiverId?: string }>();
  const caregiverId = params.caregiverId || DEMO_CAREGIVER_ID;

  const [digest, setDigest] = useState<DailyDigestPayload | null>(null);
  const [impact, setImpact] = useState<CareImpactSummary | null>(null);
  const [agendaDone, setAgendaDone] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [digestAlertsOn, setDigestAlertsOn] = useState(
    hasDigestNotificationConsent(),
  );
  const [alertBusy, setAlertBusy] = useState(false);

  const refreshQuiet = useCallback(async () => {
    const dateKey = localDateKey();
    const [payload, impactSummary, doneIds] = await Promise.all([
      compileDailyDigest(caregiverId, new Date(), createLiveDigestLoaders()),
      compileCareImpactSummary({ caregiverId }),
      listAgendaItemsDone(dateKey),
    ]);
    setDigest(payload);
    setImpact(impactSummary);
    setAgendaDone(new Set(doneIds));
  }, [caregiverId]);

  const load = useCallback(async () => {
    try {
      setBusy(true);
      setError(null);
      await refreshQuiet();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to compile digest');
    } finally {
      setBusy(false);
    }
  }, [refreshQuiet]);

  useFocusEffect(
    useCallback(() => {
      setDigestAlertsOn(hasDigestNotificationConsent());
      void load();
    }, [load]),
  );

  async function toggleDigestAlerts() {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Phone alerts only',
        'Morning and Sunday digests schedule on the phone. Open this screen in Expo Go or a native build to opt in.',
      );
      return;
    }
    setAlertBusy(true);
    try {
      if (digestAlertsOn) {
        await disableDigestNotifications();
        setDigestAlertsOn(false);
      } else {
        await enableDigestNotifications(caregiverId);
        setDigestAlertsOn(true);
      }
    } catch (err) {
      Alert.alert(
        'Could not update alerts',
        err instanceof Error ? err.message : 'Check notification permissions',
      );
    } finally {
      setAlertBusy(false);
    }
  }

  async function toggleMed(
    patientId: string,
    medicationId: string,
    given: boolean,
  ) {
    setDigest((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        sections: prev.sections.map((s) =>
          s.dependant.patientId !== patientId
            ? s
            : {
                ...s,
                medsToday: s.medsToday.map((m) =>
                  m.medicationId === medicationId ? { ...m, given } : m,
                ),
              },
        ),
      };
    });
    try {
      await setMedDoseGiven({
        patientId,
        medicationId,
        dateKey: localDateKey(),
        given,
      });
    } catch (err) {
      Alert.alert(
        'Could not save med mark',
        err instanceof Error ? err.message : 'Retry',
      );
      await refreshQuiet();
    }
  }

  async function toggleAgenda(itemId: string, done: boolean) {
    setAgendaDone((prev) => {
      const next = new Set(prev);
      if (done) next.add(itemId);
      else next.delete(itemId);
      return next;
    });
    try {
      await setAgendaItemDone({
        itemId,
        dateKey: localDateKey(),
        done,
      });
    } catch (err) {
      Alert.alert(
        'Could not save to-do',
        err instanceof Error ? err.message : 'Retry',
      );
      await refreshQuiet();
    }
  }

  if (busy) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.brand} />
        <Text style={styles.meta}>Compiling morning status…</Text>
      </View>
    );
  }

  if (error || !digest) {
    return (
      <View style={styles.centered}>
        <Text style={styles.heading}>Today</Text>
        <Text style={styles.meta}>{error ?? 'No digest available'}</Text>
        <Pressable style={styles.primaryBtn} onPress={load}>
          <Text style={styles.primaryBtnText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>Same checklists as each care hub</Text>
      <Text style={styles.heading}>Today</Text>
      <Text style={styles.lede}>{digest.headline}</Text>

      <Pressable
        style={[styles.linkBtn, alertBusy && styles.linkBtnDisabled]}
        disabled={alertBusy}
        onPress={() => void toggleDigestAlerts()}
        accessibilityRole="button"
        accessibilityLabel={
          digestAlertsOn
            ? 'Turn off morning and Sunday digest alerts'
            : 'Enable morning and Sunday digest alerts'
        }
      >
        <Text style={styles.linkBtnText}>
          {digestAlertsOn
            ? 'Digest alerts on · tap to turn off'
            : 'Enable 07:00 + Sunday digest alerts'}
        </Text>
      </Pressable>

      {impact && impact.counts.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Care coordination this year</Text>
          <Text style={styles.meta}>{impact.headline}</Text>
          {impact.counts.map((c) => (
            <Text key={c.type} style={styles.line}>
              {c.copy}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.summaryRow}>
        <Text style={styles.summaryChip}>{digest.totalMedsDue} meds</Text>
        <Text style={styles.summaryChip}>{digest.totalAppointments} visits</Text>
        <Text style={styles.summaryChip}>{digest.totalOverdue} overdue</Text>
      </View>

      <Link href="/digest/weekly" asChild>
        <Pressable style={styles.linkBtn}>
          <Text style={styles.linkBtnText}>Open My Week →</Text>
        </Pressable>
      </Link>

      {digest.sections.map((section) => (
        <PersonDayChecklist
          key={section.dependant.patientId}
          section={section}
          agendaDone={agendaDone}
          onToggleMed={toggleMed}
          onToggleAgenda={toggleAgenda}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48, gap: 12 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.inkMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heading: { fontSize: 24, fontWeight: '700', color: colors.ink },
  lede: { fontSize: 15, color: colors.inkSecondary, lineHeight: 21 },
  meta: { fontSize: 13, color: colors.inkMuted },
  line: { fontSize: 15, color: colors.ink, lineHeight: 21 },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  summaryChip: {
    backgroundColor: colors.brandSoft,
    color: colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    fontWeight: '600',
    overflow: 'hidden',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.inkMuted,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  primaryBtn: {
    backgroundColor: colors.brand,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  primaryBtnText: { color: colors.onBrand, fontWeight: '700' },
  linkBtn: { paddingVertical: 2 },
  linkBtnDisabled: { opacity: 0.5 },
  linkBtnText: { color: colors.brandMuted, fontWeight: '600' },
});
