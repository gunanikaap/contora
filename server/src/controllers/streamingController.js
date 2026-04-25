import tmdbService from '../services/tmdbService.js';

const DEFAULT_REGION = 'US';
const VALID_REGION = /^[A-Z]{2}$/;
// Cap how many providers we hand the client. TMDB returns hundreds — most are
// niche; the top 30 by display_priority covers Netflix, Disney+, Hulu, Prime,
// Apple TV+, HBO Max, Paramount+, Peacock, BBC iPlayer, etc.
const TOP_N = 30;

export async function getProviders(req, res, next) {
  try {
    const rawRegion = typeof req.query.region === 'string' ? req.query.region.toUpperCase() : '';
    const region = VALID_REGION.test(rawRegion) ? rawRegion : DEFAULT_REGION;
    const data = await tmdbService.getProvidersList({ region, mediaType: 'movie' });
    const all = Array.isArray(data?.results) ? data.results : [];
    const top = [...all]
      .sort((a, b) => (a.display_priority ?? 0) - (b.display_priority ?? 0))
      .slice(0, TOP_N)
      .map((p) => ({
        providerId: p.provider_id,
        providerName: p.provider_name,
        logoPath: p.logo_path ?? null,
        displayPriority: p.display_priority ?? null,
      }));
    res.json({ region, providers: top });
  } catch (err) {
    next(err);
  }
}
