/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0A0A0A',
        hair: '#1F1F1F',
        card: '#1A1A1A',
        'card-hover': '#1F1F1F',
        field: '#1C1C1C',
        fg: '#EDEDED',
        muted: '#8C8C8C',
        faint: '#5A5A5A',
        pos: '#E6E3DC',
        neg: '#8A8A8A',
        // Set at runtime from Settings → Look (see App.tsx).
        accent: 'rgb(var(--accent-rgb) / <alpha-value>)',
        ghost: '#1C1C1C',
      },
      fontFamily: {
        sans: ['"Neue Montreal"', '"PP Neue Montreal"', '"Inter Tight"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'ui-serif', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      letterSpacing: {
        label: '0.22em',
        tightest: '-0.045em',
      },
      borderRadius: {
        card: '6px',
      },
      transitionTimingFunction: {
        calm: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      transitionDuration: {
        600: '600ms',
        700: '700ms',
        900: '900ms',
      },
    },
  },
  plugins: [],
};
