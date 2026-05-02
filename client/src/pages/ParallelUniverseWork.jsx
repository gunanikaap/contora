import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { variantsApi } from '../api/variants.js';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Textarea from '../components/ui/Textarea.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import VariantCard from '../components/VariantCard.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import {
  PROMPT_MIN,
  PROMPT_MAX,
  CONTENT_MIN,
  CONTENT_MAX,
  PROMPT_PLACEHOLDERS,
} from '../utils/variantLimits.js';

// Per-work variants page. Counterpart to ParallelUniverseModal — same
// list-then-write rhythm, but as a routable page with browser-native
// scroll and no modal chrome. The legacy modal stays alive on the four
// detail pages until Phase B swaps those buttons to navigate here.
//
// Work-title sourcing chain (most-specific to most-general):
//   1. location.state.workTitle  — the entry from a detail page in
//      Phase B will pass this via navigate(path, { state: { workTitle } })
//   2. variants[0]?.workTitle    — every variant carries the title at
//      create time, so any non-empty list gives us the title for free
//   3. null                      — direct-URL load with no variants yet;
//      heading falls back to a generic "Imagine variations" copy

const VALID_WORK_TYPES = new Set(['movie', 'tv', 'anime', 'book']);

function detailsPathFor(workType, workId) {
  if (workType === 'tv')    return `/tv/${workId}`;
  if (workType === 'anime') return `/anime/${workId}`;
  if (workType === 'book')  return `/books/${workId}`;
  return `/movies/${workId}`;
}

