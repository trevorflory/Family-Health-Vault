/**
 * Patient “tell the story once” share pack — educational formats only.
 * Future: email / fax adapters; never write back to custodians.
 */

import { wearableBulletsForPatient } from '../db/wearableSummaries';
import { getPatientStory } from '../db/patientStory';
import { generateSBARPDF } from './sbarGenerator';
import { compileSBAR } from './sbarEngine';
import { generate811Script } from './triage811Engine';

export interface StorySharePack {
  patientId: string;
  generatedAtISO: string;
  formats: {
    sbarPdfUri?: string;
    spokenIntroScript?: string;
    myStoryExcerpt?: string;
    wearableDiscussionBullets: string[];
  };
  notice: string;
}

export const STORY_SHARE_NOTICE =
  'Educational caregiver packet from the Family Health Vault. Not a diagnosis or prescription. Share with clinicians at your discretion.';

/**
 * Build a multi-format story pack for one patient (local full-test).
 */
export async function buildStorySharePack(input: {
  patientId: string;
  visitReason?: string;
}): Promise<StorySharePack> {
  const reason =
    input.visitReason ?? 'Visit handoff from Family Health Vault';
  const [sbar, script811, wearableDiscussionBullets, story] = await Promise.all([
    compileSBAR(input.patientId, {
      visitReason: reason,
      caregiverNotes: '',
    }),
    generate811Script(input.patientId, [reason]),
    wearableBulletsForPatient(input.patientId),
    getPatientStory(input.patientId),
  ]);

  let sbarPdfUri: string | undefined;
  try {
    sbarPdfUri = await generateSBARPDF(sbar);
  } catch {
    sbarPdfUri = undefined;
  }

  return {
    patientId: input.patientId,
    generatedAtISO: new Date().toISOString(),
    formats: {
      sbarPdfUri,
      spokenIntroScript: script811.spokenIntroScript,
      myStoryExcerpt: story?.body
        ? story.body.slice(0, 400) + (story.body.length > 400 ? '…' : '')
        : undefined,
      wearableDiscussionBullets,
    },
    notice: STORY_SHARE_NOTICE,
  };
}

/** Stub contract for future caregiver → vault read-only sync (E2EE later). */
export const CAREGIVER_VAULT_SYNC_CONTRACT = {
  mode: 'READ_ONLY_INGEST' as const,
  residency: 'northamerica-northeast1',
  sources: ['SHIFT_HANDOVER', 'CARE_OBSERVATION', 'WEARABLE_SUMMARY'],
  note: 'Caregivers never chart into facility EHRs; vault is patient-owned copy.',
};
