/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Backgrounds
        'bg-deep': 'var(--color-bg-deep)',
        'bg-surface': 'var(--color-bg-surface)',
        'bg-elevated': 'var(--color-bg-elevated)',
        'bg-hover': 'var(--color-bg-hover)',

        // Borders
        'border-subtle': 'var(--color-border-subtle)',
        'border-muted': 'var(--color-border-muted)',

        // Text (use as text-prose-primary etc.)
        'prose-primary': 'var(--color-text-primary)',
        'prose-secondary': 'var(--color-text-secondary)',
        'prose-tertiary': 'var(--color-text-tertiary)',
        'prose-muted': 'var(--color-text-muted)',

        // Accents
        'lavender': 'var(--color-lavender)',
        'lavender-hover': 'var(--color-lavender-hover)',
        'cyan-accent': 'var(--color-cyan)',
        'cyan-accent-hover': 'var(--color-cyan-hover)',

        // Semantic
        'state-success': 'var(--color-success)',
        'state-warning': 'var(--color-warning)',
        'state-danger': 'var(--color-danger)',
      },
      fontFamily: {
        display: ['Fraunces', 'Cormorant Garamond', 'Georgia', 'serif'],
        body: ['Manrope', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        'display-xl': ['72px', { lineHeight: '1.05', fontWeight: '300' }],
        'display-l':  ['56px', { lineHeight: '1.05', fontWeight: '300' }],
        'h1':         ['40px', { lineHeight: '1.1',  fontWeight: '400' }],
        'h2':         ['34px', { lineHeight: '1.15', fontWeight: '400' }],
        'h3':         ['22px', { lineHeight: '1.3',  fontWeight: '400' }],
        'h4':         ['18px', { lineHeight: '1.35', fontWeight: '400' }],
        'body-l':     ['17px', { lineHeight: '1.65', fontWeight: '400' }],
        'body':       ['15px', { lineHeight: '1.6',  fontWeight: '400' }],
        'body-s':     ['14px', { lineHeight: '1.55', fontWeight: '400' }],
        'caption':    ['12px', { lineHeight: '1.5',  fontWeight: '500' }],
        'micro':      ['11px', { lineHeight: '1.4',  fontWeight: '500' }],
      },
      transitionTimingFunction: {
        'gentle': 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
  plugins: [],
};
