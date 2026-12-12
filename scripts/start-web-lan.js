#!/usr/bin/env node
/**
 * Start Expo web on :43127 advertising the Windows Wi‑Fi IP so laptop/phone
 * on the same LAN can connect (including when Metro runs inside WSL2).
 *
 * Usage: node scripts/start-web-lan.js [--clear]
 */
const { spawn, execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 43127;
const root = path.resolve(__dirname, '..');
const clear = process.argv.includes('--clear');

function isWsl() {
  if (process.platform !== 'linux') return false;
  try {
    return /microsoft|wsl/i.test(fs.readFileSync('/proc/version', 'utf8'));
  } catch {
    return false;
  }
}

function windowsWifiIp() {
  try {
    const out = execSync(
      "powershell.exe -NoProfile -Command \"(Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Wi-Fi' -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty IPAddress)\"",
      { encoding: 'utf8', timeout: 15000 },
    ).trim();
    if (/^\d+\.\d+\.\d+\.\d+$/.test(out)) return out;
  } catch {
    /* ignore */
  }
  return null;
}

function firstUsefulIpv4() {
  const nets = os.networkInterfaces();
  const all = [];
  for (const entries of Object.values(nets)) {
    for (const n of entries || []) {
      if (n.family !== 'IPv4' && n.family !== 4) continue;
      if (n.internal) continue;
      all.push(n.address);
    }
  }
  return (
    all.find((a) => !a.startsWith('172.2') && !a.startsWith('172.3')) ||
    all[0] ||
    null
  );
}

function wslEth0() {
  const eth = os.networkInterfaces().eth0 || [];
  const row = eth.find((n) => n.family === 'IPv4' || n.family === 4);
  return row?.address ?? null;
}

const wifi = windowsWifiIp() || firstUsefulIpv4() || '127.0.0.1';
process.env.REACT_NATIVE_PACKAGER_HOSTNAME = wifi;

if (isWsl()) {
  const wslIp = wslEth0();
  process.stderr.write(
    `[web:lan] WSL · advertise Wi‑Fi ${wifi} · Metro on WSL ${wslIp || '?'}\n`,
  );
  process.stderr.write(
    '[web:lan] One-time (Admin PowerShell on Windows) if laptop/phone cannot connect:\n' +
      '  powershell -ExecutionPolicy Bypass -File scripts\\wsl-portproxy-43127.ps1\n' +
      '  powershell -ExecutionPolicy Bypass -File scripts\\open-lan-firewall.ps1\n',
  );
} else {
  process.stderr.write(`[web:lan] Advertising ${wifi}\n`);
}

process.stderr.write(
  `[web:lan] This PC:      http://127.0.0.1:${PORT}/qa-links\n` +
    `[web:lan] Laptop/phone: http://${wifi}:${PORT}/qa-links\n` +
    `[web:lan] Expo Go:      exp://${wifi}:${PORT}\n`,
);

const args = [
  path.join(root, 'node_modules', 'expo', 'bin', 'cli'),
  'start',
  '--web',
  '--port',
  String(PORT),
  '--lan',
];
if (clear) args.push('--clear');

const nodeBin = process.execPath;
const child = spawn(nodeBin, args, {
  cwd: root,
  stdio: 'inherit',
  env: process.env,
});

child.on('exit', (code) => process.exit(code ?? 0));
