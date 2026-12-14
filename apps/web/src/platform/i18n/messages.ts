import frCI from "../../../messages/fr-CI.json";
import frCIScreens from "../../../messages/screens/fr-CI.json";
import { DEFAULT_LOCALE, type Locale } from "./config";

export type Messages = typeof frCI;

export type Tree = { [key: string]: string | Tree };

/**
 * `messages/screens/<locale>.json` porte les textes des écrans historiques, extraits du code par
 * `scripts/i18n/extract-screens.cjs` et lus par `tx()` ; il est monté sous l'espace de noms `screens`.
 */
export function withScreens(catalog: unknown, screens: unknown): Tree {
  return { ...(catalog as Tree), screens: screens as Tree };
}

/** Le français est la référence complète ; c'est le seul catalogue embarqué dans le code du navigateur. */
const FRENCH = withScreens(frCI, frCIScreens);

/**
 * Catalogues des autres langues, posés sur `globalThis` pour être partagés par toutes les copies de ce module
 * (Next en charge une par couche de rendu) :
 *  - sur le serveur, `catalogs.server.ts` les enregistre tous ;
 *  - dans le navigateur, le script `/i18n/<langue>-<empreinte>.js` (layout racine) enregistre celui de la page.
 * Ils peuvent être PARTIELS : toute clé absente retombe sur le français (jamais d'écran vide ni de clé brute affichée).
 */
const REGISTRY = "__ED_I18N__";

function registry(): Partial<Record<Locale, Tree>> {
  const scope = globalThis as unknown as Record<string, Partial<Record<Locale, Tree>> | undefined>;
  return (scope[REGISTRY] ??= {});
}

export function registerCatalog(locale: Locale, catalog: Tree): void {
  registry()[locale] = catalog;
}

function merge(base: Tree, override: Tree): Tree {
  const out: Tree = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = out[key];
    out[key] = typeof value === "object" && value !== null && typeof current === "object" && current !== null ? merge(current, value) : value;
  }
  return out;
}

// Fusions mémorisées par catalogue enregistré : un catalogue ré-enregistré (rechargement à chaud) est refusionné.
const merged = new WeakMap<Tree, Tree>();
const locales = new WeakMap<object, Locale>();

/**
 * Messages d'une langue : le français complété par le catalogue de la langue. Si ce catalogue n'est pas (encore)
 * disponible — script non chargé dans le navigateur —, on rend le français.
 */
export function getMessages(locale: Locale): Messages {
  const catalog = locale === DEFAULT_LOCALE ? undefined : registry()[locale];
  if (!catalog) return FRENCH as unknown as Messages;
  let messages = merged.get(catalog);
  if (!messages) {
    messages = merge(FRENCH, catalog);
    merged.set(catalog, messages);
    locales.set(messages, locale);
  }
  return messages as unknown as Messages;
}

/** Langue d'un catalogue rendu par `getMessages` (le français pour tout autre objet) — sert aux règles de pluriel de `tx()`. */
export function localeOf(messages: unknown): Locale {
  return (typeof messages === "object" && messages !== null && locales.get(messages)) || DEFAULT_LOCALE;
}

/** Catalogue brut d'une locale (sans repli sur le français) — utilisé par les tests de couverture. */
export function getRawMessages(locale: Locale): Tree {
  return locale === DEFAULT_LOCALE ? FRENCH : (registry()[locale] ?? {});
}
