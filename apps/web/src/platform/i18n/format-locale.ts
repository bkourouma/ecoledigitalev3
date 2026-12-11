import { LOCALE_FORMAT_TAG, resolveLocale } from "./config";

/**
 * Balise de locale `Intl` de la langue courante, pour `toLocaleDateString(formatLocale(), …)` et `Intl.NumberFormat(formatLocale(), …)`.
 * Côté navigateur elle suit `<html lang>` (posé par le layout racine d'après le cookie de langue) ; côté serveur et dans les tests
 * (sans `document`), elle retombe sur le français, comme avant. Pour un nouveau code, préférer `useFormatter()` de next-intl.
 */
export function formatLocale(): string {
  const lang = typeof document !== "undefined" ? document.documentElement.lang : "";
  return lang ? LOCALE_FORMAT_TAG[resolveLocale(lang)] : "fr-FR";
}
