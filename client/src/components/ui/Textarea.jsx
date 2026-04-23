import { useId } from 'react';

// Per DESIGN_SYSTEM.md §7.3.
// Same shape as Input + resize-y, min-height 84px, optional char counter.
// Pass `value` (controlled) for the counter to count correctly.

export default function Textarea({
  label,
  error,
  className = '',
  id: providedId,
  disabled = false,
  maxLength,
  showCounter = false,
  value,
  ...rest
}) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const length = typeof value === 'string' ? value.length : 0;

  const baseTextarea =
    'block w-full bg-bg-elevated border-[0.5px] rounded-lg text-prose-primary placeholder:text-prose-tertiary px-4 py-[14px] text-[14px] font-body transition-colors duration-200 ease-gentle focus:outline-none resize-y min-h-[84px]';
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
      <textarea
        id={id}
        disabled={disabled}
        maxLength={maxLength}
        value={value}
        className={`${baseTextarea} ${stateClasses} ${disabledClasses}`.trim()}
        {...rest}
      />
      <div className="flex items-center justify-between mt-1">
        {error ? (
          <p className="text-[11px] text-state-danger font-body">{error}</p>
        ) : (
          <span />
        )}
        {showCounter && maxLength != null && (
          <p className="text-[11px] text-prose-muted font-body text-right">
            {length} / {maxLength}
          </p>
        )}
      </div>
    </div>
  );
}
