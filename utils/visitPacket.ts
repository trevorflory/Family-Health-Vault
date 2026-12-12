import {
  CORE_INTAKE_FIELDS,
  documentsForSpecialty,
  requiredVisitPacketFieldIds,
} from '../data/clinicIntakeCatalog';
import type {
  SpecialtyPackId,
  VisitIdentity,
} from '../types/clinicIntake';
import { maskHealthCard } from '../types/clinicIntake';
import type { PatientVaultProfile } from '../types/triage811';
import type { PatientStory } from '../types/clinicIntake';

export interface VisitPacketCheck {
  fieldId: string;
  label: string;
  complete: boolean;
  detail?: string;
}

export interface VisitPacketSummary {
  patientId: string;
  completeCount: number;
  totalRequired: number;
  checks: VisitPacketCheck[];
  documentsToBring: string[];
  identityLine: string;
}

function hasText(v?: string | null): boolean {
  return Boolean(v && v.trim());
}

/**
 * Completeness of core clinic intake for “going to the doctor” CTA.
 */
export function buildVisitPacketSummary(input: {
  patientId: string;
  identity: VisitIdentity | null;
  profile?: PatientVaultProfile | null;
  story?: PatientStory | null;
  specialtyId?: SpecialtyPackId | string;
}): VisitPacketSummary {
  const id = input.identity;
  const profile = input.profile;
  const meds =
    (profile?.activeMedications ?? []).filter((m) => m?.name).length > 0;
  const conditions = (profile?.chronicConditions ?? []).length > 0;

  const values: Record<string, boolean> = {
    legalName: hasText(id?.legalName) || hasText(profile?.fullName),
    preferredName: hasText(id?.preferredName) || hasText(profile?.preferredName),
    dateOfBirth: hasText(id?.dateOfBirth),
    healthCardNumber: hasText(id?.healthCardNumber),
    healthCardProvince: hasText(id?.healthCardProvince),
    phone: hasText(id?.phone),
    addressLine: hasText(id?.addressLine),
    emergencyContactName: hasText(id?.emergencyContactName),
    preferredPharmacy: hasText(id?.preferredPharmacy),
    primaryCareProvider: hasText(id?.primaryCareProvider),
    allergiesWithReactions:
      hasText(id?.allergiesWithReactions) ||
      (profile?.historicalMarkers ?? []).some((m) => /allerg/i.test(m)),
    medications: meds,
    conditions,
    surgeriesHistory: hasText(id?.surgeriesHistory),
    preferredLanguage: hasText(id?.preferredLanguage),
    topQuestions: false,
    healthCardPhysical: hasText(id?.healthCardNumber),
  };

  const required = new Set(requiredVisitPacketFieldIds());
  const checks: VisitPacketCheck[] = CORE_INTAKE_FIELDS.filter((f) =>
    required.has(f.id),
  ).map((f) => ({
    fieldId: f.id,
    label: f.label,
    complete: Boolean(values[f.id]),
    detail:
      f.id === 'healthCardNumber'
        ? maskHealthCard(id?.healthCardNumber)
        : undefined,
  }));

  const completeCount = checks.filter((c) => c.complete).length;
  const displayName =
    id?.preferredName ||
    id?.legalName ||
    profile?.preferredName ||
    profile?.fullName ||
    input.patientId;
  const dob = id?.dateOfBirth ? ` · DOB ${id.dateOfBirth}` : '';
  const card = hasText(id?.healthCardNumber)
    ? ` · card ${maskHealthCard(id?.healthCardNumber)}`
    : '';

  return {
    patientId: input.patientId,
    completeCount,
    totalRequired: checks.length,
    checks,
    documentsToBring: documentsForSpecialty(input.specialtyId),
    identityLine: `${displayName}${dob}${card}`,
  };
}
