/**
 * Resolve mini PC vault host URL for dogfood multi-device sharing.
 * Prefer EXPO_PUBLIC_VAULT_HOST_URL; on web, default to https://<same hostname>:43128
 * (https://127.0.0.1:43128 on the host PC). Plain http is only allowed for loopback hosts —
 * PHI must not cross the LAN unencrypted — and must be set explicitly via the env var.
 *
 * Every /v1 call sends `Authorization: Bearer <token>`. The token is paired per device by
 * opening the app once with `#vaultToken=<VAULT_HOST_TOKEN>` (fragment never leaves the
 * device) and kept in localStorage — never baked into the LAN-served JS bundle.
 */

const VAULT_HOST_PORT = 43128;
const TOKEN_STORAGE_KEY = 'healthcare.web.vaultHostToken.v1';
const TOKEN_HASH_PARAM = 'vaultToken';
const MIN_TOKEN_LENGTH = 32;

function isLoopbackHostname(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  return h === 'localhost' || h === '::1' || /^127\./.test(h);
}

/** https anywhere, or http only on loopback. */
export function isSecureVaultHostUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:') return true;
    return parsed.protocol === 'http:' && isLoopbackHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export function resolveVaultHostUrl(): string | null {
  const fromEnv =
    typeof process !== 'undefined'
      ? process.env.EXPO_PUBLIC_VAULT_HOST_URL?.trim()
      : undefined;
  if (fromEnv) {
    const url = fromEnv.replace(/\/$/, '');
    return isSecureVaultHostUrl(url) ? url : null;
  }

  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    // The LAN-shared host always runs TLS, so the host PC's own browser uses https too.
    const target = isLoopbackHostname(host) ? '127.0.0.1' : host;
    return `https://${target}:${VAULT_HOST_PORT}`;
  }
  return null;
}

function localStorageOrNull(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage
      ? window.localStorage
      : null;
  } catch {
    return null;
  }
}

/** Store a token from `#vaultToken=…` and strip it from the address bar. */
function captureTokenFromLocation(): void {
  if (typeof window === 'undefined' || !window.location?.hash) return;
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const token = params.get(TOKEN_HASH_PARAM)?.trim();
  if (!token) return;
  setVaultHostToken(token);
  params.delete(TOKEN_HASH_PARAM);
  const rest = params.toString();
  const { pathname, search } = window.location;
  try {
    window.history?.replaceState?.(
      window.history.state,
      '',
      `${pathname}${search}${rest ? `#${rest}` : ''}`,
    );
  } catch {
    // ignore
  }
}

export function setVaultHostToken(token: string | null): void {
  const storage = localStorageOrNull();
  if (!storage) return;
  try {
    if (token && token.length >= MIN_TOKEN_LENGTH) {
      storage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      storage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function getVaultHostToken(): string | null {
  captureTokenFromLocation();
  const storage = localStorageOrNull();
  if (!storage) return null;
  try {
    const token = storage.getItem(TOKEN_STORAGE_KEY);
    return token && token.length >= MIN_TOKEN_LENGTH ? token : null;
  } catch {
    return null;
  }
}

function authHeaders(): Record<string, string> | null {
  const token = getVaultHostToken();
  return token ? { Authorization: `Bearer ${token}` } : null;
}

export async function vaultHostHealth(
  baseUrl: string = resolveVaultHostUrl() ?? '',
): Promise<boolean> {
  if (!baseUrl || !isSecureVaultHostUrl(baseUrl)) return false;
  try {
    const res = await fetch(`${baseUrl}/health`, { method: 'GET' });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchVaultPackFromHost(
  baseUrl: string = resolveVaultHostUrl() ?? '',
): Promise<unknown | null> {
  if (!baseUrl || !isSecureVaultHostUrl(baseUrl)) return null;
  const headers = authHeaders();
  if (!headers) return null;
  try {
    const res = await fetch(`${baseUrl}/v1/pack`, { method: 'GET', headers });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function putVaultPackToHost(
  pack: unknown,
  baseUrl: string = resolveVaultHostUrl() ?? '',
): Promise<boolean> {
  if (!baseUrl || !isSecureVaultHostUrl(baseUrl)) return false;
  const headers = authHeaders();
  if (!headers) return false;
  try {
    const res = await fetch(`${baseUrl}/v1/pack`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(pack),
    });
    return res.ok;
  } catch {
    return false;
  }
}
