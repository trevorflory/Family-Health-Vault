/**
 * Pure FOI wizard identity defaults — unit-testable without React.
 * Never returns a full health-card number (masked only).
 */

import type { VisitIdentity } from '../types/clinicIntake';
import type { CanadianJurisdiction } from '../types/foiPayload';

export type FoiPatientMeta = {
  fullName: string;
  dateOfBirth: string;
  encryptedPhn: string;
};

export type FoiIdentityDefaults = {
  patientMeta: FoiPatientMeta;
  applicantName: string;
  email?: string;
  phone?: string;
  mailingAddress?: string;
  jurisdiction?: CanadianJurisdiction;
};

/** FOI header mask — never returns full card digits. */
export function maskFoiHealthCard(raw?: string | null): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (digits.length < 4) return '••••-•••-----';
  return `••••-•••-${digits.slice(-4)}`;
}

export function buildFoiIdentityDefaults(input: {
  identity: VisitIdentity | null;
  preferredName?: string | null;
  householdFallbackName: string;
  jurisdictionCodes: ReadonlySet<string>;
}): FoiIdentityDefaults {
  const identity = input.identity;
  const fullName =
    identity?.legalName?.trim() ||
    identity?.preferredName?.trim() ||
    input.preferredName?.trim() ||
    input.householdFallbackName;
  const dateOfBirth = identity?.dateOfBirth?.trim() || '1900-01-01';
  const encryptedPhn = maskFoiHealthCard(identity?.healthCardNumber);
  const email = identity?.email?.trim() || undefined;
  const phone = identity?.phone?.trim() || undefined;
  const mailingAddress = [
    identity?.addressLine,
    identity?.city,
    identity?.postalCode,
  ]
    .filter(Boolean)
    .join(', ') || undefined;

  const prov = identity?.healthCardProvince?.trim().toUpperCase();
  const jurisdiction =
    prov && input.jurisdictionCodes.has(prov)
      ? (prov as CanadianJurisdiction)
      : undefined;

  return {
    patientMeta: { fullName, dateOfBirth, encryptedPhn },
    applicantName: fullName,
    email,
    phone,
    mailingAddress,
    jurisdiction,
  };
}
