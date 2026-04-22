import animeService from './animeService.js';

// Jikan returns one global `rating` string (e.g. "PG-13", "R - 17+"). Map it
// into the movie-shape release_dates[] so the frontend's pickCertification()
// sees a consistent shape across movie / tv / anime. Stored under US so it
// picks up in any region as a fallback.
function normalizeCertification(rating) {
  if (typeof rating !== 'string') return [];
  const trimmed = rating.trim();
  if (!trimmed) return [];
  return [{ iso_3166_1: 'US', release_dates: [{ certification: trimmed }] }];
}

function normalizeVideos(trailer) {
  if (!trailer?.youtube_id) return { results: [] };
  return {
    results: [
      {
        key: trailer.youtube_id,
        site: 'YouTube',
        type: 'Trailer',
        name: 'Trailer',
      },
    ],
  };
}

export function normalizeAnime(raw) {
  if (!raw) return null;
  const airedFrom = raw.aired?.from ?? null;
  const releaseDate = typeof airedFrom === 'string' ? airedFrom.slice(0, 10) : null;
  return {
    id: raw.mal_id,
    mal_id: raw.mal_id,
    title: raw.title_english ?? raw.title ?? '',
    original_title: raw.title ?? null,
    title_japanese: raw.title_japanese ?? null,
    poster_url: raw.images?.jpg?.large_image_url ?? null,
    overview: raw.synopsis ?? '',
    release_date: releaseDate,
    vote_average: typeof raw.score === 'number' ? raw.score : null,
    vote_count: typeof raw.scored_by === 'number' ? raw.scored_by : 0,
    episodes: raw.episodes ?? null,
    duration: raw.duration ?? null,
    status: raw.status ?? null,
    genres: Array.isArray(raw.genres) ? raw.genres : [],
    studios: Array.isArray(raw.studios) ? raw.studios : [],
    streaming: Array.isArray(raw.streaming) ? raw.streaming : [],
    videos: normalizeVideos(raw.trailer),
    mal_url: raw.url ?? null,
    releaseDates: normalizeCertification(raw.rating),
  };
}

async function getDetails(id) {
  const raw = await animeService.getDetails(id);
  return normalizeAnime(raw?.data ?? null);
}

// Jikan /anime/{id}/staff returns { data: [{ person, positions: [...] }] }.
// Keep only people whose positions include "Director" or "Original Creator".
const ANIME_STAFF_ROLES = new Set(['Director', 'Original Creator']);

export function normalizeStaff(rawStaff) {
  if (!rawStaff || !Array.isArray(rawStaff.data)) return [];
  const seen = new Set();
  const crew = [];
  for (const entry of rawStaff.data) {
    const positions = Array.isArray(entry.positions) ? entry.positions : [];
    const id = entry.person?.mal_id;
    if (id == null) continue;
    for (const pos of positions) {
      if (!ANIME_STAFF_ROLES.has(pos)) continue;
      const key = `${id}:${pos}`;
      if (seen.has(key)) continue;
      seen.add(key);
      crew.push({
        provider: 'jikan',
        id,
        name: entry.person.name ?? '(unknown)',
        role: pos,
        profileUrl: entry.person.images?.jpg?.image_url ?? null,
      });
    }
  }
  return crew;
}

export default { getDetails };
