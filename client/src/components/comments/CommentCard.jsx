import { useEffect, useRef, useState } from 'react';
import { Heart, Reply, Pencil, Trash2, Flag } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../ui/Button.jsx';
import { COMMENT_MAX_LENGTH, EDIT_WINDOW_MS } from '../../utils/commentLimits.js';
import { relativeTime } from '../../utils/relativeTime.js';

const SAVED_FLASH_MS = 1500;

// Single comment renderer. Used for both top-level comments and replies —
// the `isReply` prop only affects spacing/indent treatment when nested
// inside a thread (the parent CommentList handles thread layout in 3D-ii).
//
// Props:
//   comment           — the wire-format comment object from useComments
//   isReply           — boolean; when true, the card uses smaller padding
//                       and no "Reply" button (one-level threading only)
//   onReplyClick(id)  — opens the reply composer in the parent (3E)
//   onEdit(id, body)  — fire-and-confirm save through useComments.editComment
//   onDelete(id)      — parent decides whether to confirm; we just signal
//   onReport(id)      — parent opens ReportCommentDialog (3D-ii)
//   onToggleLike(id)  — parent's optimistic-update mutator from useComments
//
// Three branches: tombstone, edit mode, read mode. Hidden-pending-review
// owner banner overlays read mode.

export default function CommentCard({
  comment,
  isReply = false,
  onReplyClick,
  onEdit,
  onDelete,
  onReport,
  onToggleLike,
}) {
  const { user } = useAuth();
  const isLoggedIn = Boolean(user);

  // Edit state — adapted from RatingNoteField. Two states only since
  // comments can't be empty post-create.
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(comment.body);
  const [originalAtEditStart, setOriginalAtEditStart] = useState(comment.body);
  const [isSaving, setIsSaving] = useState(false);
  const [justSavedAt, setJustSavedAt] = useState(null);
  const [editError, setEditError] = useState(null);
  const flashTimerRef = useRef(null);
  const textareaRef = useRef(null);

  // Re-sync local state when parent's comment.body changes (after a successful
  // edit, the hook updates the array, this comment gets re-rendered, the
  // local state needs to follow).
  useEffect(() => {
    setValue(comment.body);
    setIsEditing(false);
    setOriginalAtEditStart(comment.body);
  }, [comment.body]);

  // Auto-grow on edit mode entry.
  useEffect(() => {
    if (!isEditing || !textareaRef.current) return;
    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
  }, [isEditing, value]);

  // Cleanup flash timer on unmount.
  useEffect(() => () => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
  }, []);

  // ─── Branch 1: tombstone ─────────────────────────────────────────
  if (comment.isDeleted) {
    return (
      <article className={`${isReply ? 'py-3' : 'py-4'}`}>
        <header className="flex items-baseline gap-2 mb-1">
          <span className="text-[13px] font-body text-prose-muted italic">
            [deleted]
          </span>
          <span className="text-[12px] font-body text-prose-muted">
            · {relativeTime(comment.createdAt)}
          </span>
        </header>
      </article>
    );
  }

  // ─── Edit-window check ───────────────────────────────────────────
  const ageMs = Date.now() - new Date(comment.createdAt).getTime();
  const withinEditWindow = ageMs <= EDIT_WINDOW_MS;
  const canEdit = comment.isMine && withinEditWindow && !comment.isHidden;
  const canDelete = comment.isMine;
  const canReport = isLoggedIn && !comment.isMine;
  const canReply = isLoggedIn && !isReply;

  // ─── Edit mode handlers ─────────────────────────────────────────
  function handleEnterEdit() {
    setOriginalAtEditStart(comment.body);
    setValue(comment.body);
    setIsEditing(true);
    setEditError(null);
    setJustSavedAt(null);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
  }

  function handleCancelEdit() {
    setValue(originalAtEditStart);
    setEditError(null);
    setJustSavedAt(null);
    setIsEditing(false);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
  }

  async function handleSaveEdit() {
    const trimmed = value.trim();
    if (!trimmed || trimmed === comment.body || isSaving) return;
    setIsSaving(true);
    setEditError(null);
    try {
      await onEdit(comment.id, trimmed);
      setJustSavedAt(Date.now());
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        setJustSavedAt(null);
        setIsEditing(false);
      }, SAVED_FLASH_MS);
    } catch (err) {
      const message =
        err?.response?.data?.error
        ?? err?.response?.data?.errors?.[0]?.msg
        ?? "Couldn't save. Try again.";
      setEditError(message);
    } finally {
      setIsSaving(false);
    }
  }

  const saveLabel = isSaving
    ? 'Saving…'
    : justSavedAt
      ? 'Saved'
      : 'Save';

  const trimmedValue = value.trim();
  const canSave =
    !isSaving
    && trimmedValue.length > 0
    && trimmedValue.length <= COMMENT_MAX_LENGTH
    && trimmedValue !== comment.body;

  // ─── Header (used by both edit and read modes) ───────────────────
  const header = (
    <header className="flex items-baseline gap-2 mb-1.5">
      <span className="text-[14px] font-body font-medium text-prose-primary">
        @{comment.author.username ?? 'unknown'}
      </span>
      <span className="text-[12px] font-body text-prose-muted">
        · {relativeTime(comment.createdAt)}
      </span>
      {comment.edited && (
        <span className="text-[11px] font-body text-prose-muted italic">
          (edited)
        </span>
      )}
    </header>
  );

  // ─── Branch 2: edit mode ─────────────────────────────────────────
  if (isEditing) {
    return (
      <article className={`${isReply ? 'py-3' : 'py-4'}`}>
        {header}
        <textarea
          ref={textareaRef}
          rows={3}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={COMMENT_MAX_LENGTH}
          disabled={isSaving}
          className={[
            'block w-full bg-bg-elevated border-[0.5px] rounded-lg',
            'text-prose-primary placeholder:text-prose-tertiary',
            'px-4 py-[10px] text-[14px] font-body',
            'transition-colors duration-200 ease-gentle focus:outline-none resize-none',
            editError
              ? 'border-state-danger focus:border-state-danger'
              : 'border-border-subtle focus:border-lavender',
          ].join(' ')}
        />
        {editError && (
          <p className="text-[11px] text-state-danger font-body mt-1">{editError}</p>
        )}
        <div className="flex items-center justify-between mt-2" role="status" aria-live="polite">
          <div className="flex gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={handleSaveEdit}
              disabled={!canSave}
            >
              {saveLabel}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCancelEdit}
              disabled={isSaving}
            >
              Cancel
            </Button>
          </div>
          <span className="text-[11px] text-prose-muted font-body">
            {value.length} / {COMMENT_MAX_LENGTH}
          </span>
        </div>
      </article>
    );
  }

  // ─── Branch 3: read mode (with optional owner-hidden banner) ────
  return (
    <article className={`${isReply ? 'py-3' : 'py-4'}`}>
      {header}
      {comment.isHidden && comment.isMine && (
        <div className="mb-2 px-3 py-2 rounded-lg bg-state-danger/10 border-[0.5px] border-state-danger/30">
          <p className="text-[12px] font-body text-state-danger leading-relaxed">
            Hidden pending review. Only you can see this comment until a moderator restores it.
          </p>
        </div>
      )}
      <p className="text-[14px] font-body text-prose-primary leading-relaxed whitespace-pre-wrap break-words">
        {comment.body}
      </p>

      {/* Action row */}
      <div className="flex items-center gap-1 mt-2 -ml-2">
        {/* Like — always shown to authed users; just shows the count for guests */}
        {isLoggedIn ? (
          <button
            type="button"
            onClick={() => onToggleLike(comment.id)}
            disabled={comment.isHidden}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-prose-tertiary hover:text-prose-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
            aria-label={comment.likedByMe ? 'Unlike' : 'Like'}
          >
            <Heart
              size={16}
              strokeWidth={1.75}
              fill={comment.likedByMe ? 'currentColor' : 'none'}
              className={comment.likedByMe ? 'text-lavender' : ''}
              aria-hidden="true"
            />
            <span className="text-[12px] font-body tabular-nums">
              {comment.likeCount}
            </span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2 py-1 text-prose-tertiary">
            <Heart size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[12px] font-body tabular-nums">
              {comment.likeCount}
            </span>
          </span>
        )}

        {canReply && (
          <button
            type="button"
            onClick={() => onReplyClick(comment.id)}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-prose-tertiary hover:text-prose-primary transition-colors duration-200"
            aria-label="Reply"
          >
            <Reply size={14} strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[12px] font-body">Reply</span>
          </button>
        )}

        {canEdit && (
          <button
            type="button"
            onClick={handleEnterEdit}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-prose-tertiary hover:text-prose-primary transition-colors duration-200"
            aria-label="Edit"
          >
            <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[12px] font-body">Edit</span>
          </button>
        )}

        {canDelete && (
          <button
            type="button"
            onClick={() => onDelete(comment.id)}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-prose-tertiary hover:text-state-danger transition-colors duration-200"
            aria-label="Delete"
          >
            <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[12px] font-body">Delete</span>
          </button>
        )}

        {canReport && (
          <button
            type="button"
            onClick={() => onReport(comment.id)}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-prose-tertiary hover:text-prose-primary transition-colors duration-200"
            aria-label="Report"
          >
            <Flag size={14} strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[12px] font-body">Report</span>
          </button>
        )}
      </div>
    </article>
  );
}
