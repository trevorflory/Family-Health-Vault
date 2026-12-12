/**
 * Sticky person scope for the household sandwich shell.
 * 'ALL' = ranked parents + kids + self; otherwise a patient id filter.
 */

import {
  DEMO_CAREGIVER_ID,
  DEMO_SELF_ID,
  getHousehold,
} from '../data/caregiverHousehold';
import type { DigestDependantRef } from '../types/digest';

export type HouseholdScopeId = 'ALL' | string;

export interface HouseholdScopePerson {
  id: HouseholdScopeId;
  label: string;
  role?: DigestDependantRef['role'];
  patientId?: string;
}

const listeners = new Set<() => void>();

let selectedScopeId: HouseholdScopeId = 'ALL';

function notify(): void {
  for (const fn of listeners) fn();
}

export function getHouseholdScopeId(): HouseholdScopeId {
  return selectedScopeId;
}

export function setHouseholdScopeId(next: HouseholdScopeId): void {
  if (selectedScopeId === next) return;
  selectedScopeId = next;
  notify();
}

/** When opening a deep link for a person, pin scope to that patient. */
export function pinHouseholdScopeToPatient(patientId: string): void {
  setHouseholdScopeId(patientId);
}

export function subscribeHouseholdScope(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function listHouseholdScopePeople(
  caregiverId: string = DEMO_CAREGIVER_ID,
  now: Date = new Date(),
): HouseholdScopePerson[] {
  const household = getHousehold(caregiverId, now);
  const people: HouseholdScopePerson[] = [
    { id: 'ALL', label: 'All' },
  ];
  for (const row of household?.dependants ?? []) {
    const d = row.dependant;
    const label =
      d.role === 'self' || d.patientId === DEMO_SELF_ID
        ? 'Me'
        : d.nickname || d.displayName.split(' ')[0] || 'Person';
    people.push({
      id: d.patientId,
      label,
      role: d.role,
      patientId: d.patientId,
    });
  }
  return people;
}

export function resolveScopePatientIds(
  scopeId: HouseholdScopeId = selectedScopeId,
  caregiverId: string = DEMO_CAREGIVER_ID,
  now: Date = new Date(),
): string[] {
  const people = listHouseholdScopePeople(caregiverId, now).filter(
    (p) => p.id !== 'ALL',
  );
  if (scopeId === 'ALL') return people.map((p) => p.patientId!).filter(Boolean);
  return people.some((p) => p.id === scopeId) ? [scopeId] : [];
}

export function scopeLabel(
  scopeId: HouseholdScopeId = selectedScopeId,
  caregiverId: string = DEMO_CAREGIVER_ID,
): string {
  const hit = listHouseholdScopePeople(caregiverId).find((p) => p.id === scopeId);
  return hit?.label ?? 'Household';
}
