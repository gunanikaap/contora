import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listsApi } from '../api/lists.js';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useToast } from '../components/ui/Toast.jsx';

function formatRelativeDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const diffMs = Date.now() - d.getTime();
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.round(days / 7)} weeks ago`;
  if (days < 365) return `${Math.round(days / 30)} months ago`;
  return `${Math.round(days / 365)} years ago`;
}

export default function Lists() {
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [newIsPublic, setNewIsPublic] = useState(false);
  const { showError } = useToast();

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    listsApi
      .list()
      .then((res) => setLists(res.data?.lists ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate() {
    const name = newName.trim();
    if (!name || creating) return;
    setCreating(true);
    setCreateError(null);
    try {
      const res = await listsApi.create({
        name,
        description: newDescription.trim(),
        isPublic: newIsPublic,
      });
      const created = res.data.list;
      const meta = {
        _id: created._id,
        name: created.name,
        description: created.description,
        isPublic: created.isPublic ?? false,
        itemCount: 0,
        itemKeys: [],
        shareToken: null,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      };
      setLists((prev) => [meta, ...prev]);
      setNewName('');
      setNewDescription('');
      setNewIsPublic(false);
      setCreateOpen(false);
    } catch (err) {
      setCreateError(err?.response?.data?.error ?? 'Couldn’t create the list.');
    } finally {
      setCreating(false);
    }
  }

  async function handleTogglePublic(list) {
    const previous = list.isPublic;
    const next = !previous;
    setLists((prev) => prev.map((l) =>
      l._id === list._id ? { ...l, isPublic: next } : l
    ));
    try {
      await listsApi.update(list._id, { isPublic: next });
    } catch {
      setLists((prev) => prev.map((l) =>
        l._id === list._id ? { ...l, isPublic: previous } : l
      ));
      showError("Couldn't change visibility. Try again.");
    }
  }

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <header className="mb-8 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-3">
              Your collections
            </p>
            <h1 className="font-display font-light text-[36px] md:text-[44px] tracking-[-0.01em] text-prose-primary leading-[1.1]">
              Lists
            </h1>
            <p className="font-display italic text-body-l text-prose-secondary max-w-[560px] mt-3">
              Cross-type shelves, named the way you&rsquo;d name them on paper.
            </p>
          </div>
          {!loading && !error && (
            <Button
              variant="primary"
              size="md"
              onClick={() => setCreateOpen((v) => !v)}
            >
              {createOpen ? 'Cancel' : 'New list'}
            </Button>
          )}
        </div>

        {createOpen && (
          <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-5 md:p-6 space-y-4 max-w-2xl">
            <div className="space-y-2">
              <label className="block text-[12px] text-prose-tertiary uppercase tracking-[0.1em] font-body font-medium">
                Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={80}
                placeholder="Comfort films and rainy-day reads"
                autoFocus
                className="w-full bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg text-prose-primary placeholder:text-prose-tertiary px-4 py-[14px] text-[14px] font-body focus:outline-none focus:border-lavender"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-[12px] text-prose-tertiary uppercase tracking-[0.1em] font-body font-medium">
                Description (optional)
              </label>
              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                maxLength={280}
                rows={2}
                placeholder="Why this list exists, in your own words."
                className="w-full bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg text-prose-primary placeholder:text-prose-tertiary px-4 py-[14px] text-[14px] font-body focus:outline-none focus:border-lavender resize-y"
              />
              <p className="text-right text-[11px] text-prose-muted font-body">
                {newDescription.length} / 280
              </p>
            </div>
            <div className="space-y-1">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newIsPublic}
                  onChange={(e) => setNewIsPublic(e.target.checked)}
                  className="w-4 h-4 accent-lavender"
                />
                <span className="text-[13px] text-prose-secondary font-body">
                  Make this list public
                </span>
              </label>
              <p className="text-[12px] text-prose-tertiary font-body pl-6">
                Public lists appear on your profile. You can change this later.
              </p>
            </div>
            {createError && (
              <p className="text-[13px] text-state-danger font-body italic" role="alert">
                {createError}
              </p>
            )}
            <div className="flex justify-end">
              <Button
                variant="primary"
                size="md"
                onClick={handleCreate}
                disabled={creating || newName.trim().length === 0}
              >
                {creating ? 'Creating…' : 'Create list'}
              </Button>
            </div>
          </div>
        )}
      </header>

      {loading && (
        <div className="flex justify-center py-32">
          <Spinner />
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-16 space-y-4" role="status" aria-live="polite">
          <p className="text-prose-secondary font-body italic max-w-[480px] mx-auto">
            Couldn&rsquo;t load your lists. Try again in a moment.
          </p>
          <Button variant="secondary" size="md" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && lists.length === 0 && !createOpen && (
        <div className="text-center py-24 space-y-4">
          <p className="font-display italic text-body-l text-prose-secondary">
            No lists yet. Start one to begin collecting.
          </p>
          <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
            Create your first list
          </Button>
        </div>
      )}

      {!loading && !error && lists.length > 0 && (
        <ul className="space-y-3">
          {lists.map((list) => (
            <li key={list._id}>
              <Link
                to={`/lists/${list._id}`}
                className="block bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-5 md:p-6 transition-[transform,border-color] duration-300 ease-gentle hover:-translate-y-[2px] hover:border-border-muted focus:outline-none focus-visible:-translate-y-[2px] focus-visible:border-lavender"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-3 flex-wrap min-w-0">
                    <h2 className="font-display text-[20px] md:text-[22px] text-prose-primary leading-[1.25]">
                      {list.name}
                    </h2>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleTogglePublic(list);
                      }}
                      aria-pressed={list.isPublic}
                      title={list.isPublic
                        ? 'Public — visible on your profile. Click to make private.'
                        : 'Private. Click to make public.'}
                      className={`px-3 py-0.5 rounded-full border-[0.5px] text-[11px] uppercase tracking-[0.1em] font-body font-medium transition-colors duration-200 focus:outline-none focus-visible:border-lavender ${
                        list.isPublic
                          ? 'bg-cyan-accent/10 border-cyan-accent/40 text-cyan-accent hover:bg-cyan-accent/20'
                          : 'bg-bg-elevated border-border-subtle text-prose-tertiary hover:text-prose-secondary'
                      }`}
                    >
                      {list.isPublic ? 'Public' : 'Private'}
                    </button>
                  </div>
                  <span className="text-[12px] text-prose-tertiary font-body">
                    {list.itemCount} {list.itemCount === 1 ? 'work' : 'works'}
                    {formatRelativeDate(list.updatedAt) && (
                      <> · updated {formatRelativeDate(list.updatedAt)}</>
                    )}
                  </span>
                </div>
                {list.description && (
                  <p className="text-[14px] text-prose-secondary font-body italic mt-2 line-clamp-1">
                    {list.description}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
