jest.mock('../db/medicalEvents', () => ({
  listAllMedicalEvents: jest.fn(async () => []),
  upsertMedicalEventRecord: jest.fn(async (r: unknown) => r),
}));
jest.mock('../db/agendaMarks', () => ({
  listAgendaDoneMarks: jest.fn(async () => []),
  listAgendaItemsCleared: jest.fn(async () => []),
  markAgendaItemDone: jest.fn(async () => ({})),
  applyAgendaClearedMark: jest.fn(async () => true),
}));
jest.mock('../db/appointments', () => ({
  listAppointmentRowsForPatient: jest.fn(async () => []),
  listAppointmentTombstones: jest.fn(async () => []),
  upsertAppointment: jest.fn(async (_p: string, a: unknown) => a),
  applyAppointmentTombstone: jest.fn(async () => true),
}));
jest.mock('../db/foiRequests', () => ({
  listAllFOIRequests: jest.fn(async () => []),
  saveFOIRequest: jest.fn(async (r: unknown) => r),
}));
jest.mock('../db/medDoses', () => ({
  listMedDoseMarksForDate: jest.fn(async () => []),
  listMedDoseMarksCleared: jest.fn(async () => []),
  markMedDosesGiven: jest.fn(async () => []),
  applyMedDoseClearedMark: jest.fn(async () => true),
}));
jest.mock('../db/patientStory', () => ({
  listPatientStories: jest.fn(async () => []),
  setPatientStory: jest.fn(async () => {}),
}));
jest.mock('../db/profileOverrides', () => ({
  getProfileOverride: jest.fn(async () => null),
  setProfileOverride: jest.fn(async (r: unknown) => r),
}));
jest.mock('../db/vaultMedOverrides', () => ({
  getVaultMedOverrides: jest.fn(async () => null),
  setVaultMedOverrides: jest.fn(async () => {}),
}));
jest.mock('../db/visitIdentity', () => ({
  listVisitIdentities: jest.fn(async () => []),
  setVisitIdentity: jest.fn(async () => {}),
}));
jest.mock('../db/wearableSummaries', () => ({
  listWearableAggregates: jest.fn(async () => []),
  upsertWearableAggregates: jest.fn(async () => []),
}));
jest.mock('../db/visitGoals', () => ({
  listVisitGoals: jest.fn(async () => []),
  setVisitGoals: jest.fn(async (r: unknown) => r),
}));
jest.mock('../services/vaultHostClient', () => ({
  fetchVaultPackFromHost: jest.fn(async () => null),
  putVaultPackToHost: jest.fn(async () => true),
  resolveVaultHostUrl: jest.fn(() => null),
}));

import { saveFOIRequest } from '../db/foiRequests';
import { upsertMedicalEventRecord } from '../db/medicalEvents';
import { applyAppointmentTombstone } from '../db/appointments';
import { applyAgendaClearedMark } from '../db/agendaMarks';
import { applyMedDoseClearedMark } from '../db/medDoses';
import { setVisitGoals } from '../db/visitGoals';
import { setVisitIdentity } from '../db/visitIdentity';
import {
  importVaultPack,
  parseVaultPack,
  vaultPackToJson,
} from '../services/vaultPack';
import { summarizeAppliedTags } from '../services/vaultPackSlices';

