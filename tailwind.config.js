/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'SF Pro Display',
          'Roboto',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
      },
      colors: {
        surface: '#FFFFFF',
        canvas: '#F5F6F8',
        ink: '#141518',
        muted: '#6E7380',
        limebrand: '#CEF560',
      },
      boxShadow: {
        card: '0 1px 2px rgba(20, 21, 24, 0.03), 0 6px 20px -12px rgba(20, 21, 24, 0.08)',
        fab: '0 10px 26px rgba(20, 21, 24, 0.22)',
        sheet: '0 -10px 36px rgba(20, 21, 24, 0.14)',
      },
      keyframes: {
        'slide-up': {
          '0%': { transform: 'translateY(100%)', opacity: '0.7' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pop-in': {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'dial-pop': {
          '0%': { transform: 'translateY(20px) scale(0.55)', opacity: '0' },
          '100%': { transform: 'translateY(0) scale(1)', opacity: '1' },
        },
      },
      animation: {
        'slide-up': 'slide-up 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
        'fade-in': 'fade-in 0.18s ease-out',
        'pop-in': 'pop-in 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
        'dial-pop': 'dial-pop 0.26s cubic-bezier(0.34, 1.56, 0.64, 1) both',
      },
    },
  },
  plugins: [],
};
