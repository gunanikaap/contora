import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { tvApi } from '../api/tv.js';
import { worksApi } from '../api/works.js';
import { useAuth } from '../hooks/useAuth.js';
import { useWorkStatus } from '../hooks/useWorkStatus.js';
import RatingStars from '../components/RatingStars.jsx';
import RatingNoteField from '../components/RatingNoteField.jsx';
import WatchedButton from '../components/WatchedButton.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import QuotesSection from '../components/QuotesSection.jsx';
import SimilarWorks from '../components/SimilarWorks.jsx';
import WatchProviders from '../components/WatchProviders.jsx';
import { pickCertification, isAdultRating } from '../utils/certification.js';
import { estimateRuntime } from '../utils/runtime.js';

const IMG_BASE = 'https://image.tmdb.org/t/p/';

export default function TVDetails() {
  const { tvId } = useParams();
  const { user } = useAuth();
  const [tv, setTv] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [communityRating, setCommunityRating] = useState({ average: null, count: 0 });
  const [watchedBusy, setWatchedBusy] = useState(false);
  const [savedBusy, setSavedBusy] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [region, setRegion] = useState(() => localStorage.getItem('cineverse_region') || 'IN');

  const workStatus = useWorkStatus(tvId, 'tv');

  function buildSnapshot() {
    if (!tv) return {};
    // Deliberate: map tv.name → title and tv.first_air_date → releaseDate so
    // SavedForLater / Consumed / Rating documents share one snapshot shape
    // across work types. No second migration, no field rename.
    return {
      title: tv.name,
      posterPath: tv.poster_path,
      releaseDate: tv.first_air_date,
      runtime: estimateRuntime('tv', tv),
    };
  }

  useEffect(() => {
    setLoading(true);
    tvApi
      .getDetails(tvId)
      .then((res) => setTv(res.data))
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
    worksApi
      .getWorkRating('tv', String(tvId))
      .then((res) => setCommunityRating({ average: res.data.average, count: res.data.count }))
      .catch(() => {});
  }, [tvId]);

  async function handleRate(value) {
    if (!tv) return;
    await workStatus.rate(value, buildSnapshot());
  }

  function handleToggleWatched() {
    if (!tv) return;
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
    if (!tv) return;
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

  function handleRegionChange(code) {
    setRegion(code);
    localStorage.setItem('cineverse_region', code);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !tv) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4 text-gray-400">
        <p>{error ?? 'Show not found.'}</p>
        <Link to="/" className="text-indigo-400 hover:text-indigo-300">← Back home</Link>
      </div>
    );
  }

  const trailer = tv.videos?.results?.find(
    (v) => v.site === 'YouTube' && v.type === 'Trailer'
  );

  const cast = tv.credits?.cast?.slice(0, 10) ?? [];

  const certification = pickCertification(tv.releaseDates ?? [], region);
  const isAdult = certification ? isAdultRating(certification, region) : false;

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      {/* Backdrop */}
      {tv.backdrop_path && (
        <div className="relative h-72 sm:h-96 overflow-hidden">
          <img
            src={`${IMG_BASE}original${tv.backdrop_path}`}
            alt=""
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-gray-950/60 to-gray-950" />
        </div>
      )}

      <div className="max-w-screen-xl mx-auto px-4 py-8">
        {/* Poster + info */}
        <div className="flex flex-col sm:flex-row gap-8">
          {tv.poster_path ? (
            <img
              src={`${IMG_BASE}w342${tv.poster_path}`}
              alt={tv.name}
              className="w-44 rounded-lg shrink-0 self-start shadow-xl -mt-24 relative z-10 hidden sm:block"
            />
          ) : (
            <div className="w-44 shrink-0 hidden sm:flex items-center justify-center bg-gray-800 rounded-lg aspect-[2/3] text-gray-600 text-sm -mt-24 relative z-10">
              No poster
            </div>
          )}

          <div className="space-y-4 min-w-0">
            <div>
              <h1 className="text-3xl font-bold">{tv.name}</h1>
              {tv.tagline && (
                <p className="text-gray-400 italic mt-1">{tv.tagline}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-3 text-sm text-gray-300 items-center">
              {tv.first_air_date && <span>{tv.first_air_date.slice(0, 4)}</span>}
              {tv.number_of_seasons > 0 && (
                <span>· {tv.number_of_seasons} season{tv.number_of_seasons !== 1 ? 's' : ''}</span>
              )}
              {tv.number_of_episodes > 0 && (
                <span>· {tv.number_of_episodes} episode{tv.number_of_episodes !== 1 ? 's' : ''}</span>
              )}
              {certification && (
                <span className="flex items-center gap-1.5">
                  ·
                  <span
                    title={`Rated in ${region}`}
                    className="border border-gray-700 bg-gray-800 text-gray-400 text-xs px-1.5 py-0.5 rounded"
                  >
                    {isAdult ? '🔞 ' : ''}{certification}
                  </span>
                </span>
              )}
              {tv.vote_average > 0 && (
                <span className="flex items-center gap-1">
                  · TMDB <span className="text-yellow-400">★</span>
                  {tv.vote_average.toFixed(1)}
                </span>
              )}
            </div>

            {tv.genres?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {tv.genres.map((g) => (
                  <span key={g.id} className="bg-gray-800 text-gray-300 text-xs px-2 py-1 rounded-full">
                    {g.name}
                  </span>
                ))}
              </div>
            )}

            {tv.created_by?.length > 0 && (
              <p className="text-sm text-gray-400">
                Created by{' '}
                <span className="text-gray-200">
                  {tv.created_by.map((c) => c.name).join(', ')}
                </span>
              </p>
            )}

            {tv.overview && (
              <p className="text-gray-300 leading-relaxed max-w-2xl">{tv.overview}</p>
            )}
          </div>
        </div>

        <WatchProviders providers={tv.watchProviders} movieTitle={tv.name} region={region} onRegionChange={handleRegionChange} />

        {/* Ratings + actions */}
        <div className="mt-8 bg-gray-900 border border-gray-800 rounded-lg p-5 space-y-4 max-w-xl">
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 w-24 shrink-0">TMDB</span>
              {tv.vote_average > 0 ? (
                <span className="flex items-center gap-1.5 text-gray-200">
                  <span className="text-yellow-400">★</span>
                  {tv.vote_average.toFixed(1)}
                  {tv.vote_count > 0 && (
                    <span className="text-gray-500">({tv.vote_count.toLocaleString()} votes)</span>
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
                    ({communityRating.count.toLocaleString()} rating{communityRating.count !== 1 ? 's' : ''})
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

        <QuotesSection workType="tv" workId={tvId} />

        <SimilarWorks workType="tv" workId={tvId} />

        {/* Trailer */}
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

        {/* Cast */}
        {cast.length > 0 && (
          <div className="mt-10 space-y-4">
            <h2 className="text-xl font-semibold">Cast</h2>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {cast.map((member) => (
                <div key={member.cast_id ?? member.id} className="shrink-0 w-20 text-center space-y-1">
                  {member.profile_path ? (
                    <img
                      src={`${IMG_BASE}w185${member.profile_path}`}
                      alt={member.name}
                      className="w-16 h-16 rounded-full object-cover mx-auto"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-gray-800 flex items-center justify-center mx-auto text-gray-600 text-lg font-bold">
                      {member.name[0]}
                    </div>
                  )}
                  <p className="text-xs text-gray-200 leading-tight">{member.name}</p>
                  <p className="text-xs text-gray-500 leading-tight">{member.character}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={showRemoveConfirm}
        title="Remove from Watched?"
        message={
          workStatus.rating
            ? `This will also remove your ${workStatus.rating}-star rating for this show.`
            : null
        }
        confirmLabel="Remove"
        onConfirm={doRemoveWatched}
        onCancel={() => setShowRemoveConfirm(false)}
      />
    </div>
  );
}
