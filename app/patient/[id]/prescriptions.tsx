import { Link, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getPatientVaultProfile } from '../../../data/patientVault';
import {
  getVaultMedOverrides,
  setVaultMedOverrides,
} from '../../../db/vaultMedOverrides';
import {
  searchCanadianDrugs,
  type DrugProductHit,
} from '../../../services/drugs/dpdClient';
import { MED_FREQUENCY_OPTIONS } from '../../../services/drugs/frequencies';
import { educationalInteractionNotices } from '../../../services/drugs/interactionNotices';
import type { MedicationRecord } from '../../../types/triage811';

type EditableMed = MedicationRecord & {
  key: string;
  infoUrl?: string;
};

function toEditable(meds: MedicationRecord[]): EditableMed[] {
  return meds.map((m, i) => ({
    key: `${m.name}-${i}`,
    name: m.name,
    dose: m.dose ?? '',
    frequency: m.frequency ?? '',
  }));
}

/**
 * Prescriptions editor — frequency chips, Canadian DPD search links,
 * educational multi-drug notices (ask pharmacist — not CDS).
 */
export default function PrescriptionsScreen() {
  const { id: patientId } = useLocalSearchParams<{ id: string }>();
  const profile = patientId ? getPatientVaultProfile(patientId) : undefined;
  const [rows, setRows] = useState<EditableMed[]>([]);
  const [saving, setSaving] = useState(false);
  const [searchKey, setSearchKey] = useState<string | null>(null);
  const [armedKey, setArmedKey] = useState<string | null>(null);
  const [drugQuery, setDrugQuery] = useState('');
  const [drugHits, setDrugHits] = useState<DrugProductHit[]>([]);
  const [searching, setSearching] = useState(false);

  const load = useCallback(async () => {
    if (!patientId) return;
    const override = await getVaultMedOverrides(patientId);
    const base =
      override ??
      (profile?.activeMedications ?? []).filter(
        (m): m is MedicationRecord => Boolean(m?.name),
      );
    setRows(toEditable(base));
  }, [patientId, profile]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!searchKey || armedKey !== searchKey || drugQuery.trim().length < 2) {
      setDrugHits([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      void (async () => {
        setSearching(true);
        try {
          const hits = await searchCanadianDrugs(drugQuery, 8);
          if (!cancelled) setDrugHits(hits);
        } finally {
          if (!cancelled) setSearching(false);
        }
      })();
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [drugQuery, searchKey, armedKey]);

  const notices = useMemo(
    () => educationalInteractionNotices(rows.map((r) => r.name)),
    [rows],
  );

  function updateRow(key: string, patch: Partial<EditableMed>) {
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, ...patch } : r)),
    );
  }

  function addRow() {
    const key = `new-${Date.now()}`;
    setRows((prev) => [
      ...prev,
      { key, name: '', dose: '', frequency: 'Once daily' },
    ]);
    setSearchKey(key);
    setArmedKey(null);
    setDrugQuery('');
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
    if (searchKey === key) setSearchKey(null);
  }

  async function onSave() {
    if (!patientId) return;
    try {
      setSaving(true);
      await setVaultMedOverrides(
        patientId,
        rows.map(({ name, dose, frequency }) => ({ name, dose, frequency })),
      );
      Alert.alert('Saved', 'Prescriptions updated in this vault session.');
      await load();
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
      <Text style={styles.heading}>Prescriptions</Text>
      <Text style={styles.lede}>
        Search Canadian drug names, pick how often each is taken, and open
        Health Canada info. Educational only — ask your pharmacist or physician
        before changing anything.
      </Text>

      {notices.length > 0 ? (
        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>Things to ask a pharmacist about</Text>
          {notices.map((n) => (
            <Text key={n.id} style={styles.noticeBody}>
              {n.medA} + {n.medB}: {n.message}
            </Text>
          ))}
        </View>
      ) : null}

      {rows.map((row) => {
        const isCustom =
          row.frequency &&
          !MED_FREQUENCY_OPTIONS.some(
            (o) => o.value === row.frequency && o.value !== 'Custom',
          );
        return (
          <View key={row.key} style={styles.card}>
            <Text style={styles.label}>Medication</Text>
            <TextInput
              style={styles.input}
              value={row.name}
              onChangeText={(name) => {
                updateRow(row.key, { name });
                setSearchKey(row.key);
                setArmedKey(row.key);
                setDrugQuery(name);
              }}
              onFocus={() => {
                setSearchKey(row.key);
                setArmedKey(null);
                setDrugQuery('');
              }}
              placeholder="Search Canadian drug name"
              placeholderTextColor="#8aa0a1"
            />
            {searchKey === row.key && (drugHits.length > 0 || searching) ? (
              <View style={styles.hitList}>
                {searching ? (
                  <Text style={styles.meta}>Searching Health Canada…</Text>
                ) : null}
                {drugHits.map((hit) => (
                  <Pressable
                    key={`${hit.brandName}-${hit.din ?? hit.infoUrl}`}
                    style={styles.hit}
                    onPress={() => {
                      updateRow(row.key, {
                        name: hit.brandName,
                        infoUrl: hit.infoUrl,
                      });
                      setSearchKey(null);
                      setDrugHits([]);
                    }}
                  >
                    <Text style={styles.hitTitle}>{hit.brandName}</Text>
                    <Text style={styles.meta}>
                      {hit.din ? `DIN ${hit.din} · ` : ''}
                      {hit.source}
                      {hit.activeIngredients
                        ? ` · ${hit.activeIngredients}`
                        : ''}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <Text style={styles.label}>Dose</Text>
            <TextInput
              style={styles.input}
              value={String(row.dose ?? '')}
              onChangeText={(dose) => updateRow(row.key, { dose })}
              placeholder="e.g. 500 mg"
              placeholderTextColor="#8aa0a1"
            />

            <Text style={styles.label}>How often</Text>
            <View style={styles.chipRow}>
              {MED_FREQUENCY_OPTIONS.map((opt) => {
                const on =
                  opt.value === 'Custom'
                    ? Boolean(isCustom) || row.frequency === 'Custom'
                    : row.frequency === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() =>
                      updateRow(row.key, {
                        frequency:
                          opt.value === 'Custom'
                            ? isCustom
                              ? row.frequency
                              : ''
                            : opt.value,
                      })
                    }
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {isCustom || row.frequency === 'Custom' ? (
              <TextInput
                style={styles.input}
                value={
                  row.frequency === 'Custom' ? '' : String(row.frequency ?? '')
                }
                onChangeText={(frequency) => updateRow(row.key, { frequency })}
                placeholder="Describe custom schedule"
                placeholderTextColor="#8aa0a1"
              />
            ) : null}

            <Pressable
              onPress={() =>
                void Linking.openURL(
                  row.infoUrl ??
                    `https://health-products.canada.ca/dpd-bdpp/?lang=eng`,
                )
              }
            >
              <Text style={styles.link}>Canadian drug info (Health Canada) →</Text>
            </Pressable>

            <Pressable onPress={() => removeRow(row.key)}>
              <Text style={styles.remove}>Remove</Text>
            </Pressable>
          </View>
        );
      })}

      <Pressable style={styles.secondaryBtn} onPress={addRow}>
        <Text style={styles.secondaryBtnText}>+ Add medication</Text>
      </Pressable>

      <Pressable
        style={[styles.primary, saving && styles.disabled]}
        disabled={saving}
        onPress={() => void onSave()}
      >
        <Text style={styles.primaryText}>
          {saving ? 'Saving…' : 'Save prescriptions'}
        </Text>
      </Pressable>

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
  noticeCard: {
    backgroundColor: '#f7f0dd',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  noticeTitle: { fontWeight: '700', color: '#6b4f1d', fontSize: 14 },
  noticeBody: { fontSize: 13, color: '#5a4a2a', lineHeight: 18 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    gap: 8,
  },
  label: { fontSize: 12, fontWeight: '700', color: '#5a7374' },
  input: {
    borderWidth: 1,
    borderColor: '#c5d4d4',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    color: '#0f3d3e',
    backgroundColor: '#fff',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: '#0f3d3e',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipOn: { backgroundColor: '#0f3d3e' },
  chipText: { fontSize: 12, color: '#0f3d3e', fontWeight: '600' },
  chipTextOn: { color: '#f4f7f5' },
  hitList: { gap: 4 },
  hit: {
    backgroundColor: '#eef4f4',
    borderRadius: 8,
    padding: 8,
  },
  hitTitle: { fontWeight: '700', color: '#0f3d3e' },
  meta: { fontSize: 12, color: '#5a7374' },
  link: { color: '#1d5c5e', fontWeight: '600', fontSize: 13 },
  remove: { color: '#8a2b1e', fontWeight: '600', fontSize: 13 },
  primary: {
    backgroundColor: '#0f3d3e',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryText: { color: '#f4f7f5', fontWeight: '700', fontSize: 16 },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: '#0f3d3e',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#0f3d3e', fontWeight: '700' },
  disabled: { opacity: 0.5 },
  homeLink: { paddingVertical: 8 },
  homeLinkText: { color: '#1d5c5e', fontWeight: '600' },
});
