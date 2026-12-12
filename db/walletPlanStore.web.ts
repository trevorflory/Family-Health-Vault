/**
 * Web: localStorage-backed WALLET_PRO / TRIAL so paywall survives Expo web reloads.
 * Device-local only — not part of the multi-device vault pack.
 */

import type {
  WalletBillingInterval,
  WalletPlan,
} from '@family-health-vault/shared';
import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
} from './webLocalMap';

export interface WalletPlanState {
  plan: WalletPlan;
  billingInterval: WalletBillingInterval;
  trialEndsAtISO: string | null;
}

const KEY = 'healthcare.web.walletPlanState.v2';
const LEGACY_KEY = 'healthcare.web.walletPlan.v1';

function loadStateMap(): Map<string, string> {
  const map = loadWebLocalMap<string>(KEY);
  if (map.size === 0) {
    const legacy = loadWebLocalMap<WalletPlan>(LEGACY_KEY);
    const plan = legacy.get('plan');
    if (plan) {
      map.set('plan', plan);
      map.set('billingInterval', 'monthly');
      map.set('trialEndsAtISO', '');
      persistWebLocalMap(KEY, map);
    }
  }
  return map;
}

const map = loadStateMap();

function readState(): WalletPlanState {
  const plan = (map.get('plan') as WalletPlan | undefined) ?? 'FREE_FEED';
  const billingInterval =
    (map.get('billingInterval') as WalletBillingInterval | undefined) ??
    'monthly';
  const trialRaw = map.get('trialEndsAtISO');
  return {
    plan,
    billingInterval,
    trialEndsAtISO: trialRaw ? trialRaw : null,
  };
}

function writeState(next: WalletPlanState): void {
  map.set('plan', next.plan);
  map.set('billingInterval', next.billingInterval);
  map.set('trialEndsAtISO', next.trialEndsAtISO ?? '');
  persistWebLocalMap(KEY, map);
}

export function loadWalletPlan(): WalletPlan {
  return readState().plan;
}

export function loadWalletPlanState(): WalletPlanState {
  return readState();
}

export function saveWalletPlan(next: WalletPlan): void {
  const current = readState();
  writeState({
    ...current,
    plan: next,
    trialEndsAtISO: next === 'TRIAL' ? current.trialEndsAtISO : null,
  });
}

export function saveWalletPlanState(next: WalletPlanState): void {
  writeState(next);
}

export function __resetWalletPlanStoreForTests(): void {
  map.clear();
  clearWebLocalMap(KEY);
  clearWebLocalMap(LEGACY_KEY);
}
