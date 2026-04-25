// Per DESIGN_SYSTEM.md §7.1.
// Variants: primary | secondary | ghost | destructive
// Sizes:    sm | md (default) | lg
// `as` prop renders a custom element/component (e.g., Link). When `as`
// is anything other than 'button', the `type` attribute is dropped.

const VARIANTS = {
  primary:
    'bg-lavender text-bg-deep hover:bg-lavender-hover disabled:hover:bg-lavender',
  secondary:
    'bg-transparent text-prose-primary border-[0.5px] border-border-muted hover:border-prose-secondary disabled:hover:border-border-muted',
  ghost:
    'bg-transparent text-prose-secondary hover:text-prose-primary disabled:hover:text-prose-secondary',
  destructive:
    'bg-transparent text-state-danger border-[0.5px] border-state-danger hover:bg-state-danger/10 disabled:hover:bg-transparent',
};

const SIZES = {
  sm: 'text-[13px] px-4 py-[9px]',
  md: 'text-[14px] px-[22px] py-[11px]',
  lg: 'text-[15px] px-7 py-[13px]',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  as: Component = 'button',
  type,
  className = '',
  children,
  ...rest
}) {
  const base =
    'inline-flex items-center justify-center font-body font-medium tracking-[0.01em] rounded-lg transition-colors duration-200 ease-gentle disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender';
  const variantClass = VARIANTS[variant] ?? VARIANTS.primary;
  const sizeClass = SIZES[size] ?? SIZES.md;

  // Only native <button> elements take a `type` attribute. When rendering
  // as Link/'a'/etc., we drop it so React doesn't warn about an unknown DOM
  // attribute. Default to 'button' when actually rendering a <button>, so
  // we don't accidentally submit forms.
  const typeProp = Component === 'button' ? { type: type ?? 'button' } : {};

  return (
    <Component
      {...typeProp}
      className={`${base} ${variantClass} ${sizeClass} ${className}`.trim()}
      {...rest}
    >
      {children}
    </Component>
  );
}
