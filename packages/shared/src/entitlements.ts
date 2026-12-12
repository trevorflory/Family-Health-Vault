/**
 * Freemium vs WALLET_PRO (~$20/mo or $200/yr) — unlocks mobile + website + desktop.
 * 14-day no-card trial converts to PRO features without Stripe in sandbox.
 */

import { DomainError } from './DomainError';

export type WalletPlan = 'FREE_FEED' | 'WALLET_PRO' | 'TRIAL';

export type WalletBillingInterval = 'monthly' | 'annual';

export type ClientPlatform = 'mobile' | 'web' | 'desktop';

export type WalletFeature =
  | 'FAMILY_TIMELINE_SUMMARY'
  | 'CLINICAL_MEDS'
  | 'CLINICAL_VITALS'
  | 'DOCUMENTS'
  | 'FOI'
  | 'SBAR_EXPORT'
  | 'FULL_CHART';

const FREE_FEATURES: readonly WalletFeature[] = ['FAMILY_TIMELINE_SUMMARY'];

const PRO_FEATURES: readonly WalletFeature[] = [
  'FAMILY_TIMELINE_SUMMARY',
  'CLINICAL_MEDS',
  'CLINICAL_VITALS',
  'DOCUMENTS',
  'FOI',
  'SBAR_EXPORT',
  'FULL_CHART',
];

export const WALLET_PRO_PLATFORMS: readonly ClientPlatform[] = [
  'mobile',
  'web',
  'desktop',
];

/** Canonical post-2022 phone viewports for paid QA on desktop/web. */
export const PHONE_VIEWPORTS_2022 = {
  iphoneStandard: { width: 390, height: 844, label: 'iPhone 14/15 class' },
  iphoneMax: { width: 430, height: 932, label: 'iPhone Plus/Pro Max class' },
  androidLarge: { width: 412, height: 915, label: 'Large Android' },
} as const;

export const WALLET_PRO_MONTHLY_PRICE_CAD = 20;
export const WALLET_PRO_ANNUAL_PRICE_CAD = 200;
/** Frictionless trial length (no credit card) — MediVault-class funnel. */
export const WALLET_PRO_TRIAL_DAYS = 14;

export function isPaidWalletPlan(plan: WalletPlan): boolean {
  return plan === 'WALLET_PRO' || plan === 'TRIAL';
}

export function platformsForPlan(plan: WalletPlan): readonly ClientPlatform[] {
  return isPaidWalletPlan(plan) ? WALLET_PRO_PLATFORMS : ['mobile'];
}

export function featuresForPlan(plan: WalletPlan): readonly WalletFeature[] {
  return isPaidWalletPlan(plan) ? PRO_FEATURES : FREE_FEATURES;
}

export function assertWalletFeature(plan: WalletPlan, feature: WalletFeature): void {
  if (!featuresForPlan(plan).includes(feature)) {
    throw new DomainError(
      'ENTITLEMENT',
      `Feature ${feature} requires WALLET_PRO ($20/mo multi-platform)`,
      { plan, feature },
    );
  }
}

export function assertPlatform(plan: WalletPlan, platform: ClientPlatform): void {
  if (!platformsForPlan(plan).includes(platform)) {
    throw new DomainError(
      'ENTITLEMENT',
      `Platform ${platform} requires WALLET_PRO`,
      { plan, platform },
    );
  }
}

export function priceForInterval(interval: WalletBillingInterval): number {
  return interval === 'annual'
    ? WALLET_PRO_ANNUAL_PRICE_CAD
    : WALLET_PRO_MONTHLY_PRICE_CAD;
}

export function trialEndsAtISO(
  startedAtISO: string,
  trialDays: number = WALLET_PRO_TRIAL_DAYS,
): string {
  const start = new Date(startedAtISO);
  if (Number.isNaN(start.getTime())) {
    throw new DomainError('ENTITLEMENT', 'Invalid trial start timestamp', {
      startedAtISO,
    });
  }
  const end = new Date(start.getTime() + trialDays * 24 * 60 * 60 * 1000);
  return end.toISOString();
}

export function isTrialActive(
  trialEndsAtISOValue: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!trialEndsAtISOValue) return false;
  const end = new Date(trialEndsAtISOValue);
  if (Number.isNaN(end.getTime())) return false;
  return end.getTime() > now.getTime();
}

/** Sandbox / QA — full paid access without Stripe. */
export const DEMO_WALLET_PRO_ENTITLEMENT = {
  plan: 'WALLET_PRO' as const,
  platforms: [...WALLET_PRO_PLATFORMS],
  status: 'ACTIVE' as const,
  source: 'SANDBOX_DEMO' as const,
  billingInterval: 'monthly' as WalletBillingInterval,
  priceCad: WALLET_PRO_MONTHLY_PRICE_CAD,
};
