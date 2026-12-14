jest.mock('../db/medicalEvents', () => ({
  saveMedicalEvent: jest.fn(async (input: Record<string, unknown>) => input),
  listMedicalEventsForPatient: jest.fn(async () => []),
}));

import {
  __resetUploadLinksForTests,
  acceptUploadDrop,
  issueCaregiverUploadLink,
  listUploadGrants,
  registerUploadGrant,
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

  it('keeps patient identity out of the token URL', () => {
    const grant = issueCaregiverUploadLink({
      patientId: 'pt-7801',
      issuedByCaregiverId: 'cg-1',
      label: 'Lab drop · Dad',
    });
    expect(grant.tokenId).not.toContain('pt-7801');
    expect(grant.tokenId).not.toContain('Dad');
    expect(grant.tokenId).toMatch(/^upl3\.upl_[a-z0-9]+_[a-z0-9]+\.[0-9a-f]{8}$/);
  });

  it('resolves grants registered via vault-pack sync', () => {
    const grant = issueCaregiverUploadLink({
      patientId: 'pt-7801',
      issuedByCaregiverId: 'cg-1',
    });
    // Simulate a different device/browser: issuer memory is gone.
    __resetUploadLinksForTests();
    expect(resolveUploadLink(grant.tokenId)).toBeNull();
    expect(registerUploadGrant(grant)).toBe(true);
    expect(resolveUploadLink(grant.tokenId)?.patientId).toBe('pt-7801');
  });

  it('cannot forge a grant for an arbitrary patient', () => {
    __resetUploadLinksForTests();
    // A well-formed token id that was never issued/registered resolves to
    // nothing — the token carries no patient payload to tamper with.
    const forged = 'upl3.upl_fake0000_abc12345.00000000';
    expect(resolveUploadLink(forged)).toBeNull();
    expect(
      registerUploadGrant({
        tokenId: forged,
        patientId: 'pt-victim',
        issuedByCaregiverId: 'cg-attacker',
        scope: 'UPLOAD_DOC',
        expiresAtISO: new Date(Date.now() + 3600_000).toISOString(),
        createdAtISO: new Date().toISOString(),
      }),
    ).toBe(false);
  });

  it('lists only unexpired grants for pack export', () => {
    issueCaregiverUploadLink({
      patientId: 'pt-7801',
      issuedByCaregiverId: 'cg-1',
      expiresInHours: 1,
    });
    const live = listUploadGrants();
    expect(live).toHaveLength(1);
    expect(listUploadGrants(new Date(Date.now() + 2 * 3600_000))).toHaveLength(0);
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
