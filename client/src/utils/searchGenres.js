// Cross-type genre vocabulary for the Search page's Genre filter.
//
// Each SEARCH_GENRES entry maps a single user-facing genre label to per-type
// IDs / subject queries:
//   movie  → TMDB movie genre ids (numeric array)
//   tv     → TMDB TV genre ids (numeric array, distinct from movie ids)
//   anime  → Jikan MAL genre ids (numeric array)
//   book   → Google Books subject query string (free text)
//
// `null` for a type means "this genre doesn't apply meaningfully to this
// type" — picking that genre will skip the type entirely. Examples:
//   - Documentary.anime is null (no clean Jikan equivalent)
//   - Horror.tv is null (TMDB TV taxonomy lacks Horror as a top-level genre;
//     using Mystery as a proxy was rejected as misleading)
//   - Romance.tv is null (same reason — TMDB TV doesn't carry Romance as a
//     standalone, and the moodMap precedent is to honour that gap rather
//     than proxy)
//
// Where a mapping cleanly mirrors an entry in server/src/config/moodMap.js,
// the per-type IDs/subject are lifted from there to keep the recommender
// and the search filter using consistent vocabulary. moodMap.js itself is
// not modified by this module.

export const SEARCH_GENRES = [
  {
    label: 'Action',
    movie: [28],
    tv: [10759], // Action & Adventure
    anime: [1],
    book: 'action adventure',
  },
  {
    label: 'Comedy',
    movie: [35],
    tv: [35],
    anime: [4],
    book: 'humor',
  },
  {
    label: 'Drama',
    movie: [18],
    tv: [18],
    anime: [8],
    book: 'drama',
  },
  {
    label: 'Horror',
    movie: [27],
    tv: null,
    anime: [14],
    book: 'horror',
  },
  {
    label: 'Romance',
    movie: [10749],
    tv: null,
    anime: [22],
    book: 'romance',
  },
  {
    label: 'Sci-Fi',
    movie: [878],
    tv: [10765], // Sci-Fi & Fantasy
    anime: [24],
    book: 'science_fiction',
  },
  {
    label: 'Fantasy',
    movie: [14],
    tv: [10765], // Sci-Fi & Fantasy
    anime: [10],
    book: 'fantasy',
  },
  {
    label: 'Thriller',
    movie: [53],
    tv: [9648], // Mystery (closest TV equivalent)
    anime: [41],
    book: 'thriller',
  },
  {
    label: 'Mystery',
    movie: [9648],
    tv: [9648],
    anime: [7],
    book: 'mystery',
  },
  {
    label: 'Documentary',
    movie: [99],
    tv: [99],
    anime: null,
    book: 'documentary',
  },
];

export const ALL_CATEGORIES = [
  { value: 'movie',  label: 'Films' },
  { value: 'tv',     label: 'Series' },
  { value: 'anime',  label: 'Anime' },
  { value: 'book',   label: 'Books' },
  { value: 'person', label: 'People' },
];
