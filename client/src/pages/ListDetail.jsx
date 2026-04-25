import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { listsApi } from '../api/lists.js';
import { shareApi } from '../api/share.js';
import { shareOrCopy } from '../utils/share.js';
import Button from '../components/ui/Button.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ShareLinkModal from '../components/ShareLinkModal.jsx';

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function detailsPath(workType, workId) {
  if (workType === 'book')  return `/books/${workId}`;
  if (workType === 'anime') return `/anime/${workId}`;
  if (workType === 'tv')    return `/tv/${workId}`;
  return `/movies/${workId}`;
}

function ListItemRow({ item, onRemove, busy }) {
  const wt = item.workType;
  const title = item.snapshot?.title ?? 'Unknown';
  const year = item.snapshot?.year ?? null;
  const posterUrl = item.snapshot?.posterUrl ?? null;
  return (
    <li className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-4 md:p-5 transition-colors duration-300 ease-gentle hover:border-border-muted focus-within:border-border-muted">
      <div className="flex gap-4 md:gap-5">
        <Link to={detailsPath(wt, item.workId)} className="shrink-0 group">
          {posterUrl ? (
            <img
              src={posterUrl}
              alt={title}
              className="w-16 md:w-20 aspect-[2/3] object-cover rounded-md border-[0.5px] border-border-subtle group-hover:border-border-muted transition-colors duration-200"
              loading="lazy"
            />
          ) : (
            <div className="w-16 md:w-20 aspect-[2/3] bg-bg-elevated rounded-md flex items-center justify-center text-prose-muted text-[10px] font-body">
              No poster
            </div>
          )}
        </Link>
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <ChipType type={workTypeToChip(wt)} />
          <Link
            to={detailsPath(wt, item.workId)}
            className="font-display text-[18px] md:text-[20px] leading-[1.25] text-prose-primary line-clamp-2 hover:text-lavender transition-colors duration-200"
          >
            {title}
          </Link>
          {year && (
            <p className="text-[12px] text-prose-tertiary font-body">{year}</p>
          )}
          <div className="pt-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onRemove(wt, item.workId)}
              disabled={busy}
            >
              Remove from list
            </Button>
          </div>
        </div>
      </div>
    </li>
  );
}

