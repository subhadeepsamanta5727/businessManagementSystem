import { Loader2 } from 'lucide-react';

/**
 * Standard primary submit button with clear hover, disabled cursor,
 * and loading spinner feedback to prevent double submissions.
 */
export default function SubmitButton({
  loading = false,
  disabled = false,
  loadingText = 'Saving...',
  icon: Icon = null,
  className = 'px-5 py-1.5 text-xs',
  children,
  ...props
}) {
  const isDisabled = Boolean(loading || disabled);

  return (
    <button
      type="submit"
      disabled={isDisabled}
      aria-busy={loading}
      className={`btn-primary inline-flex items-center justify-center gap-1.5 font-semibold ${className}`}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>{loadingText}</span>
        </>
      ) : (
        <>
          {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
          <span>{children}</span>
        </>
      )}
    </button>
  );
}
