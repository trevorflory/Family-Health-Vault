import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { HouseholdChrome } from '../../components/ui/HouseholdChrome';
import { ListRow, SectionLabel } from '../../components/ui/ListRow';
import { Screen, ScreenHeader } from '../../components/ui/Screen';
import { DEMO_CAREGIVER_ID } from '../../data/caregiverHousehold';
import { listMedicalEventsForPatient } from '../../db/medicalEvents';
import { useHouseholdScope } from '../../hooks/useHouseholdScope';
import {
  compileDailyDigest,
  createLiveDigestLoaders,
} from '../../services/digestEngine';
import {
  listHouseholdScopePeople,
  pinHouseholdScopeToPatient,
} from '../../services/householdScope';
import { colors, type } from '../../theme/tokens';

interface PendingRow {
  patientId: string;
  nickname: string;
  eventId: string;
  kind: string;
}

interface GapRow {
  patientId: string;
  nickname: string;
  label: string;
  href: string;
}

export default function HouseholdHistoryScreen() {
  const router = useRouter();
  const { scopeId, isAll, people } = useHouseholdScope();
  const [pending, setPending] = useState<PendingRow[]>([]);
  const [gaps, setGaps] = useState<GapRow[]>([]);
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const scopePeople = listHouseholdScopePeople().filter((p) => p.id !== 'ALL');
      const targets =
        scopeId === 'ALL'
          ? scopePeople
          : scopePeople.filter((p) => p.id === scopeId);

      const pendingRows: PendingRow[] = [];
      for (const p of targets) {
        const events = await listMedicalEventsForPatient(p.patientId!);
        for (const e of events) {
          if (e.status !== 'PENDING_REVIEW') continue;
          pendingRows.push({
            patientId: p.patientId!,
            nickname: p.label,
            eventId: e.id,
            kind: e.kind,
          });
        }
      }
      setPending(pendingRows);

      const digest = await compileDailyDigest(
        DEMO_CAREGIVER_ID,
        new Date(),
        createLiveDigestLoaders(),
      );
      const gapRows: GapRow[] = [];
      for (const section of digest.sections) {
        if (scopeId !== 'ALL' && section.dependant.patientId !== scopeId) {
          continue;
        }
        const nickname =
          section.dependant.role === 'self'
            ? 'Me'
            : section.dependant.nickname;
        for (const task of section.overdueTasks) {
          gapRows.push({
            patientId: section.dependant.patientId,
            nickname,
            label: task.label,
            href:
              task.kind === 'FOI_PENDING'
                ? `/patient/${section.dependant.patientId}/foiStatus`
                : `/patient/${section.dependant.patientId}/portalSync`,
          });
        }
      }
      setGaps(gapRows);
    } finally {
      setBusy(false);
    }
  }, [scopeId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function go(patientId: string, path: string) {
    pinHouseholdScopeToPatient(patientId);
    router.push(path as never);
  }

  const personLabel =
    people.find((p) => p.id === scopeId)?.label ?? 'Household';

  return (
    <HouseholdChrome>
      <Screen>
        <ScreenHeader
          kicker="Charts & imports"
          title="History"
          lede={
            isAll
              ? 'Who needs a portal import, OCR review, or FOI follow-up.'
              : `Fill and review the chart for ${personLabel}.`
          }
        />

        {busy ? <ActivityIndicator color={colors.brand} /> : null}

        <SectionLabel>Needs review</SectionLabel>
        {pending.length === 0 ? (
          <Text style={styles.meta}>No pending events.</Text>
        ) : (
          pending.map((row) => (
            <ListRow
              key={row.eventId}
              title={`${row.nickname}: ${row.kind}`}
              meta="Pending caregiver confirmation"
              onPress={() =>
                go(row.patientId, `/patient/${row.patientId}/events`)
              }
            />
          ))
        )}

        <SectionLabel>Gaps</SectionLabel>
        {gaps.length === 0 ? (
          <Text style={styles.meta}>No overdue FOI or missing-lab flags.</Text>
        ) : (
          gaps.map((g) => (
            <ListRow
              key={`${g.patientId}-${g.label}`}
              title={`${g.nickname}: ${g.label}`}
              tone="priority"
              onPress={() => go(g.patientId, g.href)}
            />
          ))
        )}

        {!isAll && scopeId !== 'ALL' ? (
          <>
            <SectionLabel>{`For ${personLabel}`}</SectionLabel>
            <ListRow
              title="Portal sync"
              meta="FILE_IMPORT playbooks"
              onPress={() =>
                go(scopeId, `/patient/${scopeId}/portalSync`)
              }
            />
            <ListRow
              title="Camera / OCR upload"
              onPress={() => go(scopeId, `/patient/${scopeId}/uploadDoc`)}
            />
            <ListRow
              title="FOI / access request"
              meta="When the portal is incomplete"
              onPress={() => go(scopeId, `/patient/${scopeId}/foiWizard`)}
            />
            <ListRow
              title="MedicalEvents inbox"
              onPress={() => go(scopeId, `/patient/${scopeId}/events`)}
            />
            <ListRow
              title="Profile & visit identity"
              onPress={() => go(scopeId, `/patient/${scopeId}/profile`)}
            />
            <ListRow
              title="Prescriptions"
              onPress={() =>
                go(scopeId, `/patient/${scopeId}/prescriptions`)
              }
            />
            <ListRow
              title="Vitals"
              onPress={() => go(scopeId, `/patient/${scopeId}/vitals`)}
            />
          </>
        ) : (
          <>
            <SectionLabel>Quick import</SectionLabel>
            {people
              .filter((p) => p.id !== 'ALL')
              .map((p) => (
                <ListRow
                  key={p.id}
                  title={`Portal sync · ${p.label}`}
                  onPress={() =>
                    go(p.patientId!, `/patient/${p.patientId}/portalSync`)
                  }
                />
              ))}
          </>
        )}
      </Screen>
    </HouseholdChrome>
  );
}

const styles = StyleSheet.create({
  meta: { ...type.meta },
});
