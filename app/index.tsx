import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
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
import { listAgendaItemsDone } from '../db/agendaMarks';
import {
  getMostRecentCaregiverAdvice,
  type CaregiverAdviceSnippet,
} from '../services/caregiverAdvice';
import {
  compileDailyDigest,
  compileWeeklyDigest,
  createLiveDigestLoaders,
} from '../services/digestEngine';
import {
  EXTERNAL_TODO_READINESS,
  ESP32_CHECKLIST_READINESS,
} from '../services/todoConnector';
import type { DigestDependantRef } from '../types/digest';
import {
  buildHomeAgenda,
  splitTodayBySelf,
  type HomeAgenda,
  type HomeAgendaItem,
} from '../utils/homeAgenda';

function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function SectionHeadingLink({
  href,
  label,
  onPress,
}: {
  href?: string;
  label: string;
  onPress?: () => void;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="link"
        style={styles.sectionHit}
      >
        <Text style={styles.sectionLink}>{label}</Text>
      </Pressable>
    );
  }
  if (!href) {
    return <Text style={styles.section}>{label}</Text>;
  }
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" style={styles.sectionHit}>
        <Text style={styles.sectionLink}>{label}</Text>
      </Pressable>
    </Link>
  );
}

function AgendaRows({
  items,
  more,
  onItemPress,
}: {
  items: { id: string; label: string; done: boolean; href?: string }[];
  more?: number;
  onItemPress?: (item: {
    id: string;
    label: string;
    done: boolean;
    href?: string;
  }) => void;
}) {
  return (
    <>
      {items.map((item) => {
        const row = (
          <View style={styles.mirrorRow}>
            <Text
              style={[styles.mirrorTick, item.done && styles.mirrorTickDone]}
            >
              {item.done ? '✓' : '○'}
            </Text>
            <Text
              style={[styles.mirrorLabel, item.done && styles.mirrorLabelDone]}
              numberOfLines={2}
            >
              {item.label}
            </Text>
          </View>
        );
        if (item.href || onItemPress) {
          return (
            <Pressable
              key={item.id}
              onPress={() => onItemPress?.(item)}
              accessibilityRole="link"
            >
              {row}
            </Pressable>
          );
        }
        return <View key={item.id}>{row}</View>;
      })}
      {more && more > 0 ? (
        <Text style={styles.moreHint}>+{more} more</Text>
      ) : null}
    </>
  );
}

function groupWeekByPerson(items: HomeAgendaItem[]): {
  key: string;
  label: string;
  items: HomeAgendaItem[];
}[] {
  const map = new Map<string, { label: string; items: HomeAgendaItem[] }>();
  for (const item of items) {
    const key = item.nickname ?? item.patientId ?? 'Household';
    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(key, { label: key, items: [item] });
    }
  }
  return [...map.entries()].map(([key, v]) => ({ key, ...v }));
}

function orderToday(items: HomeAgendaItem[]) {
  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  return [...open, ...done];
}

