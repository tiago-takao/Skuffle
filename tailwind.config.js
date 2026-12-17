/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border) / <alpha-value>)',
        input: 'hsl(var(--input) / <alpha-value>)',
        ring: 'hsl(var(--ring) / <alpha-value>)',
        background: 'hsl(var(--background) / <alpha-value>)',
        foreground: 'hsl(var(--foreground) / <alpha-value>)',
        primary: {
          DEFAULT: 'hsl(var(--primary) / <alpha-value>)',
          foreground: 'hsl(var(--primary-foreground) / <alpha-value>)',
        },
        card: {
          DEFAULT: 'hsl(var(--card) / <alpha-value>)',
          foreground: 'hsl(var(--card-foreground) / <alpha-value>)',
        },
        surface2: 'hsl(var(--surface2) / <alpha-value>)',
        muted: {
          DEFAULT: 'hsl(var(--muted) / <alpha-value>)',
          foreground: 'hsl(var(--muted-foreground) / <alpha-value>)',
        },
        beginner: '#22c55e',
        amateur1: '#3b82f6',
        amateur2: '#a855f7',
        amateur3: '#f59e0b',
        professional: '#ef4444',
        insane: '#ec4899',
        hit: '#22c55e',
        miss: '#ef4444',
        neon: '#A3FF12',
      },
      fontFamily: {
        sans: ['Inter', 'Outfit', 'sans-serif'],
        display: ['Outfit', 'Inter', 'sans-serif'],
      },
      animation: {
        'slot-spin': 'slotSpin 0.1s linear infinite',
        'pop-in': 'popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards',
        'letter-pop': 'letterPop 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards',
        'danger-pulse': 'dangerPulse 1.5s ease-in-out infinite',
        'modal-in': 'modalIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
      keyframes: {
        slotSpin: {
          '0%': { transform: 'translateY(-6px)', filter: 'blur(1px)' },
          '50%': { transform: 'translateY(6px)', filter: 'blur(2px)' },
          '100%': { transform: 'translateY(-6px)', filter: 'blur(1px)' },
        },
        popIn: {
          '0%': { transform: 'scale(0.85)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        letterPop: {
          '0%': { transform: 'scale(0.5) rotate(-10deg)', opacity: '0' },
          '60%': { transform: 'scale(1.15) rotate(4deg)' },
          '100%': { transform: 'scale(1) rotate(0deg)', opacity: '1' },
        },
        dangerPulse: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.6', transform: 'scale(0.96)' },
        },
        modalIn: {
          '0%': { transform: 'scale(0.92) translateY(20px)', opacity: '0' },
          '100%': { transform: 'scale(1) translateY(0)', opacity: '1' },
        },
      }
    },
  },
  plugins: [],
}
