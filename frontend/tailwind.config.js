/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        tertiary: "var(--color-tertiary)",
        "on-surface-variant": "var(--color-on-surface-variant)",
        "surface-tint": "var(--color-surface-tint)",
        "surface-container": "var(--color-surface-container)",
        "outline-variant": "var(--color-outline-variant)",
        "primary-fixed": "var(--color-primary-fixed)",
        "secondary-fixed": "var(--color-secondary-fixed)",
        "secondary-container": "var(--color-secondary-container)",
        "inverse-on-surface": "var(--color-inverse-on-surface)",
        "on-secondary": "var(--color-on-secondary)",
        error: "var(--color-error)",
        "on-secondary-fixed-variant": "var(--color-on-secondary-fixed-variant)",
        "surface-container-highest": "var(--color-surface-container-highest)",
        "on-primary-fixed-variant": "var(--color-on-primary-fixed-variant)",
        "on-primary": "var(--color-on-primary)",
        outline: "var(--color-outline)",
        "tertiary-fixed-dim": "var(--color-tertiary-fixed-dim)",
        "surface-container-low": "var(--color-surface-container-low)",
        "error-container": "var(--color-error-container)",
        "inverse-surface": "var(--color-inverse-surface)",
        "on-secondary-container": "var(--color-on-secondary-container)",
        "on-background": "var(--color-on-background)",
        "on-tertiary": "var(--color-on-tertiary)",
        "tertiary-fixed": "var(--color-tertiary-fixed)",
        "inverse-primary": "var(--color-inverse-primary)",
        "on-primary-fixed": "var(--color-on-primary-fixed)",
        "surface-variant": "var(--color-surface-variant)",
        "on-error-container": "var(--color-on-error-container)",
        "on-tertiary-container": "var(--color-on-tertiary-container)",
        background: "var(--color-background)",
        "primary-fixed-dim": "var(--color-primary-fixed-dim)",
        "surface-dim": "var(--color-surface-dim)",
        secondary: "var(--color-secondary)",
        "tertiary-container": "var(--color-tertiary-container)",
        "on-secondary-fixed": "var(--color-on-secondary-fixed)",
        "primary-container": "var(--color-primary-container)",
        "surface-container-lowest": "var(--color-surface-container-lowest)",
        primary: "var(--color-primary)",
        "on-surface": "var(--color-on-surface)",
        "surface-bright": "var(--color-surface-bright)",
        "on-tertiary-fixed-variant": "var(--color-on-tertiary-fixed-variant)",
        "surface-container-high": "var(--color-surface-container-high)",
        "on-error": "var(--color-on-error)",
        surface: "var(--color-surface)",
        "secondary-fixed-dim": "var(--color-secondary-fixed-dim)",
        "on-primary-container": "var(--color-on-primary-container)",
        "on-tertiary-fixed": "var(--color-on-tertiary-fixed)"
      },
      borderRadius: {
        DEFAULT: "0.125rem",
        lg: "0.25rem",
        xl: "0.5rem",
        full: "0.75rem"
      },
      spacing: {
        gutter: "20px",
        margin: "24px",
        sm: "8px",
        md: "16px",
        xs: "4px",
        xl: "48px",
        unit: "4px",
        lg: "24px"
      },
      fontFamily: {
        "headline-md-mobile": ["Inter", "sans-serif"],
        "body-base": ["Inter", "sans-serif"],
        "mono-label": ["JetBrains Mono", "monospace"],
        "card-value": ["Inter", "sans-serif"],
        "headline-md": ["Inter", "sans-serif"],
        "display-lg": ["Inter", "sans-serif"],
        "terminal-text": ["JetBrains Mono", "monospace"]
      },
      fontSize: {
        "headline-md-mobile": ["15px", { lineHeight: "21px", fontWeight: "600" }],
        "body-base": ["12px", { lineHeight: "18px", fontWeight: "400" }],
        "mono-label": ["10.5px", { lineHeight: "15px", fontWeight: "500" }],
        "card-value": ["24px", { lineHeight: "24px", fontWeight: "700" }],
        "headline-md": ["18px", { lineHeight: "24px", fontWeight: "600" }],
        "display-lg": ["36px", { lineHeight: "42px", letterSpacing: "-0.02em", fontWeight: "800" }],
        "terminal-text": ["12px", { lineHeight: "18px", fontWeight: "400" }]
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out forwards',
        'pulse-dot': 'pulse-dot 1.5s infinite ease-in-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-dot': {
          '0%, 100%': { opacity: '0.2', transform: 'scale(0.8)' },
          '50%': { opacity: '1', transform: 'scale(1.2)' },
        }
      }
    }
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/container-queries'),
  ],
}
