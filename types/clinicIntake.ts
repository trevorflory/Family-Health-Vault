/**
 * Clinic intake field model — drives Visit Identity, SBAR slots, Visit packet.
 * Educational / registration prep only — not clinical decision support.
 */

export type IntakeSensitivity = 'PUBLIC_SHARE' | 'MASKED' | 'ENCRYPTED';

export type SbarSlot =
  | 'header'
  | 'situation'
  | 'background'
  | 'recommendation'
  | 'none';

export type IntakeSurface =
  | 'visitPacket'
  | 'sbar'
  | '811'
  | 'shareStory'
  | 'emergencyPass'
  | 'profile';

export type SpecialtyPackId =
  | 'primary_care'
  | 'cardiology'
  | 'nephrology'
  | 'endocrinology'
  | 'oncology'
  | 'ophthalmology'
  | 'ent'
  | 'ortho'
  | 'dermatology'
  | 'gi'
  | 'neurology'
  | 'psychiatry'
  | 'pediatrics'
  | 'preop_anesthesia'
  | 'respiratory'
  | 'er_811';

export interface ClinicIntakeFieldDef {
  id: string;
  label: string;
  sensitivity: IntakeSensitivity;
  sbarSlot: SbarSlot;
  surfaces: IntakeSurface[];
  /** When true, Visit packet marks incomplete if missing. */
  requiredForVisitPacket?: boolean;
}

export interface SpecialtyPackDef {
  id: SpecialtyPackId;
  label: string;
  /** Extra docs / fields beyond core. */
  extraFieldIds: string[];
  documentsToBring: string[];
}

/** Persisted visit registration identity (local vault). */
export interface VisitIdentity {
  patientId: string;
  legalName?: string;
  preferredName?: string;
  dateOfBirth?: string; // YYYY-MM-DD
  sex?: string;
  /** Full health card / PHN / HSN — never log; mask in UI. */
  healthCardNumber?: string;
  healthCardProvince?: string;
  addressLine?: string;
  city?: string;
  postalCode?: string;
  phone?: string;
  email?: string;
  preferredLanguage?: string;
  needsInterpreter?: boolean;
  emergencyContactName?: string;
  emergencyContactRelation?: string;
  emergencyContactPhone?: string;
  preferredPharmacy?: string;
  preferredPharmacyPhone?: string;
  primaryCareProvider?: string;
  /** Allergy lines: "drug — reaction" */
  allergiesWithReactions?: string;
  surgeriesHistory?: string;
  familyHistoryNote?: string;
  socialHistoryNote?: string;
  updatedAt: string;
}

/** Longitudinal patient narrative (not appointment-specific SBAR). */
export interface PatientStory {
  patientId: string;
  body: string;
  sourceSummary?: string;
  updatedAt: string;
  version: number;
}

export function maskHealthCard(raw?: string | null): string {
  const digits = (raw ?? '').replace(/\s+/g, '');
  if (!digits) return 'not on file';
  if (digits.length <= 4) return '••••';
  return `••••${digits.slice(-4)}`;
}
