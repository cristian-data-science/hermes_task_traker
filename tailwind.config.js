/**
 * Token de color con soporte de opacidad (`bg-accent/10`). Tailwind no puede
 * inyectar alfa en un `var(--x)` pelado: descarta la clase EN SILENCIO, y así
 * 19 clases del proyecto nunca llegaron al CSS.
 */
const token = (name) =>
  `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
export default {
  // `dark:` sigue al TEMA de la app, no a la preferencia del sistema operativo.
  darkMode: [
    "variant",
    ['[data-theme="matrix"] &', '[data-theme="terminal"] &'],
  ],
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
      },
      colors: {
        // Tokens temáticos (CSS variables — cambian con data-theme)
        canvas: token("bg"),
        canvas2: token("bg-soft"),
        panel: token("surface"),
        panel2: token("surface-2"),
        line: token("border"),
        line2: token("border-strong"),
        ink: token("text"),
        mute: token("muted"),
        faint: token("faint"),
        accent: token("accent"),
        acfg: token("accent-fg"),
        danger: token("danger"),
      },
      borderRadius: {
        el: "var(--radius)",
        "el-lg": "var(--radius-lg)",
      },
      borderWidth: {
        el: "var(--bw)",
      },
      boxShadow: {
        el: "var(--shadow)",
        "el-lg": "var(--shadow-lg)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.96)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.2s ease-out",
        "scale-in": "scale-in 0.15s ease-out",
      },
    },
  },
  plugins: [],
};