describe('vaultPack', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('parses V1 packs and fills missing arrays / optional meta', () => {
    const pack = parseVaultPack({
      version: 1,
      exportedAt: '2026-10-06T12:00:00.000Z',
      caregiverId: 'cg-demo',
      visitIdentities: [
        { patientId: 'pt-self-01', updatedAt: '2026-10-06T12:00:00.000Z' },
      ],
      stories: [
        {
          patientId: 'pt-self-01',
          body: 'Lives with family',
          updatedAt: '2026-10-06T12:00:00.000Z',
          version: 1,
        },
      ],
    });
    expect(pack).not.toBeNull();
    expect(pack!.foiRequests).toEqual([]);
    expect(pack!.medDoseMarksToday).toEqual([]);
    expect(pack!.medicalEvents).toEqual([]);
    expect(pack!.agendaDoneToday).toEqual([]);
    expect(pack!.exportedByDeviceId).toBeUndefined();
    expect(pack!.visitIdentities[0].patientId).toBe('pt-self-01');
    expect(JSON.parse(vaultPackToJson(pack!)).version).toBe(1);
  });

  it('keeps additive metadata when present', () => {
    const pack = parseVaultPack({
      version: 1,
      exportedByDeviceId: 'dev_abc',
      packRevision: 1,
    });
    expect(pack?.exportedByDeviceId).toBe('dev_abc');
    expect(pack?.packRevision).toBe(1);
  });

  it('rejects non-V1 payloads', () => {
    expect(parseVaultPack({ version: 2 })).toBeNull();
    expect(parseVaultPack(null)).toBeNull();
  });

  it('imports FOI + MedicalEvents via slice seams', async () => {
    const result = await importVaultPack({
      version: 1,
      exportedAt: '2026-10-07T12:00:00.000Z',
      visitIdentities: [
        {
          patientId: 'pt-self-01',
          legalName: 'Alex',
          updatedAt: '2026-10-07T12:00:00.000Z',
        },
      ],
      foiRequests: [
        {
          id: 'foi_1',
          patientId: 'pt-self-01',
          jurisdiction: 'SK',
          facilityId: 'sk-sha',
          payloadJson: JSON.stringify({
            jurisdiction: 'SK',
            facility: { id: 'sk-sha', name: 'SHA' },
            patient: {
              patientId: 'pt-self-01',
              fullName: 'Alex',
              dateOfBirth: '1984-01-01',
              encryptedPhn: '••••-•••-4321',
            },
            scope: ['FULL_CHART'],
            applicant: {
              fullName: 'Alex',
              relationship: 'Self',
              email: '',
              phone: '',
              mailingAddress: '',
              hasPowerOfAttorney: false,
            },
            attachments: [],
            feeWaiver: { requested: false },
            requestedAt: '2026-10-07T12:00:00.000Z',
          }),
          pdfUri: null,
          status: 'DRAFT',
          createdAt: '2026-10-07T12:00:00.000Z',
          updatedAt: '2026-10-07T12:00:00.000Z',
        },
      ],
      medicalEvents: [
        {
          id: 'me_1',
          patientId: 'pt-self-01',
          kind: 'LAB_RESULT',
          sourceUri: null,
          rawText: 'eGFR 55',
          parsedJson: JSON.stringify({ labs: [] }),
          status: 'CONFIRMED',
          sourceType: 'OCR',
          sourceAuthorityId: null,
          externalId: null,
          lastSyncedAt: null,
          createdAt: '2026-10-07T12:00:00.000Z',
          updatedAt: '2026-10-07T12:00:00.000Z',
        },
      ],
    });
    expect(result.ok).toBe(true);
    expect(setVisitIdentity).toHaveBeenCalled();
    expect(saveFOIRequest).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'foi_1', patientId: 'pt-self-01' }),
    );
    expect(upsertMedicalEventRecord).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'me_1', kind: 'LAB_RESULT' }),
    );
    expect(summarizeAppliedTags(result.applied)).toMatchObject({
      identity: 1,
      foi: 1,
      event: 1,
    });
  });

  it('imports optional visitGoals when present without requiring export flag', async () => {
    const result = await importVaultPack({
      version: 1,
      visitGoals: [
        {
          patientId: 'pt-self-01',
          appointmentId: 'appt-1',
          goalsText: 'Ask about dizziness',
          updatedAt: '2026-10-09T12:00:00.000Z',
        },
      ],
    });
    expect(result.ok).toBe(true);
    expect(setVisitGoals).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'appt-1',
        goalsText: 'Ask about dizziness',
      }),
    );
  });

  it('applies tombstones so synced deletes do not resurrect', async () => {
    const result = await importVaultPack({
      version: 1,
      appointmentTombstones: [
        {
          appointmentId: 'appt-deleted',
          patientId: 'pt-self-01',
          deletedAt: '2026-10-09T12:00:00.000Z',
        },
      ],
      agendaClearedToday: [
        {
          itemId: 'item-1',
          dateKey: '2026-10-09',
          clearedAt: '2026-10-09T12:00:00.000Z',
        },
      ],
      medDoseClearedToday: [
        {
          patientId: 'pt-self-01',
          medicationId: 'metformin',
          dateKey: '2026-10-09',
          clearedAt: '2026-10-09T12:00:00.000Z',
        },
      ],
    });
    expect(result.ok).toBe(true);
    expect(applyAppointmentTombstone).toHaveBeenCalledWith(
      expect.objectContaining({ appointmentId: 'appt-deleted' }),
    );
    expect(applyAgendaClearedMark).toHaveBeenCalledWith(
      expect.objectContaining({ itemId: 'item-1', dateKey: '2026-10-09' }),
    );
    expect(applyMedDoseClearedMark).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'pt-self-01',
        medicationId: 'metformin',
        dateKey: '2026-10-09',
      }),
    );
  });
});
