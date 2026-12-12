import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  addLocalVital,
  listLocalVitals,
  type LocalVitalType,
} from '../../../db/localVitals';
import {
  listWearableAggregates,
  upsertWearableAggregates,
} from '../../../db/wearableSummaries';
import type { CareObservation } from '../../../types/careObservation';
import type { WearableDailyAggregate } from '../../../services/wearables/retentionPolicy';

const TYPES: LocalVitalType[] = [
  'BP_SYS',
  'BP_DIA',
  'WEIGHT',
  'GLUCOSE',
  'HR',
];

/**
 * Official (manual/clinic) vitals + opt-in wearable summaries (tiny retention).
 */
export default function VitalsEditorScreen() {
  const { id: patientId } = useLocalSearchParams<{ id: string }>();
  const [type, setType] = useState<LocalVitalType>('BP_SYS');
  const [value, setValue] = useState('');
  const [rows, setRows] = useState<CareObservation[]>([]);
  const [wearables, setWearables] = useState<WearableDailyAggregate[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!patientId) return;
    const [official, wear] = await Promise.all([
      listLocalVitals(patientId),
      listWearableAggregates(patientId),
    ]);
    setRows(official);
    setWearables(wear);
  }, [patientId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function onAdd() {
    const n = Number(value);
    if (!patientId || !Number.isFinite(n)) {
      Alert.alert('Enter a numeric value');
      return;
    }
    setBusy(true);
    try {
      await addLocalVital({ patientId, type, value: n });
      setValue('');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function onDemoWearableImport() {
    if (!patientId) return;
    setBusy(true);
    try {
      const today = new Date();
      const dayKey = today.toISOString().slice(0, 10);
      await upsertWearableAggregates(patientId, [
        {
          patientId,
          metric: 'RESTING_HR',
          dayKey,
          value: 68,
          unit: 'bpm',
          deviceLabel: 'Apple Watch (demo)',
          source: 'APPLE_HEALTH',
        },
        {
          patientId,
          metric: 'SPO2_NIGHTLY',
          dayKey,
          value: 95,
          unit: '%',
          deviceLabel: 'Apple Watch (demo)',
          source: 'APPLE_HEALTH',
        },
        {
          patientId,
          metric: 'SLEEP_HOURS',
          dayKey,
          value: 6.5,
          unit: 'h',
          deviceLabel: 'Oura (demo)',
          source: 'OURA',
        },
      ]);
      await load();
      Alert.alert(
        'Wearable summary imported',
        'Daily aggregates only — raw streams are not stored. Opt-in demo for QA.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Vitals</Text>
      <Text style={styles.lede}>
        Official readings you enter stay in the vault. Wearables are opt-in
        summaries only (tiny storage) — not clinic-validated.
      </Text>

      <Text style={styles.section}>Official / caregiver-entered</Text>
      <Text style={styles.label}>Type</Text>
      <View style={styles.chips}>
        {TYPES.map((t) => (
          <Pressable
            key={t}
            style={[styles.chip, type === t && styles.chipOn]}
            onPress={() => setType(t)}
          >
            <Text style={styles.chipText}>{t}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>Value</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={setValue}
        keyboardType="decimal-pad"
        placeholder="e.g. 128"
      />
      <Pressable style={styles.primary} onPress={() => void onAdd()}>
        <Text style={styles.primaryText}>{busy ? 'Saving…' : 'Add vital'}</Text>
      </Pressable>

      <Text style={styles.section}>Official recent ({rows.length})</Text>
      {rows.slice(0, 20).map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {r.display}: {r.numericValue} {r.unit}
          </Text>
          <Text style={styles.meta}>{r.effectiveDateTimeISO}</Text>
        </View>
      ))}

      <Text style={styles.section}>Wearables (opt-in summaries)</Text>
      <Text style={styles.meta}>
        Raw SpO₂ / HR streams are not kept. We store daily aggregates (~7–28
        days) then weekly rollups for SBAR discussion only.
      </Text>
      <Pressable style={styles.secondary} onPress={() => void onDemoWearableImport()}>
        <Text style={styles.secondaryText}>
          Import demo Apple / Oura daily summaries
        </Text>
      </Pressable>
      {wearables.map((w) => (
        <View key={`${w.metric}-${w.dayKey}`} style={styles.card}>
          <Text style={styles.cardTitle}>
            {w.metric}: {w.value} {w.unit}
          </Text>
          <Text style={styles.meta}>
            {w.dayKey} · {w.deviceLabel} · {w.source}
          </Text>
        </View>
      ))}

      <Link href={`/patient/${patientId}/events`} asChild>
        <Pressable style={styles.linkRow}>
          <Text style={styles.link}>MedicalEvents inbox →</Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${patientId}`} asChild>
        <Pressable style={styles.linkRow}>
          <Text style={styles.link}>← Care hub</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 10, paddingBottom: 40 },
  heading: { fontSize: 24, fontWeight: '700', color: '#0f3d3e' },
  lede: { fontSize: 15, color: '#355556', lineHeight: 21 },
  label: { fontSize: 12, fontWeight: '700', color: '#5a7374' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: '#d9e6e6',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  chipOn: { backgroundColor: '#0f3d3e' },
  chipText: { fontWeight: '600', fontSize: 12, color: '#0f3d3e' },
  input: {
    borderWidth: 1,
    borderColor: '#d5e2e2',
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#fff',
  },
  primary: {
    backgroundColor: '#0f3d3e',
    borderRadius: 12,
    padding: 14,
  },
  primaryText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  secondary: {
    borderWidth: 1,
    borderColor: '#0f3d3e',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  secondaryText: { color: '#0f3d3e', fontWeight: '700', textAlign: 'center' },
  section: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: '#eef4f4',
    borderRadius: 10,
    padding: 12,
    gap: 2,
  },
  cardTitle: { fontWeight: '600', color: '#0f3d3e' },
  meta: { fontSize: 12, color: '#5a7374' },
  linkRow: { paddingVertical: 8 },
  link: { color: '#1d5c5e', fontWeight: '600' },
});
