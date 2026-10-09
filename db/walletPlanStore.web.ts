/**
 * Web: localStorage-backed WALLET_PRO so paywall survives Expo web reloads.
 * Device-local only — not part of the multi-device vault pack.
 */

import type { WalletPlan } from '@family-health-vault/shared';
import {
  clearWebLocalMap,
  loadWebLocalMap,
  persistWebLocalMap,
} from './webLocalMap';

const KEY = 'healthcare.web.walletPlan.v1';
const map = loadWebLocalMap<WalletPlan>(KEY);

export function loadWalletPlan(): WalletPlan {
  return map.get('plan') ?? 'FREE_FEED';
}

export function saveWalletPlan(next: WalletPlan): void {
  map.set('plan', next);
  persistWebLocalMap(KEY, map);
}

export function __resetWalletPlanStoreForTests(): void {
  map.clear();
  clearWebLocalMap(KEY);
}
