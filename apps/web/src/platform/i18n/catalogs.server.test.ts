import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/i18n/[file]/route";
import { catalogScript, catalogScriptPath } from "./catalogs.server";
import { getMessages, getRawMessages } from "./messages";

type Screens = { screens: { common: { annuler: string } } };
const cancel = (messages: unknown) => (messages as Screens).screens.common.annuler;
const registry = () => (globalThis as unknown as { __ED_I18N__: Record<string, unknown> }).__ED_I18N__;
const get = (file: string, encoding?: string) =>
  GET(new Request(`http://localhost/i18n/${file}`, { headers: encoding ? { "accept-encoding": encoding } : {} }), { params: Promise.resolve({ file }) });

describe("catalogue d'une langue pour le navigateur", () => {
  it("le français est embarqué : pas de script ; les autres langues ont une adresse versionnée", () => {
    expect(catalogScriptPath("fr-CI")).toBeNull();
    for (const locale of ["en", "es", "ar"] as const) expect(catalogScriptPath(locale)).toMatch(new RegExp(`^/i18n/${locale}-[0-9a-f]{16}\\.js$`));
  });

  it("sans catalogue enregistré (script non chargé), la langue retombe sur le français ; le script la rétablit", () => {
    const saved = registry().ar;
    delete registry().ar;
    try {
      expect(cancel(getMessages("ar"))).toBe("Annuler");
      expect(getRawMessages("ar")).toEqual({});
      // Le script s'exécute dans le navigateur sans rien d'autre que `globalThis`.
      new Function(catalogScript("ar")!.body)();
      expect(cancel(getMessages("ar"))).toBe(cancel(saved));
      expect(cancel(getMessages("ar"))).not.toBe("Annuler");
    } finally {
      registry().ar = saved;
    }
  });

  it("route /i18n : immuable pour l'empreinte courante, sans cache pour une empreinte périmée, 404 sinon", async () => {
    const current = await get(catalogScriptPath("es")!.slice("/i18n/".length));
    expect(current.status).toBe(200);
    expect(current.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(current.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(await current.text()).toBe(catalogScript("es")!.body);

    // Next ne compresse pas les réponses des gestionnaires de route : celle-ci le fait elle-même.
    const file = catalogScriptPath("es")!.slice("/i18n/".length);
    const brotli = await get(file, "gzip, deflate, br");
    expect(brotli.headers.get("content-encoding")).toBe("br");
    expect(brotli.headers.get("vary")).toBe("Accept-Encoding");
    expect(brotliDecompressSync(Buffer.from(await brotli.arrayBuffer())).toString("utf8")).toBe(catalogScript("es")!.body);
    const gzip = await get(file, "gzip");
    expect(gzip.headers.get("content-encoding")).toBe("gzip");
    const packed = Buffer.from(await gzip.arrayBuffer());
    expect(packed.length).toBeLessThan(catalogScript("es")!.body.length / 3);
    expect(gunzipSync(packed).toString("utf8")).toBe(catalogScript("es")!.body);

    const stale = await get("es-0123456789abcdef.js");
    expect(stale.status).toBe(200);
    expect(stale.headers.get("cache-control")).toBe("no-store");

    for (const file of ["fr-CI-0123456789abcdef.js", "de-0123456789abcdef.js", "es.js", "es-xyz.js", "../es-0123456789abcdef.js"]) {
      expect((await get(file)).status, file).toBe(404);
    }
  });
});
