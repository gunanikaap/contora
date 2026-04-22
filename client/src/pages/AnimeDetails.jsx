import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { animeApi } from '../api/anime.js';
import { worksApi } from '../api/works.js';
import { useAuth } from '../hooks/useAuth.js';
import { useWorkStatus } from '../hooks/useWorkStatus.js';
import RatingStars from '../components/RatingStars.jsx';
import RatingNoteField from '../components/RatingNoteField.jsx';
import WatchedButton from '../components/WatchedButton.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import QuotesSection from '../components/QuotesSection.jsx';
import SimilarWorks from '../components/SimilarWorks.jsx';
import CastAndCrew from '../components/CastAndCrew.jsx';
import AnimeStreamingLinks from '../components/AnimeStreamingLinks.jsx';
import { pickCertification } from '../utils/certification.js';
import { estimateRuntime } from '../utils/runtime.js';

// Jikan returns one global rating; the provider stores it under iso_3166_1: 'US'
// so pickCertification finds it with a single code path.
const CERT_REGION = 'US';

export default function AnimeDetails() {
  const { animeId } = useParams();
  const { user } = useAuth();
  const [anime, setAnime] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [communityRating, setCommunityRating] = useState({ average: null, count: 0 });
  const [watchedBusy, setWatchedBusy] = useState(false);
  const [savedBusy, setSavedBusy] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  const workStatus = useWorkStatus(animeId, 'anime');

  function buildSnapshot() {
    if (!anime) return {};
    // posterPath carries a full URL here (Jikan poster_url). List pages detect
    // the http prefix and skip the TMDB CDN prefix when rendering.
    return {
      title: anime.title,
      posterPath: anime.poster_url,
      releaseDate: anime.release_date,
      runtime: estimateRuntime('anime', anime),
    };
  }

  useEffect(() => {
    setLoading(true);
    animeApi
      .getDetails(animeId)
      .then((res) => setAnime(res.data))
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
    worksApi
      .getWorkRating('anime', String(animeId))
      .then((res) => setCommunityRating({ average: res.data.average, count: res.data.count }))
      .catch(() => {});
  }, [animeId]);

  async function handleRate(value) {
    if (!anime) return;
    await workStatus.rate(value, buildSnapshot());
  }

  function handleToggleWatched() {
    if (!anime) return;
    if (workStatus.isConsumed) {
      setShowRemoveConfirm(true);
    } else {
      doMarkWatched();
    }
  }

  async function doMarkWatched() {
    setWatchedBusy(true);
    try {
      await workStatus.consume(buildSnapshot());
    } finally {
      setWatchedBusy(false);
    }
  }

  async function doRemoveWatched() {
    setShowRemoveConfirm(false);
    setWatchedBusy(true);
    try {
      await workStatus.unconsume();
    } finally {
      setWatchedBusy(false);
    }
  }

  async function handleToggleSaved() {
    if (!anime) return;
    setSavedBusy(true);
    try {
      if (workStatus.isSaved) {
        await workStatus.unsave();
      } else {
        await workStatus.save(buildSnapshot());
      }
    } finally {
      setSavedBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !anime) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4 text-gray-400">
        <p>{error ?? 'Anime not found.'}</p>
        <Link to="/anime" className="text-indigo-400 hover:text-indigo-300">← Back to Anime</Link>
      </div>
    );
  }

  const trailer = anime.videos?.results?.find(
    (v) => v.site === 'YouTube' && v.type === 'Trailer'
  );

  const rawCertification = pickCertification(anime.releaseDates ?? [], CERT_REGION);
  const displayCertification = rawCertification ? rawCertification.split(' (')[0].trim() : null;

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-8">
        {/* Poster + info */}
        <div className="flex flex-col sm:flex-row gap-8">
          {anime.poster_url ? (
            <img
              src={anime.poster_url}
              alt={anime.title}
              className="w-44 rounded-lg shrink-0 self-start shadow-xl hidden sm:block"
            />
          ) : (
            <div className="w-44 shrink-0 hidden sm:flex items-center justify-center bg-gray-800 rounded-lg aspect-[2/3] text-gray-600 text-sm">
              No poster
            </div>
          )}

          <div className="space-y-4 min-w-0">
            <div>
              <h1 className="text-3xl font-bold">{anime.title}</h1>
              {anime.title_japanese && anime.title_japanese !== anime.title && (
                <p className="text-gray-400 italic mt-1">{anime.title_japanese}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-3 text-sm text-gray-300 items-center">
              {anime.release_date && <span>{anime.release_date.slice(0, 4)}</span>}
              {anime.episodes > 0 && (
                <span>· {anime.episodes} episode{anime.episodes !== 1 ? 's' : ''}</span>
              )}
              {anime.status && <span>· {anime.status}</span>}
              {displayCertification && (
                <span className="flex items-center gap-1.5">
                  ·
                  <span
                    title={rawCertification}
                    className="border border-gray-700 bg-gray-800 text-gray-400 text-xs px-1.5 py-0.5 rounded"
                  >
                    {displayCertification}
                  </span>
                </span>
              )}
              {anime.vote_average > 0 && (
                <span className="flex items-center gap-1">
                  · MAL <span className="text-yellow-400">★</span>
                  {anime.vote_average.toFixed(1)}
                </span>
              )}
            </div>

            {anime.genres?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {anime.genres.map((g) => (
                  <span
                    key={g.mal_id ?? g.name}
                    className="bg-gray-800 text-gray-300 text-xs px-2 py-1 rounded-full"
                  >
                    {g.name}
                  </span>
                ))}
              </div>
            )}

            {anime.studios?.length > 0 && (
              <p className="text-sm text-gray-400">
                Studio{anime.studios.length !== 1 ? 's' : ''}:{' '}
                <span className="text-gray-200">
                  {anime.studios.map((s) => s.name).join(', ')}
                </span>
              </p>
            )}

            {anime.overview && (
              <p className="text-gray-300 leading-relaxed max-w-2xl">{anime.overview}</p>
            )}

            {anime.mal_url && (
              <a
                href={anime.mal_url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-block text-xs text-indigo-400 hover:text-indigo-300"
              >
                View on MyAnimeList ↗
              </a>
            )}
          </div>
        </div>

        <AnimeStreamingLinks streaming={anime.streaming} />

        {/* Ratings + actions */}
        <div className="mt-8 bg-gray-900 border border-gray-800 rounded-lg p-5 space-y-4 max-w-xl">
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 w-24 shrink-0">MyAnimeList</span>
              {anime.vote_average > 0 ? (
                <span className="flex items-center gap-1.5 text-gray-200">
                  <span className="text-yellow-400">★</span>
                  {anime.vote_average.toFixed(1)}
                  {anime.vote_count > 0 && (
                    <span className="text-gray-500">
                      ({anime.vote_count.toLocaleString()} votes)
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-gray-500">No rating</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-400 w-36 shrink-0">CineVerse Community</span>
              {communityRating.average != null ? (
                <span className="flex items-center gap-1.5 text-gray-200">
                  <span className="text-yellow-400">★</span>
                  {communityRating.average.toFixed(1)}
                  <span className="text-gray-500">
                    ({communityRating.count.toLocaleString()} rating
                    {communityRating.count !== 1 ? 's' : ''})
                  </span>
                </span>
              ) : (
                <span className="text-gray-500">— No ratings yet</span>
              )}
            </div>
          </div>

          {user && (
            <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-gray-800">
              <div className="space-y-1">
                <p className="text-xs text-gray-500">Your rating</p>
                <RatingStars value={workStatus.rating} onRate={handleRate} size="lg" />
              </div>
              {workStatus.rating != null && (
                <RatingNoteField
                  currentNote={workStatus.note}
                  onSave={(newNote) => workStatus.updateNote(newNote)}
                />
              )}
              <div className="pt-4 flex flex-wrap gap-2">
                {!workStatus.loading && (
                  <button
                    onClick={handleToggleSaved}
                    disabled={savedBusy}
                    className={`px-4 py-2 rounded text-sm font-medium transition-colors disabled:opacity-50 ${
                      workStatus.isSaved
                        ? 'bg-indigo-700 hover:bg-indigo-600 text-white'
                        : 'bg-gray-700 hover:bg-gray-600 text-gray-200'
                    }`}
                  >
                    {workStatus.isSaved ? '✓ In watchlist' : '+ Add to watchlist'}
                  </button>
                )}
                {!workStatus.loading && (
                  <WatchedButton
                    isWatched={workStatus.isConsumed}
                    busy={watchedBusy}
                    onClick={handleToggleWatched}
                  />
                )}
              </div>
            </div>
          )}
        </div>

        <QuotesSection workType="anime" workId={animeId} />

        <CastAndCrew credits={anime.credits} />

        <SimilarWorks workType="anime" workId={animeId} />

        {/* Trailer — suppressed when videos array is empty */}
        {trailer && (
          <div className="mt-10 space-y-3">
            <h2 className="text-xl font-semibold">Trailer</h2>
            <div className="relative aspect-video max-w-3xl rounded-lg overflow-hidden">
              <iframe
                src={`https://www.youtube.com/embed/${trailer.key}`}
                title={trailer.name}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 w-full h-full"
              />
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={showRemoveConfirm}
        title="Remove from Watched?"
        message={
          workStatus.rating
            ? `This will also remove your ${workStatus.rating}-star rating for this title.`
            : null
        }
        confirmLabel="Remove"
        onConfirm={doRemoveWatched}
        onCancel={() => setShowRemoveConfirm(false)}
      />
    </div>
  );
}
