import { MONTREAL_REGION } from '@family-health-vault/shared';
import {
  buildCiphertextEnvelope,
  createVaultSyncDriver,
} from '../services/sync/vaultSyncDriver';

describe('vaultSyncDriver', () => {
  it('accepts opaque ciphertext in Montreal and round-trips by keyId', async () => {
    const driver = createVaultSyncDriver(MONTREAL_REGION);
    const envelope = buildCiphertextEnvelope({
      ciphertextBase64: 'YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXoxMjM0NTY=',
      keyId: 'device-key-1',
      createdAtISO: '2026-11-11T12:00:00.000Z',
    });
    const push = await driver.pushEncrypted(envelope);
    expect(push.accepted).toBe(true);
    const pulled = await driver.pullEncrypted('device-key-1');
    expect(pulled).toHaveLength(1);
    expect(pulled[0]?.ciphertextBase64).toBe(envelope.ciphertextBase64);
  });

  it('refuses plaintext-looking JSON payloads', async () => {
    const driver = createVaultSyncDriver();
    const push = await driver.pushEncrypted({
      ciphertextBase64: JSON.stringify({ patient: 'Dad', phn: '123' }),
      region: MONTREAL_REGION,
      payloadKind: 'E2EE_JSON',
      keyId: 'k1',
      createdAtISO: '2026-11-11T12:00:00.000Z',
    });
    expect(push.accepted).toBe(false);
    expect(push.reason).toMatch(/opaque ciphertext/i);
  });

  it('refuses non-Montreal regions at construction', () => {
    expect(() => createVaultSyncDriver('ca-central-1')).toThrow(/Montreal/i);
  });
});
