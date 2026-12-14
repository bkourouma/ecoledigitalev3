import { catalogScript, encodedCatalogScript } from "@/platform/i18n/catalogs.server";
import { isLocale } from "@/platform/i18n/config";

/**
 * `/i18n/<langue>-<empreinte>.js` : catalogue de traductions d'une langue, chargé par le layout racine avant l'hydratation.
 * Textes d'interface publics uniquement (aucune donnée d'établissement) : la réponse est la même pour tout le monde.
 * L'empreinte est celle du contenu ; une adresse périmée (page servie avant un déploiement) reçoit le catalogue courant,
 * sans mise en cache.
 */
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const match = /^(.+)-([0-9a-f]{8,})\.js$/.exec(file);
  const script = match && isLocale(match[1]) ? catalogScript(match[1]) : null;
  if (!match || !script) return new Response("Not found", { status: 404 });

  const accepted = (request.headers.get("accept-encoding") ?? "").toLowerCase();
  const encoding = /\bbr\b/.test(accepted) ? "br" : /\bgzip\b/.test(accepted) ? "gzip" : null;
  const headers: Record<string, string> = {
    "Content-Type": "text/javascript; charset=utf-8",
    "Cache-Control": match[2] === script.hash ? "public, max-age=31536000, immutable" : "no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Accept-Encoding",
  };
  if (!encoding) return new Response(script.body, { headers });
  return new Response(encodedCatalogScript(script, encoding), { headers: { ...headers, "Content-Encoding": encoding } });
}
