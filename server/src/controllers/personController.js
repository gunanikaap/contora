import personService from '../services/personService.js';
import tmdbService from '../services/tmdbService.js';

const VALID_PROVIDERS = new Set(['tmdb', 'jikan', 'book']);

export async function getPerson(req, res, next) {
  try {
    const { provider, id } = req.params;
    if (!VALID_PROVIDERS.has(provider)) {
      return res.status(400).json({
        error: `Invalid provider: "${provider}". Expected one of: tmdb, jikan, book`,
      });
    }
    if (!id || !id.trim()) {
      return res.status(400).json({ error: 'Person id is required' });
    }
    const result = await personService.getPerson(provider, id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function searchPersons(req, res, next) {
  try {
    const { q, page } = req.query;
    if (!q || String(q).trim().length < 2) {
      return res.json({ results: [], total_pages: 0, total_results: 0 });
    }
    const data = await tmdbService.searchPerson(String(q), Number(page) || 1);
    // Filter to people who have a known_for_department (drops noise like
    // crew with no public-facing role) and map to a slim wire format.
    const results = (data.results ?? [])
      .filter((p) => p.known_for_department)
      .map((p) => ({
        id: p.id,
        name: p.name,
        profilePath: p.profile_path,
        knownFor: p.known_for_department,
        popularity: p.popularity,
      }));
    res.json({
      results,
      total_pages: data.total_pages ?? 0,
      total_results: data.total_results ?? 0,
    });
  } catch (err) {
    next(err);
  }
}
