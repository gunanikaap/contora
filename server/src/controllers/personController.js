import personService from '../services/personService.js';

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
