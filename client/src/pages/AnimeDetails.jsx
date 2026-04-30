import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { animeApi } from '../api/anime.js';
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
import AnimeStreamingLinks from '../components/AnimeStreamingLinks.jsx';
import DetailLayout from '../components/DetailLayout.jsx';
import { pickCertification } from '../utils/certification.js';
import { estimateRuntime } from '../utils/runtime.js';

// Jikan returns one global rating; the provider stores it under iso_3166_1: 'US'
// so pickCertification finds it with a single code path.
const CERT_REGION = 'US';

export default function AnimeDetails() {
  const { animeId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [anime, setAnime] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState(null);
  const [communityRating, setCommunityRating] = useState({ average: null, count: 0 });
  const [savedBusy, setSavedBusy] = useState(false);
  const [watchedBusy, setWatchedBusy] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [userLists, setUserLists] = useState([]);
  const [variantsOpen, setVariantsOpen] = useState(false);

  const workStatus = useWorkStatus(animeId, 'anime');
  // Aborts the in-flight load on navigation between works or unmount.
  const abortRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    listsApi
      .list()
      .then((res) => setUserLists(res.data?.lists ?? []))
      .catch(() => {});
  }, [user]);

  function buildSnapshot() {
    if (!anime) return {};
    return {
      title: anime.title,
      posterPath: anime.poster_url,
      releaseDate: anime.release_date,
      runtime: estimateRuntime('anime', anime),
    };
  }

  const load = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setLoading(true);
    setErrorStatus(null);
    animeApi
      .getDetails(animeId, { signal })
      .then((res) => setAnime(res.data))
      .catch((err) => {
        if (err.name === 'CanceledError') return;
        setErrorStatus(err.response?.status === 404 ? 404 : 'unreachable');
      })
      .finally(() => {
        if (signal.aborted) return;
        setLoading(false);
      });
    worksApi
      .getWorkRating('anime', String(animeId), { signal })
      .then((res) => setCommunityRating({ average: res.data.average, count: res.data.count }))
      .catch(() => {});
  }, [animeId]);

  useEffect(() => {
    load();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [load]);

  async function handleRate(value) {
    if (!anime) return;
    await workStatus.rate(value, buildSnapshot());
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner />
      </div>
    );
  }

  if (errorStatus === 404 || (!errorStatus && !anime)) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-32 px-4 text-center" role="status" aria-live="polite">
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
          Couldn&rsquo;t find this anime.
        </h1>
        <p className="text-prose-secondary font-body italic max-w-[480px]">
          This entry isn&rsquo;t in our archive &mdash; it may have been removed or never indexed.
        </p>
        <Button as={Link} to="/anime" variant="secondary" size="md">
          Back to Anime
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

  const trailer = anime.videos?.results?.find(
    (v) => v.site === 'YouTube' && v.type === 'Trailer'
  );
  const backdropUrl = anime.trailer?.images?.maximum_image_url ?? null;

  const year = anime.release_date?.slice(0, 4) ?? null;
  const episodes = anime.episodes > 0
    ? `${anime.episodes} episode${anime.episodes !== 1 ? 's' : ''}`
    : null;
  const status = anime.status || null;
  const studios = anime.studios?.length > 0
    ? anime.studios.map((s) => s.name).join(', ')
    : null;
  const rawCertification = pickCertification(anime.releaseDates ?? [], CERT_REGION);
  const certification = rawCertification ? rawCertification.split(' (')[0].trim() : null;
  const malRating = anime.vote_average > 0
    ? `MAL ★ ${anime.vote_average.toFixed(1)}`
    : null;

  const metadata = [year, episodes, status, studios, certification, malRating];

  const genreChips = (anime.genres ?? []).map((g) => (
    <Chip key={g.mal_id ?? g.name}>{g.name}</Chip>
  ));

  const tagline =
    anime.title_japanese && anime.title_japanese !== anime.title
      ? anime.title_japanese
      : null;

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
    ? userLists.filter((l) => l.itemKeys.includes(`anime:${animeId}`)).length
    : 0;
  const addToListLabel = inListsCount > 0
    ? `In ${inListsCount} ${inListsCount === 1 ? 'list' : 'lists'}`
    : 'Add to list';
  const listSnapshot = anime
    ? {
        title: anime.title,
        posterUrl: anime.poster_url ?? null,
        year: Number(anime.release_date?.slice(0, 4)) || null,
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
          workType="anime"
          workId={String(animeId)}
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

  const whereToBlock =
    Array.isArray(anime.streaming) && anime.streaming.length > 0 ? (
      <AnimeStreamingLinks streaming={anime.streaming} />
    ) : null;

  return (
    <>
      <DetailLayout
        workType="anime"
        title={anime.title}
        tagline={tagline}
        backdrop={backdropUrl}
        metadata={metadata}
        poster={{
          src: anime.poster_url,
          alt: anime.title,
        }}
        synopsis={anime.overview}
        extraMetaChips={genreChips}
        ratingBlock={ratingBlock}
        actionButtons={actionButtons}
        castAndCrew={<CastAndCrew credits={anime.credits} />}
        similarWorks={<SimilarWorks workType="anime" workId={animeId} />}
        quotesSection={<QuotesSection workType="anime" workId={animeId} />}
        commentsSection={<CommentList workType="anime" workId={String(animeId)} />}
        whereToBlock={whereToBlock}
        trailerBlock={trailerBlock}
        footerLinks={
          anime.mal_url
            ? [{ label: 'View on MyAnimeList', href: anime.mal_url }]
            : null
        }
        onBack={() => navigate(-1)}
      />

      <ConfirmDialog
        open={showRemoveConfirm}
        title="Remove from Finished?"
        message={
          workStatus.rating
            ? `This will also remove your ${workStatus.rating}-star rating for this title.`
            : null
        }
        confirmLabel="Remove"
        onConfirm={doRemoveWatched}
        onCancel={() => setShowRemoveConfirm(false)}
      />

      {variantsOpen && (
        <ParallelUniverseModal
          workType="anime"
          workId={String(animeId)}
          workTitle={anime.title_english || anime.title}
          onClose={() => setVariantsOpen(false)}
        />
      )}
    </>
  );
}
