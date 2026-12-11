import colors from 'tailwindcss/colors.js';
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: Object.fromEntries(Object.entries(colors.slate).map(([shade, hex]) => {
          const rgb = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16)).join(' ');
          return [shade, `rgb(var(--studio-slate-${shade}, ${rgb}) / <alpha-value>)`];
        })),
        brand: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          500: '#0284c7',
          600: '#0284c7',
          700: '#0369a1',
          900: '#0c4a6e',
        },
        cad: {
          bg: '#0f172a',
          panel: '#1e293b',
          border: '#334155',
          accent: '#38bdf8',
        }
      }
    },
  },
  plugins: [],
}
