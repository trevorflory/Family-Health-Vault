import {
  __resetUploadLinksForTests,
  acceptUploadDrop,
  issueCaregiverUploadLink,
  resolveUploadLink,
  uploadLinkPath,
} from '../services/caregiverUploadLink';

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

  it('accepts a drop for caregiver review', () => {
    const grant = issueCaregiverUploadLink({
      patientId: 'pt-7801',
      issuedByCaregiverId: 'cg-1',
    });
    const drop = acceptUploadDrop({
      tokenId: grant.tokenId,
      fileName: 'egfr.txt',
      rawText: 'eGFR 55 mL/min',
    });
    expect(drop.patientId).toBe('pt-7801');
    expect(drop.rawTextPreview).toMatch(/eGFR/);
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
