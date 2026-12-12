/**
 * Montreal E2EE vault sync driver — stores opaque ciphertext envelopes only.
 * Decryption keys never leave the device; recovery is a user-held keyId reference.
 */

import { assertMontrealResidency, MONTREAL_REGION } from '@family-health-vault/shared';
import {
  type CanadianSyncRegion,
  type VaultSyncContract,
  type VaultSyncEnvelope,
} from './vaultSyncContract';

export interface VaultSyncDriverOptions {
  /** Injected store for tests; defaults to process-local memory. */
  store?: Map<string, VaultSyncEnvelope[]>;
}

function assertCiphertextEnvelope(envelope: VaultSyncEnvelope): void {
  assertMontrealResidency(envelope.region);
  if (envelope.payloadKind !== 'E2EE_JSON') {
    throw new Error(`Unsupported vault sync payload kind: ${envelope.payloadKind}`);
  }
  if (!envelope.ciphertextBase64?.trim()) {
    throw new Error('Vault sync refuses empty ciphertext — plaintext PHI is never accepted');
  }
  if (!envelope.keyId?.trim()) {
    throw new Error('Vault sync requires a device-held keyId (not key material)');
  }
  // Refuse accidental plaintext smuggling in metadata-shaped fields.
  const lower = envelope.ciphertextBase64.toLowerCase();
  if (
    lower.includes('patient') ||
    lower.includes('phn') ||
    lower.includes('"meds"') ||
    envelope.ciphertextBase64.trim().startsWith('{')
  ) {
    throw new Error(
      'Vault sync envelope must be opaque ciphertext, not JSON/plaintext PHI',
    );
  }
}

/**
 * In-process Montreal blob driver for multi-device dogfood and unit tests.
 * Production would swap the Map for GCS/Cloud Storage in northamerica-northeast1.
 */
export function createVaultSyncDriver(
  region: CanadianSyncRegion = MONTREAL_REGION,
  options: VaultSyncDriverOptions = {},
): VaultSyncContract & {
  pushEncrypted(
    envelope: VaultSyncEnvelope,
  ): Promise<{ accepted: true; envelopeId: string } | { accepted: false; reason: string }>;
} {
  assertMontrealResidency(region);
  const store = options.store ?? new Map<string, VaultSyncEnvelope[]>();

  return {
    region,
    async pushEncrypted(envelope: VaultSyncEnvelope) {
      try {
        if (envelope.region !== region) {
          return {
            accepted: false as const,
            reason: `Envelope region ${envelope.region} does not match driver ${region}`,
          };
        }
        assertCiphertextEnvelope(envelope);
        const list = store.get(envelope.keyId) ?? [];
        list.push({ ...envelope });
        store.set(envelope.keyId, list);
        return {
          accepted: true as const,
          envelopeId: `${envelope.keyId}:${envelope.createdAtISO}`,
        };
      } catch (err) {
        return {
          accepted: false as const,
          reason: err instanceof Error ? err.message : 'push refused',
        };
      }
    },
    async pullEncrypted(keyId: string) {
      if (!keyId?.trim()) return [];
      return [...(store.get(keyId) ?? [])];
    },
  };
}

/** Build a ciphertext-only envelope for the driver (caller encrypts first). */
export function buildCiphertextEnvelope(input: {
  ciphertextBase64: string;
  keyId: string;
  createdAtISO?: string;
  region?: CanadianSyncRegion;
}): VaultSyncEnvelope {
  const region = input.region ?? MONTREAL_REGION;
  assertMontrealResidency(region);
  const envelope: VaultSyncEnvelope = {
    ciphertextBase64: input.ciphertextBase64,
    region,
    payloadKind: 'E2EE_JSON',
    keyId: input.keyId,
    createdAtISO: input.createdAtISO ?? new Date().toISOString(),
  };
  assertCiphertextEnvelope(envelope);
  return envelope;
}
