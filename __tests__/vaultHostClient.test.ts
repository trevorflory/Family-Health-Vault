import {
  fetchVaultPackFromHost,
  getVaultHostToken,
  isSecureVaultHostUrl,
  putVaultPackToHost,
  resolveVaultHostUrl,
} from '../services/vaultHostClient';

const TOKEN = 't'.repeat(40);

function installWindow(hostname: string, hash = '') {
  const store = new Map<string, string>();
  const replaceState = jest.fn();
  (globalThis as any).window = {
    location: { hostname, hash, pathname: '/', search: '' },
    history: { state: null, replaceState },
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
  };
  return { store, replaceState };
}

describe('vaultHostClient', () => {
  const originalFetch = globalThis.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_VAULT_HOST_URL;
    fetchMock = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ version: 1 }) });
    globalThis.fetch = fetchMock as any;
  });

  afterEach(() => {
    delete (globalThis as any).window;
    globalThis.fetch = originalFetch;
  });

  it('only treats https or loopback http as secure', () => {
    expect(isSecureVaultHostUrl('https://192.168.1.5:43128')).toBe(true);
    expect(isSecureVaultHostUrl('http://127.0.0.1:43128')).toBe(true);
    expect(isSecureVaultHostUrl('http://localhost:43128')).toBe(true);
    expect(isSecureVaultHostUrl('http://192.168.1.5:43128')).toBe(false);
    expect(isSecureVaultHostUrl('not a url')).toBe(false);
  });

  it('defaults web clients to https, including on the host PC', () => {
    installWindow('192.168.1.5');
    expect(resolveVaultHostUrl()).toBe('https://192.168.1.5:43128');
    installWindow('localhost');
    expect(resolveVaultHostUrl()).toBe('https://127.0.0.1:43128');
  });

  it('allows explicit loopback http from env', () => {
    process.env.EXPO_PUBLIC_VAULT_HOST_URL = 'http://127.0.0.1:43128';
    expect(resolveVaultHostUrl()).toBe('http://127.0.0.1:43128');
  });

  it('refuses a plain-http LAN host from env', () => {
    process.env.EXPO_PUBLIC_VAULT_HOST_URL = 'http://192.168.1.5:43128';
    expect(resolveVaultHostUrl()).toBeNull();
    process.env.EXPO_PUBLIC_VAULT_HOST_URL = 'https://vault.lan:43128/';
    expect(resolveVaultHostUrl()).toBe('https://vault.lan:43128');
  });

  it('pairs a token from the URL fragment and strips it', () => {
    const { replaceState } = installWindow('192.168.1.5', `#vaultToken=${TOKEN}&x=1`);
    expect(getVaultHostToken()).toBe(TOKEN);
    expect(replaceState).toHaveBeenCalledWith(null, '', '/#x=1');
  });

  it('skips sync without a token or over insecure http', async () => {
    installWindow('192.168.1.5');
    expect(await fetchVaultPackFromHost('https://192.168.1.5:43128')).toBeNull();
    expect(await putVaultPackToHost({ version: 1 }, 'https://192.168.1.5:43128')).toBe(false);
    installWindow('192.168.1.5', `#vaultToken=${TOKEN}`);
    expect(await fetchVaultPackFromHost('http://192.168.1.5:43128')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the bearer token on pack requests', async () => {
    installWindow('192.168.1.5', `#vaultToken=${TOKEN}`);
    await fetchVaultPackFromHost('https://192.168.1.5:43128');
    await putVaultPackToHost({ version: 1 }, 'https://192.168.1.5:43128');
    expect(fetchMock).toHaveBeenNthCalledWith(1, 'https://192.168.1.5:43128/v1/pack', {
      method: 'GET',
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
    expect(fetchMock.mock.calls[1][1].headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${TOKEN}`,
    });
  });
});
