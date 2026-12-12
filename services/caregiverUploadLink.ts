/**
 * Caregiver upload links — drop a lab/PDF without installing the app.
 * Token grants UPLOAD_DOC only; no FOI/SBAR/emergency decrypt.
 */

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

function randomToken(): string {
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
    tokenId: randomToken(),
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

export function resolveUploadLink(
  tokenId: string,
  now: Date = new Date(),
): CaregiverUploadGrant | null {
  const grant = grants.get(tokenId);
  if (!grant) return null;
  if (new Date(grant.expiresAtISO).getTime() <= now.getTime()) return null;
  return grant;
}

export function uploadLinkPath(tokenId: string): string {
  return `/upload/${tokenId}`;
}

/**
 * Accept a text/PDF-extracted drop for later caregiver confirmation.
 * Does not auto-CONFIRM MedicalEvents — verification stays with the vault owner.
 */
export function acceptUploadDrop(input: {
  tokenId: string;
  fileName: string;
  rawText: string;
  now?: Date;
}): UploadedDropMeta {
  const now = input.now ?? new Date();
  const grant = resolveUploadLink(input.tokenId, now);
  if (!grant) {
    throw new Error('Upload link invalid or expired');
  }
  const meta: UploadedDropMeta = {
    tokenId: grant.tokenId,
    patientId: grant.patientId,
    fileName: input.fileName.trim() || 'upload.txt',
    rawTextPreview: input.rawText.trim().slice(0, 500),
    receivedAtISO: now.toISOString(),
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
