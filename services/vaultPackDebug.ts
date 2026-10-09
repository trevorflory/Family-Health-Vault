/**
 * Additive pack metadata + optional vaultDebug summary (never logs PHI).
 */

const DEVICE_KEY = 'healthcare.web.vaultDeviceId.v1';
const DEBUG_FLAG_KEY = 'healthcare.web.vaultDebug.v1';

export function getOrCreateVaultDeviceId(): string {
  if (typeof window === 'undefined') return 'server-or-native';
  try {
    const existing = window.localStorage?.getItem(DEVICE_KEY);
    if (existing && existing.length >= 8) return existing;
    const id = `dev_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    window.localStorage?.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return `ephemeral_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function isVaultDebugEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage?.getItem(DEBUG_FLAG_KEY) === '1') return true;
    const q = window.location?.search ?? '';
    return /(?:^|[?&])vaultDebug=1(?:&|$)/.test(q);
  } catch {
    return false;
  }
}

export interface VaultSyncDebugSummary {
  host: string | null;
  lastPullAt: string | null;
  lastPullOk: boolean;
  lastAppliedCount: number;
  /** Counts by tag prefix only — never event/patient ids. */
  lastAppliedKinds: Record<string, number>;
  packExportedAt: string | null;
  deviceId: string;
}

let lastSummary: VaultSyncDebugSummary | null = null;

export function recordVaultPullDebug(input: {
  host: string | null;
  ok: boolean;
  applied: string[];
  packExportedAt?: string | null;
  appliedKinds: Record<string, number>;
}): VaultSyncDebugSummary {
  lastSummary = {
    host: input.host,
    lastPullAt: new Date().toISOString(),
    lastPullOk: input.ok,
    lastAppliedCount: input.applied.length,
    lastAppliedKinds: input.appliedKinds,
    packExportedAt: input.packExportedAt ?? null,
    deviceId: getOrCreateVaultDeviceId(),
  };
  if (isVaultDebugEnabled()) {
    // eslint-disable-next-line no-console
    console.info('[vaultDebug]', JSON.stringify(lastSummary));
  }
  return lastSummary;
}

export function getVaultSyncDebugSummary(): VaultSyncDebugSummary | null {
  return lastSummary;
}
