/**
 * Pure helpers for vault-lan-host — unit-testable without starting the server.
 * Keep in sync with scripts/vault-lan-host.js behavior.
 */

function normalizeIp(raw) {
  return String(raw || '')
    .replace(/^::ffff:/i, '')
    .replace(/^\[|\]$/g, '');
}

function isPrivateIp(raw) {
  const v = normalizeIp(raw);
  if (!v || v === '::1' || v === 'localhost') return true;
  if (v === '127.0.0.1') return true;
  if (v.startsWith('10.')) return true;
  if (v.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(v)) return true;
  if (v.startsWith('169.254.')) return true;
  if (/^fc/i.test(v) || /^fd/i.test(v) || /^fe80:/i.test(v)) return true;
  return false;
}

module.exports = { isPrivateIp, normalizeIp };
