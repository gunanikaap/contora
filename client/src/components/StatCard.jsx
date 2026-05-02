// Shared stat card used on the public profile pages — both the token-based
// ProfileShare (/share/profile/:token) and the by-username UserProfile
// (/users/:username). Lifted from ProfileShare's local component when
// UserProfile became its second consumer.
//
// Props:
//   cell  — { key, icon, label } where icon is an emoji string and label
//           is the small uppercase caption below the numeral.
//   count — the numeric value rendered as a large display numeral. Zero
//           values render in a muted color so an empty profile reads as
//           dim rather than alarming.
export default function StatCard({ cell, count }) {
  const numeralColor = count === 0 ? 'text-prose-muted' : 'text-prose-primary';
  return (
    <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-5 md:p-6 text-center">
      <div className="text-lg mb-2 opacity-60" aria-hidden="true">{cell.icon}</div>
      <div className={`font-display font-light text-[32px] md:text-[40px] leading-none mb-2 ${numeralColor}`}>
        {count}
      </div>
      <div className="text-[11px] md:text-[12px] text-prose-secondary uppercase tracking-[0.08em] font-body font-medium">
        {cell.label}
      </div>
    </div>
  );
}
