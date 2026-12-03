import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: '#15231d',
        muted: '#66736c',
        forest: '#176b4d',
        mint: '#eaf5ee',
        line: '#e4e9e5',
        cream: '#f8faf8',
      },
      borderRadius: {
        card: '1.25rem',
      },
      spacing: {
        18: '4.5rem',
        22: '5.5rem',
      },
      boxShadow: {
        soft: '0 12px 40px rgba(21, 35, 29, 0.08)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config
