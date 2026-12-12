/**
 * Resolve mini PC vault host URL for dogfood multi-device sharing.
 * Prefer EXPO_PUBLIC_VAULT_HOST_URL; on web, default to same hostname :43128.
 */

export function resolveVaultHostUrl(): string | null {
  const fromEnv =
    typeof process !== 'undefined'
      ? process.env.EXPO_PUBLIC_VAULT_HOST_URL?.trim()
      : undefined;
  if (fromEnv) return fromEnv.replace(/\/$/, '');

  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:43128`;
    }
    // This PC browser — still share via local vault host when running.
    return 'http://127.0.0.1:43128';
  }
  return null;
}

export async function vaultHostHealth(
  baseUrl: string = resolveVaultHostUrl() ?? '',
): Promise<boolean> {
  if (!baseUrl) return false;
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
  if (!baseUrl) return null;
  try {
    const res = await fetch(`${baseUrl}/v1/pack`, { method: 'GET' });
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
  if (!baseUrl) return false;
  try {
    const res = await fetch(`${baseUrl}/v1/pack`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pack),
    });
    return res.ok;
  } catch {
    return false;
  }
}
