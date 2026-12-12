import { Link, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
  documentsForSpecialty,
  getSpecialtyPack,
  inferSpecialtyFromText,
} from '../../../data/clinicIntakeCatalog';
import {
  DEMO_CAREGIVER_ID,
  getHousehold,
} from '../../../data/caregiverHousehold';
import { listAppointmentsForPatient } from '../../../db/appointments';
import { listMedicalEventsForPatient } from '../../../db/medicalEvents';
import { getVisitGoals, setVisitGoals } from '../../../db/visitGoals';
import { compileBiomarkerTrends } from '../../../services/biomarkerTrends';
import {
  compileWeeklyDigest,
  createLiveDigestLoaders,
  mergeAppointments,
} from '../../../services/digestEngine';
import { SBAR_REGULATORY_NOTICE } from '../../../services/sbarEngine';
import type { DigestAppointment, VitalTrendPoint } from '../../../types/digest';

type PrepStep = 1 | 2 | 3 | 4;

const DEFAULT_BRING = 'Health card · medication bottles · glasses';

function pickAppointment(
  appointments: DigestAppointment[],
  preferredId: string | undefined,
  now: Date,
): DigestAppointment | null {
  if (preferredId) {
    const hit = appointments.find((a) => a.appointmentId === preferredId);
    if (hit) return hit;
  }
  const upcoming = appointments
    .filter((a) => new Date(a.startsAt).getTime() >= now.getTime() - 2 * 3600_000)
    .sort(
      (a, b) =>
        new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    );
  return upcoming[0] ?? null;
}

/**
 * Large-type Appointment Prep wizard — live vault appointments + fixtures.
 * Designed so a 75-year-old can follow step by step.
 */
