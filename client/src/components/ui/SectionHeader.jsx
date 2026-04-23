// Per DESIGN_SYSTEM.md §7.9.
// h2 (Fraunces, design-system §3.2 H2 size) on the left,
// optional `meta` text-tertiary on the right.
// Optional `eyebrow` renders as cyan uppercase above the h2.

export default function SectionHeader({ eyebrow, title, meta, className = '' }) {
  return (
    <header className={`mb-10 ${className}`.trim()}>
      {eyebrow && (
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-6">
          {eyebrow}
        </p>
      )}
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-h2 text-prose-primary tracking-[-0.01em]">
          {title}
        </h2>
        {meta && (
          <span className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body shrink-0">
            {meta}
          </span>
        )}
      </div>
    </header>
  );
}
