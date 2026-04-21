import tmdbService from './tmdbService.js';
import animeProvider from './animeProvider.js';
import booksProvider from './booksProvider.js';

const providers = new Map();

export function register(workType, providerFn) {
  providers.set(workType, providerFn);
}

export async function getWorkDetails({ workId, workType }) {
  const provider = providers.get(workType);
  if (!provider) throw new Error(`Unknown workType: ${workType}`);
  return provider(workId);
}

// Phase 1: movie. Phase 2: tv. Phase 3: anime. Phase 4: book.
// Book volume IDs are alphanumeric strings (e.g. "zyTCAlFPjgYC"), NOT numeric —
// no Number() coercion here or anywhere in the book path.
register('movie', (workId) => tmdbService.getDetails(Number(workId)));
register('tv', (workId) => tmdbService.getTvDetails(Number(workId)));
register('anime', (workId) => animeProvider.getDetails(Number(workId)));
register('book', (workId) => booksProvider.getDetails(String(workId)));
