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
        // Science-Backed Color Psychology
        primary: {
          50: '#E6F0FF',   // Very light blue
          100: '#CCE0FF',  // Light blue
          200: '#99C2FF',  // Soft blue
          300: '#66A3FF',  // Medium blue
          400: '#3385FF',  // Bright blue
          500: '#0066FF',  // Deep Blue (Main - Trust, Learning, Calmness)
          600: '#0052CC',  // Darker blue
          700: '#003D99',  // Deep blue
          800: '#002966',  // Very dark blue
          900: '#001433',  // Almost black blue
        },
        accent: {
          50: '#F5F3FF',   // Very light purple
          100: '#EDE9FE',  // Light purple
          200: '#DDD6FE',  // Soft purple
          300: '#C4B5FD',  // Medium purple
          400: '#A78BFA',  // Bright purple
          500: '#8B5CF6',  // Vibrant Purple (Creativity, Achievement)
          600: '#7C3AED',  // Darker purple
          700: '#6D28D9',  // Deep purple
          800: '#5B21B6',  // Very dark purple
          900: '#4C1D95',  // Almost black purple
        },
        success: {
          50: '#ECFDF5',   // Very light green
          100: '#D1FAE5',  // Light green
          200: '#A7F3D0',  // Soft green
          300: '#6EE7B7',  // Medium green
          400: '#34D399',  // Bright green
          500: '#10B981',  // Soft Green (Growth, Progress)
          600: '#059669',  // Darker green
          700: '#047857',  // Deep green
          800: '#065F46',  // Very dark green
          900: '#064E3B',  // Almost black green
        },
        neutral: {
          50: '#F9FAFB',   // Warm Gray (Very light)
          100: '#F3F4F6',  // Warm Gray (Light)
          200: '#E5E7EB',  // Warm Gray
          300: '#D1D5DB',  // Medium gray
          400: '#9CA3AF',  // Gray
          500: '#6B7280',  // Warm Gray (Professional, Clean)
          600: '#4B5563',  // Dark gray
          700: '#374151',  // Darker gray
          800: '#1F2937',  // Very dark gray
          900: '#111827',  // Almost black
        },
        // Glassmorphism backgrounds
        glass: {
          light: 'rgba(255, 255, 255, 0.7)',
          dark: 'rgba(17, 24, 39, 0.7)',
        },
      },
      
      // Typography Scale (Cognitive Load Optimization)
      fontSize: {
        'xs': ['0.75rem', { lineHeight: '1rem' }],      // 12px
        'sm': ['0.875rem', { lineHeight: '1.25rem' }],  // 14px
        'base': ['1rem', { lineHeight: '1.5rem' }],     // 16px
        'lg': ['1.125rem', { lineHeight: '1.75rem' }],  // 18px
        'xl': ['1.25rem', { lineHeight: '1.75rem' }],   // 20px
        '2xl': ['1.5rem', { lineHeight: '2rem' }],      // 24px
        '3xl': ['1.875rem', { lineHeight: '2.25rem' }], // 30px
        '4xl': ['2.25rem', { lineHeight: '2.5rem' }],   // 36px
        '5xl': ['3rem', { lineHeight: '1' }],           // 48px
      },

      // Spacing (60% White Space Philosophy)
      spacing: {
        '18': '4.5rem',   // 72px
        '88': '22rem',    // 352px
        '100': '25rem',   // 400px
        '112': '28rem',   // 448px
        '128': '32rem',   // 512px
      },

      // Shadows (Subtle Depth)
      boxShadow: {
        'soft': '0 2px 8px rgba(0, 0, 0, 0.04)',
        'soft-lg': '0 4px 16px rgba(0, 0, 0, 0.06)',
        'soft-xl': '0 8px 24px rgba(0, 0, 0, 0.08)',
        'glass': '0 8px 32px 0 rgba(31, 38, 135, 0.15)',
        'glass-lg': '0 16px 48px 0 rgba(31, 38, 135, 0.2)',
      },

      // Border Radius (Soft, Friendly)
      borderRadius: {
        'soft': '0.5rem',   // 8px
        'softer': '0.75rem', // 12px
        'softest': '1rem',   // 16px
      },

      // Backdrop Blur (Glass Morphism)
      backdropBlur: {
        'xs': '2px',
        'glass': '12px',
      },

      // Animations (Smooth, Non-Distracting)
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-down': 'slideDown 0.4s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
      },

      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideDown: {
          '0%': { transform: 'translateY(-10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },

      screens: {
        'xs': '475px',
        // Default Tailwind breakpoints:
        // sm: '640px',
        // md: '768px',
        // lg: '1024px',
        // xl: '1280px',
        // 2xl: '1536px',
      },
    },
  },
  plugins: [],
}

