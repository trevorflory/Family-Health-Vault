import {
  isIsoTimestampNewer,
  packFreshness,
  preferNewerByUpdatedAt,
} from '../services/vaultPackConflict';

describe('vaultPackConflict scaffolding', () => {
  it('compares ISO timestamps', () => {
    expect(isIsoTimestampNewer('2026-10-09T12:00:00.000Z', '2026-10-08T12:00:00.000Z')).toBe(
      true,
    );
    expect(isIsoTimestampNewer('2026-10-08T12:00:00.000Z', '2026-10-09T12:00:00.000Z')).toBe(
      false,
    );
    expect(isIsoTimestampNewer(null, '2026-10-09T12:00:00.000Z')).toBe(false);
    expect(isIsoTimestampNewer('2026-10-09T12:00:00.000Z', null)).toBe(true);
  });

  it('preferNewer keeps current when equal or older', () => {
    const current = { id: 'a', updatedAt: '2026-10-09T12:00:00.000Z' };
    const older = { id: 'b', updatedAt: '2026-10-08T12:00:00.000Z' };
    const newer = { id: 'c', updatedAt: '2026-10-10T12:00:00.000Z' };
    expect(preferNewerByUpdatedAt(current, older)).toBe(current);
    expect(preferNewerByUpdatedAt(current, newer)).toBe(newer);
    expect(preferNewerByUpdatedAt(null, newer)).toBe(newer);
  });

  it('packFreshness classifies export vs watermark', () => {
    expect(packFreshness(null, '2026-10-09T12:00:00.000Z')).toBe('missing');
    expect(packFreshness('2026-10-10T12:00:00.000Z', null)).toBe('newer');
    expect(
      packFreshness('2026-10-10T12:00:00.000Z', '2026-10-09T12:00:00.000Z'),
    ).toBe('newer');
    expect(
      packFreshness('2026-10-08T12:00:00.000Z', '2026-10-09T12:00:00.000Z'),
    ).toBe('equal_or_older');
  });
});
