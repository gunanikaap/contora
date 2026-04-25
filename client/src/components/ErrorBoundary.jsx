import { Component } from 'react';

// Catches render-time exceptions in the wrapped subtree and renders a literary
// fallback instead of crashing to React's default red-overlay (dev) or blank
// page (prod). Pairs with the error-handling pass (commit 3bc9a31) which
// covered fetch failures — together they mean no user-visible state should
// ever surface as raw React or browser chrome.
//
// React requires error boundaries to be class components — getDerivedStateFromError
// + componentDidCatch are not exposed to function components.
//
// The fallback is intentionally self-contained: no imports from the
// design-system component library, since those imports could themselves be
// the thing that broke. Raw className strings reference the global CSS-variable
// tokens defined in index.css, so the visual aesthetic stays consistent even
// when nothing else can render.

function FallbackUI({ onReset }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-5 py-16">
      <div className="max-w-[520px] text-center">
        <p className="text-[12px] uppercase tracking-[0.2em] text-cyan-accent mb-4 font-body font-medium">
          A quiet break
        </p>
        <h1 className="font-display text-[44px] md:text-[56px] text-prose-primary leading-[1.05] mb-6">
          Something stopped working.
        </h1>
        <p className="font-body text-prose-secondary text-[16px] leading-[1.6] mb-8">
          A small piece of the page didn&rsquo;t load the way it should have.
          Try again, or reload the app and start where you left off.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <button
            type="button"
            onClick={onReset}
            className="font-body text-[14px] tracking-[0.01em] font-medium px-5 py-3 rounded-lg bg-lavender text-bg-deep hover:opacity-90 transition-opacity duration-200 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender"
          >
            Try again
          </button>
          <a
            href="/"
            className="font-body text-[14px] tracking-[0.01em] font-medium px-5 py-3 rounded-lg border-[0.5px] border-border-subtle text-prose-primary hover:border-border-muted transition-colors duration-200 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Developer breadcrumb — same silent-fail-with-console-warn pattern Home's
    // monthly tracker uses. We don't surface error.message to the user; the
    // FallbackUI's literary copy is intentionally generic.
    console.error('[error-boundary]', error, info?.componentStack);
  }

  handleReset = () => {
    // Clearing the boundary state lets the user retry without a hard refresh.
    // If the underlying issue persists (e.g., a buggy component still throws
    // on mount), the boundary will simply re-trip and show the fallback again.
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return <FallbackUI onReset={this.handleReset} />;
    }
    return this.props.children;
  }
}
