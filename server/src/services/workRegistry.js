import tmdbService from './tmdbService.js';
import animeProvider from './animeProvider.js';

const providers = new Map();

export function register(workType, providerFn) {
  providers.set(workType, providerFn);
}

export async function getWorkDetails({ workId, workType }) {
  const provider = providers.get(workType);
  if (!provider) throw new Error(`Unknown workType: ${workType}`);
  return provider(workId);
}

// Phase 1: movie. Phase 2: tv. Phase 3: anime. Future phases call register() for book.
register('movie', (workId) => tmdbService.getDetails(Number(workId)));
register('tv', (workId) => tmdbService.getTvDetails(Number(workId)));
register('anime', (workId) => animeProvider.getDetails(Number(workId)));
