/**
 * Hereditary family-tree helpers for appointment prep / SBAR Recommendation.
 * SaMD-safe: surfaces talking points only — never diagnoses or screening orders.
 */

import type {
  FamilyTree,
  FamilyTreeMember,
  VisitPrepTreeCue,
} from '../types/familyTree';

const trees = new Map<string, FamilyTree>();

export function getFamilyTree(rootPatientId: string): FamilyTree | null {
  return trees.get(rootPatientId) ?? null;
}

export function upsertFamilyTree(tree: FamilyTree): FamilyTree {
  const next: FamilyTree = {
    ...tree,
    updatedAtISO: tree.updatedAtISO || new Date().toISOString(),
  };
  trees.set(rootPatientId(tree), next);
  return next;
}

function rootPatientId(tree: FamilyTree): string {
  return tree.rootPatientId;
}

export function addFamilyTreeMember(
  rootPatientId: string,
  member: FamilyTreeMember,
): FamilyTree {
  const existing = trees.get(rootPatientId) ?? {
    rootPatientId,
    members: [],
    updatedAtISO: new Date().toISOString(),
  };
  const members = [
    ...existing.members.filter((m) => m.id !== member.id),
    member,
  ];
  const next: FamilyTree = {
    ...existing,
    members,
    updatedAtISO: new Date().toISOString(),
  };
  trees.set(rootPatientId, next);
  return next;
}

/**
 * Build Kin-like visit-prep cues from relative conditions.
 * Wording is "discuss with clinician" — not "you should be screened".
 */
export function compileVisitPrepTreeCues(tree: FamilyTree): VisitPrepTreeCue[] {
  const cues: VisitPrepTreeCue[] = [];
  for (const member of tree.members) {
    if (member.relation === 'SELF') continue;
    for (const condition of member.conditions) {
      const relation = member.relation.toLowerCase().replace('_', '/');
      cues.push({
        id: `cue-${member.id}-${condition.id}`,
        text: `Ask the clinician how ${member.displayName}'s ${condition.label} (${relation}) fits with today's visit${
          condition.medicationOutcomeNote
            ? ` — noted med outcome: ${condition.medicationOutcomeNote}`
            : ''
        }.`,
        memberIds: [member.id],
      });
    }
  }
  return cues.slice(0, 8);
}

export function __resetFamilyTreesForTests(): void {
  trees.clear();
}

/** Demo seed for sandwich-generation QA. */
export function seedDemoFamilyTree(rootPatientId: string): FamilyTree {
  return upsertFamilyTree({
    rootPatientId,
    updatedAtISO: new Date().toISOString(),
    members: [
      {
        id: 'ft-self',
        displayName: 'Self',
        relation: 'SELF',
        patientId: rootPatientId,
        conditions: [],
      },
      {
        id: 'ft-mom',
        displayName: 'Mother',
        relation: 'PARENT',
        conditions: [
          {
            id: 'htn',
            label: 'Hypertension',
            onsetNote: '~1998',
            medicationOutcomeNote: 'Lisinopril helped',
          },
        ],
      },
      {
        id: 'ft-maternal-gf',
        displayName: 'Maternal grandfather',
        relation: 'GRANDPARENT',
        conditions: [
          { id: 'htn2', label: 'Hypertension', onsetNote: 'adulthood' },
        ],
      },
    ],
  });
}
