import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PersonDayChecklist } from '../../../components/PersonDayChecklist';
import { PersonWeekChecklist } from '../../../components/PersonWeekChecklist';
import { inferSpecialtyFromText } from '../../../data/clinicIntakeCatalog';
import {
  DEMO_CAREGIVER_ID,
  getHousehold,
} from '../../../data/caregiverHousehold';
import { getPatientVaultProfile } from '../../../data/patientVault';
import { listAgendaItemsDone, setAgendaItemDone } from '../../../db/agendaMarks';
import { setMedDoseGiven } from '../../../db/medDoses';
import { getPatientStory } from '../../../db/patientStory';
import { getVaultMedOverrides } from '../../../db/vaultMedOverrides';
import { getVisitIdentity } from '../../../db/visitIdentity';
import {
  compileDailyDigest,
  compileWeeklyDigest,
  createLiveDigestLoaders,
} from '../../../services/digestEngine';
import { getEffectiveVaultProfile } from '../../../services/effectiveVault';
import { getDeviceWalletPlan } from '../../../services/walletEntitlements';
import { paidHrefOrUpgrade } from '../../../services/walletPaywall';
import type {
  DailyDependantSection,
  MedicationAdherenceSummary,
  VitalTrendPoint,
} from '../../../types/digest';
import type { MedicationRecord } from '../../../types/triage811';
import { formatHealthStory } from '../../../utils/healthStory';
import {
  buildHomeAgenda,
  filterAgendaForPatient,
  type HomeAgendaItem,
} from '../../../utils/homeAgenda';
import {
  buildVisitPacketSummary,
  type VisitPacketSummary,
} from '../../../utils/visitPacket';

function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveNickname(
  patientId: string,
  isSelf: boolean,
  preferredName?: string,
  fullName?: string,
): string {
  if (isSelf) return 'Myself';
  const household = getHousehold(DEMO_CAREGIVER_ID);
  const fromHh = household?.dependants.find(
    (d) => d.dependant.patientId === patientId,
  )?.dependant.nickname;
  if (fromHh) return fromHh;
  return preferredName?.split(' ')[0] ?? fullName?.split(' ')[0] ?? 'Care hub';
}

/**
 * Person care hub — Day / Week checklist modules (same as Today / My Week stores).
 */
