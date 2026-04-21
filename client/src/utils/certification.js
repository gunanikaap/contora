/**
 * Returns the certification string for the exact country code, or null.
 * Strict match only — no fallback cascade.
 */
export function pickCertification(releaseDates, countryCode) {
  if (!Array.isArray(releaseDates) || releaseDates.length === 0) return null;
  const entry = releaseDates.find((e) => e.iso_3166_1 === countryCode);
  if (!entry) return null;
  const rd = entry.release_dates?.find((r) => r.certification?.trim());
  return rd?.certification?.trim() ?? null;
}

// Conservative per-country lists — err on the side of returning false.
const KNOWN_ADULT = {
  US: new Set(['R', 'NC-17']),
  GB: new Set(['18']),
  IN: new Set(['A']),
  DE: new Set(['18']),
  FR: new Set(['18']),
  CA: new Set(['18A', 'R']),
  AU: new Set(['R18+', 'X18+']),
  JP: new Set(['R18+']),
  KR: new Set(['청소년관람불가']),
};

/**
 * Returns true only for ratings unambiguously restricted to adults.
 */
export function isAdultRating(rating, countryCode) {
  return KNOWN_ADULT[countryCode]?.has(rating) ?? false;
}
