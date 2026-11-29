const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: token('bg'),
        surface: token('surface'),
        sunken: token('sunken'),
        line: token('line'),
        ink: token('ink'),
        muted: token('muted'),
        faint: token('faint'),
        accent: token('accent'),
        'accent-ink': token('accent-ink'),
        'accent-soft': token('accent-soft'),
        personal: token('personal'),
        professional: token('professional'),
        good: token('good'),
        warning: token('warning'),
        serious: token('serious'),
        critical: token('critical')
      },
      fontFamily: { sans: ['"Inter Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      boxShadow: {
        card: '0 1px 2px rgb(0 0 0 / 0.04), 0 1px 1px rgb(0 0 0 / 0.02)',
        pop: '0 10px 30px -8px rgb(0 0 0 / 0.25), 0 2px 6px rgb(0 0 0 / 0.08)'
      },
      borderRadius: { xl2: '14px' }
    }
  },
  plugins: []
};
