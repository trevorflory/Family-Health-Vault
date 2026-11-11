/**
 * Persist sandbox WALLET_PRO / TRIAL across process (native memory).
 */

import type {
  WalletBillingInterval,
  WalletPlan,
} from '@family-health-vault/shared';

export interface WalletPlanState {
  plan: WalletPlan;
  billingInterval: WalletBillingInterval;
  trialEndsAtISO: string | null;
}

let state: WalletPlanState = {
  plan: 'FREE_FEED',
  billingInterval: 'monthly',
  trialEndsAtISO: null,
};

export function loadWalletPlan(): WalletPlan {
  return state.plan;
}

export function loadWalletPlanState(): WalletPlanState {
  return { ...state };
}

export function saveWalletPlan(next: WalletPlan): void {
  state = {
    ...state,
    plan: next,
    trialEndsAtISO: next === 'TRIAL' ? state.trialEndsAtISO : null,
  };
}

export function saveWalletPlanState(next: WalletPlanState): void {
  state = { ...next };
}

export function __resetWalletPlanStoreForTests(): void {
  state = {
    plan: 'FREE_FEED',
    billingInterval: 'monthly',
    trialEndsAtISO: null,
  };
}
