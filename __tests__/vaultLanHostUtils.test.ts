const {
  isAuthorizedRequest,
  isPrivateIp,
  isValidHostToken,
} = require('../scripts/lib/vaultLanHostUtils');

describe('vaultLanHostUtils', () => {
  it('allows private and loopback clients', () => {
    expect(isPrivateIp('127.0.0.1')).toBe(true);
    expect(isPrivateIp('::1')).toBe(true);
    expect(isPrivateIp('192.168.1.20')).toBe(true);
    expect(isPrivateIp('10.0.0.5')).toBe(true);
    expect(isPrivateIp('172.16.0.2')).toBe(true);
    expect(isPrivateIp('::ffff:192.168.0.9')).toBe(true);
  });

  it('rejects public clients', () => {
    expect(isPrivateIp('8.8.8.8')).toBe(false);
    expect(isPrivateIp('1.1.1.1')).toBe(false);
  });

  describe('host token auth', () => {
    const token = 'a'.repeat(40);

    it('requires a token of at least 32 chars', () => {
      expect(isValidHostToken('')).toBe(false);
      expect(isValidHostToken('short')).toBe(false);
      expect(isValidHostToken(undefined)).toBe(false);
      expect(isValidHostToken(token)).toBe(true);
    });

    it('accepts only the matching bearer token', () => {
      expect(isAuthorizedRequest(`Bearer ${token}`, token)).toBe(true);
      expect(isAuthorizedRequest(`bearer ${token}`, token)).toBe(true);
      expect(isAuthorizedRequest(`Bearer ${token}x`, token)).toBe(false);
      expect(isAuthorizedRequest(token, token)).toBe(false);
      expect(isAuthorizedRequest(undefined, token)).toBe(false);
      expect(isAuthorizedRequest('', token)).toBe(false);
    });

    it('never authorizes when the host token is unset or weak', () => {
      expect(isAuthorizedRequest('Bearer ', '')).toBe(false);
      expect(isAuthorizedRequest('Bearer short', 'short')).toBe(false);
    });
  });
});
