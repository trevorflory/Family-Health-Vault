import {
  DEMO_CAREGIVER_ID,
  getHousehold,
} from '../data/caregiverHousehold';
import { getPatientVaultProfile } from '../data/patientVault';
import type {
  SBARAppointmentContext,
  SBARDocument,
  SBARInput,
  SBARSections,
} from '../types/sbar';
import type { PatientVaultProfile } from '../types/triage811';
import { formatActiveMedications } from './triage811Engine';

export const SBAR_REGULATORY_NOTICE =
  'This one-page SBAR is an Educational Context Summarizer for visit prep only. Assessment reflects caregiver observations and concerns — not a clinical diagnosis, acuity score, or treatment plan. Share with the clinician and follow their judgment.';

const MAX_SECTION_CHARS = 420;
const MAX_NOTES_CHARS = 280;

function clip(text: string, max: number): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

function formatConditions(conditions: string[] | null | undefined): string {
  if (!conditions || conditions.length === 0) return 'none listed';
  return conditions.filter((c) => c?.trim()).join(', ') || 'none listed';
}

function resolveAppointment(
  patientId: string,
  appointmentId: string | undefined,
  now: Date,
): SBARAppointmentContext | null {
  if (!appointmentId) return null;
  const household = getHousehold(DEMO_CAREGIVER_ID, now);
  if (!household) return null;

  for (const schedule of household.dependants) {
    if (schedule.dependant.patientId !== patientId) continue;
    const match = schedule.appointments.find(
      (a) => a.appointmentId === appointmentId,
    );
    if (match) {
      return {
        appointmentId: match.appointmentId,
        title: match.title,
        startsAt: match.startsAt,
        location: match.location,
      };
    }
  }
  return null;
}

function documentsToBring(patientId: string, now: Date): string[] {
  const docs: string[] = ['This 1-page SBAR summary'];
  const household = getHousehold(DEMO_CAREGIVER_ID, now);
  const schedule = household?.dependants.find(
    (d) => d.dependant.patientId === patientId,
  );
  for (const task of schedule?.overdueTasks ?? []) {
    if (task.kind === 'FOI_PENDING') {
      docs.push(`Pending FOI status note: ${task.label}`);
    }
    if (task.kind === 'MISSING_LAB_UPLOAD') {
      docs.push(`Missing lab upload reminder: ${task.label}`);
    }
  }
  docs.push('Current medication list / blister pack if available');
  return docs.slice(0, 5);
}

function buildSituation(
  displayName: string,
  ageYears: number,
  relationshipLabel: string,
  visitReason: string,
  appointment: SBARAppointmentContext | null,
): string {
  const reason = visitReason.trim() || 'Routine follow-up / caregiver prep';
  const when = appointment
    ? ` Upcoming: ${appointment.title} at ${appointment.location} (${new Date(appointment.startsAt).toLocaleString('en-CA')}).`
    : '';
  return clip(
    `Caregiver accompanying ${displayName} (${ageYears}y, ${relationshipLabel}). Visit focus: ${reason}.${when}`,
    MAX_SECTION_CHARS,
  );
}

function buildBackground(profile: PatientVaultProfile): string {
  const conditions = formatConditions(profile.chronicConditions);
  const meds = formatActiveMedications(profile.activeMedications);
  const recent = (profile.recentEvents ?? [])
    .map((e) => e.trim())
    .filter(Boolean)
    .slice(0, 3);
  const markers = (profile.historicalMarkers ?? [])
    .map((m) => m.trim())
    .filter(Boolean)
    .slice(0, 3);

  const parts = [
    `Chronic conditions on file: ${conditions}.`,
    `Active medications: ${meds}.`,
  ];
  if (recent.length) parts.push(`Recent events: ${recent.join('; ')}.`);
  if (markers.length) {
    parts.push(`Historical context markers: ${markers.join('; ')}.`);
  }

  return clip(parts.join(' '), MAX_SECTION_CHARS);
}

function buildAssessment(caregiverNotes: string | undefined): string {
  const notes = caregiverNotes?.trim();
  if (!notes) {
    return clip(
      'Caregiver observations: no additional free-text debrief provided. Ask the clinician to review vault context and clarify any new symptoms at the start of the visit.',
      MAX_SECTION_CHARS,
    );
  }
  return clip(
    `Caregiver observations / concerns to raise (not a clinical assessment): ${clip(notes, MAX_NOTES_CHARS)}`,
    MAX_SECTION_CHARS,
  );
}

function buildRecommendation(
  visitReason: string,
  docs: string[],
  appointment: SBARAppointmentContext | null,
): string {
  const focus = visitReason.trim() || 'the listed concerns';
  const questions = [
    `Please confirm priorities for today’s visit focused on: ${focus}.`,
    'Which warning signs should the caregiver monitor before the next appointment?',
    'Are any medication timing or lab follow-ups needed from the caregiver side?',
  ];
  const docLine = `Documents to bring: ${docs.join('; ')}.`;
  const apptLine = appointment
    ? `Confirm logistics for ${appointment.title}.`
    : 'Confirm next follow-up timing with the clinician.';
  return clip(`${questions.join(' ')} ${docLine} ${apptLine}`, MAX_SECTION_CHARS);
}

/**
 * Compile a physician-ready 1-page SBAR from vault + caregiver notes.
 * SaMD safeguard: educational context summarizer only — no diagnosis or prescribing.
 */
export function compileSBAR(
  patientId: string,
  input: SBARInput,
  now: Date = new Date(),
): SBARDocument {
  const profile = getPatientVaultProfile(patientId);
  if (!profile) {
    throw new Error(`Unknown patientId: ${patientId}`);
  }

  const appointment = resolveAppointment(patientId, input.appointmentId, now);
  const docs = documentsToBring(patientId, now);
  const displayName = profile.preferredName?.trim() || profile.fullName;

  const sections: SBARSections = {
    situation: buildSituation(
      displayName,
      profile.ageYears,
      profile.relationshipLabel,
      input.visitReason,
      appointment,
    ),
    background: buildBackground(profile),
    assessment: buildAssessment(input.caregiverNotes),
    recommendation: buildRecommendation(input.visitReason, docs, appointment),
  };

  return {
    patientId,
    patientDisplayName: displayName,
    compiledAt: now.toISOString(),
    appointment,
    sections,
    documentsToBring: docs,
    regulatoryNotice: SBAR_REGULATORY_NOTICE,
  };
}
