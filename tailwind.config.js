/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: '#070d1a',
        panel: '#0b1526',
        accent: '#22d3ee',
        danger: '#fb4d6d',
        warn: '#fbbf24',
        ok: '#34d399',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideIn: {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        pulseDot: {
          '0%, 100%': { opacity: '1', boxShadow: '0 0 0 0 rgba(52,211,153,.55)' },
          '50%': { opacity: '.75', boxShadow: '0 0 0 6px rgba(52,211,153,0)' },
        },
        rowIn: {
          '0%': { opacity: '0', backgroundColor: 'rgba(34,211,238,.14)' },
          '100%': { opacity: '1', backgroundColor: 'transparent' },
        },
      },
      animation: {
        fadeUp: 'fadeUp .45s ease both',
        slideIn: 'slideIn .28s ease both',
        pulseDot: 'pulseDot 1.8s ease-in-out infinite',
        rowIn: 'rowIn .8s ease both',
      },
    },
  },
  plugins: [],
};
