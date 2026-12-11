module.exports = {
  plugins: {
    tailwindcss: {},
    // RTL (arabe) : génère automatiquement, pour chaque règle CSS (utilitaires Tailwind `ml-*`, `pl-*`, `left-*`, `text-left`,
    // `border-l`, `rounded-l`… compris), la règle miroir préfixée par `[dir="rtl"]`. Évite de réécrire les classes physiques
    // existantes en classes logiques. Les composants Ant Design gèrent déjà `direction="rtl"` eux-mêmes (CSS-in-JS).
    "postcss-rtlcss": { mode: "override", source: "ltr" },
    autoprefixer: {},
  },
};
