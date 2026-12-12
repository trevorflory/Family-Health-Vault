import {
  buildAskVaultContext,
  formatBlufAnswer,
  formatIdentityContextLine,
} from '../services/askVault';

describe('formatBlufAnswer', () => {
  it('parses BLUF / Details markers', () => {
    const result = formatBlufAnswer(
      'BLUF: eGFR is on file from the last lab.\n\nDetails: Values are educational context only.',
    );
    expect(result.bluf).toMatch(/eGFR/i);
    expect(result.detail).toMatch(/educational/i);
  });

  it('falls back to first paragraph as BLUF', () => {
    const result = formatBlufAnswer('Short bottom line.\n\nLonger detail follows.');
    expect(result.bluf).toBe('Short bottom line.');
    expect(result.detail).toBe('Longer detail follows.');
  });
});

describe('buildAskVaultContext identity + story', () => {
  it('includes masked identity and My Story without full health card', () => {
    const { context } = buildAskVaultContext([], {
      identity: {
        patientId: 'pt-self-01',
        legalName: 'Alex Ellis',
        dateOfBirth: '1984-01-01',
        healthCardNumber: '987654321',
        allergiesWithReactions: 'Penicillin — rash',
        updatedAt: '2026-10-06T12:00:00.000Z',
      },
      story: {
        patientId: 'pt-self-01',
        body: 'Walks daily; prefers morning appointments.',
        updatedAt: '2026-10-06T12:00:00.000Z',
        version: 2,
      },
    });
    expect(context).toMatch(/Alex Ellis/);
    expect(context).toMatch(/Walks daily/);
    expect(context).toMatch(/••••4321|••••/);
    expect(context).not.toMatch(/987654321/);
    expect(formatIdentityContextLine(null)).toBeNull();
  });
});

