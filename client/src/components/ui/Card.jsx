// Per DESIGN_SYSTEM.md §7.2.
// Variants: default | interactive | elevated
// Padding:  sm | md (default) | lg | feature
// `as` prop renders a custom element/component (e.g., Link).

const VARIANTS = {
  default: 'bg-bg-surface',
  interactive:
    'bg-bg-surface hover:-translate-y-[3px] hover:border-border-muted cursor-pointer',
  elevated: 'bg-bg-elevated',
};

const PADDINGS = {
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
  feature: 'p-14',
};

export default function Card({
  variant = 'default',
  padding = 'md',
  as: Component = 'div',
  className = '',
  children,
  ...rest
}) {
  const base =
    'border-[0.5px] border-border-subtle rounded-xl transition-[transform,border-color] duration-300 ease-gentle';
  const variantClass = VARIANTS[variant] ?? VARIANTS.default;
  const paddingClass = PADDINGS[padding] ?? PADDINGS.md;

  return (
    <Component
      className={`${base} ${variantClass} ${paddingClass} ${className}`.trim()}
      {...rest}
    >
      {children}
    </Component>
  );
}