export default function ParallelUniverseWork() {
  const { workType, workId } = useParams();
  const location = useLocation();
  const { showSuccess, showError } = useToast();

  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [mode, setMode] = useState('list');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ prompt: '', content: '', isPublic: true });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const abortRef = useRef(null);
  const formSectionRef = useRef(null);

  const validType = VALID_WORK_TYPES.has(workType);

  const titleFromState = location.state?.workTitle;
  const titleFromVariants = variants[0]?.workTitle;
  const workTitle = titleFromState ?? titleFromVariants ?? null;
  const detailsHref = detailsPathFor(workType, workId);

  // Stable per-mount placeholder so each visit gets a different prompt
  // example but it doesn't shuffle on every keystroke.
  const promptPlaceholder = useMemo(
    () => PROMPT_PLACEHOLDERS[Math.floor(Math.random() * PROMPT_PLACEHOLDERS.length)],
    []
  );

  useEffect(() => {
    if (!validType) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(false);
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
  }, [workType, workId, validType]);

  function startWrite() {
    setMode('write');
    setForm({ prompt: '', content: '', isPublic: true });
    setFormError('');
    setEditingId(null);
    setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  }

  function startEdit(variant) {
    setMode('edit');
    setEditingId(variant.id);
    setForm({
      prompt: variant.prompt ?? '',
      content: variant.content ?? '',
      isPublic: !!variant.isPublic,
    });
    setFormError('');
    setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  }

  function cancelForm() {
    setMode('list');
    setEditingId(null);
    setForm({ prompt: '', content: '', isPublic: true });
    setFormError('');
  }

  async function handleSubmit(e) {
    e?.preventDefault?.();
    if (submitting) return;

    const prompt = form.prompt.trim();
    const content = form.content.trim();
    if (prompt.length < PROMPT_MIN || prompt.length > PROMPT_MAX) {
      setFormError(`The 'what if' must be ${PROMPT_MIN}–${PROMPT_MAX} characters.`);
      return;
    }
    if (content.length < CONTENT_MIN || content.length > CONTENT_MAX) {
      setFormError(`The variation must be ${CONTENT_MIN}–${CONTENT_MAX} characters.`);
      return;
    }

    // Server requires workTitle. The fallback chain (location.state →
    // variants[0]) resolves to null on direct-URL visits to a work with
    // no existing variants. In that case we can't honestly submit —
    // direct the user back to the detail page. Edit doesn't need this
    // guard; the server keeps the original title.
    if (mode === 'write' && !workTitle) {
      setFormError(
        "We need the work's title to save your variation. Open this page from the work's detail page first."
      );
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      if (mode === 'edit' && editingId) {
        const res = await variantsApi.update(editingId, {
          prompt,
          content,
          isPublic: form.isPublic,
        });
        const updated = res.data?.variant;
        if (updated) {
          setVariants((list) => list.map((v) => (v.id === editingId ? updated : v)));
        }
        showSuccess('Changes saved.');
      } else {
        const res = await variantsApi.create({
          workType,
          workId: String(workId),
          workTitle: workTitle ?? '',
          prompt,
          content,
          isPublic: form.isPublic,
        });
        const created = res.data?.variant;
        if (created) {
          setVariants((list) => [created, ...list]);
        }
        showSuccess('Variation imagined.');
      }
      cancelForm();
    } catch (err) {
      const serverMsg = err?.response?.data?.error
        ?? err?.response?.data?.errors?.[0]?.msg
        ?? "Couldn't save. Try again.";
      setFormError(serverMsg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTogglePrivacy(variant) {
    if (busyId) return;
    setBusyId(variant.id);
    try {
      const res = await variantsApi.update(variant.id, { isPublic: !variant.isPublic });
      const updated = res.data?.variant;
      if (updated) {
        setVariants((list) => list.map((v) => (v.id === variant.id ? updated : v)));
      }
    } catch {
      showError("Couldn't update privacy. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    const id = confirmDeleteId;
    if (!id) return;
    setConfirmDeleteId(null);
    setBusyId(id);
    try {
      await variantsApi.remove(id);
      setVariants((list) => list.filter((v) => v.id !== id));
      showSuccess('Variation deleted.');
    } catch {
      showError("Couldn't delete. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  if (!validType) {
    return (
      <div className="max-w-[800px] mx-auto px-5 md:px-8 py-10 md:py-14">
        <p className="text-prose-secondary font-body italic text-center py-16">
          That&rsquo;s not a path we know.{' '}
          <Link to="/parallel" className="text-lavender hover:text-lavender-hover transition-colors duration-200">
            Back to the parallel universe
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-[800px] mx-auto px-5 md:px-8 py-10 md:py-14 space-y-10">
      <header className="space-y-3">
        <Link
          to={detailsHref}
          className="inline-flex items-center gap-1 text-[13px] text-prose-tertiary hover:text-prose-secondary font-body transition-colors duration-200"
        >
          ← Back to {workTitle ?? 'the work'}
        </Link>
        <h1 className="font-display text-[26px] md:text-[28px] text-prose-primary tracking-[-0.01em]">
          What if&hellip;
        </h1>
        {workTitle ? (
          <p className="text-[14px] md:text-[15px] text-prose-secondary font-body italic leading-relaxed">
            Variations on <span className="text-prose-primary not-italic">{workTitle}</span>.
          </p>
        ) : (
          <p className="text-[14px] md:text-[15px] text-prose-secondary font-body italic leading-relaxed">
            Imagine how this story could have gone differently.
          </p>
        )}
      </header>

      {mode === 'list' && (
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[18px] text-prose-primary">
              {variants.length === 0
                ? 'No variations yet'
                : `${variants.length} ${variants.length === 1 ? 'variation' : 'variations'}`}
            </h2>
            <Button variant="primary" size="md" onClick={startWrite}>
              Write your own &rarr;
            </Button>
          </div>

          {loading && (
            <div className="py-10 flex justify-center">
              <Spinner label="Loading variations" />
            </div>
          )}

          {!loading && error && (
            <p className="text-state-danger font-body italic text-[14px] text-center py-6">
              Couldn&rsquo;t load variations. Refresh and try again.
            </p>
          )}

          {!loading && !error && variants.length === 0 && (
            <p className="text-prose-secondary font-body italic text-[14px] text-center py-8">
              Be the first to imagine.
            </p>
          )}

          {!loading && !error && variants.length > 0 && (
            <ul className="space-y-3">
              {variants.map((variant) => (
                <VariantCard
                  key={variant.id}
                  variant={variant}
                  busy={busyId === variant.id}
                  onEdit={variant.isMine ? () => startEdit(variant) : undefined}
                  onTogglePrivacy={variant.isMine ? () => handleTogglePrivacy(variant) : undefined}
                  onDelete={variant.isMine ? () => setConfirmDeleteId(variant.id) : undefined}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {(mode === 'write' || mode === 'edit') && (
        <section ref={formSectionRef} className="space-y-5">
          <h2 className="font-display text-[18px] text-prose-primary">
            {mode === 'edit' ? 'Edit your variation' : 'Imagine a variation'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            {formError && (
              <p className="text-[14px] text-state-danger font-body" role="alert">
                {formError}
              </p>
            )}

            <Input
              id="variant-prompt"
              label="The 'what if'"
              value={form.prompt}
              onChange={(e) => setForm((f) => ({ ...f, prompt: e.target.value }))}
              placeholder={promptPlaceholder}
              maxLength={PROMPT_MAX}
            />

            <Textarea
              id="variant-content"
              label="The variation"
              rows={6}
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              placeholder="Imagine how this story could have gone differently…"
              maxLength={CONTENT_MAX}
              showCounter
            />

            <label className="flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.isPublic}
                onChange={(e) => setForm((f) => ({ ...f, isPublic: e.target.checked }))}
                className="w-4 h-4 accent-lavender"
              />
              <span className="text-[13px] text-prose-secondary font-body">
                {form.isPublic ? 'Share publicly' : 'Keep private'}
              </span>
            </label>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={cancelForm}
                disabled={submitting}
                className="text-[13px] text-prose-tertiary hover:text-prose-secondary font-body transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                &larr; Back to variations
              </button>
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting
                  ? (mode === 'edit' ? 'Saving…' : 'Imagining…')
                  : (mode === 'edit' ? 'Save changes' : 'Imagine it')}
              </Button>
            </div>
          </form>
        </section>
      )}

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="Delete this variation?"
        message="It can't be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
