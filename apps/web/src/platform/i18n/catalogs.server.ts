/**
 * Catalogues des langues autres que le français — SERVEUR UNIQUEMENT (rendu, tests).
 *
 * Le navigateur ne les reçoit jamais dans le code de l'application : il charge celui de la langue affichée par le script
 * `/i18n/<langue>-<empreinte>.js` (voir `app/i18n/[file]/route.ts` et le layout racine). Ne jamais importer ce module
 * depuis un composant client : `node:crypto` y ferait échouer la compilation, ce qui est voulu.
 */
import { createHash } from "node:crypto";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import ar from "../../../messages/ar.json";
import enScreens from "../../../messages/screens/en.json";
import esScreens from "../../../messages/screens/es.json";
import arScreens from "../../../messages/screens/ar.json";
import { DEFAULT_LOCALE, type Locale } from "./config";
import { registerCatalog, withScreens, type Tree } from "./messages";

const CATALOGS: Partial<Record<Locale, Tree>> = {
  en: withScreens(en, enScreens),
  es: withScreens(es, esScreens),
  ar: withScreens(ar, arScreens),
};

for (const [locale, catalog] of Object.entries(CATALOGS)) registerCatalog(locale as Locale, catalog);

type Encoding = "br" | "gzip";
type CatalogScript = { body: string; hash: string; encoded: Partial<Record<Encoding, Uint8Array<ArrayBuffer>>> };

const scripts = new Map<Locale, CatalogScript>();

/** Script qui enregistre le catalogue d'une langue dans le navigateur ; `null` pour le français (déjà embarqué). */
export function catalogScript(locale: Locale): CatalogScript | null {
  const catalog = locale === DEFAULT_LOCALE ? undefined : CATALOGS[locale];
  if (!catalog) return null;
  let script = scripts.get(locale);
  if (!script) {
    const body = `(globalThis.__ED_I18N__=globalThis.__ED_I18N__||{})[${JSON.stringify(locale)}]=${JSON.stringify(catalog)};`;
    script = { body, hash: createHash("sha256").update(body).digest("hex").slice(0, 16), encoded: {} };
    scripts.set(locale, script);
  }
  return script;
}

/**
 * Corps compressé du script, calculé une fois par langue. Le serveur Next ne compresse pas les réponses des gestionnaires
 * de route : sans cela, un catalogue voyagerait en clair (1,3 Mo au lieu de ~0,3 Mo).
 */
export function encodedCatalogScript(script: CatalogScript, encoding: Encoding): Uint8Array<ArrayBuffer> {
  let bytes = script.encoded[encoding];
  if (!bytes) {
    const source = Buffer.from(script.body, "utf8");
    const packed =
      encoding === "br"
        ? brotliCompressSync(source, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: source.length } })
        : gzipSync(source, { level: 9 });
    bytes = script.encoded[encoding] = new Uint8Array(packed);
  }
  return bytes;
}

/** Adresse du script d'une langue. L'empreinte du contenu en fait une ressource immuable, mise en cache un an. */
export function catalogScriptPath(locale: Locale): string | null {
  const script = catalogScript(locale);
  return script ? `/i18n/${locale}-${script.hash}.js` : null;
}
