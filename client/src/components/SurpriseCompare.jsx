import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { recommendApi } from '../api/recommend.js';
import Button from './ui/Button.jsx';
import Card from './ui/Card.jsx';
import ChipType from './ui/ChipType.jsx';
import Spinner from './ui/Spinner.jsx';

const POOL_SIZE = 16;
const DRAG_SELECT_THRESHOLD = 100;
const DRAG_CLICK_THRESHOLD = 5;
const ROUND_TRANSITION_MS = 600;

const TYPE_OPTIONS = [
  { key: 'movie', emoji: '🎬', label: 'Films' },
  { key: 'tv',    emoji: '📺', label: 'Series' },
  { key: 'anime', emoji: '🌸', label: 'Anime' },
  { key: 'book',  emoji: '📚', label: 'Books' },
];

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function detailPathFor(workType, id) {
  if (workType === 'book')  return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv')    return `/tv/${id}`;
  return `/movies/${id}`;
}

function CompareCard({
  item,
  side,
  cardRef,
  onSelect,
  onSelectOther,
  onTakeThis,
  reducedMotion,
  disabled,
}) {
  const [drag, setDrag] = useState({ active: false, dx: 0, dy: 0 });
  const startRef = useRef({ x: 0, y: 0 });
  const localRef = useRef(null);

  function setRefs(node) {
    localRef.current = node;
    if (cardRef) cardRef.current = node;
  }

  function handlePointerDown(e) {
    if (disabled) return;
    if (typeof e.button === 'number' && e.button !== 0) return;
    localRef.current?.setPointerCapture?.(e.pointerId);
    startRef.current = { x: e.clientX, y: e.clientY };
    setDrag({ active: true, dx: 0, dy: 0 });
  }

  function handlePointerMove(e) {
    if (!drag.active) return;
    setDrag({
      active: true,
      dx: e.clientX - startRef.current.x,
      dy: e.clientY - startRef.current.y,
    });
  }

  function handlePointerUp(e) {
    if (!drag.active) return;
    localRef.current?.releasePointerCapture?.(e.pointerId);
    const { dx, dy } = drag;
    const totalMove = Math.hypot(dx, dy);
    setDrag({ active: false, dx: 0, dy: 0 });
    if (totalMove < DRAG_CLICK_THRESHOLD) return; // let onClick handle taps
    const towardCenter = side === 'left' ? dx > 0 : dx < 0;
    if (Math.abs(dx) >= DRAG_SELECT_THRESHOLD) {
      e.preventDefault?.();
      if (towardCenter) onSelect();
      else onSelectOther();
    }
  }

  function handleClick() {
    if (disabled) return;
    onSelect();
  }

  function handleKeyDown(e) {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect();
    }
  }

  const transformStyle = drag.active
    ? { transform: `translate(${drag.dx}px, ${drag.dy}px)`, transition: 'none' }
    : { transform: 'translate(0, 0)', transition: reducedMotion ? 'none' : 'transform 200ms cubic-bezier(0.2, 0, 0, 1)' };

  const synopsis = item.synopsis ?? null;
  const synopsisClean = typeof synopsis === 'string'
    ? synopsis.replace(/<[^>]*>/g, '').trim()
    : null;

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={setRefs}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={`Choose ${item.title}`}
        aria-disabled={disabled}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        style={{ ...transformStyle, touchAction: 'none' }}
        className="bg-bg-surface border-[0.5px] border-border-subtle rounded-2xl p-5 md:p-6 cursor-pointer select-none focus:outline-none focus-visible:border-lavender hover:border-border-muted transition-colors duration-200 ease-gentle"
      >
        {item.poster_url ? (
          <img
            src={item.poster_url}
            alt=""
            draggable={false}
            className="w-full aspect-[2/3] object-cover rounded-lg border-[0.5px] border-border-subtle pointer-events-none"
          />
        ) : (
          <div className="w-full aspect-[2/3] bg-bg-elevated rounded-lg flex items-center justify-center text-prose-muted text-[12px] font-body">
            No poster
          </div>
        )}
        <div className="flex flex-col gap-2 mt-4">
          <ChipType type={workTypeToChip(item.workType)} />
          <h3 className="font-display text-[20px] md:text-[22px] leading-[1.2] text-prose-primary line-clamp-2">
            {item.title}
          </h3>
          {item.year && (
            <p className="text-[13px] text-prose-tertiary font-body">{item.year}</p>
          )}
          {synopsisClean && (
            <p className="text-[13px] text-prose-secondary font-body line-clamp-2 mt-1">
              {synopsisClean}
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onTakeThis}
        disabled={disabled}
        className="self-center text-[12px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Take this one
      </button>
    </div>
  );
}