export default function PatientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = id ? getPatientVaultProfile(id) : undefined;
  const isSelf = profile?.relationshipLabel === 'self' || id === 'pt-self-01';
  const title = isSelf
    ? 'Myself'
    : profile?.preferredName ?? profile?.fullName ?? 'Care hub';
  const nickname = id
    ? resolveNickname(
        id,
        isSelf,
        profile?.preferredName,
        profile?.fullName,
      )
    : title;
  const shortStory = profile
    ? formatHealthStory(profile)
    : 'No vault profile on file for this person yet.';

  const [meds, setMeds] = useState<MedicationRecord[]>([]);
  const [adherence, setAdherence] = useState<MedicationAdherenceSummary | null>(
    null,
  );
  const [vitals, setVitals] = useState<VitalTrendPoint[]>([]);
  const [daySection, setDaySection] = useState<DailyDependantSection | null>(
    null,
  );
  const [agendaDone, setAgendaDone] = useState<Set<string>>(new Set());
  const [personWeek, setPersonWeek] = useState<HomeAgendaItem[]>([]);
  const [visitPacket, setVisitPacket] = useState<VisitPacketSummary | null>(
    null,
  );
  const [storyPreview, setStoryPreview] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!id) return;
    const now = new Date();
    const loaders = createLiveDigestLoaders();
    const override = await getVaultMedOverrides(id);
    const base =
      override ??
      (profile?.activeMedications ?? []).filter(
        (m): m is MedicationRecord => Boolean(m?.name),
      );
    setMeds(base);

    const [daily, weekly, agendaDoneIds] = await Promise.all([
      compileDailyDigest(DEMO_CAREGIVER_ID, now, loaders),
      compileWeeklyDigest(DEMO_CAREGIVER_ID, now, loaders),
      listAgendaItemsDone(localDateKey(now)),
    ]);
    const section =
      daily.sections.find((s) => s.dependant.patientId === id) ?? null;
    setAdherence(weekly.adherence.find((a) => a.patientId === id) ?? null);
    setVitals(weekly.vitalTrends.filter((v) => v.patientId === id).slice(0, 6));
    setDaySection(section);
    setAgendaDone(new Set(agendaDoneIds));
    const agenda = buildHomeAgenda(daily, weekly, now, { agendaDoneIds });
    const filtered = filterAgendaForPatient(agenda, id);
    setPersonWeek(filtered.week.slice(0, 12));

    const [identity, story, effective] = await Promise.all([
      getVisitIdentity(id),
      getPatientStory(id),
      getEffectiveVaultProfile(id),
    ]);
    const nextAppt = section?.appointmentsWithin72h?.[0];
    const specialtyHint = nextAppt
      ? [nextAppt.title, nextAppt.clinicianName, nextAppt.location]
          .filter(Boolean)
          .join(' ')
      : filtered.week.find((w) => w.kind === 'appt')?.label ?? '';
    setVisitPacket(
      buildVisitPacketSummary({
        patientId: id,
        identity,
        profile: effective ?? profile ?? null,
        story,
        specialtyId: inferSpecialtyFromText(specialtyHint),
      }),
    );
    setStoryPreview(story?.body ? story.body.slice(0, 160) : null);
  }, [id, profile]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  async function toggleMed(
    patientId: string,
    medicationId: string,
    given: boolean,
  ) {
    setDaySection((prev) => {
      if (!prev || prev.dependant.patientId !== patientId) return prev;
      return {
        ...prev,
        medsToday: prev.medsToday.map((m) =>
          m.medicationId === medicationId ? { ...m, given } : m,
        ),
      };
    });
    try {
      await setMedDoseGiven({
        patientId,
        medicationId,
        dateKey: localDateKey(),
        given,
      });
    } catch (err) {
      Alert.alert(
        'Could not save med mark',
        err instanceof Error ? err.message : 'Retry',
      );
      await refresh();
    }
  }

  async function toggleAgenda(itemId: string, done: boolean) {
    setAgendaDone((prev) => {
      const next = new Set(prev);
      if (done) next.add(itemId);
      else next.delete(itemId);
      return next;
    });
    setPersonWeek((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, done } : i)),
    );
    try {
      await setAgendaItemDone({
        itemId,
        dateKey: localDateKey(),
        done,
      });
    } catch (err) {
      Alert.alert(
        'Could not save to-do',
        err instanceof Error ? err.message : 'Retry',
      );
      await refresh();
    }
  }

  const medSummary =
    meds.length > 0
      ? meds
          .map((m) => `${m.name}${m.dose ? ` ${m.dose}` : ''}`)
          .join(' · ')
      : 'No active medications on file';

  const dayTitle = isSelf ? 'My Day' : `${nickname}'s Day`;
  const weekTitle = isSelf ? 'My Week' : `${nickname}'s Week`;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>Family Health Vault</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.lede}>{shortStory}</Text>

      {visitPacket ? (
        <>
          <Text style={styles.section}>
            {isSelf ? 'Going to the doctor' : 'Visit packet'}
          </Text>
          <View style={styles.agendaCard}>
            <Text style={styles.statsLine}>{visitPacket.identityLine}</Text>
            <Text style={styles.statsMeta}>
              Ready {visitPacket.completeCount}/{visitPacket.totalRequired} ·
              tap Profile to fill gaps
            </Text>
            {visitPacket.checks.slice(0, 6).map((c) => (
              <Text
                key={c.fieldId}
                style={c.complete ? styles.statsMeta : styles.packetMissing}
              >
                {c.complete ? '✓' : '○'} {c.label}
                {c.detail ? ` · ${c.detail}` : ''}
              </Text>
            ))}
            <Text style={[styles.statsTitle, { marginTop: 8 }]}>
              Bring today
            </Text>
            {visitPacket.documentsToBring.slice(0, 4).map((d) => (
              <Text key={d} style={styles.statsMeta}>
                · {d}
              </Text>
            ))}
            <Link href={`/patient/${id}/profile`} asChild>
              <Pressable>
                <Text style={styles.agendaMore}>Edit Visit Identity →</Text>
              </Pressable>
            </Link>
            <Link href={`/patient/${id}/sbarExport`} asChild>
              <Pressable>
                <Text style={styles.agendaMore}>Open visit SBAR →</Text>
              </Pressable>
            </Link>
          </View>
        </>
      ) : null}

      <Text style={styles.section}>My Story</Text>
      <Link href={`/patient/${id}/myStory`} asChild>
        <Pressable style={styles.agendaCard}>
          <Text style={styles.statsLine}>
            {storyPreview
              ? `${storyPreview}${storyPreview.length >= 160 ? '…' : ''}`
              : 'No story yet — tap to write or capture'}
          </Text>
          <Text style={styles.agendaMore}>Open My Story →</Text>
        </Pressable>
      </Link>

      <Text style={styles.section}>{dayTitle}</Text>
      {daySection ? (
        <PersonDayChecklist
          section={daySection}
          agendaDone={agendaDone}
          onToggleMed={toggleMed}
          onToggleAgenda={toggleAgenda}
          showPersonHeader={false}
          hideCareHubLink
          titleOverride={dayTitle}
        />
      ) : (
        <View style={styles.agendaCard}>
          <Text style={styles.statsMeta}>Nothing due today</Text>
        </View>
      )}

      <Text style={styles.section}>{weekTitle}</Text>
      <PersonWeekChecklist
        items={personWeek}
        nickname={nickname}
        onToggle={toggleAgenda}
        title={weekTitle}
      />
      <Link href="/digest/weekly" asChild>
        <Pressable>
          <Text style={styles.agendaMore}>Full household My Week →</Text>
        </Pressable>
      </Link>

      <View style={styles.statsCard}>
        <Text style={styles.statsTitle}>This week at a glance</Text>
        {adherence ? (
          <Text style={styles.statsLine}>
            Med adherence (prior 7d): {Math.round(adherence.adherenceRate * 100)}% (
            {adherence.dosesTaken}/{adherence.dosesScheduled})
          </Text>
        ) : (
          <Text style={styles.statsLine}>Med adherence: not tracked</Text>
        )}
        {vitals.length === 0 ? (
          <Text style={styles.statsMeta}>No 7-day vital samples on file.</Text>
        ) : (
          vitals.map((v, i) => (
            <Text key={`${v.date}-${v.label}-${i}`} style={styles.statsMeta}>
              {v.date} · {v.label}: {v.value} {v.unit}
            </Text>
          ))
        )}
      </View>

      <Link href={`/patient/${id}/askVault`} asChild>
        <Pressable style={styles.primary}>
          <Text style={styles.primaryText}>Ask my vault</Text>
          <Text style={styles.primarySub}>
            Ask any question about this person’s vault · BLUF then detail
          </Text>
        </Pressable>
      </Link>

      <Text style={styles.section}>My Care</Text>
      <Link href={`/patient/${id}/profile`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Profile (local edit)</Text>
          <Text style={styles.rowMeta}>
            Nickname · age · city · conditions overrides
          </Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${id}/appointments`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Medical Appointments</Text>
          <Text style={styles.rowMeta}>
            Add/edit visits · record · appointment prep
          </Text>
        </Pressable>
      </Link>
      {!isSelf ? (
        <Link href="/family-feed/res-1" asChild>
          <Pressable style={styles.row}>
            <Text style={styles.rowTitle}>LTC facility family feed</Text>
            <Text style={styles.rowMeta}>
              Read-only EHR timeline · PointClickCare fixtures
            </Text>
          </Pressable>
        </Link>
      ) : null}
      <Link href={`/patient/${id}/call811Prep`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Symptom Checker</Text>
          <Text style={styles.rowMeta}>
            Life-threatening gate first · then 811 prep for this person
          </Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${id}/prescriptions`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Prescriptions</Text>
          <Text style={styles.rowMeta}>{medSummary}</Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${id}/vitals`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Vitals (local)</Text>
          <Text style={styles.rowMeta}>
            BP · weight · glucose · HR for digest / Insights QA
          </Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${id}/events`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>MedicalEvents inbox</Text>
          <Text style={styles.rowMeta}>Confirm / reject / edit vault events</Text>
        </Pressable>
      </Link>

      <Text style={styles.section}>My History</Text>
      <Link href={`/patient/${id}/portalSync`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Labs, imaging, Rx via portal</Text>
          <Text style={styles.rowMeta}>
            Provincial FILE_IMPORT · MySaskHealthRecord / etc.
          </Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${id}/uploadDoc`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Add history with camera</Text>
          <Text style={styles.rowMeta}>
            On-device OCR ·{' '}
            {getDeviceWalletPlan() === 'WALLET_PRO'
              ? 'included'
              : 'requires WALLET_PRO'}
          </Text>
        </Pressable>
      </Link>
      <Link
        href={paidHrefOrUpgrade('FOI', `/patient/${id}/foiWizard`) as never}
        asChild
      >
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>FOI / access request</Text>
          <Text style={styles.rowMeta}>
            When the portal is incomplete
            {getDeviceWalletPlan() === 'FREE_FEED' ? ' · upgrade to unlock' : ''}
          </Text>
        </Pressable>
      </Link>
      <Link
        href={
          paidHrefOrUpgrade('SBAR_EXPORT', `/patient/${id}/sbarExport`) as never
        }
        asChild
      >
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Export visit SBAR</Text>
          <Text style={styles.rowMeta}>
            1-page physician summary
            {getDeviceWalletPlan() === 'FREE_FEED' ? ' · WALLET_PRO' : ''}
          </Text>
        </Pressable>
      </Link>
      <Text style={styles.section}>Share safely</Text>
      <Link href={`/patient/${id}/shareStory`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Share the story once</Text>
          <Text style={styles.rowMeta}>
            SBAR · spoken intro · wearable discussion · future email/fax
          </Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${id}/emergencyPass`} asChild>
        <Pressable style={styles.emergency}>
          <Text style={styles.emergencyText}>Emergency Pass / wallet card</Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${id}/proxyAccess`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Proxy access, age-out & aide delegate</Text>
          <Text style={styles.rowMeta}>
            Roles · append-only log · care-home shift handover
          </Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${id}/familyTree`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Family health tree</Text>
          <Text style={styles.rowMeta}>
            Relative conditions · visit-prep talking points
          </Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${id}/voiceDebrief?mode=during` as never} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>In-visit voice capture</Text>
          <Text style={styles.rowMeta}>
            Record during the appointment · review before confirm
          </Text>
        </Pressable>
      </Link>
      <Link href={`/patient/${id}/voiceDebrief`} asChild>
        <Pressable style={styles.row}>
          <Text style={styles.rowTitle}>Post-visit voice debrief</Text>
          <Text style={styles.rowMeta}>Action items after you leave the clinic</Text>
        </Pressable>
      </Link>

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
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#0f3d3e',
    letterSpacing: -0.4,
  },
  lede: { fontSize: 15, color: '#355556', lineHeight: 22, marginBottom: 4 },
  agendaCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#d5e2e2',
  },
  agendaMore: {
    marginTop: -4,
    fontSize: 13,
    fontWeight: '600',
    color: '#1d5c5e',
  },
  statsCard: {
    backgroundColor: '#eef4f4',
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  statsTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  statsLine: { fontSize: 14, fontWeight: '600', color: '#0f3d3e' },
  statsMeta: { fontSize: 13, color: '#5a7374', lineHeight: 18 },
  packetMissing: { fontSize: 13, color: '#8a2b1e', lineHeight: 18 },
  section: {
    marginTop: 14,
    marginBottom: 2,
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  primary: {
    backgroundColor: '#0f3d3e',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 4,
  },
  primaryText: { color: '#f4f7f5', fontWeight: '700', fontSize: 17 },
  primarySub: { color: '#c5d6d6', fontSize: 13, lineHeight: 18 },
  row: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    gap: 2,
  },
  rowTitle: { fontSize: 16, fontWeight: '600', color: '#0f3d3e' },
  rowMeta: { fontSize: 13, color: '#5a7374', lineHeight: 18 },
  emergency: {
    backgroundColor: '#111111',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  emergencyText: { color: '#ffffff', fontWeight: '800', fontSize: 16 },
  homeLink: { paddingVertical: 12 },
  homeLinkText: { color: '#1d5c5e', fontWeight: '600' },
});
