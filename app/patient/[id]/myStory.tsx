import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getPatientStory, setPatientStory } from '../../../db/patientStory';

/**
 * Longitudinal My Story — shareable narrative, not appointment-specific SBAR.
 */
export default function MyStoryScreen() {
  const { id: patientId } = useLocalSearchParams<{ id: string }>();
  const [body, setBody] = useState('');
  const [sourceSummary, setSourceSummary] = useState('');
  const [version, setVersion] = useState(0);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!patientId) return;
    const story = await getPatientStory(patientId);
    setBody(story?.body ?? '');
    setSourceSummary(story?.sourceSummary ?? '');
    setVersion(story?.version ?? 0);
    setSavedAt(story?.updatedAt ?? null);
  }, [patientId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function onSave() {
    if (!patientId) return;
    const row = await setPatientStory({
      patientId,
      body,
      sourceSummary: sourceSummary || 'Typed / edited locally',
    });
    setVersion(row.version);
    setSavedAt(row.updatedAt);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>Never repeat yourself</Text>
      <Text style={styles.heading}>My Story</Text>
      <Text style={styles.lede}>
        The longitudinal narrative for providers — separate from visit-specific
        SBAR. Build from typing, voice debrief, or document OCR (paste or
        refine below after capture). Educational only; not a diagnosis.
      </Text>

      <Text style={styles.label}>Story</Text>
      <TextInput
        style={[styles.input, styles.multi]}
        value={body}
        onChangeText={setBody}
        multiline
        placeholder="Who this person is, what matters in their care, what clinicians should know without being asked…"
      />
      <Text style={styles.label}>Source note (optional)</Text>
      <TextInput
        style={styles.input}
        value={sourceSummary}
        onChangeText={setSourceSummary}
        placeholder="e.g. Voice memo 2026-10-01 · OCR of handwritten letter"
      />

      <Pressable style={styles.primary} onPress={() => void onSave()}>
        <Text style={styles.primaryText}>Save My Story</Text>
      </Pressable>
      {savedAt ? (
        <Text style={styles.meta}>
          v{version} · updated {savedAt}
        </Text>
      ) : null}

      <Text style={styles.section}>Build from</Text>
      <Link href={`/patient/${patientId}/voiceDebrief`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Voice / live recording</Text>
          <Text style={styles.rowMeta}>
            Capture a debrief, then paste the summary into My Story
          </Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${patientId}/uploadDoc`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Document / handwritten OCR</Text>
          <Text style={styles.rowMeta}>
            Camera capture with on-device OCR — review text, then add here
          </Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${patientId}/shareStory`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Share pack (SBAR + intro)</Text>
          <Text style={styles.rowMeta}>
            Visit-specific SBAR can attach alongside this story
          </Text>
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
  container: { padding: 20, gap: 8, paddingBottom: 40 },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  heading: { fontSize: 24, fontWeight: '700', color: '#0f3d3e' },
  lede: { fontSize: 15, color: '#355556', lineHeight: 21, marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '700', color: '#5a7374' },
  input: {
    borderWidth: 1,
    borderColor: '#d5e2e2',
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#fff',
  },
  multi: { minHeight: 160, textAlignVertical: 'top' },
  primary: {
    marginTop: 8,
    backgroundColor: '#0f3d3e',
    borderRadius: 12,
    padding: 14,
  },
  primaryText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  meta: { fontSize: 12, color: '#5a7374' },
  section: {
    marginTop: 14,
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  row: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    gap: 2,
  },
  rowTitle: { fontSize: 16, fontWeight: '600', color: '#0f3d3e' },
  rowMeta: { fontSize: 13, color: '#5a7374', lineHeight: 18 },
  linkRow: { paddingVertical: 8 },
  link: { color: '#1d5c5e', fontWeight: '600' },
});
