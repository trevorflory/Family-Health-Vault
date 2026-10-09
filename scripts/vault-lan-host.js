#!/usr/bin/env node
/**
 * Home-LAN vault file host for mini PC dogfood.
 * Binds to 0.0.0.0:43128 by default — do NOT expose to the public internet.
 *
 *   node scripts/vault-lan-host.js
 *   GET  /health
 *   GET  /v1/pack
 *   PUT  /v1/pack   (JSON body = VaultPackV1)
 *
 * Optional: VAULT_PACK_KEY (>=32 chars) → AES-256-GCM at rest on disk.
 * Optional: VAULT_HOST_ALLOW_PUBLIC=1 → skip private-IP client check (not recommended).
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { isPrivateIp } = require('./lib/vaultLanHostUtils');

const PORT = Number(process.env.VAULT_HOST_PORT || 43128);
const DATA_DIR = path.join(__dirname, '..', 'dogfood');
const PACK_PATH = path.join(DATA_DIR, 'vault-pack.json');
const PACK_REL = 'dogfood/vault-pack.json';
const MAX_BODY = 8 * 1024 * 1024; // 8 MiB
const PACK_KEY = (process.env.VAULT_PACK_KEY || '').trim();
const ALLOW_PUBLIC = process.env.VAULT_HOST_ALLOW_PUBLIC === '1';

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function deriveKey(keyStr) {
  return crypto.createHash('sha256').update(keyStr, 'utf8').digest();
}

function encryptJson(obj) {
  const key = deriveKey(PACK_KEY);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plain = Buffer.from(JSON.stringify(obj), 'utf8');
  const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    enc: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: enc.toString('base64'),
  };
}

function decryptEnvelope(envelope) {
  const key = deriveKey(PACK_KEY);
  const iv = Buffer.from(envelope.iv, 'base64');
  const tag = Buffer.from(envelope.tag, 'base64');
  const data = Buffer.from(envelope.data, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(data), decipher.final()]);
  return JSON.parse(plain.toString('utf8'));
}

function readPack() {
  ensureDir();
  if (!fs.existsSync(PACK_PATH)) {
    return {
      version: 1,
      exportedAt: null,
      notice: 'Empty pack — PUT /v1/pack from the app export',
    };
  }
  const raw = JSON.parse(fs.readFileSync(PACK_PATH, 'utf8'));
  if (raw && raw.enc === 1 && raw.alg === 'aes-256-gcm') {
    if (!PACK_KEY) {
      return {
        version: 1,
        exportedAt: null,
        notice: 'Pack is encrypted — set VAULT_PACK_KEY on the host',
      };
    }
    return decryptEnvelope(raw);
  }
  return raw;
}

function writePack(obj) {
  ensureDir();
  const out = PACK_KEY ? encryptJson(obj) : obj;
  fs.writeFileSync(PACK_PATH, JSON.stringify(out, null, 2), 'utf8');
}

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const remote = req.socket.remoteAddress || '';
  if (!ALLOW_PUBLIC && !isPrivateIp(remote)) {
    console.warn('[vault-lan] rejected non-private client');
    sendJson(res, 403, { ok: false, error: 'private LAN clients only' });
    return;
  }

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = req.url || '/';
  if (req.method === 'GET' && (url === '/health' || url === '/status')) {
    sendJson(res, 200, {
      ok: true,
      packRel: PACK_REL,
      encryptedAtRest: Boolean(PACK_KEY),
      privateClientsOnly: !ALLOW_PUBLIC,
    });
    return;
  }
  if (req.method === 'GET' && url.startsWith('/v1/pack')) {
    try {
      sendJson(res, 200, readPack());
    } catch (err) {
      console.warn('[vault-lan] read failed');
      sendJson(res, 500, {
        ok: false,
        error: err instanceof Error ? err.message : 'read failed',
      });
    }
    return;
  }
  if (req.method === 'PUT' && url.startsWith('/v1/pack')) {
    const chunks = [];
    let total = 0;
    try {
      for await (const c of req) {
        total += c.length;
        if (total > MAX_BODY) {
          sendJson(res, 413, { ok: false, error: 'body too large' });
          return;
        }
        chunks.push(c);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!body || typeof body !== 'object' || body.version !== 1) {
        sendJson(res, 400, { ok: false, error: 'expected VaultPackV1' });
        return;
      }
      writePack(body);
      // Never log pack contents (may contain PHI).
      console.log('[vault-lan] pack updated');
      sendJson(res, 200, { ok: true });
    } catch (err) {
      console.warn('[vault-lan] put failed');
      sendJson(res, 400, {
        ok: false,
        error: err instanceof Error ? err.message : 'bad json',
      });
    }
    return;
  }

  sendJson(res, 404, { error: 'not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[vault-lan] http://0.0.0.0:${PORT}/health`);
  console.log(`[vault-lan] Pack file: ${PACK_REL}`);
  console.log(
    `[vault-lan] encryptedAtRest=${Boolean(PACK_KEY)} privateClientsOnly=${!ALLOW_PUBLIC}`,
  );
  console.log('[vault-lan] Keep this on home Wi-Fi only — no public expose.');
});
