import { useState, useMemo } from 'react';
import { useComments } from '../../hooks/useComments.js';
import CommentComposer from './CommentComposer.jsx';
import CommentReplyComposer from './CommentReplyComposer.jsx';
import CommentCard from './CommentCard.jsx';
import ReportCommentDialog from './ReportCommentDialog.jsx';
import ConfirmDialog from '../ConfirmDialog.jsx';
import Button from '../ui/Button.jsx';
import Spinner from '../ui/Spinner.jsx';

// Parent shell for the comments section on a detail page. Owns:
//   - dialog state (delete confirmation, report dialog)
//   - thread layout (top-level + nested replies via parentId match)
//   - load-more pagination button
//
// Mounted from detail pages via:
//   <CommentList workType="movie" workId={String(tmdbId)} />
//
// All API + mutation logic lives in useComments. CommentList is just
// presentation + dialog orchestration.

export default function CommentList({ workType, workId }) {
  const {
    topLevel,
    replies,
    loading,
    error,
    hasMore,
    loadMore,
    addComment,
    addReply,
    editComment,
    deleteComment,
    toggleLike,
    reportComment,
  } = useComments(workType, workId);

  // Dialog state. confirmDelete holds the comment under consideration so
  // we can branch the message on whether it has replies. reportingId is
  // a simple id since the dialog only needs that to wire onSubmit.
  const [confirmDelete, setConfirmDelete] = useState(null); // { id, hasReplies } | null
  const [reportingId, setReportingId] = useState(null);
  const [replyingToId, setReplyingToId] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);

  // Group replies by parentId for O(1) lookup during render. Memoized so
  // the map only rebuilds when the replies array reference changes.
  const repliesByParent = useMemo(() => {
    const map = new Map();
    for (const reply of replies) {
      const arr = map.get(reply.parentId) ?? [];
      arr.push(reply);
      map.set(reply.parentId, arr);
    }
    return map;
  }, [replies]);

  // Delete trigger from CommentCard. Open the confirm dialog with
  // hasReplies precomputed so the dialog message can branch.
  function handleDeleteRequest(commentId) {
    const hasReplies = (repliesByParent.get(commentId)?.length ?? 0) > 0;
    setConfirmDelete({ id: commentId, hasReplies });
  }

  async function handleDeleteConfirm() {
    if (!confirmDelete) return;
    const { id } = confirmDelete;
    setConfirmDelete(null);
    try {
      await deleteComment(id);
    } catch (err) {
      // Failure is rare; the optimistic-state path doesn't apply here
      // (delete isn't optimistic, the await is real). On error, surface
      // nothing and let the comment stay — the user will see it didn't
      // disappear and can retry. Could add a toast here later.
      console.error('Delete failed:', err);
    }
  }

  // Wrap loadMore to manage a local loading flag for the button label.
  async function handleLoadMore() {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      await loadMore();
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section className="space-y-6">
      <header className="mb-2">
        <h2 className="font-display text-[26px] tracking-[-0.01em] text-prose-primary">
          Comments
        </h2>
      </header>
      <CommentComposer onSubmit={addComment} />

      {/* Thread list */}
      <div>
        {loading && topLevel.length === 0 && (
          <div className="flex items-center justify-center py-10">
            <Spinner size="md" label="Loading comments" />
          </div>
        )}

        {error && (
          <p className="text-[13px] text-state-danger font-body py-4">
            Couldn&rsquo;t load comments. Refresh to try again.
          </p>
        )}

        {!loading && !error && topLevel.length === 0 && (
          <p className="text-[13px] text-prose-muted font-body italic py-4">
            No comments yet. Be the first.
          </p>
        )}

        {topLevel.length > 0 && (
          <ul className="divide-y divide-border-subtle/30">
            {topLevel.map((comment) => {
              const threadReplies = repliesByParent.get(comment.id) ?? [];
              return (
                <li key={comment.id}>
                  <CommentCard
                    comment={comment}
                    onReplyClick={() => setReplyingToId(comment.id)}
                    onEdit={editComment}
                    onDelete={handleDeleteRequest}
                    onReport={setReportingId}
                    onToggleLike={toggleLike}
                  />
                  {replyingToId === comment.id && (
                    <CommentReplyComposer
                      parentUsername={comment.author.username}
                      onCancel={() => setReplyingToId(null)}
                      onSubmit={async (body) => {
                        const created = await addReply(comment.id, body);
                        setReplyingToId(null);
                        return created;
                      }}
                    />
                  )}
                  {threadReplies.length > 0 && (
                    <ul className="ml-8 mt-1 mb-3 pl-4 border-l-[0.5px] border-border-subtle/40 divide-y divide-border-subtle/20">
                      {threadReplies.map((reply) => (
                        <li key={reply.id}>
                          <CommentCard
                            comment={reply}
                            isReply
                            onReplyClick={() => {}}
                            onEdit={editComment}
                            onDelete={handleDeleteRequest}
                            onReport={setReportingId}
                            onToggleLike={toggleLike}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {hasMore && !loading && (
          <div className="flex justify-center pt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLoadMore}
              disabled={loadingMore}
            >
              {loadingMore ? 'Loading…' : 'Load more comments'}
            </Button>
          </div>
        )}
      </div>

      {/* Delete confirmation. Message branches on hasReplies — when a
          comment has replies it soft-deletes (tombstone), otherwise it
          hard-deletes. The user-visible explanation matches. */}
      <ConfirmDialog
        open={confirmDelete !== null}
        title="Delete this comment?"
        message={
          confirmDelete?.hasReplies
            ? 'Replies underneath will see “[deleted]” in its place.'
            : "It can't be undone."
        }
        confirmLabel="Delete"
        cancelLabel="Keep"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setConfirmDelete(null)}
      />

      {/* Report dialog. The hook's reportComment is the single owner of
          the API call + local-state update; the dialog is a pure form
          that delegates submission via onSubmit. */}
      {reportingId !== null && (
        <ReportCommentDialog
          onClose={() => setReportingId(null)}
          onSubmit={({ reason, note }) =>
            reportComment(reportingId, { reason, note })
          }
          onReported={() => {
            // Hook already updated local state (marked hidden if
            // autoHidden). Nothing else to do here — the dialog will
            // close itself.
          }}
        />
      )}
    </section>
  );
}
