import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  DEMO_CAREGIVER_ID,
  DEMO_DAD_ID,
  getHousehold,
} from '../../data/caregiverHousehold';
import { listAgendaItemsDone, setAgendaItemDone } from '../../db/agendaMarks';
import { upsertAppointments } from '../../db/appointments';
import {
  appointmentsFromGoogleIcsExport,
  GOOGLE_CALENDAR_READINESS,
  shareAppointmentsIcs,
} from '../../services/calendar/googleCalendarBridge';
import {
  compileWeeklyDigest,
  createLiveDigestLoaders,
} from '../../services/digestEngine';
import type { DigestAppointment, WeeklyDigestPayload } from '../../types/digest';
import { colors, radius } from '../../theme/tokens';
import {
  buildWeekViewRows,
  filterWeekViewRows,
  formatWeekRowLabel,
  groupWeekViewRows,
  type WeekViewSort,
} from '../../utils/homeAgenda';

type DayFilter = 'all' | string;
type PersonFilter = 'all' | string;

function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function WeeklyDigestScreen() {
  const params = useLocalSearchParams<{ caregiverId?: string }>();
  const caregiverId = params.caregiverId || DEMO_CAREGIVER_ID;

  const [digest, setDigest] = useState<WeeklyDigestPayload | null>(null);
  const [agendaDone, setAgendaDone] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [icsPaste, setIcsPaste] = useState('');
  const [importPatientId, setImportPatientId] = useState(DEMO_DAD_ID);
  const [calendarBusy, setCalendarBusy] = useState(false);
  const [sort, setSort] = useState<WeekViewSort>('person');
  const [dayFilter, setDayFilter] = useState<DayFilter>('all');
  const [personFilter, setPersonFilter] = useState<PersonFilter>('all');

  const refreshQuiet = useCallback(async () => {
    const dateKey = localDateKey();
    const [payload, doneIds] = await Promise.all([
      compileWeeklyDigest(
        caregiverId,
        new Date(),
        createLiveDigestLoaders(),
      ),
      listAgendaItemsDone(dateKey),
    ]);
    setDigest(payload);
    setAgendaDone(new Set(doneIds));
  }, [caregiverId]);

  const load = useCallback(async () => {
    try {
      setBusy(true);
      setError(null);
      await refreshQuiet();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to compile weekly digest',
      );
    } finally {
      setBusy(false);
    }
  }, [refreshQuiet]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const exportableAppointments = useMemo((): DigestAppointment[] => {
    const household = getHousehold(caregiverId);
    if (!household) return [];
    return household.dependants.flatMap((d) => d.appointments);
  }, [caregiverId]);

  const dayOptions = useMemo(() => {
    if (!digest) return [] as string[];
    const keys: string[] = [];
    const start = new Date(`${digest.windowStart}T12:00:00`);
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      keys.push(localDateKey(d));
    }
    return keys;
  }, [digest]);

  const filteredRows = useMemo(() => {
    if (!digest) return [];
    const rows = filterWeekViewRows(buildWeekViewRows(digest, new Date()), {
      sort,
      dayKey: dayFilter === 'all' ? null : dayFilter,
      patientId: personFilter === 'all' ? null : personFilter,
    });
    return rows
      .map((r) => ({ ...r, done: agendaDone.has(r.id) }))
      .sort((a, b) => Number(a.done) - Number(b.done));
  }, [digest, sort, dayFilter, personFilter, agendaDone]);

  const weekSections = useMemo(
    () => groupWeekViewRows(filteredRows, sort),
    [filteredRows, sort],
  );

  async function toggleRow(itemId: string, done: boolean) {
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
        'Could not save',
        err instanceof Error ? err.message : 'Checklist update failed',
      );
      await refreshQuiet();
    }
  }

  const onExportIcs = async () => {
    try {
      setCalendarBusy(true);
      const { icsText } = await shareAppointmentsIcs({
        appointments: exportableAppointments,
        calendarName: 'Family Health Vault',
      });
      if (!icsText.includes('BEGIN:VEVENT')) {
        Alert.alert(
          'Nothing to export',
          'No appointments in the household schedule.',
        );
      }
    } catch (err) {
      Alert.alert(
        'Export failed',
        err instanceof Error ? err.message : 'Could not share .ics file',
      );
    } finally {
      setCalendarBusy(false);
    }
  };

  const onImportIcs = async () => {
    try {
      setCalendarBusy(true);
      const parsed = appointmentsFromGoogleIcsExport(icsPaste);
      if (parsed.length === 0) {
        Alert.alert(
          'No events found',
          'Paste a Google Calendar .ics export (BEGIN:VCALENDAR …).',
        );
        return;
      }
      await upsertAppointments(importPatientId, parsed);
      setIcsPaste('');
      await load();
      Alert.alert(
        'Imported',
        `${parsed.length} event(s) saved — they feed Today / My Week prompts.`,
      );
    } catch (err) {
      Alert.alert(
        'Import failed',
        err instanceof Error ? err.message : 'Could not parse ICS',
      );
    } finally {
      setCalendarBusy(false);
    }
  };

  if (busy && !digest) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.brand} />
        <Text style={styles.meta}>Compiling next 7 days…</Text>
      </View>
    );
  }

  if (error || !digest) {
    return (
      <View style={styles.centered}>
        <Text style={styles.heading}>Weekly Overview</Text>
        <Text style={styles.meta}>{error ?? 'No digest available'}</Text>
        <Pressable style={styles.primaryBtn} onPress={load}>
          <Text style={styles.primaryBtnText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  const household = getHousehold(caregiverId);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>My Week</Text>
      <Text style={styles.kicker}>
        {digest.windowStart} → {digest.windowEnd}
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Schedule & to-dos</Text>
        <View style={styles.sortRow}>
          {(
            [
              ['person', 'People'],
              ['day', 'Day'],
              ['priority', 'Priority'],
            ] as const
          ).map(([key, label]) => (
            <Pressable
              key={key}
              style={[styles.sortChip, sort === key && styles.sortChipOn]}
              onPress={() => setSort(key)}
            >
              <Text
                style={[
                  styles.sortChipText,
                  sort === key && styles.sortChipTextOn,
                ]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        {weekSections.length === 0 ? (
          <Text style={styles.meta}>Nothing matches this view</Text>
        ) : (
          weekSections.map((section) => (
            <View key={section.key} style={styles.weekSection}>
              <Text style={styles.weekSectionTitle}>{section.title}</Text>
              {section.rows.map((row) => (
                <View key={row.id} style={styles.row}>
                  <Pressable
                    onPress={() => void toggleRow(row.id, !row.done)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: row.done }}
                  >
                    <View
                      style={[styles.checkbox, row.done && styles.checkboxOn]}
                    >
                      {row.done ? (
                        <Text style={styles.checkMark}>✓</Text>
                      ) : null}
                    </View>
                  </Pressable>
                  {row.href ? (
                    <Link href={row.href} asChild>
                      <Pressable style={styles.rowText}>
                        <Text
                          style={[styles.lineLink, row.done && styles.lineDone]}
                        >
                          {formatWeekRowLabel(row, sort)}
                        </Text>
                      </Pressable>
                    </Link>
                  ) : (
                    <Text style={[styles.line, row.done && styles.lineDone]}>
                      {formatWeekRowLabel(row, sort)}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          ))
        )}

        <Text style={[styles.meta, styles.filterLabel]}>Filter day</Text>
        <View style={styles.chipRow}>
          <Pressable
            style={[styles.chipSmall, dayFilter === 'all' && styles.chipOn]}
            onPress={() => setDayFilter('all')}
          >
            <Text
              style={[
                styles.chipTextSmall,
                dayFilter === 'all' && styles.chipTextOn,
              ]}
            >
              All
            </Text>
          </Pressable>
          {dayOptions.map((key) => (
            <Pressable
              key={key}
              style={[styles.chipSmall, dayFilter === key && styles.chipOn]}
              onPress={() => setDayFilter(key)}
            >
              <Text
                style={[
                  styles.chipTextSmall,
                  dayFilter === key && styles.chipTextOn,
                ]}
              >
                {new Date(`${key}T12:00:00`).toLocaleDateString('en-CA', {
                  weekday: 'short',
                  day: 'numeric',
                })}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.meta}>Filter person</Text>
        <View style={styles.chipRow}>
          <Pressable
            style={[styles.chipSmall, personFilter === 'all' && styles.chipOn]}
            onPress={() => setPersonFilter('all')}
          >
            <Text
              style={[
                styles.chipTextSmall,
                personFilter === 'all' && styles.chipTextOn,
              ]}
            >
              All
            </Text>
          </Pressable>
          {(household?.dependants ?? []).map((d) => (
            <Pressable
              key={d.dependant.patientId}
              style={[
                styles.chipSmall,
                personFilter === d.dependant.patientId && styles.chipOn,
              ]}
              onPress={() => setPersonFilter(d.dependant.patientId)}
            >
              <Text
                style={[
                  styles.chipTextSmall,
                  personFilter === d.dependant.patientId && styles.chipTextOn,
                ]}
              >
                {d.dependant.nickname}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Week at a glance</Text>
        <Text style={styles.lede}>{digest.headline}</Text>
        <Text style={styles.narrative}>{digest.narrativeSummary}</Text>
        <Text style={styles.note}>
          Medication adherence is on My Family; vitals live on each person’s
          care hub and Appointment Prep.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Google Calendar (.ics)</Text>
        <Text style={styles.meta}>{GOOGLE_CALENDAR_READINESS.summary}</Text>
        <Text style={styles.note}>
          {GOOGLE_CALENDAR_READINESS.googleCalendarHint}
        </Text>
        <Pressable
          style={[styles.primaryBtn, calendarBusy && styles.btnDisabled]}
          onPress={onExportIcs}
          disabled={calendarBusy}
        >
          <Text style={styles.primaryBtnText}>
            {calendarBusy ? 'Working…' : 'Export appointments (.ics)'}
          </Text>
        </Pressable>
        <Text style={styles.meta}>Import into vault for patient:</Text>
        <View style={styles.chipRow}>
          {(household?.dependants ?? []).map((d) => (
            <Pressable
              key={d.dependant.patientId}
              style={[
                styles.chip,
                importPatientId === d.dependant.patientId && styles.chipOn,
              ]}
              onPress={() => setImportPatientId(d.dependant.patientId)}
            >
              <Text
                style={[
                  styles.chipText,
                  importPatientId === d.dependant.patientId &&
                    styles.chipTextOn,
                ]}
              >
                {d.dependant.nickname}
              </Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          style={styles.icsInput}
          multiline
          placeholder="Paste Google Calendar .ics export here…"
          placeholderTextColor="#8aa0a1"
          value={icsPaste}
          onChangeText={setIcsPaste}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Pressable
          style={[styles.secondaryBtn, calendarBusy && styles.btnDisabled]}
          onPress={onImportIcs}
          disabled={calendarBusy || !icsPaste.trim()}
        >
          <Text style={styles.secondaryBtnText}>Import pasted .ics</Text>
        </Pressable>
      </View>

      <Link href="/" asChild>
        <Pressable style={styles.linkBtn}>
          <Text style={styles.linkBtnText}>← Back to home</Text>
        </Pressable>
      </Link>
      <Link href="/digest/daily" asChild>
        <Pressable style={styles.linkBtn}>
          <Text style={styles.linkBtnText}>← Daily Morning Status</Text>
        </Pressable>
      </Link>
      <Link href="/family" asChild>
        <Pressable style={styles.linkBtn}>
          <Text style={styles.linkBtnText}>My Family (adherence) →</Text>
        </Pressable>
      </Link>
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
  },
  heading: { fontSize: 24, fontWeight: '700', color: colors.ink },
  lede: { fontSize: 15, color: colors.inkSecondary, lineHeight: 21 },
  narrative: { fontSize: 14, color: colors.inkSecondary, lineHeight: 20 },
  note: { fontSize: 12, color: colors.inkMuted, lineHeight: 18 },
  meta: { fontSize: 13, color: colors.inkMuted },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 4,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  rowText: { flex: 1 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxOn: { backgroundColor: colors.brand },
  checkMark: { color: colors.onBrand, fontSize: 13, fontWeight: '700' },
  line: { flex: 1, fontSize: 14, color: colors.ink, lineHeight: 20 },
  lineLink: { flex: 1, fontSize: 14, color: colors.brandMuted, lineHeight: 20 },
  lineDone: { color: colors.inkMuted, textDecorationLine: 'line-through' },
  primaryBtn: {
    backgroundColor: colors.brand,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignSelf: 'flex-start',
  },
  primaryBtnText: { color: colors.onBrand, fontWeight: '700' },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: colors.brand,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
  },
  secondaryBtnText: { color: colors.brand, fontWeight: '700' },
  btnDisabled: { opacity: 0.5 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.ink, fontWeight: '600', fontSize: 13 },
  chipTextOn: { color: colors.onBrand },
  sortRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  sortChip: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  sortChipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  sortChipText: { color: colors.ink, fontWeight: '600', fontSize: 12 },
  sortChipTextOn: { color: colors.onBrand },
  chipSmall: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  chipTextSmall: { color: colors.inkMuted, fontWeight: '600', fontSize: 11 },
  filterLabel: { marginTop: 10 },
  weekSection: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.brandSoft,
    gap: 6,
  },
  weekSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.inkMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  icsInput: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 10,
    fontSize: 12,
    color: colors.ink,
    textAlignVertical: 'top',
    fontFamily: 'monospace',
  },
  linkBtn: { paddingVertical: 4 },
  linkBtnText: { color: colors.brandMuted, fontWeight: '600' },
});
