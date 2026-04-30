import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { moviesApi } from '../api/movies.js';
import { worksApi } from '../api/works.js';
import { useAuth } from '../hooks/useAuth.js';
import { useWorkStatus } from '../hooks/useWorkStatus.js';
import { listsApi } from '../api/lists.js';
import StarRating from '../components/ui/StarRating.jsx';
import Button from '../components/ui/Button.jsx';
import Chip from '../components/ui/Chip.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import AddToListMenu from '../components/AddToListMenu.jsx';
import RatingNoteField from '../components/RatingNoteField.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ParallelUniverseModal from '../components/ParallelUniverseModal.jsx';
import QuotesSection from '../components/QuotesSection.jsx';
import CommentList from '../components/comments/CommentList.jsx';
import SimilarWorks from '../components/SimilarWorks.jsx';
import CastAndCrew from '../components/CastAndCrew.jsx';
import WatchProviders from '../components/WatchProviders.jsx';
import DetailLayout from '../components/DetailLayout.jsx';
import { pickCertification, isAdultRating } from '../utils/certification.js';
import { estimateRuntime } from '../utils/runtime.js';

const IMG_BASE = 'https://image.tmdb.org/t/p/';

export default function MovieDetails() {
  const { movieId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState(null);
  const [communityRating, setCommunityRating] = useState({ average: null, count: 0 });
  const [savedBusy, setSavedBusy] = useState(false);
  const [watchedBusy, setWatchedBusy] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [variantsOpen, setVariantsOpen] = useState(false);
  const [region, setRegion] = useState(() => localStorage.getItem('cineverse_region') || 'IN');
  const [userLists, setUserLists] = useState([]);

  const workStatus = useWorkStatus(movieId, 'movie');
  // Aborts the in-flight load when the user navigates to a different movie
  // (or unmounts the page) so a stale 155 fetch can't race a new 272 fetch
  // and overwrite the displayed work.
  const abortRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    listsApi
      .list()
      .then((res) => setUserLists(res.data?.lists ?? []))
      .catch(() => {});
  }, [user]);

  function buildSnapshot() {
    if (!movie) return {};
    return {
      title: movie.title,
      posterPath: movie.poster_path,
      releaseDate: movie.release_date,
      runtime: estimateRuntime('movie', movie),
    };
  }

  const load = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setLoading(true);
    setErrorStatus(null);
    moviesApi
      .getDetails(movieId, { signal })
      .then((res) => setMovie(res.data))
      .catch((err) => {
        if (err.name === 'CanceledError') return;
        setErrorStatus(err.response?.status === 404 ? 404 : 'unreachable');
      })
      .finally(() => {
        if (signal.aborted) return;
        setLoading(false);
      });
    worksApi
      .getWorkRating('movie', String(movieId), { signal })
      .then((res) => setCommunityRating({ average: res.data.average, count: res.data.count }))
      .catch(() => {});
  }, [movieId]);

  useEffect(() => {
    load();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [load]);

  async function handleRate(value) {
    if (!movie) return;
    await workStatus.rate(value, buildSnapshot());
  }

  async function handleToggleSaved() {
    if (!movie) return;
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

  function handleToggleWatched() {
    if (!movie) return;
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

  function handleRegionChange(code) {
    setRegion(code);
    localStorage.setItem('cineverse_region', code);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner />
      </div>
    );
  }

  if (errorStatus === 404 || (!errorStatus && !movie)) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-32 px-4 text-center" role="status" aria-live="polite">
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
          Couldn&rsquo;t find this film.
        </h1>
        <p className="text-prose-secondary font-body italic max-w-[480px]">
          This entry isn&rsquo;t in our archive &mdash; it may have been removed or never indexed.
        </p>
        <Button as={Link} to="/movies" variant="secondary" size="md">
          Back to Films
        </Button>
      </div>
    );
  }

  if (errorStatus) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-32 px-4 text-center" role="status" aria-live="polite">
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
          Couldn&rsquo;t load this right now.
        </h1>
        <p className="text-prose-secondary font-body italic max-w-[480px]">
          The connection&rsquo;s quiet for a moment. It&rsquo;s worth trying again.
        </p>
        <Button variant="primary" size="md" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  const trailer = movie.videos?.results?.find(
    (v) => v.site === 'YouTube' && v.type === 'Trailer'
  );

  const year = movie.release_date?.slice(0, 4) ?? null;
  const runtime = movie.runtime
    ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m`
    : null;
  const certificationRaw = pickCertification(movie.releaseDates ?? [], region);
  const certification = certificationRaw
    ? (isAdultRating(certificationRaw, region) ? `🔞 ${certificationRaw}` : certificationRaw)
    : null;
  const tmdbRating = movie.vote_average > 0
    ? `TMDB ★ ${movie.vote_average.toFixed(1)}`
    : null;

  const metadata = [year, runtime, certification, tmdbRating];

  const genreChips = (movie.genres ?? []).map((g) => (
    <Chip key={g.id}>{g.name}</Chip>
  ));

  const ratingBlock = user && (
    <div className="space-y-3">
      {communityRating.average != null && (
        <p className="text-[12px] text-prose-tertiary font-body">
          <span className="uppercase tracking-[0.08em]">Community average</span>{' '}
          <span className="text-cyan-accent">★ {communityRating.average.toFixed(1)}</span>{' '}
          <span className="text-prose-muted">
            ({communityRating.count.toLocaleString()} {communityRating.count === 1 ? 'rating' : 'ratings'})
          </span>
        </p>
      )}
      <div className="space-y-2">
        <p className="text-[12px] text-prose-tertiary font-body uppercase tracking-[0.1em] font-medium">
          Your rating
        </p>
        <StarRating value={workStatus.rating} onRate={handleRate} size="lg" />
      </div>
      {workStatus.rating != null && (
        <RatingNoteField
          currentNote={workStatus.note}
          onSave={(newNote) => workStatus.updateNote(newNote)}
        />
      )}
    </div>
  );

  const inListsCount = user
    ? userLists.filter((l) => l.itemKeys.includes(`movie:${movieId}`)).length
    : 0;
  const addToListLabel = inListsCount > 0
    ? `In ${inListsCount} ${inListsCount === 1 ? 'list' : 'lists'}`
    : 'Add to list';
  const listSnapshot = movie
    ? {
        title: movie.title,
        posterUrl: movie.poster_path ? `${IMG_BASE}w342${movie.poster_path}` : null,
        year: Number(movie.release_date?.slice(0, 4)) || null,
      }
    : null;

  const actionButtons = user && !workStatus.loading && (
    <>
      <Button
        variant="secondary"
        onClick={handleToggleSaved}
        disabled={savedBusy}
        size="md"
      >
        {workStatus.isSaved ? 'Saved for Later' : 'Save for Later'}
      </Button>
      <Button
        variant={workStatus.isConsumed ? 'secondary' : 'primary'}
        onClick={handleToggleWatched}
        disabled={watchedBusy}
        size="md"
      >
        {workStatus.isConsumed ? 'Finished ✓' : 'Mark as Finished'}
      </Button>
      {listSnapshot && (
        <AddToListMenu
          workType="movie"
          workId={String(movieId)}
          snapshot={listSnapshot}
          buttonLabel={addToListLabel}
          onChange={(next) => setUserLists(next)}
        />
      )}
      <Button variant="ghost" size="md" onClick={() => setVariantsOpen(true)}>
        What if…
      </Button>
    </>
  );

  const trailerBlock = trailer ? (
    <div className="space-y-3">
      <h2 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
        Trailer
      </h2>
      <div className="relative aspect-video max-w-3xl rounded-xl overflow-hidden border-[0.5px] border-border-subtle">
        <iframe
          src={`https://www.youtube.com/embed/${trailer.key}`}
          title={trailer.name}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 w-full h-full"
        />
      </div>
    </div>
  ) : null;

  return (
    <>
      <DetailLayout
        workType="movie"
        title={movie.title}
        tagline={movie.tagline || null}
        backdrop={movie.backdrop_path ? `${IMG_BASE}original${movie.backdrop_path}` : null}
        metadata={metadata}
        poster={{
          src: movie.poster_path ? `${IMG_BASE}w342${movie.poster_path}` : null,
          alt: movie.title,
        }}
        synopsis={movie.overview}
        extraMetaChips={genreChips}
        ratingBlock={ratingBlock}
        actionButtons={actionButtons}
        castAndCrew={<CastAndCrew credits={movie.credits} />}
        similarWorks={<SimilarWorks workType="movie" workId={movieId} />}
        quotesSection={<QuotesSection workType="movie" workId={movieId} />}
        commentsSection={<CommentList workType="movie" workId={String(movieId)} />}
        whereToBlock={
          <WatchProviders
            providers={movie.watchProviders}
            region={region}
            onRegionChange={handleRegionChange}
          />
        }
        trailerBlock={trailerBlock}
        onBack={() => navigate(-1)}
      />

      <ConfirmDialog
        open={showRemoveConfirm}
        title="Remove from Finished?"
        message={
          workStatus.rating
            ? `This will also remove your ${workStatus.rating}-star rating for this movie.`
            : null
        }
        confirmLabel="Remove"
        onConfirm={doRemoveWatched}
        onCancel={() => setShowRemoveConfirm(false)}
      />

      {variantsOpen && (
        <ParallelUniverseModal
          workType="movie"
          workId={String(movieId)}
          workTitle={movie.title}
          onClose={() => setVariantsOpen(false)}
        />
      )}
    </>
  );
}
