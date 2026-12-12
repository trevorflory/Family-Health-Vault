import { getEffectiveVaultProfile } from './effectiveVault';
import { TRIAGE_811_REGULATORY_NOTICE } from './samdNotices';
import type { VisitIdentity } from '../types/clinicIntake';
import { maskHealthCard } from '../types/clinicIntake';
import type {
  DispatcherCue,
  MedicationRecord,
  PatientVaultProfile,
  Triage811Output,
} from '../types/triage811';

async function loadVisitIdentity(
  patientId: string,
): Promise<VisitIdentity | null> {
  try {
    const mod = await import('../db/visitIdentity');
    return await mod.getVisitIdentity(patientId);
  } catch {
    return null;
  }
}

export const REGULATORY_NOTICE = TRIAGE_811_REGULATORY_NOTICE;

/** Common acute symptom checklist options for the prep UI. */
export const ACUTE_SYMPTOM_OPTIONS = [
  'Sudden onset confusion',
  'Mild fever',
  'High fever',
  'Chest pain or pressure',
  'Shortness of breath',
  'Severe headache',
  'Persistent vomiting',
  'Uncontrolled bleeding',
  'New rash',
  'Fall with possible injury',
  'Difficulty speaking',
  'Abdominal pain',
  'Reduced urine output',
  'Worsening cough',
] as const;

/** Guided Symptom Checker categories → follow-up chips (script branching only). */
export const SYMPTOM_GUIDE_CATEGORIES = [
  {
    id: 'neuro',
    label: 'Confusion / speech / fall',
    seeds: ['Sudden onset confusion', 'Difficulty speaking', 'Fall with possible injury'],
    followUps: [
      'Started in the last hour',
      'Started earlier today',
      'Face droop or one-sided weakness noticed',
      'Hit head during fall',
      'Harder to wake than usual',
      'Worse when standing or walking',
    ],
  },
  {
    id: 'cardio_resp',
    label: 'Chest / breathing',
    seeds: ['Chest pain or pressure', 'Shortness of breath', 'Worsening cough'],
    followUps: [
      'Pain with exertion',
      'Pain at rest',
      'Wheeze or inhaler used today',
      'Lips or fingertips look blue to you',
      'Coughing up blood or pink froth (as observed)',
      'Needs to sit upright to breathe',
    ],
  },
  {
    id: 'fever_gi',
    label: 'Fever / stomach',
    seeds: ['Mild fever', 'High fever', 'Persistent vomiting', 'Abdominal pain'],
    followUps: [
      'Unable to keep fluids down',
      'Fever over 24 hours',
      'Fever with stiff neck or rash',
      'Blood in vomit or stool (as observed)',
      'Severe belly pain that is getting worse',
      'Fewer wet diapers / less urine than usual',
    ],
  },
  {
    id: 'other',
    label: 'Other acute concerns',
    seeds: [
      'Severe headache',
      'Uncontrolled bleeding',
      'New rash',
      'Reduced urine output',
    ],
    followUps: [
      'Getting worse over the last few hours',
      'About the same since it started',
      'New medication started this week',
      'Allergic reaction suspected (swelling, hives)',
      'Pain score feels severe to the caregiver',
      'Caregiver is alone and needs coaching',
    ],
  },
] as const;

/** Timing / course chips shown after category pick (feeds script context only). */
export const SYMPTOM_CONTEXT_CHIPS = [
  'Started in the last hour',
  'Started earlier today',
  'Started yesterday or before',
  'Getting worse',
  'About the same',
  'Improving a little',
  'Person is harder to wake or more confused than baseline',
  'Person can drink / take meds as usual',
] as const;

/**
 * Caregiver-selected “happening right now” flags that unlock 911 dialer +
 * Emergency Pass tools — not a triage verdict.
 */
export const EMERGENCY_NOW_FLAGS = [
  'Not breathing / turning blue (as I see it)',
  'Unconscious or cannot wake them',
  'Uncontrolled bleeding I cannot stop',
  'Seizure lasting more than a few minutes',
  'I believe this is life-threatening right now',
] as const;

export function composeGuidedSymptoms(input: {
  categoryId: string;
  followUps: string[];
  extraSymptoms?: string[];
}): string[] {
  const cat = SYMPTOM_GUIDE_CATEGORIES.find((c) => c.id === input.categoryId);
  const seeds = cat ? [...cat.seeds] : [];
  const follow = input.followUps.map((s) => s.trim()).filter(Boolean);
  const extra = (input.extraSymptoms ?? []).map((s) => s.trim()).filter(Boolean);
  return [...new Set([...seeds, ...follow, ...extra])];
}

export function shouldOfferEmergencyTools(
  emergencyFlags: string[] | null | undefined,
): boolean {
  return (emergencyFlags ?? []).some((f) => f.trim().length > 0);
}

