import {
  educationalInteractionNotices,
} from '../services/drugs/interactionNotices';
import {
  pruneWearableAggregates,
  wearableSbarBullets,
  type WearableDailyAggregate,
} from '../services/wearables/retentionPolicy';
import { searchProviders } from '../services/providers/searchProviders';

describe('provider directory search', () => {
  it('finds SK nephrologist fixtures', () => {
    const hits = searchProviders({ text: 'chen', jurisdiction: 'SK' });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.displayName).toMatch(/Chen/i);
  });

  it('filters nurse practitioners', () => {
    const hits = searchProviders({ profession: 'NURSE_PRACTITIONER' });
    expect(hits.every((p) => p.profession === 'NURSE_PRACTITIONER')).toBe(true);
  });
});

describe('educational interaction notices', () => {
  it('flags ACE + potassium-style pairs with ask-pharmacist wording', () => {
    const notices = educationalInteractionNotices([
      'Ramipril',
      'Spironolactone',
      'Metformin',
    ]);
    expect(notices.length).toBeGreaterThan(0);
    expect(notices[0]?.message.toLowerCase()).toContain('pharmacist');
    expect(notices[0]?.message.toLowerCase()).not.toContain('stop taking');
  });
});

describe('wearable retention', () => {
  const base: WearableDailyAggregate = {
    patientId: 'pt-7801',
    metric: 'RESTING_HR',
    dayKey: '2026-09-20',
    value: 70,
    unit: 'bpm',
    deviceLabel: 'Watch',
    source: 'APPLE_HEALTH',
  };

  it('prunes daily aggregates older than policy', () => {
    const old = { ...base, dayKey: '2025-01-01' };
    const kept = pruneWearableAggregates(
      [base, old],
      new Date('2026-09-28T12:00:00Z'),
    );
    expect(kept).toHaveLength(1);
    expect(kept[0]?.dayKey).toBe('2026-09-20');
  });

  it('builds SaMD-safe SBAR bullets', () => {
    const bullets = wearableSbarBullets(
      [base],
      new Date('2026-09-22T12:00:00Z'),
    );
    expect(bullets[0]).toMatch(/not clinic-validated/i);
  });
});
