/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        nv: {
          green: '#76b900',
          glow: '#92e000',
          dark: '#070b12',
          panel: '#0d1420',
          border: '#1c283d',
        },
      },
    },
  },
  plugins: [],
};
