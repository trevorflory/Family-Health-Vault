import { Link, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  buildStorySharePack,
  CAREGIVER_VAULT_SYNC_CONTRACT,
  type StorySharePack,
} from '../../../services/shareStoryPack';

/**
 * Tell-the-story-once pack — SBAR + spoken intro + wearable discussion bullets.
 */
export default function ShareStoryScreen() {
  const { id: patientId } = useLocalSearchParams<{ id: string }>();
  const [busy, setBusy] = useState(false);
  const [pack, setPack] = useState<StorySharePack | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onBuild() {
    if (!patientId) return;
    setBusy(true);
    setError(null);
    try {
      setPack(await buildStorySharePack({ patientId }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not build pack');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Share the story</Text>
      <Text style={styles.lede}>
        One packet so the patient does not have to retell everything. Educational
        formats only — PDF, spoken intro, optional wearable discussion lines.
      </Text>

      <Pressable
        style={[styles.primary, busy && styles.disabled]}
        disabled={busy}
        onPress={() => void onBuild()}
      >
        {busy ? (
          <ActivityIndicator color="#f4f7f5" />
        ) : (
          <Text style={styles.primaryText}>Build share pack</Text>
        )}
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {pack ? (
        <View style={styles.card}>
          <Text style={styles.notice}>{pack.notice}</Text>
          <Text style={styles.meta}>Built {pack.generatedAtISO}</Text>
          {pack.formats.sbarPdfUri ? (
            <Text style={styles.line}>SBAR PDF: {pack.formats.sbarPdfUri}</Text>
          ) : (
            <Text style={styles.meta}>SBAR PDF unavailable in this runtime</Text>
          )}
          {pack.formats.spokenIntroScript ? (
            <>
              <Text style={styles.cardTitle}>Spoken intro (811-style)</Text>
              <Text style={styles.line}>{pack.formats.spokenIntroScript}</Text>
            </>
          ) : null}
          {pack.formats.wearableDiscussionBullets.length > 0 ? (
            <>
              <Text style={styles.cardTitle}>Wearable discussion (opt-in)</Text>
              {pack.formats.wearableDiscussionBullets.map((b) => (
                <Text key={b} style={styles.line}>
                  · {b}
                </Text>
              ))}
            </>
          ) : (
            <Text style={styles.meta}>No wearable summaries on file.</Text>
          )}
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Future caregiver sync</Text>
        <Text style={styles.meta}>
          {CAREGIVER_VAULT_SYNC_CONTRACT.mode} ·{' '}
          {CAREGIVER_VAULT_SYNC_CONTRACT.residency}
        </Text>
        <Text style={styles.line}>{CAREGIVER_VAULT_SYNC_CONTRACT.note}</Text>
      </View>

      <Link href={`/patient/${patientId}`} asChild>
        <Pressable style={styles.homeLink}>
          <Text style={styles.homeLinkText}>← Care hub</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12, paddingBottom: 48 },
  heading: { fontSize: 24, fontWeight: '700', color: '#0f3d3e' },
  lede: { fontSize: 15, color: '#355556', lineHeight: 21 },
  primary: {
    backgroundColor: '#0f3d3e',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryText: { color: '#f4f7f5', fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.6 },
  error: { color: '#8b2e2e' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    gap: 8,
  },
  cardTitle: { fontWeight: '700', color: '#0f3d3e', fontSize: 15 },
  notice: { fontSize: 12, color: '#6b4f1d', lineHeight: 17 },
  meta: { fontSize: 13, color: '#5a7374' },
  line: { fontSize: 14, color: '#143536', lineHeight: 20 },
  homeLink: { paddingVertical: 8 },
  homeLinkText: { color: '#1d5c5e', fontWeight: '600' },
});
