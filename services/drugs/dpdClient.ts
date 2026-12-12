/**
 * Health Canada Drug Product Database helpers + patient-facing info links.
 * Educational only — never diagnose or change therapy.
 *
 * API: https://health-products.canada.ca/api/documentation/dpd-documentation-en.html
 */

export interface DrugProductHit {
  din?: string;
  brandName: string;
  companyName?: string;
  activeIngredients?: string;
  /** Deep link into Health Canada DPD web UI when DIN known. */
  infoUrl: string;
  source: 'DPD' | 'LOCAL';
}

/** Curated Canadian labels for offline / fallback search. */
const LOCAL_DRUGS: DrugProductHit[] = [
  {
    brandName: 'Metformin',
    activeIngredients: 'metformin hydrochloride',
    infoUrl:
      'https://health-products.canada.ca/dpd-bdpp/info?lang=eng&code=480',
    source: 'LOCAL',
  },
  {
    brandName: 'Ramipril',
    activeIngredients: 'ramipril',
    infoUrl:
      'https://health-products.canada.ca/dpd-bdpp/info?lang=eng&code=11425',
    source: 'LOCAL',
  },
  {
    brandName: 'Atorvastatin',
    activeIngredients: 'atorvastatin calcium',
    infoUrl:
      'https://health-products.canada.ca/dpd-bdpp/info?lang=eng&code=2242968',
    source: 'LOCAL',
  },
  {
    brandName: 'Vitamin D',
    activeIngredients: 'cholecalciferol',
    infoUrl: 'https://www.canada.ca/en/health-canada/services/drugs-health-products.html',
    source: 'LOCAL',
  },
  {
    brandName: 'Amlodipine',
    activeIngredients: 'amlodipine besylate',
    infoUrl: 'https://health-products.canada.ca/dpd-bdpp/?lang=eng',
    source: 'LOCAL',
  },
  {
    brandName: 'Levothyroxine',
    activeIngredients: 'levothyroxine sodium',
    infoUrl: 'https://health-products.canada.ca/dpd-bdpp/?lang=eng',
    source: 'LOCAL',
  },
];

function dpdInfoUrl(din?: string): string {
  if (din) {
    return `https://health-products.canada.ca/dpd-bdpp/info?lang=eng&code=${encodeURIComponent(din)}`;
  }
  return 'https://health-products.canada.ca/dpd-bdpp/?lang=eng';
}

function localSearch(query: string, limit: number): DrugProductHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return LOCAL_DRUGS.slice(0, limit);
  return LOCAL_DRUGS.filter(
    (d) =>
      d.brandName.toLowerCase().includes(q) ||
      (d.activeIngredients ?? '').toLowerCase().includes(q),
  ).slice(0, limit);
}

/**
 * Search drugs: try Health Canada DPD, fall back to curated local list.
 */
export async function searchCanadianDrugs(
  query: string,
  limit = 8,
): Promise<DrugProductHit[]> {
  const q = query.trim();
  if (q.length < 2) return localSearch(q, limit);

  try {
    const url = `https://health-products.canada.ca/api/drug/drugproduct/?lang=en&type=json&brandname=${encodeURIComponent(q)}`;
    const res = await fetch(url);
    if (!res.ok) return localSearch(q, limit);
    const data = (await res.json()) as Array<{
      drug_identification_number?: string;
      brand_name?: string;
      company_name?: string;
    }>;
    if (!Array.isArray(data) || data.length === 0) return localSearch(q, limit);
    return data.slice(0, limit).map((row) => {
      const din = row.drug_identification_number;
      return {
        din,
        brandName: row.brand_name ?? q,
        companyName: row.company_name,
        infoUrl: dpdInfoUrl(din),
        source: 'DPD' as const,
      };
    });
  } catch {
    return localSearch(q, limit);
  }
}

export function canadianDrugInfoUrl(drugName: string): string {
  const hit = LOCAL_DRUGS.find(
    (d) => d.brandName.toLowerCase() === drugName.trim().toLowerCase(),
  );
  return hit?.infoUrl ?? dpdInfoUrl();
}
