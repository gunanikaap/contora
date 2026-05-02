import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { quotesApi } from '../api/quotes.js';
import { streamingApi } from '../api/streaming.js';
import { usersApi } from '../api/users.js';
import { listsApi } from '../api/lists.js';
import { shareApi } from '../api/share.js';
import { shareOrCopy } from '../utils/share.js';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import Chip from '../components/ui/Chip.jsx';
import Input from '../components/ui/Input.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import ShareLinkModal from '../components/ShareLinkModal.jsx';
import { REGIONS, resolveRegion } from '../utils/regions.js';
import { relativeTime } from '../utils/relativeTime.js';

const DETAIL_PATH = {
  movie: (id) => `/movies/${id}`,
  tv: (id) => `/tv/${id}`,
  anime: (id) => `/anime/${id}`,
  book: (id) => `/books/${id}`,
};

function workDetailPath(workType, workId) {
  const build = DETAIL_PATH[workType];
  return build ? build(workId) : null;
}

function formatMemberSince(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function YourListsSection() {
  const [lists, setLists] = useState(null);
  useEffect(() => {
    let cancelled = false;
    listsApi
      .list({ publicOnly: true })
      .then((res) => { if (!cancelled) setLists(res.data?.lists ?? []); })
      .catch(() => { if (!cancelled) setLists([]); });
    return () => { cancelled = true; };
  }, []);
  if (lists === null) return null;
  const preview = lists.slice(0, 3);
  return (
    <section className="space-y-5 max-w-2xl">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
          Your lists
        </h2>
        {lists.length > 3 && (
          <Link
            to="/lists"
            className="text-[13px] text-lavender hover:text-lavender-hover transition-colors duration-200 font-body"
          >
            View all →
          </Link>
        )}
      </div>
      {lists.length === 0 ? (
        <p className="text-prose-secondary font-body italic text-[14px]">
          No public lists. Mark one as Public from{' '}
          <Link to="/lists" className="text-lavender hover:text-lavender-hover transition-colors duration-200 not-italic">
            /lists
          </Link>{' '}
          to feature it here.
        </p>
      ) : (
        <ul className="space-y-2">
          {preview.map((list) => (
            <li key={list._id}>
              <Link
                to={`/lists/${list._id}`}
                className="block bg-bg-surface border-[0.5px] border-border-subtle rounded-lg px-4 py-3 transition-colors duration-200 hover:border-border-muted focus:outline-none focus-visible:border-lavender"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-display text-[16px] text-prose-primary truncate">
                    {list.name}
                  </span>
                  <span className="text-[12px] text-prose-tertiary font-body shrink-0">
                    {list.itemCount} {list.itemCount === 1 ? 'work' : 'works'}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SubscriptionsSection({ user, onUpdated }) {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [providersError, setProvidersError] = useState(false);
  const [savingRegion, setSavingRegion] = useState(false);
  const [regionError, setRegionError] = useState(null);
  const { showSuccess, showError } = useToast();
  const region = resolveRegion(user);

  // Local mirror of user.streamingSubscriptions so toggles feel instant
  // (optimistic). The auth-context user gets refreshed after each successful
  // PATCH so other parts of the app (Home link, Watchlist filter) see the
  // change without a page reload.
  const [selected, setSelected] = useState(
    (user.streamingSubscriptions ?? []).map((s) => s.providerId)
  );

  useEffect(() => {
    setSelected((user.streamingSubscriptions ?? []).map((s) => s.providerId));
  }, [user.streamingSubscriptions]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setProvidersError(false);
    streamingApi
      .getProviders(region)
      .then((res) => {
        if (cancelled) return;
        setProviders(res.data?.providers ?? []);
      })
      .catch(() => {
        if (cancelled) return;
        setProvidersError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region]);

  async function toggleProvider(provider) {
    const isSubscribed = selected.includes(provider.providerId);
    const next = isSubscribed
      ? selected.filter((id) => id !== provider.providerId)
      : [...selected, provider.providerId];
    const previous = selected;
    setSelected(next);
    const subscriptions = providers
      .filter((p) => next.includes(p.providerId))
      .map((p) => ({ providerId: p.providerId, providerName: p.providerName }));
    try {
      await usersApi.updateSubscriptions(subscriptions);
      showSuccess('Subscriptions saved.');
      onUpdated();
    } catch {
      setSelected(previous);
      showError("Couldn't save. Try again.");
    }
  }

  async function handleRegionChange(newRegion) {
    setSavingRegion(true);
    setRegionError(null);
    try {
      await usersApi.updateMe({ region: newRegion });
      // refreshUser() bubbles the updated user.region back into this
      // component, which re-runs the providers effect (region is its dep).
      await onUpdated();
    } catch (err) {
      setRegionError(
        err?.response?.data?.error
        ?? err?.response?.data?.errors?.[0]?.msg
        ?? "Couldn't save region. Try again."
      );
    } finally {
      setSavingRegion(false);
    }
  }

  return (
    <section className="space-y-5 max-w-2xl">
      <div className="space-y-2">
        <label
          htmlFor="region-select"
          className="block text-[12px] text-prose-tertiary uppercase tracking-[0.1em] font-body font-medium"
        >
          Your region
        </label>
        <p className="text-[13px] text-prose-secondary font-body leading-relaxed">
          Filters which streaming services and age ratings show up across the app.
        </p>
        <div className="flex items-center gap-3 flex-wrap">
          <select
            id="region-select"
            value={region}
            onChange={(e) => handleRegionChange(e.target.value)}
            disabled={savingRegion}
            className="bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg px-4 py-[10px] text-[14px] font-body text-prose-primary focus:outline-none focus:border-lavender disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.flag} {r.name}
              </option>
            ))}
          </select>
          {savingRegion && (
            <span className="text-[12px] text-prose-tertiary font-body italic">Saving…</span>
          )}
        </div>
        {regionError && (
          <p className="text-[12px] text-state-danger font-body" role="alert">
            {regionError}
          </p>
        )}
      </div>

      <div>
        <h2 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
          Your subscriptions
        </h2>
        <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-1">
          Mark the services you have. The watchlist will surface what&rsquo;s
          currently within reach.
        </p>
      </div>

      {loading && (
        <div className="flex justify-center py-6">
          <Spinner label="Loading providers" />
        </div>
      )}

      {!loading && providersError && (
        <p className="text-[13px] text-state-danger font-body italic" role="status" aria-live="polite">
          Couldn&rsquo;t load the provider list. Try again in a moment.
        </p>
      )}

      {!loading && !providersError && providers.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2">
            {providers.map((p) => {
              const isSelected = selected.includes(p.providerId);
              return (
                <button
                  key={p.providerId}
                  type="button"
                  onClick={() => toggleProvider(p)}
                  aria-pressed={isSelected}
                  className={`group inline-flex items-center gap-2 px-3 py-2 rounded-full border-[0.5px] text-[13px] font-body transition-colors duration-200 ease-gentle focus:outline-none focus-visible:border-lavender ${
                    isSelected
                      ? 'bg-lavender/15 text-lavender border-lavender/40'
                      : 'bg-bg-surface text-prose-secondary border-border-subtle hover:border-border-muted hover:text-prose-primary'
                  }`}
                >
                  {p.logoPath && (
                    <img
                      src={`https://image.tmdb.org/t/p/w92${p.logoPath}`}
                      alt=""
                      aria-hidden="true"
                      className="w-5 h-5 rounded object-cover"
                      loading="lazy"
                    />
                  )}
                  <span>{p.providerName}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

export default function Profile() {
  const { user, refreshUser, updateUser } = useAuth();
  const { showSuccess } = useToast();
  const [editingUsername, setEditingUsername] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState('');
  const [usernameSaving, setUsernameSaving] = useState(false);
  const [usernameError, setUsernameError] = useState(null);
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [profileShareModalOpen, setProfileShareModalOpen] = useState(false);

  const profileShareUrl = user?.profileShareToken
    ? `${window.location.origin}/share/profile/${user.profileShareToken}`
    : null;

  async function handleGenerateProfileShare() {
    await shareApi.generateProfile();
    await refreshUser();
  }

  async function handleRevokeProfileShare() {
    await shareApi.revokeProfile();
    await refreshUser();
  }

  async function handleProfileQuickShare() {
    let url = profileShareUrl;
    if (!url) {
      const res = await shareApi.generateProfile();
      url = res.data.url;
      await refreshUser();
    }
    try {
      const result = await shareOrCopy({ title: 'My CineVerse archive', url });
      if (result === 'copied') showSuccess('Link copied.');
    } catch {
      // ignore
    }
  }
  function startEditUsername() {
    setUsernameDraft(user?.username ?? '');
    setUsernameError(null);
    setEditingUsername(true);
  }

  function cancelEditUsername() {
    setUsernameDraft('');
    setUsernameError(null);
    setEditingUsername(false);
  }

  async function saveUsername() {
    const trimmed = usernameDraft.trim();
    if (trimmed === user.username) {
      cancelEditUsername();
      return;
    }
    setUsernameSaving(true);
    setUsernameError(null);
    try {
      await updateUser({ username: trimmed });
      setEditingUsername(false);
      setUsernameDraft('');
      showSuccess('Profile updated.');
    } catch (err) {
      const msg =
        err?.response?.data?.error
        ?? err?.response?.data?.errors?.[0]?.msg
        ?? 'Could not save changes.';
      setUsernameError(msg);
    } finally {
      setUsernameSaving(false);
    }
  }

  // Preview-only fetch: limited use here, full list lives at /quotes.
  const loadQuotes = useCallback(() => {
    setLoading(true);
    setError(false);
    quotesApi
      .listMine({})
      .then((res) => setQuotes(res.data.items ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadQuotes();
  }, [loadQuotes]);

  const memberSince = formatMemberSince(user?.createdAt);

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      {/* Identity */}
      <header className="mb-12 flex items-start gap-5 md:gap-6">
        <Avatar
          src={user.avatar}
          initials={user.username}
          alt={user.username}
          size="lg"
        />
        <div className="flex-1 min-w-0 space-y-2">
          {editingUsername ? (
            <div className="space-y-2">
              {usernameError && (
                <p className="text-[13px] text-state-danger font-body" role="alert">
                  {usernameError}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <Input
                  value={usernameDraft}
                  onChange={(e) => setUsernameDraft(e.target.value)}
                  maxLength={24}
                  className="w-full max-w-[280px]"
                  aria-label="Username"
                  disabled={usernameSaving}
                />
                <Button
                  variant="primary"
                  size="sm"
                  onClick={saveUsername}
                  disabled={usernameSaving || usernameDraft.trim().length < 3}
                >
                  {usernameSaving ? 'Saving…' : 'Save changes'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={cancelEditUsername}
                  disabled={usernameSaving}
                >
                  Cancel
                </Button>
              </div>
              <p className="text-[12px] text-prose-tertiary font-body">
                Letters, numbers, underscores. 3 to 24 characters.
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
                {user.username}
              </h1>
              {user.role === 'admin' && <Chip variant="lavender">Admin</Chip>}
              <button
                type="button"
                onClick={startEditUsername}
                className="text-[13px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200 focus:outline-none focus-visible:underline"
              >
                Edit
              </button>
            </div>
          )}
          <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body">
            {user.email}
            {memberSince && (
              <>
                <span className="text-prose-muted mx-2">·</span>
                Member since {memberSince}
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-3 pt-1 text-[13px] font-body">
            <Link
              to="/stats"
              className="text-lavender hover:text-lavender-hover transition-colors duration-200"
            >
              Your tracker →
            </Link>
            <Link
              to="/my-ratings"
              className="text-lavender hover:text-lavender-hover transition-colors duration-200"
            >
              Your ratings →
            </Link>
            <Link
              to={`/year/${new Date().getFullYear()}`}
              className="text-lavender hover:text-lavender-hover transition-colors duration-200"
            >
              Year in review →
            </Link>
            <Link
              to="/settings"
              className="text-lavender hover:text-lavender-hover transition-colors duration-200"
            >
              Settings →
            </Link>
            <button
              type="button"
              onClick={handleProfileQuickShare}
              className="text-lavender hover:text-lavender-hover transition-colors duration-200 focus:outline-none focus-visible:underline"
            >
              Share my profile →
            </button>
            <button
              type="button"
              onClick={() => setProfileShareModalOpen(true)}
              className="text-prose-tertiary hover:text-prose-primary transition-colors duration-200 focus:outline-none focus-visible:underline"
            >
              Manage profile link
            </button>
          </div>
        </div>
      </header>

      {/* Lists preview */}
      <div className="mb-12">
        <YourListsSection />
      </div>

      {/* Streaming subscriptions */}
      <div className="mb-12">
        <SubscriptionsSection user={user} onUpdated={refreshUser} />
      </div>

      {/* Favourite quotes — preview only; full board lives at /quotes */}
      <section className="space-y-4 max-w-2xl">
        <header className="flex items-baseline justify-between gap-3">
          <div>
            <h2 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
              Favourite quotes
            </h2>
            <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-1">
              Lines you&rsquo;ve saved across everything.
            </p>
          </div>
          {!loading && !error && quotes.length > 0 && (
            <Link
              to="/quotes"
              className="text-[13px] text-lavender hover:text-lavender-hover font-body transition-colors duration-200 shrink-0"
            >
              View all &rarr;
            </Link>
          )}
        </header>

        {loading && (
          <p className="text-prose-tertiary font-body italic text-[14px]">
            Loading your quotes&hellip;
          </p>
        )}

        {!loading && error && (
          <div className="space-y-3" role="status" aria-live="polite">
            <p className="text-prose-secondary font-body italic text-[14px]">
              Couldn&rsquo;t load your quotes. Try again in a moment.
            </p>
            <Button variant="secondary" size="sm" onClick={loadQuotes}>
              Try again
            </Button>
          </div>
        )}

        {!loading && !error && quotes.length === 0 && (
          <p className="text-prose-secondary font-body italic text-[14px]">
            No quotes saved yet. They&rsquo;ll appear here as you collect lines from works.
          </p>
        )}

        {!loading && quotes.length > 0 && (
          <ul className="space-y-4">
            {quotes.slice(0, 3).map((quote) => {
              const path = workDetailPath(quote.workType, quote.workId);
              return (
                <li key={quote._id} className="pl-5 border-l-2 border-lavender/60">
                  <blockquote className="font-display italic text-[15px] md:text-[16px] leading-[1.5] text-prose-primary whitespace-pre-wrap line-clamp-3">
                    &ldquo;{quote.text}&rdquo;
                  </blockquote>
                  <p className="mt-1.5 text-[12px] text-prose-tertiary font-body">
                    {path ? (
                      <Link
                        to={path}
                        className="text-prose-secondary hover:text-lavender transition-colors duration-200"
                      >
                        {quote.workTitle}
                      </Link>
                    ) : (
                      <span className="text-prose-secondary">{quote.workTitle}</span>
                    )}
                    {quote.createdAt && (
                      <>
                        <span aria-hidden="true"> &middot; </span>
                        {relativeTime(quote.createdAt)}
                      </>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ShareLinkModal
        open={profileShareModalOpen}
        title="Share my profile"
        itemLabel="profile"
        url={profileShareUrl}
        onGenerate={handleGenerateProfileShare}
        onRevoke={handleRevokeProfileShare}
        onClose={() => setProfileShareModalOpen(false)}
      />
    </div>
  );
}
