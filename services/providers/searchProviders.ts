import { SAMPLE_PROVIDERS } from '../../data/providers/sampleProviders';
import type {
  CanadianJurisdictionCode,
  ProviderDirectoryEntry,
  ProviderProfession,
} from '../../types/providerDirectory';

export interface ProviderSearchQuery {
  text?: string;
  jurisdiction?: CanadianJurisdictionCode | null;
  profession?: ProviderProfession | null;
  limit?: number;
}

/** Pure local search over fixture directory (college APIs are not public). */
export function searchProviders(
  query: ProviderSearchQuery = {},
): ProviderDirectoryEntry[] {
  const needle = (query.text ?? '').trim().toLowerCase();
  const limit = query.limit ?? 12;
  return SAMPLE_PROVIDERS.filter((p) => {
    if (query.jurisdiction && p.jurisdiction !== query.jurisdiction) return false;
    if (query.profession && p.profession !== query.profession) return false;
    if (!needle) return true;
    const hay = [
      p.displayName,
      p.specialty ?? '',
      p.city,
      p.jurisdiction,
      p.profession,
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(needle);
  }).slice(0, limit);
}

export function formatProviderLabel(p: ProviderDirectoryEntry): string {
  const bits = [p.displayName];
  if (p.specialty) bits.push(p.specialty);
  bits.push(`${p.city}, ${p.jurisdiction}`);
  return bits.join(' · ');
}
