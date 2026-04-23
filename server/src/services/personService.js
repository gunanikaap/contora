import tmdbService from './tmdbService.js';
import animeService from './animeService.js';
import booksService from './booksService.js';
import { normalizeBook } from './booksProvider.js';

const TMDB_PROFILE_BASE = 'https://image.tmdb.org/t/p/w185';
const TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MAX_WORKS_PER_KIND = 30;

// In-memory cache. Keys: "${provider}:${id}". Value: { value, expiresAt }.
// Empty responses (zero works across all categories) are NOT cached so a
// transient provider outage doesn't pin an empty page for 6 hours.
const cache = new Map();

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function cacheSet(key, value) {
  cache.set(key, { value, expiresAt: Date.now() + TTL_MS });
}

function totalWorks(works) {
  return (works.movie?.length ?? 0)
    + (works.tv?.length ?? 0)
    + (works.anime?.length ?? 0)
    + (works.book?.length ?? 0);
}

function emptyWorks() {
  return { movie: [], tv: [], anime: [], book: [] };
}

function sortYearDescAndCap(arr) {
  return arr
    .sort((a, b) => (b.year ?? -1) - (a.year ?? -1))
    .slice(0, MAX_WORKS_PER_KIND);
}

function yearFromDate(date) {
  return typeof date === 'string' && date.length >= 4 ? Number(date.slice(0, 4)) : null;
}

// --- TMDB ---

async function getTmdbPerson(id) {
  const [person, credits] = await Promise.all([
    tmdbService.getPerson(id),
    tmdbService.getPersonCombinedCredits(id),
  ]);

  const all = [
    ...(Array.isArray(credits?.cast) ? credits.cast : []),
    ...(Array.isArray(credits?.crew) ? credits.crew : []),
  ];

  // Dedupe across cast+crew of the same work; keep one entry per (mediaType, workId).
  const movies = new Map();
  const tv = new Map();
  for (const c of all) {
    const isMovie = c.media_type === 'movie';
    const isTv = c.media_type === 'tv';
    if (!isMovie && !isTv) continue;
    const workId = String(c.id);
    const map = isMovie ? movies : tv;
    if (map.has(workId)) continue;
    map.set(workId, {
      workId,
      title: isMovie ? (c.title ?? '') : (c.name ?? ''),
      posterUrl: c.poster_path ? `${TMDB_PROFILE_BASE}${c.poster_path}` : null,
      year: yearFromDate(isMovie ? c.release_date : c.first_air_date),
    });
  }

  return {
    person: {
      provider: 'tmdb',
      id: String(id),
      name: person?.name ?? '',
      bio: person?.biography || null,
      photoUrl: person?.profile_path ? `${TMDB_PROFILE_BASE}${person.profile_path}` : null,
      birthday: person?.birthday ?? null,
      deathday: person?.deathday ?? null,
    },
    works: {
      movie: sortYearDescAndCap([...movies.values()]),
      tv: sortYearDescAndCap([...tv.values()]),
      anime: [],
      book: [],
    },
  };
}

// --- Jikan ---

async function getJikanPerson(id) {
  const raw = await animeService.getPerson(id);
  const data = raw?.data ?? null;

  if (!data) {
    return {
      person: { provider: 'jikan', id: String(id), name: '', bio: null, photoUrl: null, birthday: null, deathday: null },
      works: emptyWorks(),
    };
  }

  const seen = new Set();
  const animeWorks = [];
  for (const entry of Array.isArray(data.anime) ? data.anime : []) {
    const a = entry?.anime;
    if (!a?.mal_id) continue;
    const key = String(a.mal_id);
    if (seen.has(key)) continue;
    seen.add(key);
    animeWorks.push({
      workId: key,
      title: a.title_english ?? a.title ?? '',
      posterUrl: a.images?.jpg?.image_url ?? null,
      year: yearFromDate(a.aired?.from),
    });
  }

  return {
    person: {
      provider: 'jikan',
      id: String(id),
      name: data.name ?? '',
      bio: data.about || null,
      photoUrl: data.images?.jpg?.image_url ?? null,
      birthday: typeof data.birthday === 'string' ? data.birthday.slice(0, 10) : null,
      deathday: null,
    },
    works: {
      movie: [],
      tv: [],
      anime: sortYearDescAndCap(animeWorks),
      book: [],
    },
  };
}

