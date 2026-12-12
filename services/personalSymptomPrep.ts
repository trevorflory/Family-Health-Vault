/**
 * Personal (self) Symptom Checker outcome — call/visit prep packet.
 * No diagnosis, acuity, or disposition advice (SaMD educational posture).
 */

import { documentsForSpecialty } from '../data/clinicIntakeCatalog';
import type { VisitIdentity } from '../types/clinicIntake';
import { maskHealthCard } from '../types/clinicIntake';
import type { PatientVaultProfile } from '../types/triage811';
import { PERSONAL_SYMPTOM_PREP_NOTICE } from './samdNotices';

export interface PersonalPrepPacket {
  title: string;
  notice: string;
  identityLines: string[];
  contextLines: string[];
  symptomTimelinePrompt: string[];
  questionsYouMayBeAsked: string[];
  whatToHaveReady: string[];
  nextLinks: { label: string; hrefSuffix: string }[];
}

function formatMeds(profile: PatientVaultProfile): string {
  const names = (profile.activeMedications ?? [])
    .filter((m) => m?.name)
    .map((m) =>
      `${m!.name}${m!.dose ? ` ${m!.dose}` : ''}${
        m!.frequency ? ` ${m!.frequency}` : ''
      }`.trim(),
    );
  return names.length ? names.join('; ') : 'none listed';
}

export function buildPersonalPrepPacket(input: {
  profile: PatientVaultProfile;
  identity: VisitIdentity | null;
  symptoms: string[];
  contextChips: string[];
}): PersonalPrepPacket {
  const name =
    input.identity?.preferredName ||
    input.profile.preferredName ||
    input.profile.fullName;
  const meds = formatMeds(input.profile);
  const conditions =
    input.profile.chronicConditions.filter(Boolean).join(', ') || 'none listed';

  const identityLines = [
    `${name} · ${input.profile.ageYears}y`,
    input.identity?.dateOfBirth
      ? `DOB ${input.identity.dateOfBirth}`
      : 'DOB not on file — add in Profile',
    input.identity?.healthCardNumber
      ? `Health card ${maskHealthCard(input.identity.healthCardNumber)}${
          input.identity.healthCardProvince
            ? ` (${input.identity.healthCardProvince})`
            : ''
        }`
      : 'Health card not on file — add in Profile',
    input.identity?.emergencyContactName
      ? `Emergency contact: ${input.identity.emergencyContactName}`
      : 'Emergency contact missing',
  ];

  const contextLines = [
    `Conditions: ${conditions}`,
    `Medications: ${meds}`,
    input.identity?.allergiesWithReactions
      ? `Allergies: ${input.identity.allergiesWithReactions}`
      : 'Allergies: not listed — add reaction types in Profile',
    input.identity?.preferredPharmacy
      ? `Pharmacy: ${input.identity.preferredPharmacy}`
      : 'Pharmacy: not listed',
    input.identity?.primaryCareProvider
      ? `PCP: ${input.identity.primaryCareProvider}`
      : 'PCP: not listed',
    input.symptoms.length
      ? `Concerns noted: ${input.symptoms.join('; ')}`
      : 'No symptom chips selected yet',
    input.contextChips.length
      ? `Timing / course: ${input.contextChips.join('; ')}`
      : 'Timing / course not filled',
  ];

  return {
    title: 'Personal call / visit prep',
    notice: PERSONAL_SYMPTOM_PREP_NOTICE,
    identityLines,
    contextLines,
    symptomTimelinePrompt: [
      'When did this start? (hour / today / earlier)',
      'Is it getting worse, the same, or better?',
      'What have you already tried (as you observe — not advice)?',
      'What are you most worried about saying out loud?',
    ],
    questionsYouMayBeAsked: [
      'Who is this about, and what is your date of birth / health card?',
      'What is happening right now, and when did it start?',
      'What conditions and medications are you on?',
      'Any allergies and what happens?',
      'Has anything changed recently (falls, infection, new meds)?',
    ],
    whatToHaveReady: documentsForSpecialty('er_811'),
    nextLinks: [
      { label: 'Edit Visit Identity', hrefSuffix: 'profile' },
      { label: 'Open My Story', hrefSuffix: 'myStory' },
      { label: 'Emergency Pass', hrefSuffix: 'emergencyPass' },
      { label: 'Export visit SBAR', hrefSuffix: 'sbarExport' },
    ],
  };
}
