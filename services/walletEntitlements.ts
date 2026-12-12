/**
 * Device entitlement + paywall helpers (sandbox WALLET_PRO / TRIAL for QA).
 * Hydrates from walletPlanStore so web reloads keep PRO on.
 */

import {
  DEMO_WALLET_PRO_ENTITLEMENT,
  assertWalletFeature,
  assertPlatform,
  isPaidWalletPlan,
  isTrialActive,
  priceForInterval,
  trialEndsAtISO,
  WALLET_PRO_TRIAL_DAYS,
  type ClientPlatform,
  type WalletBillingInterval,
  type WalletFeature,
  type WalletPlan,
} from '@family-health-vault/shared';
import {
  loadWalletPlan,
  loadWalletPlanState,
  saveWalletPlan,
  saveWalletPlanState,
  __resetWalletPlanStoreForTests,
} from '../db/walletPlanStore';

function platformsFor(plan: WalletPlan): ClientPlatform[] {
  return isPaidWalletPlan(plan)
    ? [...DEMO_WALLET_PRO_ENTITLEMENT.platforms]
    : ['mobile'];
}

function resolveEffectivePlan(now: Date = new Date()): WalletPlan {
  const state = loadWalletPlanState();
  if (state.plan === 'TRIAL') {
    if (isTrialActive(state.trialEndsAtISO, now)) return 'TRIAL';
    // Expired trial falls back to free until they pick a paid interval.
    saveWalletPlanState({
      ...state,
      plan: 'FREE_FEED',
      trialEndsAtISO: null,
    });
    return 'FREE_FEED';
  }
  return state.plan;
}

let currentPlan: WalletPlan = resolveEffectivePlan();
let currentPlatforms: ClientPlatform[] = platformsFor(currentPlan);

export function getDeviceWalletPlan(): WalletPlan {
  currentPlan = resolveEffectivePlan();
  currentPlatforms = platformsFor(currentPlan);
  return currentPlan;
}

export function getDevicePlatforms(): readonly ClientPlatform[] {
  getDeviceWalletPlan();
  return currentPlatforms;
}

export function getDeviceBillingInterval(): WalletBillingInterval {
  return loadWalletPlanState().billingInterval;
}

export function getDeviceTrialEndsAtISO(): string | null {
  return loadWalletPlanState().trialEndsAtISO;
}

export function setDeviceWalletPlan(plan: WalletPlan): void {
  saveWalletPlan(plan);
  currentPlan = resolveEffectivePlan();
  currentPlatforms = platformsFor(currentPlan);
}

/** Enable full paid QA without Stripe (monthly default). */
export function enableSandboxWalletPro(
  interval: WalletBillingInterval = 'monthly',
): typeof DEMO_WALLET_PRO_ENTITLEMENT & {
  billingInterval: WalletBillingInterval;
  priceCad: number;
} {
  saveWalletPlanState({
    plan: 'WALLET_PRO',
    billingInterval: interval,
    trialEndsAtISO: null,
  });
  currentPlan = 'WALLET_PRO';
  currentPlatforms = platformsFor('WALLET_PRO');
  return {
    ...DEMO_WALLET_PRO_ENTITLEMENT,
    billingInterval: interval,
    priceCad: priceForInterval(interval),
  };
}

/** 14-day frictionless trial — no credit card (sandbox). */
export function startSandboxWalletTrial(
  startedAtISO: string = new Date().toISOString(),
): { plan: 'TRIAL'; trialEndsAtISO: string; trialDays: number } {
  const ends = trialEndsAtISO(startedAtISO, WALLET_PRO_TRIAL_DAYS);
  saveWalletPlanState({
    plan: 'TRIAL',
    billingInterval: 'monthly',
    trialEndsAtISO: ends,
  });
  currentPlan = 'TRIAL';
  currentPlatforms = platformsFor('TRIAL');
  return {
    plan: 'TRIAL',
    trialEndsAtISO: ends,
    trialDays: WALLET_PRO_TRIAL_DAYS,
  };
}

export function disableSandboxWalletPro(): void {
  saveWalletPlanState({
    plan: 'FREE_FEED',
    billingInterval: 'monthly',
    trialEndsAtISO: null,
  });
  currentPlan = 'FREE_FEED';
  currentPlatforms = ['mobile'];
}

export function resetDeviceWalletPlan(): void {
  __resetWalletPlanStoreForTests();
  currentPlan = 'FREE_FEED';
  currentPlatforms = ['mobile'];
}

export function guardPaidFeature(feature: WalletFeature): void {
  assertWalletFeature(getDeviceWalletPlan(), feature);
}

export function guardPaidPlatform(platform: ClientPlatform): void {
  assertPlatform(getDeviceWalletPlan(), platform);
}

export function isUpgradeFeature(feature: WalletFeature): boolean {
  try {
    assertWalletFeature('FREE_FEED', feature);
    return false;
  } catch {
    return true;
  }
}

/** Re-export for callers that only imported from this module. */
export { loadWalletPlan };
