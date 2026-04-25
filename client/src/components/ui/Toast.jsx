import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

// Bottom-centre toast system. ToastProvider wraps the app and exposes
// useToast() with showSuccess / showError convenience methods. Visual stack
// orders newest at the bottom (closest to viewport edge); auto-dismiss
// pauses on hover and unwinds on Escape.
//
// Two live regions: success uses role="status" aria-live="polite" so it
// won't interrupt assistive tech; error uses role="alert" aria-live=
// "assertive" to break through. Both mirror the visible stack via sr-only
// nodes, so visible markup stays in the accessibility tree without
// double-announcing.

const ToastContext = createContext(null);

const DEFAULT_DURATIONS = {
  success: 3000,
  error: 5000,
};

let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const startTimer = useCallback((id, duration) => {
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      timersRef.current.delete(id);
    }, duration);
    timersRef.current.set(id, timer);
  }, []);

  const showToast = useCallback(
    ({ message, variant = 'success', duration }) => {
      const id = nextId++;
      const finalDuration = duration ?? DEFAULT_DURATIONS[variant] ?? 3000;
      setToasts((prev) => [...prev, { id, message, variant, duration: finalDuration }]);
      startTimer(id, finalDuration);
      return id;
    },
    [startTimer]
  );

  const showSuccess = useCallback(
    (message) => showToast({ message, variant: 'success' }),
    [showToast]
  );
  const showError = useCallback(
    (message) => showToast({ message, variant: 'error' }),
    [showToast]
  );

  const pause = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const resume = useCallback(
    (id) => {
      if (timersRef.current.has(id)) return;
      const toast = toasts.find((t) => t.id === id);
      if (!toast) return;
      startTimer(id, toast.duration);
    },
    [toasts, startTimer]
  );

  // Escape dismisses the most recent toast. Doesn't stopPropagation, so a
  // co-open modal's own Escape handler still fires — matches the precedent
  // of layered dismissable surfaces closing together on Escape.
  useEffect(() => {
    function handleKey(e) {
      if (e.key !== 'Escape') return;
      setToasts((prev) => {
        if (prev.length === 0) return prev;
        const last = prev[prev.length - 1];
        const timer = timersRef.current.get(last.id);
        if (timer) {
          clearTimeout(timer);
          timersRef.current.delete(last.id);
        }
        return prev.slice(0, -1);
      });
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(
    () => () => {
      for (const t of timersRef.current.values()) clearTimeout(t);
      timersRef.current.clear();
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast, showSuccess, showError, dismiss }}>
      {children}
      <ToastContainer
        toasts={toasts}
        onDismiss={dismiss}
        onPause={pause}
        onResume={resume}
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

function ToastContainer({ toasts, onDismiss, onPause, onResume }) {
  const successToasts = toasts.filter((t) => t.variant === 'success');
  const errorToasts = toasts.filter((t) => t.variant === 'error');

  return (
    <>
      <div
        role="region"
        aria-label="Notifications"
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 items-center pointer-events-none"
      >
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onDismiss={onDismiss}
            onPause={onPause}
            onResume={onResume}
          />
        ))}
      </div>
      <div role="status" aria-live="polite" aria-atomic="false" className="sr-only">
        {successToasts.map((t) => (
          <p key={t.id}>{t.message}</p>
        ))}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="false" className="sr-only">
        {errorToasts.map((t) => (
          <p key={t.id}>{t.message}</p>
        ))}
      </div>
    </>
  );
}

function ToastItem({ toast, onDismiss, onPause, onResume }) {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const accentClass =
    toast.variant === 'error' ? 'bg-state-danger' : 'bg-cyan-accent';
  const borderClass =
    toast.variant === 'error' ? 'border-state-danger/40' : 'border-border-subtle';

  return (
    <div
      onMouseEnter={() => onPause(toast.id)}
      onMouseLeave={() => onResume(toast.id)}
      className={`pointer-events-auto bg-bg-elevated border-[0.5px] ${borderClass} rounded-lg pl-4 pr-2 py-3 max-w-md min-w-[240px] flex items-center gap-3 transition-all duration-200 ease-gentle ${
        entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
      }`}
    >
      <span
        aria-hidden="true"
        className={`shrink-0 w-1 self-stretch rounded-full ${accentClass}`}
      />
      <p className="flex-1 text-[14px] text-prose-primary font-body leading-[1.5]">
        {toast.message}
      </p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="shrink-0 text-prose-tertiary hover:text-prose-primary transition-colors duration-200 w-7 h-7 flex items-center justify-center text-[18px] leading-none rounded focus:outline-none focus-visible:text-prose-primary"
      >
        ×
      </button>
    </div>
  );
}
