jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(async () => ({ uri: 'file://sbar-dogfood.pdf' })),
}));

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly' },
  IosAuthorizationStatus: { PROVISIONAL: 2 },
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
}));

jest.mock('../db/medicalEvents', () => ({
  listMedicalEventsForPatient: jest.fn(async () => [
    {
      id: 'me_seed_sha_lab_dad',
      patientId: 'pt-7801',
      kind: 'LAB_RESULT',
      sourceUri: null,
      rawText: 'eGFR 55',
      parsedJson: JSON.stringify({
        documentHint: 'lab',
        labs: [
          {
            testName: 'eGFR',
            value: '55',
            units: 'mL/min/1.73m2',
            code: 'EGFR',
          },
        ],
        prescriptions: [],
        parserNotes: [],
      }),
      status: 'CONFIRMED',
      sourceType: 'OCR',
      sourceAuthorityId: 'sk-sha',
      externalId: null,
      lastSyncedAt: '2026-11-11T12:00:00.000Z',
      createdAt: '2026-11-11T12:00:00.000Z',
      updatedAt: '2026-11-11T12:00:00.000Z',
    },
  ]),
  saveMedicalEvent: jest.fn(),
  getMedicalEventById: jest.fn(),
}));

jest.mock('../db/patientStory', () => ({
  getPatientStory: jest.fn(async () => null),
}));
jest.mock('../db/visitGoals', () => ({
  getVisitGoals: jest.fn(async () => null),
}));
jest.mock('../db/visitIdentity', () => ({
  getVisitIdentity: jest.fn(async () => null),
}));

jest.mock('../utils/mockSeeder', () => ({
  SEED_DAD_ID: 'pt-7801',
  SEED_CHILD_ID: 'pt-leo-04',
  SHA_LAB_PDF_MOCK: 'mock',
  getDadSandboxMedicalEvents: jest.fn(() => []),
  seedLocalSandboxData: jest.fn(async () => ({
    profiles: [],
    labEventId: 'me_seed_sha_lab_dad',
    visitDebriefEventId: 'me_seed_visit_debrief_dad',
    vaccineNote: 'ok',
  })),
}));

import { resetConsents } from '../db/consentRegistry';
import { resetDeviceWalletPlan } from '../services/walletEntitlements';
import { __resetFamilyTreesForTests } from '../services/familyTree';
import { __resetUploadLinksForTests } from '../services/caregiverUploadLink';
import { runCompetitiveRoadmapDogfood } from '../utils/sandboxFlows';

describe('runCompetitiveRoadmapDogfood', () => {
  beforeEach(() => {
    resetConsents();
    resetDeviceWalletPlan();
    __resetFamilyTreesForTests();
    __resetUploadLinksForTests();
  });

  it('arms trial, tree, upload link, cipher sync, and Insights for dogfood', async () => {
    const result = await runCompetitiveRoadmapDogfood({
      now: new Date('2026-11-11T12:00:00.000Z'),
    });
    expect(result.walletPlan).toBe('TRIAL');
    expect(result.trialEndsAtISO).toMatch(/^2026-11-25/);
    expect(result.familyTreeMembers).toBeGreaterThan(0);
    expect(result.visitPrepCues).toBeGreaterThan(0);
    expect(result.uploadLinkPath).toMatch(/^\/upload\//);
    expect(result.syncAccepted).toBe(true);
    expect(result.digestAlertsConsented).toBe(true);
    expect(result.insightsSeries).toBeGreaterThan(0);
    expect(result.qaHints.some((h) => h.includes('familyTree'))).toBe(true);
  });
});
