import type {
  ClinicIntakeFieldDef,
  SpecialtyPackDef,
  SpecialtyPackId,
} from '../types/clinicIntake';

/**
 * What registration desks and clinicians commonly need before/during a visit.
 * Pure catalog — Jest-testable; maps into SBAR / Visit packet / 811.
 */

export const CORE_INTAKE_FIELDS: ClinicIntakeFieldDef[] = [
  {
    id: 'legalName',
    label: 'Legal name (as on health card)',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'header',
    surfaces: ['visitPacket', 'sbar', '811', 'shareStory', 'profile', 'emergencyPass'],
    requiredForVisitPacket: true,
  },
  {
    id: 'preferredName',
    label: 'Preferred name',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'situation',
    surfaces: ['visitPacket', 'sbar', '811', 'profile'],
  },
  {
    id: 'dateOfBirth',
    label: 'Date of birth',
    sensitivity: 'MASKED',
    sbarSlot: 'header',
    surfaces: ['visitPacket', 'sbar', '811', 'shareStory', 'profile', 'emergencyPass'],
    requiredForVisitPacket: true,
  },
  {
    id: 'healthCardNumber',
    label: 'Health card / PHN / HSN',
    sensitivity: 'ENCRYPTED',
    sbarSlot: 'header',
    surfaces: ['visitPacket', 'sbar', '811', 'profile'],
    requiredForVisitPacket: true,
  },
  {
    id: 'healthCardProvince',
    label: 'Health card province',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'header',
    surfaces: ['visitPacket', 'sbar', 'profile'],
  },
  {
    id: 'phone',
    label: 'Phone',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'none',
    surfaces: ['visitPacket', 'profile'],
    requiredForVisitPacket: true,
  },
  {
    id: 'addressLine',
    label: 'Address',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'none',
    surfaces: ['visitPacket', 'profile'],
  },
  {
    id: 'emergencyContactName',
    label: 'Emergency contact',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'situation',
    surfaces: ['visitPacket', 'sbar', '811', 'emergencyPass', 'profile'],
    requiredForVisitPacket: true,
  },
  {
    id: 'preferredPharmacy',
    label: 'Preferred pharmacy',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'background',
    surfaces: ['visitPacket', 'sbar', '811', 'profile'],
  },
  {
    id: 'primaryCareProvider',
    label: 'Family doctor / NP',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'background',
    surfaces: ['visitPacket', 'sbar', '811', 'profile'],
  },
  {
    id: 'allergiesWithReactions',
    label: 'Allergies with reaction type',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'background',
    surfaces: ['visitPacket', 'sbar', '811', 'shareStory', 'emergencyPass', 'profile'],
    requiredForVisitPacket: true,
  },
  {
    id: 'medications',
    label: 'Active medications (Rx + OTC + supplements)',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'background',
    surfaces: ['visitPacket', 'sbar', '811', 'shareStory', 'emergencyPass'],
    requiredForVisitPacket: true,
  },
  {
    id: 'conditions',
    label: 'Chronic conditions',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'background',
    surfaces: ['visitPacket', 'sbar', '811', 'shareStory'],
    requiredForVisitPacket: true,
  },
  {
    id: 'surgeriesHistory',
    label: 'Surgeries / hospitalizations',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'background',
    surfaces: ['visitPacket', 'sbar', 'profile'],
  },
  {
    id: 'preferredLanguage',
    label: 'Preferred language / interpreter',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'situation',
    surfaces: ['visitPacket', 'sbar', 'profile'],
  },
  {
    id: 'topQuestions',
    label: 'Top questions for this visit',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'recommendation',
    surfaces: ['visitPacket', 'sbar'],
  },
  {
    id: 'healthCardPhysical',
    label: 'Bring physical health card + photo ID',
    sensitivity: 'PUBLIC_SHARE',
    sbarSlot: 'recommendation',
    surfaces: ['visitPacket', 'sbar', '811'],
    requiredForVisitPacket: true,
  },
];

