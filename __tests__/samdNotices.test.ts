import {
  FOI_WIZARD_NOTICE,
  PERSONAL_SYMPTOM_PREP_NOTICE,
  SAMD_EDUCATIONAL_NOTICE,
  SYMPTOM_CHECKER_GATE_NOTICE,
  TRIAGE_811_REGULATORY_NOTICE,
  VISIT_PREP_REGULATORY_NOTICE,
} from '../services/samdNotices';

describe('samdNotices consistency', () => {
  const notices = [
    SAMD_EDUCATIONAL_NOTICE,
    VISIT_PREP_REGULATORY_NOTICE,
    TRIAGE_811_REGULATORY_NOTICE,
    PERSONAL_SYMPTOM_PREP_NOTICE,
    FOI_WIZARD_NOTICE,
    SYMPTOM_CHECKER_GATE_NOTICE,
  ];

  it('every notice forbids diagnosis / disposition advice', () => {
    for (const n of notices) {
      expect(n.toLowerCase()).toMatch(/diagnos/);
      expect(n.toLowerCase()).not.toMatch(/you should go to the er/);
      expect(n.length).toBeGreaterThan(40);
    }
  });

  it('shared constants stay non-empty and distinct roles', () => {
    expect(VISIT_PREP_REGULATORY_NOTICE).toMatch(/SBAR|visit prep/i);
    expect(TRIAGE_811_REGULATORY_NOTICE).toMatch(/811/);
    expect(FOI_WIZARD_NOTICE).toMatch(/access/i);
  });
});
