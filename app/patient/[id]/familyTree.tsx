import { Link, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  compileVisitPrepTreeCues,
  getFamilyTree,
  seedDemoFamilyTree,
} from '../../../services/familyTree';
import { SBAR_REGULATORY_NOTICE } from '../../../services/sbarEngine';
import type { FamilyTree, VisitPrepTreeCue } from '../../../types/familyTree';

export default function FamilyTreeScreen() {
  const { id: patientId } = useLocalSearchParams<{ id: string }>();
  const [tree, setTree] = useState<FamilyTree | null>(null);
  const [cues, setCues] = useState<VisitPrepTreeCue[]>([]);

  const load = useCallback(() => {
    if (!patientId) return;
    const existing = getFamilyTree(patientId) ?? seedDemoFamilyTree(patientId);
    setTree(existing);
    setCues(compileVisitPrepTreeCues(existing));
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Family health tree</Text>
      <Text style={styles.lede}>
        Track conditions and medication outcomes across relatives for visit
        talking points. Not a genetics report and not a diagnosis.
      </Text>
      <Text style={styles.notice}>{SBAR_REGULATORY_NOTICE}</Text>

      {tree?.members.map((m) => (
        <View key={m.id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {m.displayName} · {m.relation}
          </Text>
          {m.conditions.length === 0 ? (
            <Text style={styles.meta}>No conditions recorded</Text>
          ) : (
            m.conditions.map((c) => (
              <Text key={c.id} style={styles.line}>
                {c.label}
                {c.onsetNote ? ` · ${c.onsetNote}` : ''}
                {c.medicationOutcomeNote
                  ? ` · ${c.medicationOutcomeNote}`
                  : ''}
              </Text>
            ))
          )}
        </View>
      ))}

      <Text style={styles.section}>Visit-prep cues</Text>
      {cues.map((cue) => (
        <Text key={cue.id} style={styles.cue}>
          · {cue.text}
        </Text>
      ))}

      <Link href={`/patient/${patientId}/appointmentPrep`} asChild>
        <Pressable style={styles.cta}>
          <Text style={styles.ctaText}>Open appointment prep</Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${patientId}/sbarExport`} asChild>
        <Pressable style={styles.secondary}>
          <Text style={styles.secondaryText}>Export Visit SBAR</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 10, paddingBottom: 48 },
  heading: { fontSize: 22, fontWeight: '700', color: '#0f3d3e' },
  lede: { fontSize: 15, color: '#355556', lineHeight: 21 },
  notice: { fontSize: 12, color: '#6b7c7d', lineHeight: 17 },
  section: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#c5d4d4',
    padding: 12,
    gap: 4,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f3d3e' },
  line: { fontSize: 14, color: '#355556', lineHeight: 20 },
  meta: { fontSize: 13, color: '#5a7374' },
  cue: { fontSize: 14, color: '#0f3d3e', lineHeight: 20 },
  cta: {
    backgroundColor: '#0f3d3e',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  ctaText: { color: '#f4f7f5', fontWeight: '700' },
  secondary: {
    borderWidth: 1,
    borderColor: '#0f3d3e',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  secondaryText: { color: '#0f3d3e', fontWeight: '700' },
});
