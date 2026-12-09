import frCI from "../../../messages/fr-CI.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import ar from "../../../messages/ar.json";
import type { Locale } from "./config";

export type Messages = typeof frCI;

type Tree = { [key: string]: string | Tree };

/**
 * Catalogues par locale. Le français est la référence complète ; les autres catalogues peuvent être PARTIELS :
 * toute clé absente retombe sur le français (jamais d'écran vide ni de clé brute affichée).
 */
const CATALOGS: Record<Locale, Tree> = {
  "fr-CI": frCI as unknown as Tree,
  en: en as unknown as Tree,
  es: es as unknown as Tree,
  ar: ar as unknown as Tree,
};

function merge(base: Tree, override: Tree): Tree {
  const out: Tree = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = out[key];
    out[key] = typeof value === "object" && value !== null && typeof current === "object" && current !== null ? merge(current, value) : value;
  }
  return out;
}

const cache = new Map<Locale, Messages>();

export function getMessages(locale: Locale): Messages {
  let messages = cache.get(locale);
  if (!messages) {
    messages = (locale === "fr-CI" ? CATALOGS["fr-CI"] : merge(CATALOGS["fr-CI"], CATALOGS[locale])) as unknown as Messages;
    cache.set(locale, messages);
  }
  return messages;
}

/** Catalogue brut d'une locale (sans repli sur le français) — utilisé par les tests de couverture. */
export function getRawMessages(locale: Locale): Tree {
  return CATALOGS[locale];
}
