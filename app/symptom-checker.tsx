import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  DEMO_CAREGIVER_ID,
  DEMO_SELF_ID,
  getHousehold,
} from '../data/caregiverHousehold';
import { SYMPTOM_CHECKER_GATE_NOTICE } from '../services/samdNotices';
import type { DigestDependantRef } from '../types/digest';

/**
 * Household entry for Symptom Checker — pick who, then open their guided flow.
 */
export default function SymptomCheckerEntryScreen() {
  const router = useRouter();
  const [people, setPeople] = useState<DigestDependantRef[]>([]);
  const [busy, setBusy] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setBusy(true);
      const household = getHousehold(DEMO_CAREGIVER_ID);
      const deps = (household?.dependants ?? []).map((d) => d.dependant);
      const self =
        deps.find((d) => d.patientId === DEMO_SELF_ID) ??
        ({
          patientId: DEMO_SELF_ID,
          displayName: 'Myself',
          nickname: 'Myself',
          role: 'self' as const,
          ageYears: 42,
          city: 'Regina',
        } satisfies DigestDependantRef);
      const others = deps.filter((d) => d.patientId !== DEMO_SELF_ID);
      setPeople([self, ...others]);
      setBusy(false);
    }, []),
  );

  if (busy) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color="#0f3d3e" />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>Educational script assistant</Text>
      <Text style={styles.heading}>Symptom Checker</Text>
      <Text style={styles.lede}>
        Choose who these symptoms are about. Next you’ll get a life-threatening
        gate, then {SYMPTOM_CHECKER_GATE_NOTICE}
      </Text>

      {people.map((p) => (
        <Pressable
          key={p.patientId}
          style={styles.row}
          onPress={() => router.push(`/patient/${p.patientId}/call811Prep`)}
        >
          <Text style={styles.nick}>
            {p.role === 'self' ? 'Myself' : p.nickname}
          </Text>
          <Text style={styles.meta}>
            {p.ageYears}y · {p.city}
          </Text>
        </Pressable>
      ))}

      <Link href="/" asChild>
        <Pressable style={styles.homeLink}>
          <Text style={styles.homeLinkText}>← Home</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 10, paddingBottom: 40 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heading: { fontSize: 24, fontWeight: '700', color: '#0f3d3e' },
  lede: { fontSize: 15, color: '#355556', lineHeight: 21, marginBottom: 8 },
  row: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    gap: 2,
  },
  nick: { fontSize: 17, fontWeight: '700', color: '#0f3d3e' },
  meta: { fontSize: 13, color: '#5a7374' },
  homeLink: { paddingVertical: 12 },
  homeLinkText: { color: '#1d5c5e', fontWeight: '600' },
});
