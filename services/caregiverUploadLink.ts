/**
 * Caregiver upload links — drop a lab/PDF without installing the app.
 * Token grants UPLOAD_DOC only; no FOI/SBAR/emergency decrypt.
 *
 * Tokens are self-contained (`upl2.<payload>.<checksum>`) so a forwarded
 * link resolves on any device or browser — no shared server required.
 * The checksum is integrity-only; the link itself is the bearer credential
 * and is scoped to upload-only, short-lived grants.
 */

import { saveMedicalEvent } from '../db/medicalEvents';

export type UploadLinkScope = 'UPLOAD_DOC';

export interface CaregiverUploadGrant {
  tokenId: string;
  patientId: string;
  issuedByCaregiverId: string;
  scope: UploadLinkScope;
  expiresAtISO: string;
  label?: string;
  createdAtISO: string;
}

export interface UploadedDropMeta {
  tokenId: string;
  patientId: string;
  fileName: string;
  rawTextPreview: string;
  receivedAtISO: string;
}

interface UploadTokenPayload {
  /** Random grant id */
  t: string;
  /** patientId */
  p: string;
  /** issuing caregiver id */
  c: string;
  /** expiry ISO */
  e: string;
  /** created ISO */
  i: string;
  /** optional label */
  l?: string;
}

const grants = new Map<string, CaregiverUploadGrant>();
const drops: UploadedDropMeta[] = [];

const B64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bytesToBase64Url(binary: string): string {
  let out = '';
  for (let i = 0; i < binary.length; i += 3) {
    const a = binary.charCodeAt(i);
    const b = i + 1 < binary.length ? binary.charCodeAt(i + 1) : 0;
    const c = i + 2 < binary.length ? binary.charCodeAt(i + 2) : 0;
    const triple = (a << 16) | (b << 8) | c;
    out += B64URL_ALPHABET[(triple >> 18) & 63];
    out += B64URL_ALPHABET[(triple >> 12) & 63];
    out += i + 1 < binary.length ? B64URL_ALPHABET[(triple >> 6) & 63] : '';
    out += i + 2 < binary.length ? B64URL_ALPHABET[triple & 63] : '';
  }
  return out;
}

function base64UrlToBytes(value: string): string {
  const clean = value.replace(/=+$/, '');
  let binary = '';
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64URL_ALPHABET.indexOf(clean[i]!);
    const b = B64URL_ALPHABET.indexOf(clean[i + 1]!);
    const c =
      i + 2 < clean.length ? B64URL_ALPHABET.indexOf(clean[i + 2]!) : 0;
    const d =
      i + 3 < clean.length ? B64URL_ALPHABET.indexOf(clean[i + 3]!) : 0;
    if (a < 0 || b < 0 || c < 0 || d < 0) return '';
    const triple = (a << 18) | (b << 12) | (c << 6) | d;
    binary += String.fromCharCode((triple >> 16) & 255);
    if (i + 2 < clean.length) binary += String.fromCharCode((triple >> 8) & 255);
    if (i + 3 < clean.length) binary += String.fromCharCode(triple & 255);
  }
  return binary;
}

function utf8ToBinary(text: string): string {
  // unescape/encodeURIComponent is the RN-safe UTF-8 round trip.
  return unescape(encodeURIComponent(text));
}

function binaryToUtf8(binary: string): string {
  return decodeURIComponent(escape(binary));
}

