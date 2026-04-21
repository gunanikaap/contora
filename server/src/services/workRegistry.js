import tmdbService from './tmdbService.js';

const providers = new Map();

export function register(workType, providerFn) {
  providers.set(workType, providerFn);
}

export async function getWorkDetails({ workId, workType }) {
  const provider = providers.get(workType);
  if (!provider) throw new Error(`Unknown workType: ${workType}`);
  return provider(workId);
}

// Phase 1: movie provider only. Future phases call register() for tv, anime, book.
register('movie', (workId) => tmdbService.getDetails(Number(workId)));
