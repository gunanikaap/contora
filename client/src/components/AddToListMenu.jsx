import { useEffect, useRef, useState } from 'react';
import { listsApi } from '../api/lists.js';
import Button from './ui/Button.jsx';
import Spinner from './ui/Spinner.jsx';

// Dropdown menu used by detail pages' "Add to list" button. Manages its own
// open/close + lists-data state. Optimistic updates on toggle so the
// checkmark snaps before the network call completes.
//
// Keyboard:
//   - Escape closes the menu
//   - Tab cycles through trigger and visible menu items in document order
//   - Outside click closes
//
// Arrow-key intra-menu navigation was considered but skipped to match the
// existing BrowseDropdown precedent (which is Tab-only); a future a11y pass
// can add it across both menus together.
export default function AddToListMenu({
  workType,
  workId,
  snapshot,
  buttonLabel,
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [busyListId, setBusyListId] = useState(null);
  const [createMode, setCreateMode] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const wrapperRef = useRef(null);
  const menuRef = useRef(null);
  const itemKey = `${workType}:${workId}`;

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
        setCreateMode(false);
      }
    }
    function handleEscape(e) {
      if (e.key === 'Escape') {
        setOpen(false);
        setCreateMode(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  useEffect(() => {
    if (!open || lists !== null) return;
    setLoading(true);
    setError(false);
    listsApi
      .list()
      .then((res) => setLists(res.data?.lists ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [open, lists]);

  function notifyChange(nextLists) {
    if (typeof onChange === 'function') onChange(nextLists);
  }

  async function toggleMembership(list) {
    if (busyListId) return;
    const isMember = list.itemKeys.includes(itemKey);
    setBusyListId(list._id);
    // Optimistic update — flip the membership locally first, revert on failure.
    const optimistic = lists.map((l) =>
      l._id === list._id
        ? {
            ...l,
            itemKeys: isMember
              ? l.itemKeys.filter((k) => k !== itemKey)
              : [itemKey, ...l.itemKeys],
            itemCount: isMember ? l.itemCount - 1 : l.itemCount + 1,
          }
        : l
    );
    setLists(optimistic);
    notifyChange(optimistic);
    try {
      if (isMember) {
        await listsApi.removeItem(list._id, workType, workId);
      } else {
        await listsApi.addItem(list._id, { workType, workId, snapshot });
      }
    } catch {
      setLists(lists);
      notifyChange(lists);
    } finally {
      setBusyListId(null);
    }
  }

  async function handleCreate() {
    const name = newName.trim();
    if (!name || creating) return;
    setCreating(true);
    try {
      const createdRes = await listsApi.create({ name, description: '' });
      const fullList = createdRes.data.list;
      // Add this work to the new list immediately so the menu's "I just made
      // this" intent isn't a half-finished step.
      const addRes = await listsApi.addItem(fullList._id, {
        workType,
        workId,
        snapshot,
      });
      const updated = addRes.data.list;
      const newMeta = {
        _id: updated._id,
        name: updated.name,
        description: updated.description,
        itemCount: updated.items.length,
        itemKeys: updated.items.map((i) => `${i.workType}:${i.workId}`),
        shareToken: updated.shareToken,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      };
      const next = [newMeta, ...(lists ?? [])];
      setLists(next);
      notifyChange(next);
      setNewName('');
      setCreateMode(false);
    } catch {
      // surface failure inline; keep the form open so user can retry
    } finally {
      setCreating(false);
    }
  }

  return (
    <div ref={wrapperRef} className="relative inline-block">
      <Button
        variant="secondary"
        size="md"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {buttonLabel}
      </Button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          onKeyDown={(event) => {
            // Skip arrow handling while in inline-create mode — the text input
            // wants natural cursor behavior (not menu navigation).
            if (createMode) return;
            if (!menuRef.current) return;
            const items = Array.from(
              menuRef.current.querySelectorAll('[role="menuitem"]:not([disabled])')
            );
            if (items.length === 0) return;
            const currentIdx = items.indexOf(document.activeElement);
            let nextIdx = null;
            if (event.key === 'ArrowDown') {
              nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % items.length;
            } else if (event.key === 'ArrowUp') {
              nextIdx = currentIdx === -1
                ? items.length - 1
                : (currentIdx - 1 + items.length) % items.length;
            } else if (event.key === 'Home') {
              nextIdx = 0;
            } else if (event.key === 'End') {
              nextIdx = items.length - 1;
            }
            if (nextIdx !== null) {
              event.preventDefault();
              items[nextIdx].focus();
            }
          }}
          className="absolute right-0 mt-2 w-72 bg-bg-surface border-[0.5px] border-border-subtle rounded-xl overflow-hidden z-30 shadow-none"
        >
          <div className="px-4 py-3 border-b-[0.5px] border-border-subtle">
            <p className="text-[11px] text-prose-tertiary uppercase tracking-[0.15em] font-body font-medium">
              Add to list
            </p>
          </div>
          {loading && (
            <div className="flex justify-center py-6">
              <Spinner size="sm" label="Loading your lists" />
            </div>
          )}
          {!loading && error && (
            <p className="px-4 py-4 text-[13px] text-state-danger font-body italic">
              Couldn&rsquo;t load your lists. Try again.
            </p>
          )}
          {!loading && !error && !createMode && lists && lists.length === 0 && (
            <p className="px-4 py-4 text-[13px] text-prose-secondary font-body italic">
              No lists yet. Create one to start collecting.
            </p>
          )}
          {!loading && !error && !createMode && lists && lists.length > 0 && (
            <ul className="max-h-72 overflow-y-auto py-1">
              {lists.map((list) => {
                const isMember = list.itemKeys.includes(itemKey);
                const isBusy = busyListId === list._id;
                return (
                  <li key={list._id} role="none">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => toggleMembership(list)}
                      disabled={isBusy}
                      aria-pressed={isMember}
                      className="w-full flex items-center justify-between gap-3 px-4 py-2 text-left font-body text-[14px] text-prose-secondary hover:bg-bg-hover hover:text-prose-primary transition-colors duration-200 focus:outline-none focus-visible:bg-bg-hover focus-visible:text-prose-primary disabled:opacity-50"
                    >
                      <span className="truncate">{list.name}</span>
                      <span
                        className={`shrink-0 text-[14px] ${
                          isMember ? 'text-lavender' : 'text-prose-muted'
                        }`}
                        aria-hidden="true"
                      >
                        {isMember ? '✓' : ''}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {!loading && !error && !createMode && (
            <div className="border-t-[0.5px] border-border-subtle">
              <button
                type="button"
                role="menuitem"
                onClick={() => setCreateMode(true)}
                className="w-full px-4 py-3 text-left font-body text-[14px] text-lavender hover:bg-bg-hover transition-colors duration-200 focus:outline-none focus-visible:bg-bg-hover"
              >
                + New list
              </button>
            </div>
          )}
          {createMode && (
            <div className="p-4 space-y-3">
              <label className="block text-[11px] text-prose-tertiary uppercase tracking-[0.1em] font-body font-medium">
                List name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={80}
                autoFocus
                placeholder="Comfort films and rainy-day reads"
                className="w-full bg-bg-elevated border-[0.5px] border-border-subtle rounded-lg text-prose-primary placeholder:text-prose-tertiary px-3 py-2 text-[14px] font-body focus:outline-none focus:border-lavender"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreate();
                  }
                }}
              />
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setCreateMode(false);
                    setNewName('');
                  }}
                  disabled={creating}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleCreate}
                  disabled={creating || newName.trim().length === 0}
                >
                  {creating ? 'Creating…' : 'Create + add'}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