export const SPECIALTY_PACKS: SpecialtyPackDef[] = [
  {
    id: 'primary_care',
    label: 'Family / walk-in',
    extraFieldIds: [],
    documentsToBring: [
      'Health card + photo ID',
      'Medication list or bottles',
      'This visit SBAR / My Story printout',
    ],
  },
  {
    id: 'cardiology',
    label: 'Cardiology',
    extraFieldIds: ['bpLog', 'deviceCard'],
    documentsToBring: [
      'Prior ECG / echo / stress / Holter reports',
      'Home BP / HR log',
      'Pacemaker or ICD wallet card if applicable',
      'Health card + medication list',
    ],
  },
  {
    id: 'nephrology',
    label: 'Nephrology / CKD',
    extraFieldIds: ['bpLog', 'labEgfr'],
    documentsToBring: [
      'Recent eGFR / creatinine / electrolytes',
      'Urine results if available',
      'BP log',
      'Full medication list (note NSAIDs / ACEi / diuretics)',
    ],
  },
  {
    id: 'endocrinology',
    label: 'Endocrinology / diabetes',
    extraFieldIds: ['glucoseLog'],
    documentsToBring: [
      'Glucose or CGM log',
      'Insulin regimen as actually taken',
      'Recent A1c if on file',
      'Medication list',
    ],
  },
  {
    id: 'oncology',
    label: 'Oncology',
    extraFieldIds: [],
    documentsToBring: [
      'Pathology / staging summary if available',
      'Treatment calendar dates',
      'Recent blood counts',
      'Health card + medication list',
    ],
  },
  {
    id: 'ophthalmology',
    label: 'Ophthalmology',
    extraFieldIds: [],
    documentsToBring: [
      'Current glasses or contacts',
      'Sunglasses (post-dilation)',
      'Prior refraction notes if available',
      'Health card',
    ],
  },
  {
    id: 'ent',
    label: 'ENT / audiology',
    extraFieldIds: [],
    documentsToBring: [
      'Hearing aids if used',
      'Prior audiograms',
      'CPAP notes if sleep-related',
      'Health card + medication list',
    ],
  },
  {
    id: 'ortho',
    label: 'Ortho / rheumatology',
    extraFieldIds: [],
    documentsToBring: [
      'Imaging reports and image files / discs if required',
      'Injury or pain timeline notes',
      'Prior physio notes if available',
      'Health card + medication list',
    ],
  },
  {
    id: 'dermatology',
    label: 'Dermatology',
    extraFieldIds: [],
    documentsToBring: [
      'Photos of lesions over time',
      'Biopsy reports if any',
      'List of current topicals',
      'Health card',
    ],
  },
  {
    id: 'gi',
    label: 'GI / hepatology',
    extraFieldIds: [],
    documentsToBring: [
      'Prior scope / pathology reports',
      'Recent LFTs if available',
      'Medication list (note blood thinners)',
      'Health card',
    ],
  },
  {
    id: 'neurology',
    label: 'Neurology',
    extraFieldIds: [],
    documentsToBring: [
      'Seizure / fall / symptom log',
      'CT / MRI reports and images if required',
      'Neuro medication timing list',
      'Health card',
    ],
  },
  {
    id: 'psychiatry',
    label: 'Psychiatry / mental health',
    extraFieldIds: [],
    documentsToBring: [
      'Prior psychiatry notes if sharing',
      'Medication trial history as you remember it',
      'Emergency / safety contacts',
      'Health card',
    ],
  },
  {
    id: 'pediatrics',
    label: 'Pediatrics',
    extraFieldIds: [],
    documentsToBring: [
      'Child health card + guardian ID',
      'Vaccine / growth record',
      'School forms if needed',
      'Medication list or bottles',
    ],
  },
  {
    id: 'preop_anesthesia',
    label: 'Pre-op / anesthesia',
    extraFieldIds: ['deviceCard', 'advanceDirective'],
    documentsToBring: [
      'ALL medications in original packaging',
      'PCP and specialist contact info',
      'Pacemaker / ICD card if applicable',
      'Recent ECG / echo / PFT reports',
      'Advance directive / living will if you have one',
      'Health card + photo ID + escort plan for same-day surgery',
    ],
  },
  {
    id: 'respiratory',
    label: 'Respiratory / sleep',
    extraFieldIds: [],
    documentsToBring: [
      'Inhalers / spacers',
      'CPAP settings or machine info if used',
      'Peak-flow or SpO₂ logs if you keep them',
      'Prior PFT reports',
      'Health card + medication list',
    ],
  },
  {
    id: 'er_811',
    label: 'ER / 811 call',
    extraFieldIds: [],
    documentsToBring: [
      'Health card',
      'Medication + allergy list',
      'My Story / Emergency Pass QR',
      'Symptom onset and course notes',
    ],
  },
];

export function getSpecialtyPack(
  id: SpecialtyPackId | string | undefined,
): SpecialtyPackDef {
  const found = SPECIALTY_PACKS.find((p) => p.id === id);
  return found ?? SPECIALTY_PACKS.find((p) => p.id === 'primary_care')!;
}

export function documentsForSpecialty(
  specialtyId?: SpecialtyPackId | string,
): string[] {
  return [...getSpecialtyPack(specialtyId).documentsToBring];
}

/**
 * Infer a specialty pack from appointment title / clinician / location text.
 * Heuristic only — caregivers can still edit the bring list.
 */
export function inferSpecialtyFromText(
  text: string | null | undefined,
): SpecialtyPackId {
  const t = (text ?? '').toLowerCase();
  if (!t.trim()) return 'primary_care';
  if (/pre-?op|anesthes|surgery|surgical/.test(t)) return 'preop_anesthesia';
  if (/cardio|heart|echo|ecg|ekg|pacemaker|chf/.test(t)) return 'cardiology';
  if (/nephro|kidney|renal|dialysis|ckd/.test(t)) return 'nephrology';
  if (/endocrin|diabetes|thyroid|a1c/.test(t)) return 'endocrinology';
  if (/oncolog|cancer|chemo|radiation/.test(t)) return 'oncology';
  if (/ophthal|eye|retina|glaucoma|optometr/.test(t)) return 'ophthalmology';
  if (/\bent\b|ear nose|otolaryng|audiolog/.test(t)) return 'ent';
  if (/ortho|fracture|bone|joint|sports med/.test(t)) return 'ortho';
  if (/derm|skin|rash|mole/.test(t)) return 'dermatology';
  if (/\bgi\b|gastro|colonoscop|hepat/.test(t)) return 'gi';
  if (/neuro|seizure|stroke|migraine|ms\b/.test(t)) return 'neurology';
  if (/psych|mental health|counsel|therapy/.test(t)) return 'psychiatry';
  if (/pediatr|well[- ]?child|vaccine|immuniz/.test(t)) return 'pediatrics';
  if (/respirat|pulmon|asthma|copd|sleep|cpap/.test(t)) return 'respiratory';
  if (/\ber\b|emergency|811|urgent/.test(t)) return 'er_811';
  return 'primary_care';
}

export function requiredVisitPacketFieldIds(): string[] {
  return CORE_INTAKE_FIELDS.filter((f) => f.requiredForVisitPacket).map(
    (f) => f.id,
  );
}
