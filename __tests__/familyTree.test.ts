import {
  __resetFamilyTreesForTests,
  compileVisitPrepTreeCues,
  seedDemoFamilyTree,
} from '../services/familyTree';

describe('familyTree', () => {
  beforeEach(() => {
    __resetFamilyTreesForTests();
  });

  it('seeds relatives and builds SaMD-safe visit cues', () => {
    const tree = seedDemoFamilyTree('pt-7801');
    const cues = compileVisitPrepTreeCues(tree);
    expect(cues.length).toBeGreaterThan(0);
    expect(cues[0]?.text).toMatch(/Ask the clinician/i);
    expect(cues.join(' ')).not.toMatch(/you should be screened|I diagnose/i);
  });
});
