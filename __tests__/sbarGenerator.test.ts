const printToFileAsync = jest.fn();

jest.mock('expo-print', () => ({
  printToFileAsync: (...args: unknown[]) => printToFileAsync(...args),
}));

import { compileSBAR } from '../services/sbarEngine';
import { generateSBARPDF } from '../services/sbarGenerator';

describe('generateSBARPDF', () => {
  beforeEach(() => {
    printToFileAsync.mockReset();
  });

  it('returns the expo-print file URI', async () => {
    printToFileAsync.mockResolvedValueOnce({ uri: 'file:///tmp/sbar.pdf' });
    const doc = compileSBAR('pt-7801', {
      visitReason: 'Nephrology follow-up',
      appointmentId: 'appt-dad-gp',
    });
    await expect(generateSBARPDF(doc)).resolves.toBe('file:///tmp/sbar.pdf');
    expect(printToFileAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining('Situation'),
        base64: false,
      }),
    );
  });

  it('falls back to base64 data URI when uri is missing', async () => {
    printToFileAsync
      .mockResolvedValueOnce({ uri: '' })
      .mockResolvedValueOnce({ uri: '', base64: 'JVBERi0x' });
    const doc = compileSBAR('pt-leo-04', {
      visitReason: 'Well-child visit',
    });
    await expect(generateSBARPDF(doc)).resolves.toBe(
      'data:application/pdf;base64,JVBERi0x',
    );
  });

  it('rejects incomplete SBAR documents', async () => {
    const doc = compileSBAR('pt-7801', { visitReason: 'Visit' });
    await expect(
      generateSBARPDF({
        ...doc,
        sections: { ...doc.sections, assessment: '' },
      }),
    ).rejects.toThrow(/Assessment/i);
    expect(printToFileAsync).not.toHaveBeenCalled();
  });
});
