/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4f9',
          100: '#dce5f1',
          200: '#bccce3',
          300: '#91abcf',
          400: '#5f84b6',
          500: '#3f689e',
          600: '#2f5182',
          700: '#264169',
          800: '#1f3556',
          900: '#162844',
          950: '#0d1a2e',
        },
        steel: {
          50: '#f4f7fa',
          100: '#e6edf4',
          200: '#cbd8e6',
          300: '#a3bad1',
          400: '#7294b6',
          500: '#4e749b',
          600: '#3d5c80',
          700: '#334b68',
          800: '#2c3f57',
          900: '#283649',
        },
        safety: {
          danger: '#c62828',
          warning: '#e65100',
          caution: '#f9a825',
          notice: '#1565c0',
          note: '#2e7d32',
        },
      },
      fontFamily: {
        sans: ['"Segoe UI"', 'Inter', 'system-ui', '-apple-system', 'Roboto', 'Arial', 'sans-serif'],
        mono: ['"Cascadia Code"', '"JetBrains Mono"', 'Consolas', '"Liberation Mono"', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '0.9375rem' }],
      },
    },
  },
  plugins: [],
};