function sexPhrase(sex: PatientVaultProfile['sex']): string {
  switch (sex) {
    case 'female':
      return 'female';
    case 'male':
      return 'male';
    case 'intersex':
      return 'intersex';
    default:
      return 'patient';
  }
}

function formatMedication(med: MedicationRecord): string {
  const dose = med.dose?.trim();
  const frequency = med.frequency?.trim();
  const parts = [med.name.trim()];
  if (dose) parts.push(dose);
  if (frequency) parts.push(frequency);
  return parts.join(' ');
}

/**
 * Normalize medication list: drop null/undefined and blank names without throwing.
 */
export function formatActiveMedications(
  meds: PatientVaultProfile['activeMedications'] | null | undefined,
): string {
  if (!meds || meds.length === 0) return 'none listed';
  const cleaned = meds
    .filter((m): m is MedicationRecord => Boolean(m && m.name?.trim()))
    .map(formatMedication);
  return cleaned.length > 0 ? cleaned.join(', ') : 'none listed';
}

function formatConditions(conditions: string[] | null | undefined): string {
  if (!conditions || conditions.length === 0) return 'none listed';
  return conditions.filter((c) => c?.trim()).join(', ') || 'none listed';
}

function formatSymptomList(currentSymptoms: string[]): string {
  return (
    currentSymptoms.map((s) => s.trim()).filter(Boolean).join('; ') ||
    'symptoms as discussed'
  );
}

/**
 * Opening line when the nurse asks why you are calling — short; details live
 * on the dispatcher cue sheet so the caregiver can answer their script.
 */
function buildSpokenIntro(
  profile: PatientVaultProfile,
  currentSymptoms: string[],
  identity: VisitIdentity | null,
  forSelf: boolean,
): string {
  const symptoms = formatSymptomList(currentSymptoms);
  const name = profile.preferredName?.trim() || profile.fullName;
  const dob = identity?.dateOfBirth ? ` DOB ${identity.dateOfBirth}.` : '';
  const card = identity?.healthCardNumber
    ? ` Health card ending ${maskHealthCard(identity.healthCardNumber)}.`
    : '';
  if (forSelf) {
    return `I'm calling about myself, ${name}, age ${profile.ageYears}.${dob}${card} Today I'm concerned about: ${symptoms}. I have my medication list and history ready if you need them.`;
  }
  return `I'm calling about my ${profile.ageYears}-year-old ${sexPhrase(profile.sex)} ${profile.relationshipLabel}, ${name}.${dob}${card} Today I'm concerned about: ${symptoms}. I have their history and medications ready if you need them.`;
}

/**
 * Mirror a typical 811 dispatcher script: they ask; caregiver answers from vault.
 * SaMD: factual restatement only — no acuity, diagnosis, or treatment advice.
 */
export function buildDispatcherCueSheet(
  profile: PatientVaultProfile,
  currentSymptoms: string[],
  identity: VisitIdentity | null = null,
): Triage811Output['dispatcherCueSheet'] {
  const name = profile.preferredName?.trim()
    ? `${profile.fullName} (goes by ${profile.preferredName.trim()})`
    : profile.fullName;
  const conditions = formatConditions(profile.chronicConditions);
  const meds = formatActiveMedications(profile.activeMedications);
  const recent = (profile.recentEvents ?? [])
    .map((e) => e.trim())
    .filter(Boolean);
  const recentClause =
    recent.length > 0 ? recent.join('; ') : 'none listed in the vault';
  const markers = (profile.historicalMarkers ?? [])
    .map((m) => m.trim())
    .filter(Boolean);
  const markerClause =
    markers.length > 0
      ? ` Extra context on file: ${markers.slice(0, 2).join('; ')}.`
      : '';
  const allergy = identity?.allergiesWithReactions?.trim()
    ? ` Allergies: ${identity.allergiesWithReactions.trim()}.`
    : '';
  const pharmacy = identity?.preferredPharmacy?.trim()
    ? ` Pharmacy: ${identity.preferredPharmacy.trim()}.`
    : '';
  const card = identity?.healthCardNumber
    ? ` Health card on file ending ${maskHealthCard(identity.healthCardNumber)}.`
    : '';

  const who: DispatcherCue = {
    dispatcherAsks: 'Who are you calling about? What is their age and relationship to you?',
    readyAnswer: `${name}, ${profile.ageYears}-year-old ${sexPhrase(profile.sex)}, my ${profile.relationshipLabel}.${
      identity?.dateOfBirth ? ` DOB ${identity.dateOfBirth}.` : ''
    }${card}`,
  };

  const whatsHappening: DispatcherCue = {
    dispatcherAsks:
      'What is happening right now? What symptoms are you seeing, and when did they start?',
    readyAnswer: `Current concerns: ${formatSymptomList(currentSymptoms)}. Exact onset time is not recorded in the vault — share what you observed today.`,
  };

  const historyMeds: DispatcherCue = {
    dispatcherAsks:
      'Do they have any medical conditions or take medications regularly?',
    readyAnswer: `Conditions on file: ${conditions}. Medications: ${meds}.${allergy}${pharmacy}`,
  };

  const recentContext: DispatcherCue = {
    dispatcherAsks:
      'Has anything changed recently — illness, hospital visit, falls, or new symptoms?',
    readyAnswer: `Recent events on file: ${recentClause}.${markerClause}`,
  };

  return [who, whatsHappening, historyMeds, recentContext];
}

