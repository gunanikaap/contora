import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { variantsApi } from '../api/variants.js';
import { useToast } from './ui/Toast.jsx';
import Button from './ui/Button.jsx';
import Input from './ui/Input.jsx';
import Textarea from './ui/Textarea.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import Spinner from './ui/Spinner.jsx';
import VariantCard from './VariantCard.jsx';

const PROMPT_MIN = 3;
const PROMPT_MAX = 200;
const CONTENT_MIN = 10;
const CONTENT_MAX = 1500;

const PROMPT_PLACEHOLDERS = [
  'What if Titanic had a different ending?',
  'What if this anime were set in space?',
  'What if Frodo never made it to Mordor?',
  'What if this book ended at chapter 5?',
];

function pickPlaceholder() {
  return PROMPT_PLACEHOLDERS[Math.floor(Math.random() * PROMPT_PLACEHOLDERS.length)];
}

export default function ParallelUniverseModal({
  workType,
  workId,
  workTitle,
  initialVariant = null,
  onSaved = null,
  onClose,
}) {
  const isStandaloneEdit = Boolean(initialVariant);

  const titleId = useId();
  const promptInputId = useId();
  const contentInputId = useId();
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const triggerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const abortRef = useRef(null);

  // Standalone edit (from the hub) skips the list and starts in edit mode
  // with the form pre-filled. The detail-page flow keeps the original
  // list -> write/edit -> back-to-list rhythm.
  const [mode, setMode] = useState(isStandaloneEdit ? 'edit' : 'list');
  const [editingId, setEditingId] = useState(initialVariant?.id ?? null);
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(!isStandaloneEdit);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [form, setForm] = useState(
    initialVariant
      ? {
          prompt: initialVariant.prompt,
          content: initialVariant.content,
          isPublic: initialVariant.isPublic,
        }
      : { prompt: '', content: '', isPublic: true }
  );
  const [formError, setFormError] = useState(null);
  const promptPlaceholder = useMemo(() => pickPlaceholder(), []);

  const { showSuccess, showError } = useToast();

  // Initial fetch + abort on unmount. Skipped in standalone-edit mode —
  // there's no list to populate.
  useEffect(() => {
    if (isStandaloneEdit) return undefined;
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    variantsApi
      .listForWork({ workType, workId }, { signal: controller.signal })
      .then((res) => {
        const list = Array.isArray(res.data?.variants) ? res.data.variants : [];
        setVariants(list);
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.name === 'SessionExpiredError') return;
        setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [workType, workId, isStandaloneEdit]);

  // Capture trigger element for focus restore when modal closes.
  useEffect(() => {
    triggerRef.current = document.activeElement;
    return () => {
      if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
        triggerRef.current.focus();
      }
    };
  }, []);

  // Initial focus per mode. List mode → close button. Write/edit → prompt input.
  useEffect(() => {
    const t = setTimeout(() => {
      if (mode === 'list') {
        closeButtonRef.current?.focus();
      } else {
        document.getElementById(promptInputId)?.focus();
      }
    }, 0);
    return () => clearTimeout(t);
  }, [mode, promptInputId]);

  // Escape closes (unless saving). Tab cycles within the dialog.
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') {
        if (submitting || busyId) return;
        if (confirmDeleteId) {
          setConfirmDeleteId(null);
          return;
        }
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [submitting, busyId, confirmDeleteId]);

  function startWrite() {
    setForm({ prompt: '', content: '', isPublic: true });
    setFormError(null);
    setEditingId(null);
    setMode('write');
  }

  function startEdit(variant) {
    setForm({
      prompt: variant.prompt,
      content: variant.content,
      isPublic: variant.isPublic,
    });
    setFormError(null);
    setEditingId(variant.id);
    setMode('edit');
  }

  function cancelForm() {
    if (isStandaloneEdit) {
      onCloseRef.current();
      return;
    }
    setForm({ prompt: '', content: '', isPublic: true });
    setFormError(null);
    setEditingId(null);
    setMode('list');
  }

  async function handleSubmit(e) {
    e?.preventDefault?.();
    const prompt = form.prompt.trim();
    const content = form.content.trim();
    if (prompt.length < PROMPT_MIN || prompt.length > PROMPT_MAX) {
      setFormError(`Prompt must be between ${PROMPT_MIN} and ${PROMPT_MAX} characters.`);
      return;
    }
    if (content.length < CONTENT_MIN || content.length > CONTENT_MAX) {
      setFormError(`Variation must be between ${CONTENT_MIN} and ${CONTENT_MAX} characters.`);
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      if (mode === 'edit' && editingId) {
        const res = await variantsApi.update(editingId, {
          prompt,
          content,
          isPublic: form.isPublic,
        });
        const updated = res.data?.variant;
        if (isStandaloneEdit) {
          showSuccess('Changes saved.');
          onSaved?.(updated);
          onCloseRef.current();
          return;
        }
        setVariants((prev) => prev.map((v) => (v.id === editingId ? updated : v)));
        showSuccess('Changes saved.');
      } else {
        const res = await variantsApi.create({
          workType,
          workId: String(workId),
          workTitle,
          prompt,
          content,
          isPublic: form.isPublic,
        });
        const created = res.data?.variant;
        if (created) setVariants((prev) => [created, ...prev]);
        showSuccess('Variation imagined.');
      }
      cancelForm();
    } catch (err) {
      const msg = err?.response?.data?.error
        ?? (err?.response?.data?.errors?.[0]?.msg ?? null)
        ?? 'Couldn’t save. Try again.';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTogglePrivacy(variant) {
    setBusyId(variant.id);
    try {
      const res = await variantsApi.update(variant.id, { isPublic: !variant.isPublic });
      const updated = res.data?.variant;
      setVariants((prev) => prev.map((v) => (v.id === variant.id ? updated : v)));
    } catch {
      showError('Couldn’t update privacy. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteId) return;
    const id = confirmDeleteId;
    setBusyId(id);
    setConfirmDeleteId(null);
    try {
      await variantsApi.remove(id);
      setVariants((prev) => prev.filter((v) => v.id !== id));
      showSuccess('Variation deleted.');
    } catch {
      showError('Couldn’t delete. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 backdrop-blur-[10px] overflow-y-auto"
        style={{ backgroundColor: 'rgba(10, 11, 20, 0.7)' }}
        onClick={submitting || busyId ? undefined : onClose}
      >
        <div
          ref={dialogRef}
          className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-6 sm:p-8 max-w-[640px] w-full my-8 space-y-5"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h3
                id={titleId}
                className="font-display italic text-[24px] text-prose-primary leading-[1.2]"
              >
                Imagine variations
              </h3>
              <p className="text-[13px] text-prose-tertiary font-body">
                What if this story went a different way?
              </p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              disabled={submitting || Boolean(busyId)}
              aria-label="Close"
              className="text-prose-tertiary hover:text-prose-primary transition-colors duration-200 text-[20px] leading-none w-5 h-5 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ×
            </button>
          </div>

          {mode === 'list' && (
            <>
              <Button variant="primary" size="md" onClick={startWrite}>
                Write your own →
              </Button>

              {loading && (
                <div className="py-10 flex justify-center">
                  <Spinner label="Loading variations" />
                </div>
              )}

              {!loading && error && (
                <p className="text-state-danger font-body italic text-[14px] text-center py-6">
                  Couldn&rsquo;t load variations. Close and try again.
                </p>
              )}

              {!loading && !error && variants.length === 0 && (
                <p className="text-prose-secondary font-body italic text-[14px] text-center py-8">
                  No variations yet. Imagine the first one.
                </p>
              )}

              {!loading && !error && variants.length > 0 && (
                <ul className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                  {variants.map((variant) => (
                    <VariantCard
                      key={variant.id}
                      variant={variant}
                      busy={busyId === variant.id}
                      onEdit={() => startEdit(variant)}
                      onTogglePrivacy={() => handleTogglePrivacy(variant)}
                      onDelete={() => setConfirmDeleteId(variant.id)}
                    />
                  ))}
                </ul>
              )}
            </>
          )}

          {(mode === 'write' || mode === 'edit') && (
            <form onSubmit={handleSubmit} className="space-y-5">
              {formError && (
                <p className="text-[14px] text-state-danger font-body">{formError}</p>
              )}

              <Input
                id={promptInputId}
                label="The 'what if'"
                value={form.prompt}
                onChange={(e) => setForm((f) => ({ ...f, prompt: e.target.value }))}
                placeholder={promptPlaceholder}
                maxLength={PROMPT_MAX}
              />

              <Textarea
                id={contentInputId}
                label="The variation"
                rows={6}
                value={form.content}
                onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                placeholder="Imagine how this story could have gone differently…"
                maxLength={CONTENT_MAX}
                showCounter
              />

              <label className="flex items-center gap-3 text-[14px] text-prose-secondary font-body cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.isPublic}
                  onChange={(e) => setForm((f) => ({ ...f, isPublic: e.target.checked }))}
                  className="w-4 h-4 accent-lavender"
                />
                {form.isPublic ? 'Share publicly' : 'Keep private'}
              </label>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={cancelForm}
                  disabled={submitting}
                  className="text-[13px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  ← Back to variations
                </button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={submitting}
                >
                  {submitting
                    ? (mode === 'edit' ? 'Saving…' : 'Imagining…')
                    : (mode === 'edit' ? 'Save changes' : 'Imagine it')}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete this variation?"
        message="It can't be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </>
  );
}