export default function SurpriseCompare({ onExit }) {
  const [selectedType, setSelectedType] = useState(null);
  const [pool, setPool] = useState([]);
  const [round, setRound] = useState(1);
  const [pairIndex, setPairIndex] = useState(0);
  const [winners, setWinners] = useState([]);
  const [winner, setWinner] = useState(null);
  const [transitioning, setTransitioning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  useEffect(() => {
    if (!selectedType) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(false);
    recommendApi.getComparisonPool(selectedType, { signal: controller.signal })
      .then((res) => {
        const candidates = res.data?.candidates ?? [];
        setPool(candidates);
      })
      .catch((err) => {
        if (err?.name === 'CanceledError') return;
        setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selectedType]);

  const left = pool[pairIndex * 2] ?? null;
  const right = pool[pairIndex * 2 + 1] ?? null;
  const totalRounds = pool.length > 0 ? Math.ceil(Math.log2(POOL_SIZE)) : 0;

  function advanceWith(winnerCard) {
    if (transitioning) return;
    setTransitioning(true);
    const delay = reducedMotion ? 0 : ROUND_TRANSITION_MS;
    const nextWinners = [...winners, winnerCard];
    const nextPairIndex = pairIndex + 1;

    window.setTimeout(() => {
      if (nextPairIndex * 2 >= pool.length) {
        if (nextWinners.length === 1) {
          setWinner(nextWinners[0]);
        } else {
          setPool(nextWinners);
          setRound((r) => r + 1);
          setPairIndex(0);
          setWinners([]);
        }
      } else {
        setPairIndex(nextPairIndex);
        setWinners(nextWinners);
      }
      setTransitioning(false);
    }, delay);
  }

  function handleSelectLeft()  { if (left)  advanceWith(left); }
  function handleSelectRight() { if (right) advanceWith(right); }
  function handleTakeLeft()    { if (left)  setWinner(left); }
  function handleTakeRight()   { if (right) setWinner(right); }

  useEffect(() => {
    function onKeyDown(e) {
      if (transitioning || winner || loading || error) return;
      if (e.key === 'ArrowLeft')  leftRef.current?.focus?.();
      if (e.key === 'ArrowRight') rightRef.current?.focus?.();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [transitioning, winner, loading, error]);

  // ─── Type selection (entry screen) ─────────────────────────────────────
  if (!selectedType) {
    return (
      <div>
        <button
          type="button"
          onClick={onExit}
          className="text-[13px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200 mb-6"
        >
          ← Back to Surprise
        </button>
        <section className="mb-10 md:mb-12 text-center">
          <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
            What kind of work?
          </p>
          <h1 className="font-display font-light text-[32px] md:text-[40px] tracking-[-0.01em] text-prose-primary mb-5 leading-[1.1]">
            Pick a category to compare
          </h1>
          <p className="font-display italic text-body-l text-prose-secondary max-w-[520px] mx-auto">
            We&rsquo;ll find sixteen and you can narrow them down.
          </p>
        </section>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
          {TYPE_OPTIONS.map((t) => (
            <Card
              key={t.key}
              as="button"
              type="button"
              variant="interactive"
              padding="lg"
              onClick={() => setSelectedType(t.key)}
              className="flex flex-col items-center gap-3 text-center"
            >
              <span className="text-4xl leading-none" aria-hidden="true">{t.emoji}</span>
              <span className="font-display text-[16px] text-prose-primary leading-none">
                {t.label}
              </span>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // ─── Loading ───────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="text-center py-24">
        <Spinner label="Gathering some choices" />
      </div>
    );
  }

  // ─── Error ─────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="text-center py-20 space-y-4">
        <p className="text-state-danger font-body italic">
          The recommender is unreachable. Try again in a moment.
        </p>
        <Button variant="secondary" size="md" onClick={onExit}>Back to Surprise</Button>
      </div>
    );
  }

  // ─── Empty pool — backend genuinely returned zero candidates ──────────
  if (!loading && selectedType && pool.length === 0 && !winner) {
    return (
      <div className="text-center py-20 space-y-6 max-w-[520px] mx-auto">
        <p className="text-prose-secondary font-body italic">
          Not enough fresh candidates in this category to compare. Try another category, or use the mood flow.
        </p>
        <div className="flex gap-3 justify-center flex-wrap">
          <Button variant="primary" size="md" onClick={() => { setSelectedType(null); setPool([]); }}>
            Pick another category
          </Button>
          <Button variant="secondary" size="md" onClick={onExit}>Back to Surprise</Button>
        </div>
      </div>
    );
  }

  // ─── Final reveal ──────────────────────────────────────────────────────
  if (winner) {
    const synopsisClean = typeof winner.synopsis === 'string'
      ? winner.synopsis.replace(/<[^>]*>/g, '').trim()
      : null;
    return (
      <div className="max-w-[640px] mx-auto py-6">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5 text-center">
          Your pick
        </p>
        <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-2xl p-5 md:p-6">
          <div className="flex flex-col md:flex-row gap-5 md:gap-8">
            {winner.poster_url ? (
              <img
                src={winner.poster_url}
                alt=""
                className="w-full md:w-40 aspect-[2/3] object-cover rounded-lg border-[0.5px] border-border-subtle self-center md:self-start md:shrink-0"
              />
            ) : (
              <div className="w-full md:w-40 aspect-[2/3] bg-bg-elevated rounded-lg flex items-center justify-center text-prose-muted text-[12px] font-body self-center md:self-start md:shrink-0">
                No poster
              </div>
            )}
            <div className="flex-1 min-w-0 flex flex-col gap-3">
              <ChipType type={workTypeToChip(winner.workType)} />
              <h2 className="font-display text-[24px] md:text-[28px] leading-[1.15] text-prose-primary">
                {winner.title}
              </h2>
              {winner.year && (
                <p className="text-[13px] text-prose-secondary font-body">{winner.year}</p>
              )}
              {synopsisClean && (
                <p className="text-body text-prose-secondary font-body line-clamp-4 mt-1">
                  {synopsisClean}
                </p>
              )}
              <Link
                to={detailPathFor(winner.workType, winner.id)}
                className="text-[14px] text-lavender hover:text-lavender-hover font-body transition-colors duration-200 mt-2 self-start"
              >
                Open it →
              </Link>
            </div>
          </div>
        </div>
        <div className="flex gap-3 justify-center flex-wrap mt-8">
          <Button variant="secondary" size="md" onClick={onExit}>Back to Surprise</Button>
        </div>
      </div>
    );
  }

  // ─── Comparing ─────────────────────────────────────────────────────────
  const totalPairsThisRound = Math.max(1, pool.length / 2);
  const pairLabel = `Pair ${pairIndex + 1} of ${totalPairsThisRound}`;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={onExit}
          className="text-[13px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200"
        >
          ← Return to Surprise
        </button>
        <p
          aria-live="polite"
          className="text-[11px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium"
        >
          Round {round} of {totalRounds} · {pairLabel}
        </p>
      </div>

      <h1 className="font-display font-light text-[24px] md:text-[28px] tracking-[-0.01em] text-prose-primary text-center leading-[1.15] mb-8 md:mb-10">
        Which catches you?
      </h1>

      <div
        className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10"
        style={{
          opacity: transitioning ? 0.4 : 1,
          transition: reducedMotion ? 'none' : 'opacity 200ms cubic-bezier(0.2, 0, 0, 1)',
        }}
      >
        {left && (
          <CompareCard
            item={left}
            side="left"
            cardRef={leftRef}
            onSelect={handleSelectLeft}
            onSelectOther={handleSelectRight}
            onTakeThis={handleTakeLeft}
            reducedMotion={reducedMotion}
            disabled={transitioning}
          />
        )}
        {right && (
          <CompareCard
            item={right}
            side="right"
            cardRef={rightRef}
            onSelect={handleSelectRight}
            onSelectOther={handleSelectLeft}
            onTakeThis={handleTakeRight}
            reducedMotion={reducedMotion}
            disabled={transitioning}
          />
        )}
      </div>
    </div>
  );
}
