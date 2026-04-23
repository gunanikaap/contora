// Per DESIGN_SYSTEM.md §7.4.
// Generic chip for short categorical labels (≤ ~20 chars).
// Variants: default | cyan | lavender

const VARIANTS = {
  default: 'bg-bg-elevated text-prose-secondary',
  cyan: 'bg-cyan-accent/10 text-cyan-accent',
  lavender: 'bg-lavender/15 text-lavender',
};

export default function Chip({ variant = 'default', className = '', children }) {
  const base =
    'inline-flex items-center font-body font-medium uppercase tracking-[0.12em] text-[10px] px-[9px] py-[3px] rounded-full';
  const variantClass = VARIANTS[variant] ?? VARIANTS.default;

  return (
    <span className={`${base} ${variantClass} ${className}`.trim()}>
      {children}
    </span>
  );
}
