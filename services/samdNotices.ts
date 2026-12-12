/**
 * Shared SaMD-safe regulatory / educational notices.
 * Surfaces should prefer these constants so dogfood copy stays consistent.
 */

export const SAMD_EDUCATIONAL_NOTICE =
  'Educational context only — not a diagnosis, acuity score, triage disposition, or treatment plan. Follow guidance from a clinician, 811, or EMS.';

/** Re-export alias used on visit-prep / Ask Vault / Insights. */
export const VISIT_PREP_REGULATORY_NOTICE =
  'This one-page SBAR is an Educational Context Summarizer for visit prep only. Assessment reflects caregiver observations and concerns — not a clinical diagnosis, acuity score, or treatment plan. Share with the clinician and follow their judgment.';

export const TRIAGE_811_REGULATORY_NOTICE =
  'This tool is a Contextual Summarizer and Caregiver Script Assistant only. It does not diagnose conditions, triage acuity, or prescribe treatments. Follow guidance from the 811 nurse or other qualified clinicians.';

export const PERSONAL_SYMPTOM_PREP_NOTICE =
  'This packet helps you answer questions and bring documents. It does not diagnose, triage, or tell you where to go. Follow guidance from 811, EMS, or your clinician.';

export const FOI_WIZARD_NOTICE =
  'This wizard prepares an access-to-information request package for you to send. It does not diagnose, change clinical care, or submit the request to a health authority automatically.';

export const SYMPTOM_CHECKER_GATE_NOTICE =
  'Guided questions for an 811 caregiver script or personal visit prep — not a diagnosis or emergency triage tool.';