export default function AppointmentPrepScreen() {
  const { id: patientId, appointmentId } = useLocalSearchParams<{
    id: string;
    appointmentId?: string;
  }>();
  const now = useMemo(() => new Date(), []);
  const household = getHousehold(DEMO_CAREGIVER_ID, now);
  const dep = household?.dependants.find(
    (d) => d.dependant.patientId === patientId,
  );

  const [live, setLive] = useState<DigestAppointment[]>([]);
  const [step, setStep] = useState<PrepStep>(1);
  const [goals, setGoals] = useState('');
  const [bringList, setBringList] = useState(DEFAULT_BRING);
  const [questions, setQuestions] = useState(
    'What changed since last visit?\nAny new tests needed?',
  );
  const [saving, setSaving] = useState(false);
  const [insightLines, setInsightLines] = useState<string[]>([]);
  const [vitals, setVitals] = useState<VitalTrendPoint[]>([]);
  const [busy, setBusy] = useState(true);
  const [specialtyLabel, setSpecialtyLabel] = useState('Primary care');

  const merged = useMemo(
    () => mergeAppointments(dep?.appointments ?? [], live),
    [dep?.appointments, live],
  );
  const next = pickAppointment(
    merged,
    typeof appointmentId === 'string' ? appointmentId : undefined,
    now,
  );

  useEffect(() => {
    if (!next) return;
    const specialtyId = inferSpecialtyFromText(
      [next.title, next.clinicianName, next.location, next.preparationAlert]
        .filter(Boolean)
        .join(' '),
    );
    const pack = getSpecialtyPack(specialtyId);
    setSpecialtyLabel(pack.label);
    const suggested = documentsForSpecialty(specialtyId).join(' · ');
    setBringList((prev) =>
      prev === DEFAULT_BRING || prev.startsWith('Health card · medication')
        ? suggested
        : prev,
    );
  }, [next?.appointmentId, next?.title]);

  const load = useCallback(async () => {
    if (!patientId) return;
    setBusy(true);
    try {
      const [events, weekly, saved, appts] = await Promise.all([
        listMedicalEventsForPatient(patientId),
        compileWeeklyDigest(
          DEMO_CAREGIVER_ID,
          now,
          createLiveDigestLoaders(),
        ),
        next
          ? getVisitGoals(patientId, next.appointmentId)
          : Promise.resolve(null),
        listAppointmentsForPatient(patientId),
      ]);
      setLive(appts);
      const series = compileBiomarkerTrends(events);
      setInsightLines(
        series.slice(0, 4).map((s) => {
          const last = s.points.at(-1);
          return last
            ? `${s.displayName}: latest ${last.value} ${last.units}`
            : s.displayName;
        }),
      );
      setVitals(weekly.vitalTrends.filter((v) => v.patientId === patientId));
      if (saved?.goalsText) setGoals(saved.goalsText);
      else if (next?.preparationAlert) setGoals(next.preparationAlert);
    } finally {
      setBusy(false);
    }
  }, [patientId, next?.appointmentId, now]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSaveGoals() {
    if (!patientId || !next) {
      Alert.alert('No visit selected', 'Add an appointment first.');
      return;
    }
    try {
      setSaving(true);
      const combined = [
        goals.trim(),
        bringList.trim() ? `Bring: ${bringList.trim()}` : '',
        questions.trim() ? `Ask: ${questions.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      await setVisitGoals({
        patientId,
        appointmentId: next.appointmentId,
        goalsText: combined,
      });
      Alert.alert('Saved', 'Your prep notes are ready for this visit.');
      setStep(4);
    } catch (err) {
      Alert.alert(
        'Could not save',
        err instanceof Error ? err.message : 'Save failed',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Appointment Prep</Text>
      <Text style={styles.lede}>
        Four easy steps. Large buttons. Nothing here diagnoses or changes your
        care plan.
      </Text>
      <Text style={styles.notice}>{SBAR_REGULATORY_NOTICE}</Text>

      {next ? (
        <View style={styles.visitBanner}>
          <Text style={styles.visitLabel}>This visit</Text>
          <Text style={styles.visitTitle}>{next.title}</Text>
          <Text style={styles.meta}>
            {new Date(next.startsAt).toLocaleString('en-CA', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })}
            {next.clinicianName ? `\n${next.clinicianName}` : ''}
            {next.location ? `\n${next.location}` : ''}
          </Text>
        </View>
      ) : (
        <Text style={styles.meta}>
          No upcoming visit on file. Add one under Medical Appointments.
        </Text>
      )}

      <View style={styles.stepRow}>
        {([1, 2, 3, 4] as PrepStep[]).map((n) => (
          <Pressable
            key={n}
            style={[styles.stepChip, step === n && styles.stepChipOn]}
            onPress={() => setStep(n)}
          >
            <Text style={[styles.stepChipText, step === n && styles.stepChipTextOn]}>
              {n}
            </Text>
          </Pressable>
        ))}
      </View>

      {step === 1 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>1 · What do you want today?</Text>
          <Text style={styles.meta}>
            Say it in plain words — we will put it on your visit summary.
          </Text>
          <TextInput
            style={styles.bigInput}
            multiline
            value={goals}
            onChangeText={setGoals}
            placeholder="Example: Ask about kidney numbers and dizziness"
            placeholderTextColor="#8aa0a1"
          />
          <Pressable style={styles.bigBtn} onPress={() => setStep(2)}>
            <Text style={styles.bigBtnText}>Next → Bring list</Text>
          </Pressable>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>2 · What to bring</Text>
          <Text style={styles.meta}>
            Suggested for {specialtyLabel} (edit freely — not clinical advice).
          </Text>
          <TextInput
            style={styles.bigInput}
            multiline
            value={bringList}
            onChangeText={setBringList}
            placeholder="Health card, meds, glasses…"
            placeholderTextColor="#8aa0a1"
          />
          {busy ? (
            <ActivityIndicator color="#0f3d3e" />
          ) : insightLines.length > 0 ? (
            <View style={styles.hintBox}>
              <Text style={styles.hintTitle}>From your vault</Text>
              {insightLines.map((line) => (
                <Text key={line} style={styles.line}>
                  · {line}
                </Text>
              ))}
            </View>
          ) : null}
          <Pressable style={styles.bigBtn} onPress={() => setStep(3)}>
            <Text style={styles.bigBtnText}>Next → Questions</Text>
          </Pressable>
        </View>
      ) : null}

      {step === 3 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>3 · Questions to ask</Text>
          <TextInput
            style={styles.bigInput}
            multiline
            value={questions}
            onChangeText={setQuestions}
            placeholder="One question per line"
            placeholderTextColor="#8aa0a1"
          />
          {vitals.length > 0 ? (
            <View style={styles.hintBox}>
              <Text style={styles.hintTitle}>Recent vitals (7 days)</Text>
              {vitals.slice(0, 4).map((v, i) => (
                <Text key={`${v.date}-${i}`} style={styles.line}>
                  {v.date} · {v.label}: {v.value} {v.unit}
                </Text>
              ))}
            </View>
          ) : null}
          <Pressable
            style={[styles.bigBtn, saving && styles.disabled]}
            disabled={saving || !next}
            onPress={() => void onSaveGoals()}
          >
            <Text style={styles.bigBtnText}>
              {saving ? 'Saving…' : 'Save prep → Finish'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {step === 4 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>4 · Ready for the visit</Text>
          <Text style={styles.meta}>
            Print or show the one-page SBAR. Record notes after the visit from
            Appointments → Record.
          </Text>
          <Link
            href={{
              pathname: `/patient/${patientId}/sbarExport`,
              params: next?.appointmentId
                ? { appointmentId: next.appointmentId }
                : undefined,
            }}
            asChild
          >
            <Pressable style={styles.bigBtn}>
              <Text style={styles.bigBtnText}>Open visit SBAR</Text>
            </Pressable>
          </Link>
          <Link
            href={{
              pathname: `/patient/${patientId}/voiceDebrief`,
              params: next?.appointmentId
                ? { appointmentId: next.appointmentId }
                : undefined,
            }}
            asChild
          >
            <Pressable style={styles.secondaryBig}>
              <Text style={styles.secondaryBigText}>Record after visit</Text>
            </Pressable>
          </Link>
        </View>
      ) : null}

      <Link href={`/patient/${patientId}/appointments`} asChild>
        <Pressable style={styles.homeLink}>
          <Text style={styles.homeLinkText}>← Medical Appointments</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 14, paddingBottom: 48 },
  heading: { fontSize: 28, fontWeight: '700', color: '#0f3d3e' },
  lede: { fontSize: 17, color: '#355556', lineHeight: 24 },
  notice: { fontSize: 13, color: '#6b7c7d', lineHeight: 18 },
  meta: { fontSize: 16, color: '#5a7374', lineHeight: 22 },
  visitBanner: {
    backgroundColor: '#eef4f4',
    borderRadius: 14,
    padding: 16,
    gap: 6,
  },
  visitLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  visitTitle: { fontSize: 22, fontWeight: '700', color: '#0f3d3e' },
  stepRow: { flexDirection: 'row', gap: 10 },
  stepChip: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#0f3d3e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepChipOn: { backgroundColor: '#0f3d3e' },
  stepChipText: { fontSize: 18, fontWeight: '700', color: '#0f3d3e' },
  stepChipTextOn: { color: '#f4f7f5' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    gap: 10,
  },
  cardTitle: { fontSize: 20, fontWeight: '700', color: '#143536' },
  bigInput: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: '#c5d4d4',
    borderRadius: 12,
    padding: 14,
    fontSize: 18,
    backgroundColor: '#ffffff',
    color: '#0f3d3e',
    textAlignVertical: 'top',
  },
  bigBtn: {
    backgroundColor: '#0f3d3e',
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: 'center',
  },
  bigBtnText: { color: '#f4f7f5', fontWeight: '700', fontSize: 18 },
  secondaryBig: {
    borderWidth: 2,
    borderColor: '#0f3d3e',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  secondaryBigText: { color: '#0f3d3e', fontWeight: '700', fontSize: 17 },
  disabled: { opacity: 0.5 },
  hintBox: {
    backgroundColor: '#f4f7f5',
    borderRadius: 10,
    padding: 12,
    gap: 4,
  },
  hintTitle: { fontWeight: '700', color: '#0f3d3e', fontSize: 15 },
  line: { fontSize: 15, color: '#143536', lineHeight: 21 },
  homeLink: { paddingVertical: 8 },
  homeLinkText: { color: '#1d5c5e', fontWeight: '600', fontSize: 16 },
});
