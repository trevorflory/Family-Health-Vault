/**
 * Thin hereditary family-tree layer for visit-prep checklists.
 * Educational context only — not genomics or clinical risk scoring.
 */

export type FamilyRelation =
  | 'SELF'
  | 'PARENT'
  | 'SIBLING'
  | 'CHILD'
  | 'GRANDPARENT'
  | 'AUNT_UNCLE'
  | 'OTHER';

export interface FamilyTreeCondition {
  id: string;
  label: string;
  /** Fuzzy onset when known, e.g. "childhood" or "~2015". */
  onsetNote?: string;
  medicationOutcomeNote?: string;
}

export interface FamilyTreeMember {
  id: string;
  displayName: string;
  relation: FamilyRelation;
  /** Optional link to a vault patient profile. */
  patientId?: string;
  conditions: FamilyTreeCondition[];
}

export interface FamilyTree {
  rootPatientId: string;
  members: FamilyTreeMember[];
  updatedAtISO: string;
}

export interface VisitPrepTreeCue {
  id: string;
  text: string;
  memberIds: string[];
}