// --- Books ---

// Google Books returns many editions per work (paperback, illustrated,
// hardcover, regional reprints). We dedupe by normalized title so a
// person page shows each work once. Normalization is intentionally
// shallow — punctuation and subtitles after colons stay, so distinct
// works like "Lord of the Rings" vs "Lord of the Rings: Fellowship"
// don't collapse into one.
function normalizeBookTitle(title) {
  if (typeof title !== 'string') return '';
  const base = title.trim().toLowerCase().replace(/\s+/g, ' ');
  // Strip a single leading article so "The Silmarillion" matches "Silmarillion".
  // Only the leading article — internal "the" (e.g. "Lord of the Rings") stays.
  return base.replace(/^(?:the|an|a) /, '');
}

function pickBetterEdition(current, candidate) {
  const curHasPoster = !!current.posterUrl;
  const candHasPoster = !!candidate.posterUrl;
  if (curHasPoster !== candHasPoster) return candHasPoster ? candidate : current;

  const curHasYear = current.year != null;
  const candHasYear = candidate.year != null;
  if (curHasYear !== candHasYear) return candHasYear ? candidate : current;

  // Both have years — prefer the earlier (canonical first edition).
  if (curHasYear && candHasYear && current.year !== candidate.year) {
    return candidate.year < current.year ? candidate : current;
  }

  // Stable: keep first-seen.
  return current;
}

function dedupeBooksByTitle(books) {
  const groups = new Map();
  let emptyTitleSeq = 0;
  for (const book of books) {
    const norm = normalizeBookTitle(book.title);
    // Empty/missing titles get a unique key so we don't collapse them
    // together — there's no reliable way to match them.
    const key = norm || `__empty__:${emptyTitleSeq++}`;
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, book);
    } else {
      groups.set(key, pickBetterEdition(existing, book));
    }
  }
  return [...groups.values()];
}

async function getBookPerson(name) {
  let raw = null;
  try {
    raw = await booksService.getByAuthor(name);
  } catch (err) {
    // Graceful degradation — Google Books down means empty works, not an error.
    console.warn(`[person/book] Google Books unavailable for "${name}":`, err.message);
  }

  const seen = new Set();
  const books = [];
  for (const item of Array.isArray(raw?.items) ? raw.items : []) {
    const norm = normalizeBook(item);
    if (!norm) continue;
    if (seen.has(norm.id)) continue;
    seen.add(norm.id);
    books.push({
      workId: norm.id,
      title: norm.title,
      posterUrl: norm.poster_url,
      year: yearFromDate(norm.release_date),
    });
  }

  return {
    person: {
      provider: 'book',
      id: name,
      name,
      bio: null,
      photoUrl: null,
      birthday: null,
      deathday: null,
    },
    works: {
      movie: [],
      tv: [],
      anime: [],
      book: sortYearDescAndCap(dedupeBooksByTitle(books)),
    },
  };
}

// --- Public ---

export async function getPerson(provider, id) {
  const key = `${provider}:${id}`;
  const cached = cacheGet(key);
  if (cached) {
    console.log(`[person/cache] HIT ${key}`);
    return cached;
  }
  console.log(`[person/cache] MISS ${key}`);

  let value;
  switch (provider) {
    case 'tmdb':
      value = await getTmdbPerson(id);
      break;
    case 'jikan':
      value = await getJikanPerson(id);
      break;
    case 'book':
      value = await getBookPerson(id);
      break;
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }

  // Don't cache empty responses (transient outage, malformed id, etc.)
  if (totalWorks(value.works) > 0) {
    cacheSet(key, value);
  }
  return value;
}

export default { getPerson };
