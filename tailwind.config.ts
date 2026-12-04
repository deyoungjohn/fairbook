import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['var(--font-instrument-serif)', 'Instrument Serif', 'Georgia', 'serif'],
        mono: ['var(--font-jetbrains-mono)', 'JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      colors: {
        brand: {
          primary: '#057bfc',
          secondary: '#2467fd',
          sky: '#2a8ffa',
        },
        surface: {
          light: '#f9f9f9',
          subtle: '#f5f8ff',
          dark: '#0b0f17',
          darkElevated: '#111827',
        },
      },
    },
  },
  plugins: [],
};

export default config;
