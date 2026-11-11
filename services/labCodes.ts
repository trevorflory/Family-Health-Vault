/**
 * Stable internal lab codes with optional LOINC aliases for FHIR Observation mapping.
 * Educational indexing only — not clinical decision support.
 */

export interface LabReferenceBand {
  /** Educational display string (not a clinical decision threshold). */
  label: string;
  low?: number;
  high?: number;
  units: string;
}

export interface LabCodeDefinition {
  /** Stable vault-internal code. */
  code: string;
  displayName: string;
  /** Optional LOINC for Phase B FHIR Observation.code mapping. */
  loinc?: string;
  aliases: string[];
  /**
   * Optional typical adult reference band for Insights flagging only.
   * Prefer the lab's own referenceRange on the event when present.
   */
  typicalRef?: LabReferenceBand;
}

export const LAB_CODE_CATALOG: readonly LabCodeDefinition[] = [
  {
    code: 'EGFR',
    displayName: 'eGFR',
    loinc: '33914-3',
    aliases: ['egfr', 'estimated gfr', 'gfr'],
    typicalRef: { label: '≥60', low: 60, units: 'mL/min/1.73m²' },
  },
  {
    code: 'CREATININE',
    displayName: 'Creatinine',
    loinc: '2160-0',
    aliases: ['creatinine', 'creat', 'serum creatinine'],
    typicalRef: { label: '60–110', low: 60, high: 110, units: 'µmol/L' },
  },
  {
    code: 'HBA1C',
    displayName: 'HbA1c',
    loinc: '4548-4',
    aliases: ['hba1c', 'a1c', 'hemoglobin a1c'],
    typicalRef: { label: '<6.5', high: 6.5, units: '%' },
  },
  {
    code: 'LDL',
    displayName: 'LDL',
    loinc: '2089-1',
    aliases: ['ldl', 'ldl-c', 'ldl cholesterol'],
    typicalRef: { label: '<3.5', high: 3.5, units: 'mmol/L' },
  },
  {
    code: 'HDL',
    displayName: 'HDL',
    loinc: '2085-9',
    aliases: ['hdl', 'hdl-c', 'hdl cholesterol'],
    typicalRef: { label: '>1.0', low: 1.0, units: 'mmol/L' },
  },
  {
    code: 'CHOLESTEROL',
    displayName: 'Cholesterol',
    loinc: '2093-3',
    aliases: ['cholesterol', 'total cholesterol'],
    typicalRef: { label: '<5.2', high: 5.2, units: 'mmol/L' },
  },
  {
    code: 'TRIGLYCERIDES',
    displayName: 'Triglycerides',
    loinc: '2571-8',
    aliases: ['triglycerides', 'trig'],
    typicalRef: { label: '<1.7', high: 1.7, units: 'mmol/L' },
  },
  {
    code: 'GLUCOSE',
    displayName: 'Glucose',
    loinc: '2345-7',
    aliases: ['glucose', 'blood glucose', 'fasting glucose'],
    typicalRef: { label: '4.0–6.0', low: 4.0, high: 6.0, units: 'mmol/L' },
  },
  {
    code: 'POTASSIUM',
    displayName: 'Potassium',
    loinc: '2823-3',
    aliases: ['potassium', 'k+', 'k'],
    typicalRef: { label: '3.5–5.0', low: 3.5, high: 5.0, units: 'mmol/L' },
  },
  {
    code: 'SODIUM',
    displayName: 'Sodium',
    loinc: '2951-2',
    aliases: ['sodium', 'na+', 'na'],
    typicalRef: { label: '135–145', low: 135, high: 145, units: 'mmol/L' },
  },
] as const;

/** Biomarkers surfaced in Insights / visit-prep trend charts. */
export const TREND_BIOMARKER_CODES = [
  'EGFR',
  'HBA1C',
  'LDL',
  'CREATININE',
  'GLUCOSE',
] as const;

export type TrendBiomarkerCode = (typeof TREND_BIOMARKER_CODES)[number];

export function resolveLabCode(
  testName: string,
): LabCodeDefinition | undefined {
  const key = testName.trim().toLowerCase();
  if (!key) return undefined;
  return LAB_CODE_CATALOG.find(
    (def) =>
      def.displayName.toLowerCase() === key ||
      def.code.toLowerCase() === key ||
      def.aliases.some((a) => a === key),
  );
}

export function enrichLabWithCode(lab: {
  testName: string;
  value: string;
  units: string;
  referenceRange?: string;
}): {
  testName: string;
  value: string;
  units: string;
  referenceRange?: string;
  code?: string;
  loinc?: string;
} {
  const def = resolveLabCode(lab.testName);
  if (!def) return lab;
  return {
    ...lab,
    testName: def.displayName,
    code: def.code,
    ...(def.loinc ? { loinc: def.loinc } : {}),
  };
}
