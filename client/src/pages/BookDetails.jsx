import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { booksApi } from '../api/books.js';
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
import BookWhereToRead from '../components/BookWhereToRead.jsx';
import DetailLayout from '../components/DetailLayout.jsx';
import { estimateRuntime } from '../utils/runtime.js';

export default function BookDetails() {
  const { volumeId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState(null);
  const [communityRating, setCommunityRating] = useState({ average: null, count: 0 });
  const [savedBusy, setSavedBusy] = useState(false);
  const [watchedBusy, setWatchedBusy] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [userLists, setUserLists] = useState([]);
  const [variantsOpen, setVariantsOpen] = useState(false);

  const workStatus = useWorkStatus(volumeId, 'book');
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
    if (!book) return {};
    return {
      title: book.title,
      posterPath: book.poster_url,
      releaseDate: book.release_date,
      runtime: estimateRuntime('book', book),
    };
  }

  const load = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setLoading(true);
    setErrorStatus(null);
    booksApi
      .getDetails(volumeId, { signal })
      .then((res) => setBook(res.data))
      .catch((err) => {
        if (err.name === 'CanceledError') return;
        setErrorStatus(err.response?.status === 404 ? 404 : 'unreachable');
      })
      .finally(() => {
        if (signal.aborted) return;
        setLoading(false);
      });
    worksApi
      .getWorkRating('book', String(volumeId), { signal })
      .then((res) => setCommunityRating({ average: res.data.average, count: res.data.count }))
      .catch(() => {});
  }, [volumeId]);

  useEffect(() => {
    load();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [load]);

  async function handleRate(value) {
    if (!book) return;
    await workStatus.rate(value, buildSnapshot());
  }

  async function handleToggleSaved() {
    if (!book) return;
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
    if (!book) return;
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

  if (errorStatus === 404 || (!errorStatus && !book)) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-32 px-4 text-center" role="status" aria-live="polite">
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
          Couldn&rsquo;t find this book.
        </h1>
        <p className="text-prose-secondary font-body italic max-w-[480px]">
          This entry isn&rsquo;t in our archive &mdash; it may have been removed or never indexed.
        </p>
        <Button as={Link} to="/books" variant="secondary" size="md">
          Back to Books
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

  const year = book.release_date?.slice(0, 4) ?? null;
  const pages = book.page_count > 0 ? `${book.page_count} pages` : null;
  const publisher = book.publisher || null;
  const googleRating = book.vote_average > 0
    ? `Google ★ ${book.vote_average.toFixed(1)}`
    : null;

  const metadata = [year, pages, publisher, googleRating];

  const genreChips = (book.categories ?? []).map((category) => (
    <Chip key={category}>{category}</Chip>
  ));

  const tagline =
    book.subtitle && book.subtitle !== book.title ? book.subtitle : null;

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
    ? userLists.filter((l) => l.itemKeys.includes(`book:${volumeId}`)).length
    : 0;
  const addToListLabel = inListsCount > 0
    ? `In ${inListsCount} ${inListsCount === 1 ? 'list' : 'lists'}`
    : 'Add to list';
  const listSnapshot = book
    ? {
        title: book.title,
        posterUrl: book.poster_url ?? null,
        year: Number(book.release_date?.slice(0, 4)) || null,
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
          workType="book"
          workId={String(volumeId)}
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

  return (
    <>
      <DetailLayout
        workType="book"
        title={book.title}
        tagline={tagline}
        backdrop={null}
        metadata={metadata}
        poster={{
          src: book.poster_url,
          alt: book.title,
        }}
        synopsis={book.overview}
        extraMetaChips={genreChips}
        ratingBlock={ratingBlock}
        actionButtons={actionButtons}
        castAndCrew={<CastAndCrew credits={book.credits} />}
        similarWorks={<SimilarWorks workType="book" workId={volumeId} />}
        quotesSection={<QuotesSection workType="book" workId={volumeId} />}
        commentsSection={<CommentList workType="book" workId={String(volumeId)} />}
        whereToBlock={<BookWhereToRead title={book.title} previewLink={book.preview_link} />}
        trailerBlock={null}
        footerLinks={
          book.info_link
            ? [{ label: 'View on Google Books', href: book.info_link }]
            : null
        }
        onBack={() => navigate(-1)}
      />

      <ConfirmDialog
        open={showRemoveConfirm}
        title="Remove from Finished?"
        message={
          workStatus.rating
            ? `This will also remove your ${workStatus.rating}-star rating for this book.`
            : null
        }
        confirmLabel="Remove"
        onConfirm={doRemoveWatched}
        onCancel={() => setShowRemoveConfirm(false)}
      />

      {variantsOpen && (
        <ParallelUniverseModal
          workType="book"
          workId={String(volumeId)}
          workTitle={book.title}
          onClose={() => setVariantsOpen(false)}
        />
      )}
    </>
  );
}
