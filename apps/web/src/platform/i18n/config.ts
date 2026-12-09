/**
 * Configuration i18n — mode SANS préfixe d'URL.
 *
 * Langues : français (`fr-CI`, défaut), anglais (`en`), espagnol (`es`), arabe (`ar`, écriture de droite à gauche).
 * La langue choisie est mémorisée dans un cookie (`LOCALE_COOKIE`) ; à défaut, on négocie avec `Accept-Language`.
 * Ajouter une langue = ajouter son code ci-dessous, créer `messages/<code>.json` et l'enregistrer dans `messages.ts`.
 * Voir apps/web/docs/i18n.md.
 */

export const LOCALES = ["fr-CI", "en", "es", "ar"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "fr-CI";
export const DEFAULT_TIME_ZONE = "Africa/Abidjan";
export const LOCALE_COOKIE = "ecoledigitale-locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Nom de chaque langue écrit dans sa propre langue (sélecteur de langue). */
export const LOCALE_NATIVE_NAMES: Record<Locale, string> = {
  "fr-CI": "Français",
  en: "English",
  es: "Español",
  ar: "العربية",
};

/** Balise `lang` HTML de chaque locale. */
export const LOCALE_HTML_LANG: Record<Locale, string> = { "fr-CI": "fr", en: "en", es: "es", ar: "ar" };

/** Locale de mise en forme des dates et nombres (`Intl`). L'arabe garde les chiffres latins (usage courant en Afrique de l'Ouest et au Maghreb). */
export const LOCALE_FORMAT_TAG: Record<Locale, string> = {
  "fr-CI": "fr-CI",
  en: "en-GB",
  es: "es-ES",
  ar: "ar-u-nu-latn",
};

const RTL_LOCALES: readonly Locale[] = ["ar"];

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function getDirection(locale: Locale): "ltr" | "rtl" {
  return RTL_LOCALES.includes(locale) ? "rtl" : "ltr";
}

/** Locale de la requête : préférence explicite (cookie) si valide, sinon la locale par défaut. */
export function resolveLocale(preferred?: string | null): Locale {
  if (isLocale(preferred)) return preferred;
  // Tolère les codes courts / régionaux (« fr », « fr-FR », « en-US », « ar-MA »…).
  const base = preferred?.toLowerCase().split(/[-_]/)[0];
  if (base === "fr") return "fr-CI";
  if (base === "en" || base === "es" || base === "ar") return base;
  return DEFAULT_LOCALE;
}

/** Négocie la locale à partir d'un en-tête `Accept-Language` (première langue supportée par ordre de préférence). */
export function negotiateLocale(acceptLanguage?: string | null): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranked = acceptLanguage
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { tag: tag ?? "", q: q ? Number(q) : 1 };
    })
    .filter((x) => x.tag && x.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const { tag } of ranked) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (base === "fr" || base === "en" || base === "es" || base === "ar") return resolveLocale(base);
  }
  return DEFAULT_LOCALE;
}
