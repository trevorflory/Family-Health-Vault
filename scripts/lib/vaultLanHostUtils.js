/**
 * Pure helpers for vault-lan-host — unit-testable without starting the server.
 * Keep in sync with scripts/vault-lan-host.js behavior.
 */

const crypto = require('crypto');

const MIN_TOKEN_LENGTH = 32;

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

function isValidHostToken(token) {
  return typeof token === 'string' && token.length >= MIN_TOKEN_LENGTH;
}

/** Constant-time check of `Authorization: Bearer <token>` against the host token. */
function isAuthorizedRequest(authorizationHeader, token) {
  if (!isValidHostToken(token)) return false;
  const match = /^Bearer\s+(.+)$/i.exec(String(authorizationHeader || '').trim());
  if (!match) return false;
  const given = crypto.createHash('sha256').update(match[1], 'utf8').digest();
  const expected = crypto.createHash('sha256').update(token, 'utf8').digest();
  return crypto.timingSafeEqual(given, expected);
}

module.exports = {
  MIN_TOKEN_LENGTH,
  isAuthorizedRequest,
  isPrivateIp,
  isValidHostToken,
  normalizeIp,
};
