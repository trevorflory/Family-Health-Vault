import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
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
  acceptUploadDrop,
  resolveUploadLink,
  type CaregiverUploadGrant,
} from '../../services/caregiverUploadLink';
import { pullVaultPackFromHost } from '../../services/vaultPack';

/**
 * Public drop page for a short-lived caregiver upload token.
 * No app install required — paste lab text or notes for the vault owner to review.
 */
export default function CaregiverUploadDropScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [grant, setGrant] = useState<CaregiverUploadGrant | null>(null);
  const [checked, setChecked] = useState(false);
  const [fileName, setFileName] = useState('lab-report.txt');
  const [rawText, setRawText] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (typeof token !== 'string' || !token) {
      setChecked(true);
      return;
    }
    let cancelled = false;
    void (async () => {
      let resolved = resolveUploadLink(token);
      if (!resolved) {
        // Grants arrive via vault-pack sync — pull once so forwarded
        // links resolve on a paired browser that hasn't synced yet.
        await pullVaultPackFromHost().catch(() => null);
        resolved = resolveUploadLink(token);
      }
      if (!cancelled) {
        setGrant(resolved);
        setChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!checked) {
    return (
      <View style={styles.centered}>
        <Text style={styles.lede}>Checking link…</Text>
      </View>
    );
  }

  if (!grant) {
    return (
      <View style={styles.centered}>
        <Text style={styles.heading}>Link unavailable</Text>
        <Text style={styles.lede}>
          This upload link is missing, expired, or already invalid. Ask the
          caregiver for a new link.
        </Text>
      </View>
    );
  }

  if (done) {
    return (
      <View style={styles.centered}>
        <Text style={styles.heading}>Received</Text>
        <Text style={styles.lede}>
          The caregiver can review this drop in the vault before anything is
          confirmed. Thank you.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>Family Health Vault</Text>
      <Text style={styles.heading}>Drop a document</Text>
      <Text style={styles.lede}>
        Paste lab text or notes for patient {grant.patientId}. Files are held for
        caregiver review only — this link cannot open FOI, SBAR, or emergency
        tools.
      </Text>
      <Text style={styles.meta}>
        Expires {grant.expiresAtISO.slice(0, 16).replace('T', ' ')} UTC
      </Text>

      <Text style={styles.label}>File name</Text>
      <TextInput
        style={styles.input}
        value={fileName}
        onChangeText={setFileName}
        autoCapitalize="none"
      />
      <Text style={styles.label}>Text / OCR paste</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={rawText}
        onChangeText={setRawText}
        multiline
        placeholder="Paste lab values or prescription text"
        placeholderTextColor="#8aa0a0"
      />
      <Pressable
        style={[styles.cta, !rawText.trim() && styles.ctaDisabled]}
        disabled={!rawText.trim()}
        onPress={() => {
          void (async () => {
            try {
              await acceptUploadDrop({
                tokenId: grant.tokenId,
                fileName,
                rawText,
              });
              setDone(true);
            } catch (err) {
              Alert.alert(
                'Upload failed',
                err instanceof Error ? err.message : 'Try again',
              );
            }
          })();
        }}
      >
        <Text style={styles.ctaText}>Submit for caregiver review</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 10, paddingBottom: 48 },
  centered: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    gap: 10,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  heading: { fontSize: 22, fontWeight: '700', color: '#0f3d3e' },
  lede: { fontSize: 15, color: '#355556', lineHeight: 21 },
  meta: { fontSize: 13, color: '#5a7374' },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  input: {
    borderWidth: 1,
    borderColor: '#c5d4d4',
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#fff',
    color: '#0f3d3e',
    fontSize: 15,
  },
  multiline: { minHeight: 160, textAlignVertical: 'top' },
  cta: {
    backgroundColor: '#0f3d3e',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  ctaDisabled: { opacity: 0.45 },
  ctaText: { color: '#f4f7f5', fontWeight: '700' },
});