/**
 * Historical context markers only — never diagnostic conclusions or treatment plans.
 */
export function deriveHistoricalRedFlags(
  profile: PatientVaultProfile,
  currentSymptoms: string[],
): string[] {
  const flags = [...(profile.historicalMarkers ?? [])];
  const symptomBlob = currentSymptoms.join(' ').toLowerCase();
  const conditions = (profile.chronicConditions ?? []).map((c) =>
    c.toLowerCase(),
  );

  if (
    conditions.some((c) => c.includes('ckd') || c.includes('kidney')) &&
    (symptomBlob.includes('fever') ||
      symptomBlob.includes('vomit') ||
      symptomBlob.includes('urine'))
  ) {
    flags.push(
      'Patient has chronic kidney disease on file; share fluid intake/output details when the nurse asks about liquids or urine',
    );
  }

  if (
    conditions.some((c) => c.includes('diabetes')) &&
    (symptomBlob.includes('confusion') || symptomBlob.includes('fever'))
  ) {
    flags.push(
      'Diabetes on file with acute confusion/fever — when asked, mention last known oral intake and usual glucose pattern',
    );
  }

  if (
    conditions.some((c) => c.includes('asthma')) &&
    (symptomBlob.includes('breath') || symptomBlob.includes('cough'))
  ) {
    flags.push(
      'Asthma on file; when asked about breathing treatments, note inhaler use today',
    );
  }

  // Deduplicate while preserving order
  return [...new Set(flags.map((f) => f.trim()).filter(Boolean))];
}

/**
 * Optional clarifying questions after the nurse finishes their script —
 * solicit clinical judgment; do not assert acuity.
 */
export function buildQuestionsToAskNurse(
  profile: PatientVaultProfile,
  currentSymptoms: string[],
): [string, string, string] {
  const hasFever = currentSymptoms.some((s) =>
    s.toLowerCase().includes('fever'),
  );
  const hasConfusion = currentSymptoms.some((s) =>
    s.toLowerCase().includes('confusion'),
  );
  const senior = profile.ageYears >= 65;
  const pediatric = profile.ageYears < 18;

  const q1 = hasConfusion
    ? 'Given the sudden confusion, should we go to emergency now, visit urgent care, or monitor at home while we wait for our family physician?'
    : 'Should we visit urgent care or wait for our family physician tomorrow?';

  const q2 = hasFever
    ? 'What fever precautions and hydration guidance should we follow until we are assessed, without starting any new medications on our own?'
    : 'What warning signs mean we should call back or go in immediately?';

  let q3: string;
  if (senior && profile.chronicConditions.some((c) => /ckd|kidney/i.test(c))) {
    q3 =
      'With stage 3 CKD on file, are there fluid or medication timing details you want us to track overnight?';
  } else if (pediatric) {
    q3 =
      'For a child this age, what home-monitoring checks should we do over the next few hours before reassessing?';
  } else {
    q3 =
      'Is there anything from this summary the triage nurse needs clarified before advising next steps?';
  }

  return [q1, q2, q3];
}

/**
 * Synthesize a caregiver-facing 811 script from vault history + acute symptoms.
 * Framed for answering the nurse’s dispatcher script, not diagnosing.
 */
export async function generate811Script(
  patientId: string,
  currentSymptoms: string[],
  options?: { emergencyFlags?: string[] },
): Promise<Triage811Output> {
  const profile = await getEffectiveVaultProfile(patientId);
  if (!profile) {
    throw new Error(`Unknown patientId: ${patientId}`);
  }

  const symptoms = (currentSymptoms ?? [])
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter(Boolean);

  const identity = await loadVisitIdentity(patientId);
  const forSelf =
    profile.relationshipLabel === 'self' || patientId === 'pt-self-01';

  return {
    spokenIntroScript: buildSpokenIntro(profile, symptoms, identity, forSelf),
    dispatcherCueSheet: buildDispatcherCueSheet(profile, symptoms, identity),
    historicalRedFlags: deriveHistoricalRedFlags(profile, symptoms),
    questionsToAskNurse: buildQuestionsToAskNurse(profile, symptoms),
    regulatoryNotice: REGULATORY_NOTICE,
    offerEmergencyTools: shouldOfferEmergencyTools(options?.emergencyFlags),
  };
}
