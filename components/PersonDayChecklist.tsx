import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type {
  DailyDependantSection,
  DigestMedicationDue,
} from '../types/digest';

function MedCheckboxRow({
  med,
  onToggle,
}: {
  med: DigestMedicationDue;
  onToggle: () => void;
}) {
  return (
    <Pressable style={styles.medRow} onPress={onToggle}>
      <View style={[styles.checkbox, med.given && styles.checkboxOn]}>
        {med.given ? <Text style={styles.checkboxMark}>✓</Text> : null}
      </View>
      <View style={styles.medTextWrap}>
        <Text style={[styles.line, med.given && styles.lineDone]}>
          {med.scheduledTime} · {med.name}
          {med.dose ? ` ${med.dose}` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

function AgendaCheckRow({
  label,
  done,
  href,
  onToggle,
}: {
  label: string;
  done: boolean;
  href?: string;
  onToggle: () => void;
}) {
  const labelEl = (
    <Text style={[styles.line, done && styles.lineDone]}>{label}</Text>
  );
  return (
    <View style={styles.medRow}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
      >
        <View style={[styles.checkbox, done && styles.checkboxOn]}>
          {done ? <Text style={styles.checkboxMark}>✓</Text> : null}
        </View>
      </Pressable>
      {href ? (
        <Link href={href} asChild>
          <Pressable style={styles.medTextWrap}>{labelEl}</Pressable>
        </Link>
      ) : (
        <View style={styles.medTextWrap}>{labelEl}</View>
      )}
    </View>
  );
}

export type PersonDayChecklistProps = {
  section: DailyDependantSection;
  agendaDone: ReadonlySet<string>;
  onToggleMed: (patientId: string, medicationId: string, given: boolean) => void;
  onToggleAgenda: (itemId: string, done: boolean) => void;
  /** When true, show nickname header linking to care hub (household Today). */
  showPersonHeader?: boolean;
  /** When true, hide the “Open care hub” footer (already on the hub). */
  hideCareHubLink?: boolean;
  /** Optional title override (e.g. “My Day”). */
  titleOverride?: string;
};

/**
 * One person’s daily checklist module — reused on Today and each care hub.
 * Toggles persist via med doses + agenda marks (same store app-wide).
 */
export function PersonDayChecklist({
  section,
  agendaDone,
  onToggleMed,
  onToggleAgenda,
  showPersonHeader = true,
  hideCareHubLink = false,
  titleOverride,
}: PersonDayChecklistProps) {
  const handovers = section.recentHandovers ?? [];
  const apptIds = new Set(
    section.appointmentsWithin72h.map((a) => a.appointmentId),
  );
  const promptsSansPrep = section.prompts.filter(
    (p) =>
      !(
        p.kind === 'PREP_VISIT' &&
        p.appointmentId &&
        apptIds.has(p.appointmentId)
      ),
  );
  const d = section.dependant;
  const empty =
    section.medsToday.length === 0 &&
    section.appointmentsWithin72h.length === 0 &&
    promptsSansPrep.length === 0 &&
    section.overdueTasks.length === 0 &&
    handovers.length === 0;

  return (
    <View style={styles.card}>
      {showPersonHeader ? (
        <Link href={`/patient/${d.patientId}`} asChild>
          <Pressable accessibilityRole="link" style={styles.personHeader}>
            <Text style={styles.cardTitle}>
              {titleOverride ?? d.nickname}
            </Text>
            <Text style={styles.roleInline}>
              {d.ageYears}y · {d.city}
            </Text>
          </Pressable>
        </Link>
      ) : titleOverride ? (
        <Text style={styles.cardTitle}>{titleOverride}</Text>
      ) : null}

      {empty ? (
        <Text style={styles.meta}>Nothing due today</Text>
      ) : null}

      {section.medsToday.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.sectionLabel}>Medications</Text>
          {section.medsToday.map((m) => (
            <MedCheckboxRow
              key={m.medicationId}
              med={m}
              onToggle={() =>
                onToggleMed(
                  section.dependant.patientId,
                  m.medicationId,
                  !m.given,
                )
              }
            />
          ))}
        </View>
      ) : null}

      {section.appointmentsWithin72h.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.sectionLabel}>Appointments & prep</Text>
          {section.appointmentsWithin72h.map((a) => {
            const prep = section.prompts.find(
              (p) =>
                p.kind === 'PREP_VISIT' && p.appointmentId === a.appointmentId,
            );
            const prepId = prep ? `prompt-${prep.promptId}` : null;
            return (
              <View key={a.appointmentId} style={styles.apptBlock}>
                <Text style={styles.line}>{a.title}</Text>
                {a.clinicianName ? (
                  <Text style={styles.meta}>{a.clinicianName}</Text>
                ) : null}
                <Text style={styles.meta}>
                  {new Date(a.startsAt).toLocaleString('en-CA', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </Text>
                {prep && prepId ? (
                  <AgendaCheckRow
                    label={prep.label}
                    done={agendaDone.has(prepId)}
                    href={prep.href}
                    onToggle={() =>
                      onToggleAgenda(prepId, !agendaDone.has(prepId))
                    }
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {promptsSansPrep.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.sectionLabel}>Check-ins & follow-ups</Text>
          {promptsSansPrep.map((p) => {
            const id = `prompt-${p.promptId}`;
            return (
              <AgendaCheckRow
                key={p.promptId}
                label={p.label}
                done={agendaDone.has(id)}
                href={p.href}
                onToggle={() => onToggleAgenda(id, !agendaDone.has(id))}
              />
            );
          })}
        </View>
      ) : null}

      {section.overdueTasks.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.sectionLabel}>To-dos</Text>
          {section.overdueTasks.map((t) => {
            const id = `task-${t.taskId}`;
            return (
              <AgendaCheckRow
                key={t.taskId}
                label={`${t.label} (${t.ageDays}d)`}
                done={agendaDone.has(id)}
                onToggle={() => onToggleAgenda(id, !agendaDone.has(id))}
              />
            );
          })}
        </View>
      ) : null}

      {handovers.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.sectionLabel}>Last shift handover</Text>
          {handovers.map((h) => (
            <View key={h.handoverId} style={styles.apptBlock}>
              <Text style={styles.line}>
                {h.performerLabel} · meds{' '}
                {h.medsVerified ? 'verified' : 'not verified'}
              </Text>
              <Text style={styles.meta}>{h.intakeSummary}</Text>
              <Text style={styles.meta}>{h.moodBehaviorSummary}</Text>
              {h.tellTheFamily ? (
                <Text style={styles.alert}>Family: {h.tellTheFamily}</Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      {!hideCareHubLink ? (
        <View style={styles.actions}>
          <Link href={`/patient/${section.dependant.patientId}`} asChild>
            <Pressable style={styles.actionBtnSecondary}>
              <Text style={styles.actionTextSecondary}>Open care hub</Text>
            </Pressable>
          </Link>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#d5e2e2',
    gap: 4,
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#143536' },
  personHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 2,
  },
  roleInline: {
    fontSize: 13,
    color: '#5a7374',
    fontWeight: '500',
  },
  block: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#e7f1f1',
    gap: 2,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  medRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 6,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#0f3d3e',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxOn: { backgroundColor: '#0f3d3e' },
  checkboxMark: { color: '#f4f7f5', fontSize: 13, fontWeight: '700' },
  medTextWrap: { flex: 1 },
  line: { fontSize: 15, color: '#143536', lineHeight: 21 },
  lineDone: { color: '#5a7374', textDecorationLine: 'line-through' },
  alert: { fontSize: 14, color: '#6b4f1d', marginTop: 2 },
  meta: { fontSize: 13, color: '#5a7374', lineHeight: 18 },
  apptBlock: { marginBottom: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  actionBtnSecondary: {
    borderWidth: 1,
    borderColor: '#0f3d3e',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionTextSecondary: { color: '#0f3d3e', fontWeight: '600', fontSize: 13 },
});
