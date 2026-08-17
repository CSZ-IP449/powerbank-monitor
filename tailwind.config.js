/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        // 背景色板
        base: {
          950: "#070a10",
          900: "#0a0e14",
          850: "#0d1219",
          800: "#11161f",
          700: "#1a212d",
          600: "#262f3d",
        },
        // 主强调色：电光青
        cyan: {
          DEFAULT: "#00e5ff",
          glow: "#22eefb",
        },
        // 状态色
        ok: "#22e67a",
        warn: "#ffb020",
        danger: "#ff4d4f",
        offline: "#5a6473",
      },
      fontFamily: {
        display: ['Orbitron', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 0 24px rgba(0, 229, 255, 0.35)',
        'glow-ok': '0 0 18px rgba(34, 230, 122, 0.45)',
        'glow-warn': '0 0 18px rgba(255, 176, 32, 0.45)',
        'glow-danger': '0 0 18px rgba(255, 77, 79, 0.5)',
      },
      keyframes: {
        'flow': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(250%)' },
        },
        'breathe': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.35' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.85)', opacity: '0.7' },
          '100%': { transform: 'scale(2.2)', opacity: '0' },
        },
        'card-in': {
          '0%': { opacity: '0', transform: 'translateY(18px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'scan': {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(400%)' },
        },
        'flicker': {
          '0%, 100%': { opacity: '1' },
          '48%': { opacity: '1' },
          '50%': { opacity: '0.6' },
          '52%': { opacity: '1' },
        },
      },
      animation: {
        'flow': 'flow 2.4s linear infinite',
        'breathe': 'breathe 2s ease-in-out infinite',
        'pulse-ring': 'pulse-ring 1.8s ease-out infinite',
        'card-in': 'card-in 0.6s cubic-bezier(0.22, 1, 0.36, 1) both',
        'scan': 'scan 3s linear infinite',
        'flicker': 'flicker 4s linear infinite',
      },
    },
  },
  plugins: [],
};
