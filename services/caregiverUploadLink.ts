/**
 * Caregiver upload links — drop a lab/PDF without installing the app.
 * Token grants UPLOAD_DOC only; no FOI/SBAR/emergency decrypt.
 *
 * Tokens are opaque (`upl3.<grantId>.<checksum>`) — the URL carries no
 * patient identity. Grants are registered locally when issued and
 * propagated to paired devices inside the vault pack, so a forwarded
 * link resolves on any synced browser while forged tokens cannot name
 * a patient. Grants are upload-only, short-lived bearer credentials.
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

const grants = new Map<string, CaregiverUploadGrant>();
const drops: UploadedDropMeta[] = [];

/** FNV-1a 32-bit — integrity checksum so tampered grant ids fail fast. */
function checksum(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const GRANT_ID_RE = /^upl_[a-z0-9]+_[a-z0-9]+$/;

function encodeUploadToken(grantId: string): string {
  return `upl3.${grantId}.${checksum(grantId)}`;
}

/** Returns the grant id when the token is well-formed, else null. */
function decodeUploadToken(tokenId: string): string | null {
  if (!tokenId.startsWith('upl3.')) return null;
  const rest = tokenId.slice(5);
  const dot = rest.lastIndexOf('.');
  if (dot <= 0) return null;
  const grantId = rest.slice(0, dot);
  const sum = rest.slice(dot + 1);
  if (!GRANT_ID_RE.test(grantId) || checksum(grantId) !== sum) return null;
  return grantId;
}

function isUploadGrant(value: unknown): value is CaregiverUploadGrant {
  if (!value || typeof value !== 'object') return false;
  const g = value as Partial<CaregiverUploadGrant>;
  return (
    typeof g.tokenId === 'string' &&
    g.tokenId.startsWith('upl3.') &&
    typeof g.patientId === 'string' &&
    g.patientId.length > 0 &&
    typeof g.issuedByCaregiverId === 'string' &&
    g.scope === 'UPLOAD_DOC' &&
    typeof g.expiresAtISO === 'string' &&
    typeof g.createdAtISO === 'string'
  );
}

function randomGrantId(): string {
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
  const grant: CaregiverUploadGrant = {
    tokenId: encodeUploadToken(randomGrantId()),
    patientId: input.patientId,
    issuedByCaregiverId: input.issuedByCaregiverId,
    scope: 'UPLOAD_DOC',
    expiresAtISO,
    createdAtISO,
    ...(input.label ? { label: input.label } : {}),
  };
  grants.set(grant.tokenId, grant);
  return grant;
}

/**
 * Register a grant received via vault-pack sync. Only well-formed,
 * unexpired grants are kept — the pack is the issuer-authenticated
 * channel, so possession of a synced grant id is what authorizes it.
 */
export function registerUploadGrant(grant: CaregiverUploadGrant): boolean {
  if (!isUploadGrant(grant)) return false;
  if (decodeUploadToken(grant.tokenId) === null) return false;
  if (new Date(grant.expiresAtISO).getTime() <= Date.now()) return false;
  grants.set(grant.tokenId, grant);
  return true;
}

/** Live (unexpired) grants — exported inside the vault pack. */
export function listUploadGrants(now: Date = new Date()): CaregiverUploadGrant[] {
  const out: CaregiverUploadGrant[] = [];
  for (const grant of grants.values()) {
    if (new Date(grant.expiresAtISO).getTime() > now.getTime()) {
      out.push(grant);
    }
  }
  return out;
}

export function resolveUploadLink(
  tokenId: string,
  now: Date = new Date(),
): CaregiverUploadGrant | null {
  if (decodeUploadToken(tokenId) === null) return null;
  const grant = grants.get(tokenId) ?? null;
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
