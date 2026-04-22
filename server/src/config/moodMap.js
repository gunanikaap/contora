// Mood → per-type genre/subject lookup shared by the cross-type recommender.
//
// Convention: `null` for a type means "skip this type for this mood" — we do
// NOT silently fall back to a different genre. Example: there is no TMDB TV
// genre that cleanly maps to Romantic, so `romantic.tvGenreIds` is null and
// TV is excluded from the Romantic mood's candidate pool.
//
// Movies keep the richer multi-genre arrays from the Phase 1 recommender.
// TV / anime / books use a single representative id (or subject string) per
// mood, per the Phase 5 brief — sparse rating corpora don't need fanout.
//
//   movieGenreIds → TMDB movie genre ids (comma-joined → with_genres)
//   tvGenreIds    → TMDB TV genre ids (distinct from movie ids)
//   animeGenreIds → Jikan MAL genre ids
//   bookSubject   → free-text subject string used as `subject:<x>` in the
//                   Google Books query

export const moodMap = {
  funny: {
    label: 'Funny',
    movieGenreIds: [35],
    tvGenreIds: [35],
    animeGenreIds: [4],
    bookSubject: 'humor',
  },
  feel_good: {
    label: 'Feel-good',
    movieGenreIds: [35, 10751, 10402, 16],
    tvGenreIds: [10751],
    animeGenreIds: [36],
    bookSubject: 'feel-good',
  },
  chill: {
    label: 'Chill',
    movieGenreIds: [18, 35, 10749],
    tvGenreIds: [18],
    animeGenreIds: [8],
    bookSubject: 'fiction',
  },
  romantic: {
    label: 'Romantic',
    movieGenreIds: [10749, 18],
    tvGenreIds: null,
    animeGenreIds: [22],
    bookSubject: 'romance',
  },
  thrilling: {
    label: 'Thrilling',
    movieGenreIds: [28, 53, 80],
    tvGenreIds: [9648],
    animeGenreIds: [41],
    bookSubject: 'thriller',
  },
  scary: {
    label: 'Scary',
    movieGenreIds: [27],
    tvGenreIds: [9648],
    animeGenreIds: [14],
    bookSubject: 'horror',
  },
  mind_bending: {
    label: 'Mind-bending',
    movieGenreIds: [878, 9648],
    tvGenreIds: [10765],
    animeGenreIds: [24],
    bookSubject: 'science_fiction',
  },
  adventure: {
    label: 'Adventure',
    movieGenreIds: [12, 14, 28],
    tvGenreIds: [10759],
    animeGenreIds: [2],
    bookSubject: 'adventure',
  },
};

export const VALID_MOODS = Object.keys(moodMap);

export function getMoodEntry(mood) {
  return moodMap[mood] ?? null;
}
