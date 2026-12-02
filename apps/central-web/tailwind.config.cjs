/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        central: {
          accent: '#F4511E',
          'accent-hover': '#D84315',
          'accent-soft': '#FFF3EF',
          bg: '#F8FAFC',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          'border-strong': '#CBD5E1',
          ink: '#0F172A',
          'ink-muted': '#475569',
          'ink-subtle': '#64748B',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
