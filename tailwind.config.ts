import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        ink: '#14171F',
        paper: '#F7F8FB',
        slate: {
          DEFAULT: '#626878',
          light: '#8A8FA0',
        },
        line: '#E4E6EE',
        indigo: {
          DEFAULT: '#3B4CCA',
          dim: '#2E3CA0',
          mist: '#ECEEFB',
        },
        live: {
          DEFAULT: '#1FAE6B',
          mist: '#E6F7EE',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        card: '1rem',
      },
      keyframes: {
        'pulse-live': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.35' },
        },
      },
      animation: {
        'pulse-live': 'pulse-live 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
