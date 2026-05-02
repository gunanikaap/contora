import { useId } from 'react';

// Per DESIGN_SYSTEM.md §7.3.
// Accepts native input props via spread; `label` and `error` render the
// design-system label and inline error message above/below.

export default function Input({
  label,
  error,
  prefix,
  className = '',
  id: providedId,
  disabled = false,
  ...rest
}) {
  const generatedId = useId();
  const id = providedId ?? generatedId;

  // Conditional left padding when a prefix is present — clears the
  // absolute-positioned prefix span. Width tuned for "What if" at 14px
  // font-body; longer prefixes would need a wider value (no consumer
  // needs that today).
  const baseInput =
    'block w-full bg-bg-elevated border-[0.5px] rounded-lg text-prose-primary placeholder:text-prose-tertiary py-[14px] text-[14px] font-body transition-colors duration-200 ease-gentle focus:outline-none';
  const paddingClasses = prefix ? 'pl-[72px] pr-4' : 'px-4';
  const stateClasses = error
    ? 'border-state-danger focus:border-state-danger'
    : 'border-border-subtle focus:border-lavender';
  const disabledClasses = disabled
    ? 'text-prose-muted border-border-subtle/50 cursor-not-allowed'
    : '';

  const inputEl = (
    <input
      id={id}
      disabled={disabled}
      className={`${baseInput} ${paddingClasses} ${stateClasses} ${disabledClasses}`.trim()}
      {...rest}
    />
  );

  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={id}
          className="block text-[12px] text-prose-tertiary uppercase tracking-[0.1em] mb-2 font-body font-medium"
        >
          {label}
        </label>
      )}
      {prefix ? (
        <div className="relative">
          <span
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[14px] text-prose-secondary font-body pointer-events-none select-none"
            aria-hidden="true"
          >
            {prefix}
          </span>
          {inputEl}
        </div>
      ) : (
        inputEl
      )}
      {error && <p className="text-[11px] text-state-danger mt-1 font-body">{error}</p>}
    </div>
  );
}
