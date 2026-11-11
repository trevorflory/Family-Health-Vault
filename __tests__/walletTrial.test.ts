import {
  WALLET_PRO_ANNUAL_PRICE_CAD,
  WALLET_PRO_MONTHLY_PRICE_CAD,
  WALLET_PRO_TRIAL_DAYS,
  assertWalletFeature,
  isTrialActive,
  priceForInterval,
  trialEndsAtISO,
} from '@family-health-vault/shared';
import {
  disableSandboxWalletPro,
  enableSandboxWalletPro,
  getDeviceTrialEndsAtISO,
  getDeviceWalletPlan,
  resetDeviceWalletPlan,
  startSandboxWalletTrial,
} from '../services/walletEntitlements';

describe('WALLET_PRO trial + billing intervals', () => {
  beforeEach(() => {
    resetDeviceWalletPlan();
  });

  it('prices monthly and annual correctly', () => {
    expect(priceForInterval('monthly')).toBe(WALLET_PRO_MONTHLY_PRICE_CAD);
    expect(priceForInterval('annual')).toBe(WALLET_PRO_ANNUAL_PRICE_CAD);
  });

  it('starts a 14-day trial that unlocks FOI', () => {
    const started = '2026-11-01T00:00:00.000Z';
    const trial = startSandboxWalletTrial(started);
    expect(trial.trialDays).toBe(WALLET_PRO_TRIAL_DAYS);
    expect(getDeviceWalletPlan()).toBe('TRIAL');
    expect(getDeviceTrialEndsAtISO()).toBe(trialEndsAtISO(started));
    expect(() => assertWalletFeature('TRIAL', 'FOI')).not.toThrow();
    expect(isTrialActive(trial.trialEndsAtISO, new Date('2026-11-10T00:00:00.000Z'))).toBe(
      true,
    );
  });

  it('enables annual PRO sandbox unlock', () => {
    const ent = enableSandboxWalletPro('annual');
    expect(ent.billingInterval).toBe('annual');
    expect(ent.priceCad).toBe(WALLET_PRO_ANNUAL_PRICE_CAD);
    expect(getDeviceWalletPlan()).toBe('WALLET_PRO');
    disableSandboxWalletPro();
    expect(getDeviceWalletPlan()).toBe('FREE_FEED');
  });
});
