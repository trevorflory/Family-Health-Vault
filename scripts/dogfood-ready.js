#!/usr/bin/env node
/**
 * Dogfood readiness check — no PHI, no pack body.
 *
 *   npm run dogfood:ready
 *
 * Checks Metro UI (:43127) and vault host (:43128/health), prints LAN hint.
 */

const http = require('http');
const https = require('https');
const os = require('os');

const UI_PORT = Number(process.env.EXPO_WEB_PORT || 43127);
const VAULT_PORT = Number(process.env.VAULT_HOST_PORT || 43128);
const VAULT_TLS = Boolean(process.env.VAULT_HOST_TLS_CERT && process.env.VAULT_HOST_TLS_KEY);
const VAULT_SCHEME = VAULT_TLS ? 'https' : 'http';

function lanIpv4s() {
  const out = [];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const addr of ifaces[name] || []) {
      if (addr.family === 'IPv4' && !addr.internal) out.push(addr.address);
    }
  }
  return out;
}

function probe(url) {
  return new Promise((resolve) => {
    const client = url.startsWith('https:') ? https : http;
    // Self-signed LAN certs are expected; /health carries no PHI.
    const req = client.get(url, { timeout: 2500, rejectUnauthorized: false }, (res) => {
      res.resume();
      resolve({ ok: res.statusCode >= 200 && res.statusCode < 400, status: res.statusCode });
    });
    req.on('error', () => resolve({ ok: false, status: 0 }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, status: 0 });
    });
  });
}

async function main() {
  const ips = lanIpv4s();
  const uiLocal = `http://127.0.0.1:${UI_PORT}`;
  const vaultLocal = `${VAULT_SCHEME}://127.0.0.1:${VAULT_PORT}/health`;

  console.log('[dogfood-ready] Checking local services (no PHI)…');
  const ui = await probe(uiLocal);
  const vault = await probe(vaultLocal);

  console.log(`  UI   ${uiLocal} → ${ui.ok ? `OK (${ui.status})` : 'DOWN — run npm run web:lan'}`);
  console.log(
    `  Vault ${vaultLocal} → ${vault.ok ? `OK (${vault.status})` : 'DOWN — run npm run vault:lan'}`,
  );

  if (ips.length) {
    console.log('[dogfood-ready] LAN URLs (same Wi‑Fi):');
    for (const ip of ips) {
      console.log(`  UI     http://${ip}:${UI_PORT}`);
      console.log(`  UI dbg http://${ip}:${UI_PORT}/?vaultDebug=1`);
      if (VAULT_TLS) console.log(`  Vault  https://${ip}:${VAULT_PORT}/health`);
    }
  } else {
    console.log('[dogfood-ready] No non-internal IPv4 found — check Wi‑Fi.');
  }

  console.log('[dogfood-ready] Checklist: docs/DOGFOOD_MYSASK.md');
  console.log('[dogfood-ready] Competitive QA: docs/PAID_QA_MATRIX.md §E');
  console.log(
    '[dogfood-ready] Optional visit-goals pack export: EXPO_PUBLIC_VAULT_PACK_VISIT_GOALS=1',
  );
  if (ui.ok) {
    console.log('[dogfood-ready] Competitive quick links (local):');
    console.log(`  Sandbox   ${uiLocal}/sandbox`);
    console.log(`  Upgrade   ${uiLocal}/family-feed/upgrade`);
    console.log(`  Tree      ${uiLocal}/patient/pt-7801/familyTree`);
    console.log(`  Insights  ${uiLocal}/patient/pt-7801/insights`);
    console.log(`  Digest    ${uiLocal}/digest/daily`);
  }

  if (!ui.ok || !vault.ok) {
    process.exitCode = 1;
  }
}

main();
