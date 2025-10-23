/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563EB',
          50: '#EBF3FF',
          100: '#D9E8FF',
          200: '#A6CCFF',
          300: '#73AFFE',
          400: '#4092FF',
          500: '#2563EB',
          600: '#1F4FC6',
          700: '#193B9B',
          800: '#132970',
          900: '#0D1745'
        },
        secondary: {
          DEFAULT: '#10B981',
          500: '#10B981',
          600: '#0F9B6B'
        },
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#F3F4F6',
          elevated: '#F9FAFB'
        },
        accent: {
          DEFAULT: '#F59E0B'
        }
      }
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/typography')
  ],
}
