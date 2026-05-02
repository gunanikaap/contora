import { useState } from 'react';
import ConfirmDialog from '../ConfirmDialog.jsx';
import ReportVariantReplyDialog from './ReportVariantReplyDialog.jsx';
import { relativeTime } from '../../utils/relativeTime.js';

// Mirrors CommentCard with the cuts:
//   - no edit (server has no edit endpoint for replies)
//   - no like (no like model for replies)
//   - no nested-reply affordance (single-level threading)
//
// Hidden + isMine: shows owner banner + body grayed (so the author can
// see their reply is under review and edit / delete it).
// Hidden + !isMine: shouldn't reach here — the server-side visibility
// filter excludes hidden non-own replies from the list payload.

export default function VariantReplyCard({ reply, currentUser, onDelete, onReport, busy = false }) {
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const authorName = reply.author?.username ?? 'Unknown';
  const isMine = reply.isMine;
  const isHidden = reply.isHidden;

  return (
    <li className="space-y-1.5 py-3 border-t-[0.5px] border-border-subtle/40 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-2 text-[12px] text-prose-tertiary font-body flex-wrap">
        <span className="text-prose-secondary font-medium">@{authorName}</span>
        <span aria-hidden="true">·</span>
        <span>{relativeTime(reply.createdAt)}</span>
        {isHidden && isMine && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-state-warning italic">Hidden &mdash; under review</span>
          </>
        )}
      </div>

      <p className={`text-[14px] font-body whitespace-pre-wrap break-words ${
        isHidden && isMine ? 'text-prose-muted' : 'text-prose-primary'
      }`}>
        {reply.body}
      </p>

      {currentUser && !isHidden && (
        <div className="flex items-center gap-3 text-[12px] text-prose-tertiary font-body pt-0.5">
          {isMine ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={busy}
              className="hover:text-state-danger transition-colors duration-200 disabled:opacity-50"
            >
              Delete
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              disabled={busy}
              className="hover:text-prose-secondary transition-colors duration-200 disabled:opacity-50"
            >
              Report
            </button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete this reply?"
        message="This can't be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        variant="danger"
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          onDelete(reply.id);
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      <ReportVariantReplyDialog
        open={reportOpen}
        onSubmit={async ({ reason, note }) => {
          await onReport(reply.id, { reason, note });
          setReportOpen(false);
        }}
        onCancel={() => setReportOpen(false)}
      />
    </li>
  );
}
