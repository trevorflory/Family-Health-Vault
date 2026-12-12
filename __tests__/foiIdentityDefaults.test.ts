import {
  buildFoiIdentityDefaults,
  maskFoiHealthCard,
} from '../services/foiIdentityDefaults';

describe('foiIdentityDefaults', () => {
  const codes = new Set(['SK', 'AB', 'ON']);

  it('masks health cards and prefers legal name', () => {
    const defaults = buildFoiIdentityDefaults({
      identity: {
        patientId: 'pt-self-01',
        legalName: 'Alex Ellis',
        preferredName: 'Alex',
        dateOfBirth: '1984-01-01',
        healthCardNumber: '987654321',
        healthCardProvince: 'SK',
        email: 'a@example.com',
        phone: '306-555-0100',
        addressLine: '1 Main',
        city: 'Regina',
        postalCode: 'S4P 0A1',
        updatedAt: '2026-10-07T12:00:00.000Z',
      },
      preferredName: 'Override',
      householdFallbackName: 'Myself',
      jurisdictionCodes: codes,
    });
    expect(defaults.patientMeta.fullName).toBe('Alex Ellis');
    expect(defaults.patientMeta.encryptedPhn).toBe('••••-•••-4321');
    expect(defaults.patientMeta.encryptedPhn).not.toMatch(/987654321/);
    expect(defaults.jurisdiction).toBe('SK');
    expect(defaults.email).toBe('a@example.com');
    expect(defaults.mailingAddress).toMatch(/Regina/);
  });

  it('falls back to household name when identity empty', () => {
    const defaults = buildFoiIdentityDefaults({
      identity: null,
      householdFallbackName: 'Dad',
      jurisdictionCodes: codes,
    });
    expect(defaults.applicantName).toBe('Dad');
    expect(maskFoiHealthCard('12')).toBe('••••-•••-----');
  });
});
