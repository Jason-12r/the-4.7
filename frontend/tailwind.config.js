import forms from '@tailwindcss/forms';
import containerQueries from '@tailwindcss/container-queries';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './public/pages/**/*.html',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#d4a373',
        'primary-dark': '#b5835a',
        'primary-light': '#f2c8a0',
        'background-light': '#f5f8f8',










        'background-dark': '#0a0c10',
        'neutral-dark': '#1a1a1f',
        'neutral-light': '#2a2a30',
        darkBg: '#0a0c10',
        darkCard: '#111317',
        'bg-deep': '#050607',
        'bg-surface': '#0a0c10',
        'bg-elevated': '#111317',
        'border-subtle': 'rgba(212,163,115,0.15)',
        'border-medium': 'rgba(212,163,115,0.25)',
        'text-primary': '#f5f0e8',
        'text-secondary': '#a0a3ab',
        'text-muted': '#6c6f78',
      },
      fontFamily: {
        display: ['EB Garamond', 'Noto Sans SC', 'serif'],
        serif: ['EB Garamond', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        custom: '8px',
      },
      backgroundImage: {

        'gradient-radial': 'radial-gradient(circle at top right, rgba(212,163,115,0.12), transparent 70%)',
        'gradient-gold': 'linear-gradient(135deg, rgba(212,163,115,0.1) 0%, rgba(212,163,115,0) 50%)',
      },
    },
  },
  plugins: [forms, containerQueries],
};