export default function HomeScreen() {
  const router = useRouter();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [family, setFamily] = useState<DigestDependantRef[]>([]);
  const [agenda, setAgenda] = useState<HomeAgenda | null>(null);
  const [recentAdvice, setRecentAdvice] =
    useState<CaregiverAdviceSnippet | null>(null);

  const load = useCallback(async () => {
    try {
      setBusy(true);
      setError(null);
      const now = new Date();
      const dateKey = localDateKey(now);
      const loaders = createLiveDigestLoaders();
      const [daily, weekly, agendaDoneIds, advice] = await Promise.all([
        compileDailyDigest(DEMO_CAREGIVER_ID, now, loaders),
        compileWeeklyDigest(DEMO_CAREGIVER_ID, now, loaders),
        listAgendaItemsDone(dateKey),
        getMostRecentCaregiverAdvice({ caregiverId: DEMO_CAREGIVER_ID, now }),
      ]);
      const household = getHousehold(DEMO_CAREGIVER_ID, now);
      setFamily(
        (household?.dependants ?? [])
          .map((d) => d.dependant)
          .filter((d) => d.role !== 'self'),
      );
      setAgenda(buildHomeAgenda(daily, weekly, now, { agendaDoneIds }));
      setRecentAdvice(advice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load home');
    } finally {
      setBusy(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const { myHealthSummary, myHealthOpenCount, todayHousehold } = useMemo(() => {
    const split = splitTodayBySelf(agenda?.today ?? [], DEMO_SELF_ID);
    const selfOrdered = orderToday(split.self);
    const openSelf = selfOrdered.filter((i) => !i.done);
    const householdOrdered = orderToday(split.household);
    const rows: {
      id: string;
      label: string;
      done: boolean;
      href?: string;
    }[] = [];
    if (recentAdvice && recentAdvice.patientId !== DEMO_SELF_ID) {
      rows.push({
        id: `advice-${recentAdvice.updatedAt}`,
        label: `${recentAdvice.nickname}: ${recentAdvice.text}`,
        done: false,
        href: recentAdvice.href,
      });
    }
    for (const item of householdOrdered) {
      rows.push({
        id: item.id,
        label: item.label,
        done: item.done,
        href: item.href,
      });
    }
    const openMeds = openSelf.filter((i) => i.kind === 'med').length;
    const openOther = openSelf.filter((i) => i.kind !== 'med').length;
    let summary = 'Nothing due today · open My Day checklist';
    if (openSelf.length > 0) {
      const bits: string[] = [];
      if (openMeds) bits.push(`${openMeds} med${openMeds === 1 ? '' : 's'}`);
      if (openOther) bits.push(`${openOther} to-do${openOther === 1 ? '' : 's'}`);
      summary = `${bits.join(' · ')} open · tap for My Day checklist`;
    }
    return {
      myHealthSummary: summary,
      myHealthOpenCount: openSelf.length,
      todayHousehold: {
        shown: rows.slice(0, 5),
        more: Math.max(0, rows.length - 5),
      },
    };
  }, [agenda, recentAdvice]);

  const weekGroups = useMemo(() => {
    const open = (agenda?.week ?? []).filter((i) => !i.done);
    return groupWeekByPerson(open).slice(0, 4);
  }, [agenda]);

  const familyDensity =
    family.length >= 6 ? 'dense' : family.length >= 4 ? 'compact' : 'roomy';

  const familyTileStyle =
    familyDensity === 'dense'
      ? styles.miniTileDenseMerged
      : familyDensity === 'compact'
        ? styles.miniTileCompactMerged
        : styles.miniTile;

  const selfHub = `/patient/${DEMO_SELF_ID}` as const;
  const todayHref = '/digest/daily' as const;

  if (busy && !agenda) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color="#0f3d3e" />
        <Text style={styles.meta}>Loading your vault…</Text>
      </View>
    );
  }

  if (error && !agenda) {
    return (
      <View style={styles.centered}>
        <Text style={styles.heading}>Could not load home</Text>
        <Text style={styles.meta}>{error}</Text>
        <Pressable style={styles.primaryBtn} onPress={load}>
          <Text style={styles.primaryBtnText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.disclaimer}>
        Family Health Vault — summaries and questions only. No diagnoses.
      </Text>

      <SectionHeadingLink href={selfHub} label="My Health" />
      <Link href={selfHub} asChild>
        <Pressable style={styles.tileCompact} accessibilityRole="link">
          <Text style={styles.myHealthSummary}>{myHealthSummary}</Text>
          {myHealthOpenCount > 0 ? (
            <Text style={styles.tileHint}>
              {myHealthOpenCount} item{myHealthOpenCount === 1 ? '' : 's'} on My
              Day
            </Text>
          ) : null}
        </Pressable>
      </Link>

      {todayHousehold.shown.length > 0 ? (
        <>
          <SectionHeadingLink href={todayHref} label="Today" />
          <Link href={todayHref} asChild>
            <Pressable style={styles.tileCompact} accessibilityRole="link">
              <AgendaRows
                items={todayHousehold.shown}
                more={todayHousehold.more}
              />
            </Pressable>
          </Link>
        </>
      ) : null}

      <SectionHeadingLink href="/family" label="My Family" />
      <View style={styles.familyRow}>
        {family.map((p) => (
          <Pressable
            key={p.patientId}
            style={familyTileStyle}
            accessibilityRole="link"
            onPress={() => router.push(`/patient/${p.patientId}`)}
          >
            <Text style={styles.miniNick} numberOfLines={1}>
              {p.nickname}
            </Text>
          </Pressable>
        ))}
        {family.length === 0 ? (
          <Text style={styles.tileBody}>No family members on file</Text>
        ) : null}
      </View>

      <SectionHeadingLink href="/digest/weekly" label="My Week" />
      <Link href="/digest/weekly" asChild>
        <Pressable style={styles.tile} accessibilityRole="link">
          {weekGroups.length === 0 ? (
            <Text style={styles.tileBody}>No open events this week.</Text>
          ) : (
            weekGroups.map((g) => (
              <View key={g.key} style={styles.weekGroup}>
                <Text style={styles.weekGroupTitle}>{g.label}</Text>
                {g.items.slice(0, 2).map((item) => (
                  <Text key={item.id} style={styles.bullet} numberOfLines={2}>
                    ·{' '}
                    {item.label
                      .replace(`${g.label} — `, '')
                      .replace(`${g.label}: `, '')}
                  </Text>
                ))}
              </View>
            ))
          )}
        </Pressable>
      </Link>

      <Text style={styles.section}>Symptom Checker</Text>
      <Link href="/symptom-checker" asChild>
        <Pressable style={styles.primary} accessibilityRole="link">
          <Text style={styles.primarySub}>
            Life-threatening check first → then 811 prep · choose who on the next
            screen
          </Text>
        </Pressable>
      </Link>

      <Text style={styles.devSection}>Developer</Text>
      <Link href="/qa-links" asChild>
        <Pressable style={styles.devRow}>
          <Text style={styles.devText}>QA links (all test URLs)</Text>
        </Pressable>
      </Link>
      <Link href="/sandbox" asChild>
        <Pressable style={styles.devRow}>
          <Text style={styles.devText}>QA sandbox</Text>
        </Pressable>
      </Link>
      <View style={styles.devRow}>
        <Text style={styles.devText}>
          {EXTERNAL_TODO_READINESS.label} — {EXTERNAL_TODO_READINESS.status}
        </Text>
        <Text style={styles.devHint}>{ESP32_CHECKLIST_READINESS.summary}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48, gap: 8 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  heading: { fontSize: 22, fontWeight: '700', color: '#0f3d3e' },
  disclaimer: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b4f1d',
    backgroundColor: '#f7f0dd',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    overflow: 'hidden',
    lineHeight: 17,
  },
  meta: { fontSize: 13, color: '#5a7374' },
  section: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  sectionHit: { marginTop: 8, alignSelf: 'flex-start' },
  sectionLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1d5c5e',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    textDecorationLine: 'underline',
  },
  tile: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    gap: 4,
  },
  tileCompact: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    gap: 2,
  },
  tileBody: { fontSize: 14, color: '#355556', lineHeight: 20 },
  myHealthSummary: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f3d3e',
  },
  tileHint: { fontSize: 13, color: '#5a7374', marginTop: 2 },
  mirrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  mirrorTick: {
    width: 14,
    fontSize: 13,
    color: '#0f3d3e',
    fontWeight: '700',
  },
  mirrorTickDone: { color: '#5a7374' },
  mirrorLabel: { flex: 1, fontSize: 13, color: '#143536', lineHeight: 18 },
  mirrorLabelDone: {
    color: '#8aa0a0',
    textDecorationLine: 'line-through',
  },
  moreHint: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '600',
    color: '#1d5c5e',
  },
  bullet: { fontSize: 14, color: '#143536', lineHeight: 20 },
  weekGroup: { marginTop: 4, gap: 2 },
  weekGroupTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  familyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  miniTile: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    minWidth: 100,
  },
  miniTileCompactMerged: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    minWidth: 72,
  },
  miniTileDenseMerged: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    minWidth: 56,
  },
  miniNick: { fontSize: 17, fontWeight: '700', color: '#0f3d3e' },
  primary: {
    backgroundColor: '#0f3d3e',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  primarySub: { color: '#c5d6d6', fontSize: 13, lineHeight: 18 },
  primaryBtn: {
    backgroundColor: '#0f3d3e',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  primaryBtnText: { color: '#f4f7f5', fontWeight: '700' },
  devSection: {
    marginTop: 20,
    fontSize: 11,
    fontWeight: '600',
    color: '#8aa0a0',
    textTransform: 'uppercase',
  },
  devRow: { paddingVertical: 8, gap: 2 },
  devText: { fontSize: 13, color: '#5a7374' },
  devHint: { fontSize: 11, color: '#8aa0a0', lineHeight: 15 },
});