/** FNV-1a 32-bit — integrity checksum for the token payload. */
function checksum(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function encodeUploadToken(payload: UploadTokenPayload): string {
  const b64 = bytesToBase64Url(utf8ToBinary(JSON.stringify(payload)));
  return `upl2.${b64}.${checksum(b64)}`;
}

function decodeUploadToken(
  tokenId: string,
): UploadTokenPayload | null {
  if (!tokenId.startsWith('upl2.')) return null;
  const rest = tokenId.slice(5);
  const dot = rest.lastIndexOf('.');
  if (dot <= 0) return null;
  const b64 = rest.slice(0, dot);
  const sum = rest.slice(dot + 1);
  if (checksum(b64) !== sum) return null;
  try {
    const binary = base64UrlToBytes(b64);
    if (!binary) return null;
    const parsed = JSON.parse(binaryToUtf8(binary)) as UploadTokenPayload;
    if (
      typeof parsed.t !== 'string' ||
      typeof parsed.p !== 'string' ||
      typeof parsed.c !== 'string' ||
      typeof parsed.e !== 'string' ||
      typeof parsed.i !== 'string'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function grantFromPayload(payload: UploadTokenPayload): CaregiverUploadGrant {
  return {
    tokenId: encodeUploadToken(payload),
    patientId: payload.p,
    issuedByCaregiverId: payload.c,
    scope: 'UPLOAD_DOC',
    expiresAtISO: payload.e,
    createdAtISO: payload.i,
    ...(payload.l ? { label: payload.l } : {}),
  };
}

function randomTokenId(): string {
  return `upl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function issueCaregiverUploadLink(input: {
  patientId: string;
  issuedByCaregiverId: string;
  expiresInHours?: number;
  label?: string;
}): CaregiverUploadGrant {
  const hours = input.expiresInHours ?? 72;
  const createdAtISO = new Date().toISOString();
  const expiresAtISO = new Date(
    Date.now() + hours * 60 * 60 * 1000,
  ).toISOString();
  const payload: UploadTokenPayload = {
    t: randomTokenId(),
    p: input.patientId,
    c: input.issuedByCaregiverId,
    e: expiresAtISO,
    i: createdAtISO,
    ...(input.label ? { l: input.label } : {}),
  };
  const tokenId = encodeUploadToken(payload);
  const grant: CaregiverUploadGrant = {
    tokenId,
    patientId: input.patientId,
    issuedByCaregiverId: input.issuedByCaregiverId,
    scope: 'UPLOAD_DOC',
    expiresAtISO,
    createdAtISO,
    ...(input.label ? { label: input.label } : {}),
  };
  grants.set(tokenId, grant);
  return grant;
}

export function resolveUploadLink(
  tokenId: string,
  now: Date = new Date(),
): CaregiverUploadGrant | null {
  const payload = decodeUploadToken(tokenId);
  const grant = payload
    ? grantFromPayload(payload)
    : (grants.get(tokenId) ?? null);
  if (!grant) return null;
  if (new Date(grant.expiresAtISO).getTime() <= now.getTime()) return null;
  return grant;
}

export function uploadLinkPath(tokenId: string): string {
  return `/upload/${tokenId}`;
}

/**
 * Accept a text/PDF-extracted drop: persists it as a PENDING_REVIEW
 * MedicalEvent so it reaches the caregiver's History review workflow.
 * Does not auto-CONFIRM — verification stays with the vault owner.
 */
export async function acceptUploadDrop(input: {
  tokenId: string;
  fileName: string;
  rawText: string;
  now?: Date;
}): Promise<UploadedDropMeta> {
  const now = input.now ?? new Date();
  const grant = resolveUploadLink(input.tokenId, now);
  if (!grant) {
    throw new Error('Upload link invalid or expired');
  }
  const fileName = input.fileName.trim() || 'upload.txt';
  const rawText = input.rawText.trim();
  const receivedAtISO = now.toISOString();

  await saveMedicalEvent({
    patientId: grant.patientId,
    kind: 'UNSTRUCTURED_DOC',
    sourceUri: `upload-link:${grant.tokenId.slice(0, 24)}`,
    rawText,
    parsed: {
      documentHint: 'unknown',
      labs: [],
      prescriptions: [],
      parserNotes: [
        `Caregiver upload link drop (${fileName}) — review before confirming.`,
      ],
    },
    status: 'PENDING_REVIEW',
    sourceType: 'MANUAL',
  });

  const meta: UploadedDropMeta = {
    tokenId: grant.tokenId,
    patientId: grant.patientId,
    fileName,
    rawTextPreview: rawText.slice(0, 500),
    receivedAtISO,
  };
  drops.push(meta);
  return meta;
}

export function listUploadDropsForPatient(patientId: string): UploadedDropMeta[] {
  return drops.filter((d) => d.patientId === patientId);
}

export function __resetUploadLinksForTests(): void {
  grants.clear();
  drops.length = 0;
}
