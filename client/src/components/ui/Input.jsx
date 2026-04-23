import { useId } from 'react';

// Per DESIGN_SYSTEM.md §7.3.
// Accepts native input props via spread; `label` and `error` render the
// design-system label and inline error message above/below.

export default function Input({
  label,
  error,
  className = '',
  id: providedId,
  disabled = false,
  ...rest
}) {
  const generatedId = useId();
  const id = providedId ?? generatedId;

  const baseInput =
    'block w-full bg-bg-elevated border-[0.5px] rounded-lg text-prose-primary placeholder:text-prose-tertiary px-4 py-[14px] text-[14px] font-body transition-colors duration-200 ease-gentle focus:outline-none';
  const stateClasses = error
    ? 'border-state-danger focus:border-state-danger'
    : 'border-border-subtle focus:border-lavender';
  const disabledClasses = disabled
    ? 'text-prose-muted border-border-subtle/50 cursor-not-allowed'
    : '';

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
      <input
        id={id}
        disabled={disabled}
        className={`${baseInput} ${stateClasses} ${disabledClasses}`.trim()}
        {...rest}
      />
      {error && <p className="text-[11px] text-state-danger mt-1 font-body">{error}</p>}
    </div>
  );
}
