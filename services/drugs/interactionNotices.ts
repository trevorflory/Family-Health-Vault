/**
 * Educational multi-drug notices — NOT clinical decision support.
 * Wording: ask pharmacist/physician; never stop/change therapy.
 */

export interface DrugInteractionNotice {
  id: string;
  medA: string;
  medB: string;
  message: string;
}

/** Tiny curated pairs for demo — expand with licensed database under regulatory review. */
const EDUCATIONAL_PAIRS: Array<{
  a: RegExp;
  b: RegExp;
  message: string;
}> = [
  {
    a: /ramipril|lisinopril|enalapril|perindopril|ace\s*inhibitor/i,
    b: /potassium|spironolactone|eplerenone/i,
    message:
      'ACE inhibitors and potassium-sparing products are sometimes discussed together. Ask your pharmacist or physician whether this combination needs a check — do not change doses on your own.',
  },
  {
    a: /warfarin|apixaban|rivaroxaban|dabigatran/i,
    b: /ibuprofen|naproxen|asa|aspirin|nsaid/i,
    message:
      'Blood thinners and some pain/anti-inflammatory medicines can raise bleeding questions. Ask your pharmacist or physician — do not stop either medicine yourself.',
  },
  {
    a: /metformin/i,
    b: /contrast|iodinated/i,
    message:
      'Metformin is sometimes paused around certain imaging dye procedures. Confirm timing with the clinic or pharmacist — this app does not decide.',
  },
];

function normalizeName(name: string): string {
  return name.trim();
}

/** Return educational notices for pairs present in the list (SaMD-safe copy). */
export function educationalInteractionNotices(
  medNames: string[],
): DrugInteractionNotice[] {
  const names = medNames.map(normalizeName).filter(Boolean);
  const out: DrugInteractionNotice[] = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const a = names[i]!;
      const b = names[j]!;
      for (const pair of EDUCATIONAL_PAIRS) {
        const match =
          (pair.a.test(a) && pair.b.test(b)) ||
          (pair.a.test(b) && pair.b.test(a));
        if (match) {
          out.push({
            id: `${a}|${b}|${pair.message.slice(0, 24)}`,
            medA: a,
            medB: b,
            message: pair.message,
          });
        }
      }
    }
  }
  return out;
}
