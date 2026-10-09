const { isPrivateIp } = require('../scripts/lib/vaultLanHostUtils');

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
});
