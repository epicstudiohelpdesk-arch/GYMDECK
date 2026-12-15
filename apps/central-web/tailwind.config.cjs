/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        central: {
          accent: '#F4511E',
          'accent-hover': '#DC4415',
          'accent-soft': '#FFF2ED',
          obsidian: '#0B0F17',
          'obsidian-elevated': '#131926',
          'obsidian-border': '#1E293B',
          bg: '#F4F6F9',
          surface: '#FFFFFF',
          'surface-subtle': '#F8FAFC',
          border: '#E2E8F0',
          'border-strong': '#CBD5E1',
          ink: '#0F172A',
          'ink-muted': '#475569',
          'ink-subtle': '#64748B',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 12px rgba(15, 23, 42, 0.03)',
        'card-hover': '0 4px 16px rgba(15, 23, 42, 0.07), 0 1px 3px rgba(15, 23, 42, 0.05)',
        modal: '0 20px 50px rgba(11, 15, 23, 0.25)',
      },
    },
  },
  plugins: [],
};
