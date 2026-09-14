import {
  compileSBAR,
  SBAR_REGULATORY_NOTICE,
} from '../services/sbarEngine';
import { buildSBARHtml } from '../services/sbarTemplate';

describe('sbarEngine', () => {
  const now = new Date('2026-09-14T12:00:00.000Z');

  it('compiles a senior nephrology SBAR with appointment context', () => {
    const doc = compileSBAR(
      'pt-7801',
      {
        visitReason: 'Nephrology follow-up — review kidney labs',
        caregiverNotes:
          'Dad more fatigued after supper; ankles look puffier than last week.',
        appointmentId: 'appt-dad-gp',
      },
      now,
    );

    expect(doc.patientDisplayName).toMatch(/Robert|Bob/i);
    expect(doc.appointment?.appointmentId).toBe('appt-dad-gp');
    expect(doc.appointment?.title).toMatch(/nephrology/i);
    expect(doc.sections.situation).toMatch(/Nephrology follow-up/i);
    expect(doc.sections.background).toMatch(/Metformin/i);
    expect(doc.sections.background).toMatch(/CKD|Diabetes/i);
    expect(doc.sections.assessment).toMatch(/fatigued|ankles/i);
    expect(doc.sections.assessment.toLowerCase()).toMatch(/not a clinical/);
    expect(doc.sections.recommendation).toMatch(/warning signs/i);
    expect(doc.documentsToBring.some((d) => /FOI/i.test(d))).toBe(true);
    expect(doc.regulatoryNotice).toBe(SBAR_REGULATORY_NOTICE);

    const blob = `${doc.sections.situation} ${doc.sections.background} ${doc.sections.assessment} ${doc.sections.recommendation}`.toLowerCase();
    expect(blob).not.toMatch(
      /you have been diagnosed|prescribe|take \d+mg|differential diagnosis/,
    );
  });

  it('compiles a pediatric well-child SBAR for Leo', () => {
    const doc = compileSBAR(
      'pt-leo-04',
      {
        visitReason: 'Well-child visit — immunizations',
        caregiverNotes: 'Leo had a mild runny nose yesterday, energy normal.',
        appointmentId: 'appt-leo-well',
      },
      now,
    );

    expect(doc.patientDisplayName).toMatch(/Leo/i);
    expect(doc.sections.situation).toMatch(/4y|son/i);
    expect(doc.sections.background).not.toMatch(/Metformin|CKD|Diabetes/i);
    expect(doc.sections.background).toMatch(/multivitamin/i);
    expect(doc.appointment?.appointmentId).toBe('appt-leo-well');
    expect(doc.regulatoryNotice).toContain('Educational Context Summarizer');
  });

  it('tolerates nullish medication dose/frequency without crashing', () => {
    const doc = compileSBAR(
      'pt-7801',
      { visitReason: 'General follow-up' },
      now,
    );
    expect(doc.sections.background).toMatch(/Vitamin D/i);
    expect(doc.sections.background).not.toMatch(/undefined|null/i);
  });

  it('rejects unknown patient ids', () => {
    expect(() =>
      compileSBAR('pt-missing', { visitReason: 'Check-up' }, now),
    ).toThrow(/Unknown patientId/i);
  });
});

describe('sbarTemplate', () => {
  it('renders all four SBAR headings and the regulatory notice', () => {
    const doc = compileSBAR(
      'pt-7801',
      {
        visitReason: 'Clinic prep',
        caregiverNotes: 'Asking about swelling.',
        appointmentId: 'appt-dad-gp',
      },
      new Date('2026-09-14T12:00:00.000Z'),
    );
    const html = buildSBARHtml(doc);
    expect(html).toMatch(/<h2>Situation<\/h2>/i);
    expect(html).toMatch(/<h2>Background<\/h2>/i);
    expect(html).toMatch(/<h2>Assessment<\/h2>/i);
    expect(html).toMatch(/<h2>Recommendation<\/h2>/i);
    expect(html).toContain(doc.regulatoryNotice);
    expect(html).toMatch(/Documents to bring/i);
  });
});