export default function ListDetail() {
  const { listId } = useParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [removingItem, setRemovingItem] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedFlash, setCopiedFlash] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setErrorStatus(null);
    listsApi
      .get(listId)
      .then((res) => setList(res.data?.list ?? null))
      .catch((err) => {
        setErrorStatus(err.response?.status === 404 ? 404 : 'unreachable');
      })
      .finally(() => setLoading(false));
  }, [listId]);

  useEffect(() => {
    load();
  }, [load]);

  const shareUrl = list?.shareToken
    ? `${window.location.origin}/share/list/${list.shareToken}`
    : null;

  function startEdit() {
    if (!list) return;
    setEditName(list.name);
    setEditDescription(list.description ?? '');
    setEditError(null);
    setEditMode(true);
  }

  async function saveEdit() {
    const name = editName.trim();
    if (!name) {
      setEditError('Name is required.');
      return;
    }
    setEditBusy(true);
    setEditError(null);
    try {
      const res = await listsApi.update(listId, {
        name,
        description: editDescription.trim(),
      });
      setList(res.data.list);
      setEditMode(false);
    } catch (err) {
      setEditError(err?.response?.data?.error ?? 'Couldn’t save the list.');
    } finally {
      setEditBusy(false);
    }
  }

  async function handleDelete() {
    setConfirmDelete(false);
    try {
      await listsApi.delete(listId);
      navigate('/lists');
    } catch {
      // best-effort; if delete fails the list stays. Could surface an error.
    }
  }

  async function handleRemoveItem(workType, workId) {
    setRemovingItem(`${workType}:${workId}`);
    try {
      const res = await listsApi.removeItem(listId, workType, workId);
      setList(res.data.list);
    } catch {
      // ignore — the row stays
    } finally {
      setRemovingItem(null);
    }
  }

  async function handleShareClick() {
    let url = shareUrl;
    if (!url) {
      const res = await shareApi.generateList(listId);
      url = res.data.url;
      setList((prev) => (prev ? { ...prev, shareToken: res.data.token } : prev));
    }
    try {
      const result = await shareOrCopy({ title: list?.name ?? 'A list', url });
      if (result === 'copied') {
        setCopiedFlash(true);
        setTimeout(() => setCopiedFlash(false), 1500);
      }
    } catch {
      // ignore
    }
  }

  async function handleGenerateShare() {
    const res = await shareApi.generateList(listId);
    setList((prev) => (prev ? { ...prev, shareToken: res.data.token } : prev));
  }

  async function handleRevokeShare() {
    await shareApi.revokeList(listId);
    setList((prev) => (prev ? { ...prev, shareToken: null } : prev));
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner />
      </div>
    );
  }

  if (errorStatus === 404) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-32 px-4 text-center" role="status" aria-live="polite">
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
          Couldn&rsquo;t find this list.
        </h1>
        <p className="text-prose-secondary font-body italic max-w-[480px]">
          It may have been deleted, or you may not be the owner.
        </p>
        <Button as={Link} to="/lists" variant="secondary" size="md">
          Back to lists
        </Button>
      </div>
    );
  }

  if (errorStatus || !list) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-32 px-4 text-center" role="status" aria-live="polite">
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
          Couldn&rsquo;t load this list right now.
        </h1>
        <p className="text-prose-secondary font-body italic max-w-[480px]">
          Try again in a moment.
        </p>
        <Button variant="primary" size="md" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <Link
        to="/lists"
        className="text-[13px] text-prose-tertiary hover:text-prose-primary transition-colors duration-200 font-body inline-block mb-6 focus:outline-none focus-visible:underline"
      >
        ← Lists
      </Link>

      {!editMode ? (
        <header className="mb-10 space-y-3">
          <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium">
            Collection
          </p>
          <h1 className="font-display font-light text-[36px] md:text-[44px] tracking-[-0.01em] text-prose-primary leading-[1.1]">
            {list.name}
          </h1>
          {list.description && (
            <p className="font-display italic text-body-l text-prose-secondary max-w-[640px]">
              {list.description}
            </p>
          )}
          <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body">
            {list.items.length} {list.items.length === 1 ? 'work' : 'works'}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-3">
            <Button variant="secondary" size="md" onClick={startEdit}>
              Edit
            </Button>
            <Button variant="secondary" size="md" onClick={handleShareClick}>
              {shareUrl ? 'Share again' : 'Share this list'}
            </Button>
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="text-[13px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200 focus:outline-none focus-visible:underline"
            >
              Manage link
            </button>
            {copiedFlash && (
              <span className="text-[11px] text-state-success font-body" role="status" aria-live="polite">
                Copied!
              </span>
            )}
            <Button
              variant="destructive"
              size="md"
              onClick={() => setConfirmDelete(true)}
            >
              Delete list
            </Button>
          </div>
        </header>
      ) : (
        <header className="mb-10 space-y-4 max-w-2xl">
          <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium">
            Editing collection
          </p>
          <div className="space-y-2">
            <label className="block text-[12px] text-prose-tertiary uppercase tracking-[0.1em] font-body font-medium">
              Name
            </label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={80}
              className="w-full bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg text-prose-primary px-4 py-[14px] text-[14px] font-body focus:outline-none focus:border-lavender"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-[12px] text-prose-tertiary uppercase tracking-[0.1em] font-body font-medium">
              Description
            </label>
            <textarea
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              maxLength={280}
              rows={2}
              className="w-full bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg text-prose-primary placeholder:text-prose-tertiary px-4 py-[14px] text-[14px] font-body focus:outline-none focus:border-lavender resize-y"
            />
            <p className="text-right text-[11px] text-prose-muted font-body">
              {editDescription.length} / 280
            </p>
          </div>
          {editError && (
            <p className="text-[13px] text-state-danger font-body italic" role="alert">
              {editError}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button variant="ghost" size="md" onClick={() => setEditMode(false)} disabled={editBusy}>
              Cancel
            </Button>
            <Button variant="primary" size="md" onClick={saveEdit} disabled={editBusy}>
              {editBusy ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </header>
      )}

      {list.items.length === 0 ? (
        <div className="text-center py-20">
          <p className="font-display italic text-body-l text-prose-secondary max-w-[560px] mx-auto">
            Nothing in this list yet. Add works from any detail page.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.items.map((item) => (
            <ListItemRow
              key={`${item.workType}:${item.workId}`}
              item={item}
              onRemove={handleRemoveItem}
              busy={removingItem === `${item.workType}:${item.workId}`}
            />
          ))}
        </ul>
      )}

      <ShareLinkModal
        open={shareModalOpen}
        title="Share this list"
        itemLabel={list.name}
        url={shareUrl}
        onGenerate={handleGenerateShare}
        onRevoke={handleRevokeShare}
        onClose={() => setShareModalOpen(false)}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this list?"
        message="This can't be undone. The works themselves stay in your archive — only the list goes."
        confirmLabel="Delete list"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
