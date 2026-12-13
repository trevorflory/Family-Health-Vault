jest.mock('../db/medicalEvents', () => ({
  saveMedicalEvent: jest.fn(async (input: Record<string, unknown>) => input),
  listMedicalEventsForPatient: jest.fn(async () => []),
}));

import {
  __resetUploadLinksForTests,
  acceptUploadDrop,
  issueCaregiverUploadLink,
  resolveUploadLink,
  uploadLinkPath,
} from '../services/caregiverUploadLink';
import { saveMedicalEvent } from '../db/medicalEvents';

describe('caregiverUploadLink', () => {
  beforeEach(() => {
    __resetUploadLinksForTests();
  });

  it('issues a time-limited upload-only token', () => {
    const grant = issueCaregiverUploadLink({
      patientId: 'pt-7801',
      issuedByCaregiverId: 'cg-sandwich-01',
    });
    expect(grant.scope).toBe('UPLOAD_DOC');
    expect(resolveUploadLink(grant.tokenId)?.patientId).toBe('pt-7801');
    expect(uploadLinkPath(grant.tokenId)).toBe(`/upload/${grant.tokenId}`);
  });

  it('accepts a drop for caregiver review', async () => {
    const grant = issueCaregiverUploadLink({
      patientId: 'pt-7801',
      issuedByCaregiverId: 'cg-1',
    });
    const drop = await acceptUploadDrop({
      tokenId: grant.tokenId,
      fileName: 'egfr.txt',
      rawText: 'eGFR 55 mL/min',
    });
    expect(drop.patientId).toBe('pt-7801');
    expect(drop.rawTextPreview).toMatch(/eGFR/);
    expect(saveMedicalEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'pt-7801',
        kind: 'UNSTRUCTURED_DOC',
        status: 'PENDING_REVIEW',
      }),
    );
  });

  it('resolves self-contained tokens without issuer state', () => {
    const grant = issueCaregiverUploadLink({
      patientId: 'pt-7801',
      issuedByCaregiverId: 'cg-1',
    });
    // Simulate a different device/browser: issuer memory is gone.
    __resetUploadLinksForTests();
    expect(resolveUploadLink(grant.tokenId)?.patientId).toBe('pt-7801');
  });

  it('rejects tampered tokens', () => {
    const grant = issueCaregiverUploadLink({
      patientId: 'pt-7801',
      issuedByCaregiverId: 'cg-1',
    });
    const tampered = `${grant.tokenId.slice(0, -2)}xx`;
    expect(resolveUploadLink(tampered)).toBeNull();
  });

  it('rejects expired tokens', () => {
    const grant = issueCaregiverUploadLink({
      patientId: 'pt-7801',
      issuedByCaregiverId: 'cg-1',
      expiresInHours: 1,
    });
    const later = new Date(Date.now() + 2 * 60 * 60 * 1000);
    expect(resolveUploadLink(grant.tokenId, later)).toBeNull();
  });
});
