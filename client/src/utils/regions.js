// Shared region list + resolution helper. Lifted from WatchProviders.jsx
// so the Profile region selector and the per-detail-page override use the
// same canonical list.
//
// Resolution chain for the user's effective region:
//   1. user.region (their saved preference, set in Profile)
//   2. localStorage.cineverse_region (their last per-page override)
//   3. DEFAULT_REGION ('US')
//
// The fallback chain matters because the user.region field was added later
// than the localStorage-based detection; existing users have null here and
// their previously-set localStorage value should keep working until they
// explicitly choose a region in Profile.

export const REGIONS = [
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
];

export const DEFAULT_REGION = 'US';

const REGION_CODES = new Set(REGIONS.map((r) => r.code));

export function resolveRegion(user) {
  if (user?.region && REGION_CODES.has(user.region)) {
    return user.region;
  }
  try {
    const stored = localStorage.getItem('cineverse_region');
    if (stored && REGION_CODES.has(stored)) {
      return stored;
    }
  } catch {
    // localStorage may throw in some contexts (Safari incognito); silently fall through.
  }
  return DEFAULT_REGION;
}
