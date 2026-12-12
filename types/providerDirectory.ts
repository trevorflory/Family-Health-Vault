/**
 * Provider directory entries — profession + jurisdiction for college-backed search.
 * Official college sites rarely expose public bulk APIs; fixtures + verify links first.
 */

export type ProviderProfession =
  | 'PHYSICIAN'
  | 'NURSE_PRACTITIONER'
  | 'REGISTERED_NURSE'
  | 'PHARMACIST'
  | 'PHYSIOTHERAPIST'
  | 'OTHER_ALLIED';

export type CanadianJurisdictionCode =
  | 'AB'
  | 'BC'
  | 'MB'
  | 'NB'
  | 'NL'
  | 'NS'
  | 'NT'
  | 'NU'
  | 'ON'
  | 'PE'
  | 'QC'
  | 'SK'
  | 'YT';

export interface ProviderDirectoryEntry {
  id: string;
  displayName: string;
  profession: ProviderProfession;
  /** Specialty or focus area (family medicine, nephrology, …). */
  specialty?: string;
  jurisdiction: CanadianJurisdictionCode;
  city: string;
  /** College / association registration number when known. */
  licenseNumber?: string;
  /** Official public register URL for verification. */
  verifyUrl: string;
  acceptingNewPatients?: boolean | null;
  sourceLabel: string;
}

export const PROFESSION_LABELS: Record<ProviderProfession, string> = {
  PHYSICIAN: 'Physician',
  NURSE_PRACTITIONER: 'Nurse practitioner',
  REGISTERED_NURSE: 'Registered nurse',
  PHARMACIST: 'Pharmacist',
  PHYSIOTHERAPIST: 'Physiotherapist',
  OTHER_ALLIED: 'Allied health',
};
