// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { useTranslations } from "next-intl";
import { describe, expect, it } from "vitest";
import "./catalogs.server";
import { DEFAULT_LOCALE, LOCALES, getDirection, isLocale, negotiateLocale, resolveLocale } from "./config";
import { IntlProvider } from "./IntlProvider";
import { getMessages, getRawMessages } from "./messages";
import { variablesOf } from "./tx";

function valueAt(obj: Record<string, unknown>, key: string): string {
  return String(key.split(".").reduce<unknown>((acc, part) => (acc as Record<string, unknown>)[part], obj));
}

function flatten(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v !== null && typeof v === "object" ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("config", () => {
  it("quatre langues, français par défaut, sans préfixe d'URL", () => {
    expect(LOCALES).toEqual(["fr-CI", "en", "es", "ar"]);
    expect(DEFAULT_LOCALE).toBe("fr-CI");
    expect(resolveLocale()).toBe("fr-CI");
    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("ar-MA")).toBe("ar");
    expect(resolveLocale("fr")).toBe("fr-CI");
    expect(resolveLocale("de")).toBe("fr-CI");
    expect(isLocale("es")).toBe(true);
    expect(isLocale("de")).toBe(false);
  });

  it("l'arabe est de droite à gauche, les autres de gauche à droite", () => {
    expect(getDirection("ar")).toBe("rtl");
    for (const l of ["fr-CI", "en", "es"] as const) expect(getDirection(l)).toBe("ltr");
  });

  it("négocie la langue depuis Accept-Language", () => {
    expect(negotiateLocale("es-MX,es;q=0.9,en;q=0.8")).toBe("es");
    expect(negotiateLocale("de;q=0.9, ar;q=0.5, en;q=0.4")).toBe("ar");
    expect(negotiateLocale("de-DE")).toBe("fr-CI");
    expect(negotiateLocale(null)).toBe("fr-CI");
  });
});

describe("catalogues", () => {
  it("aucune clé hors du catalogue de référence, mêmes variables {…}, valeurs non vides", () => {
    const reference = getRawMessages("fr-CI") as unknown as Record<string, unknown>;
    const refFlat = new Map(flatten(reference).map((k) => [k, valueAt(reference, k)]));
    for (const locale of LOCALES) {
      const raw = getRawMessages(locale) as unknown as Record<string, unknown>;
      for (const key of flatten(raw)) {
        expect(refFlat.has(key), `${locale}: clé inconnue ${key}`).toBe(true);
        const value = valueAt(raw, key);
        expect(value.trim().length, `${locale}: ${key} vide`).toBeGreaterThan(0);
        if (key.startsWith("screens.")) continue; // écrans historiques : règle propre, test suivant
        // Noms de variables ICU seulement : on écarte l'en-tête des branches plural (`=0 {…}`, `one {…}`) dont le texte est traduit.
        const vars = (s: string) =>
          [...new Set([...s.replace(/(=\d+|\b(?:zero|one|two|few|many|other))\s*\{/g, "[").matchAll(/\{\s*(\w+)\s*[,}]/g)].map((m) => m[1]))].sort().join();
        expect(vars(value), `${locale}: variables de ${key}`).toBe(vars(refFlat.get(key)!));
      }
    }
  });

  it("écrans historiques (screens.*) : mêmes variables, sauf les accords français remplacés par un pluriel", () => {
    const reference = getRawMessages("fr-CI") as unknown as Record<string, unknown>;
    for (const locale of ["en", "es", "ar"] as const) {
      const raw = getRawMessages(locale) as unknown as Record<string, unknown>;
      for (const key of flatten({ screens: raw.screens })) {
        const source = valueAt(reference, key);
        const translated = variablesOf(valueAt(raw, key));
        const expected = variablesOf(source);
        expect(translated.filter((name) => !expected.includes(name)), `${locale}: variable inconnue dans ${key}`).toEqual([]);
        // Seule variable qu'une traduction peut abandonner : la terminaison d'accord collée à un mot (« élève{value} »),
        // que les autres langues expriment par `{n, plural, …}`.
        const dropped = expected.filter((name) => !translated.includes(name));
        const suffixes = dropped.filter((name) => new RegExp(`[A-Za-zÀ-ÿ]\\{${name}\\}`).test(source));
        expect(dropped, `${locale}: variable perdue dans ${key}`).toEqual(suffixes);
      }
    }
  });

  it("tous les espaces de noms sont intégralement traduits dans chaque langue", () => {
    const reference = getRawMessages("fr-CI") as unknown as Record<string, unknown>;
    for (const locale of ["en", "es", "ar"] as const) {
      const raw = getRawMessages(locale) as unknown as Record<string, unknown>;
      for (const ns of Object.keys(reference)) {
        const expected = flatten({ [ns]: reference[ns] }).sort();
        expect(flatten({ [ns]: raw[ns] }).sort(), `${locale}/${ns}`).toEqual(expected);
      }
    }
  });

  it("une clé non traduite retombe sur le français", () => {
    const m = getMessages("en") as unknown as Record<string, Record<string, unknown>>;
    expect(m.v2Finance).toBeTruthy();
    expect((m.actions as Record<string, string>).save).toBe("Save");
  });
});

describe("IntlProvider", () => {
  it("fournit les traductions aux composants clients", () => {
    function Demo() {
      const t = useTranslations("actions");
      const e = useTranslations("errors");
      return (
        <p>
          {t("save")}|{e("network")}
        </p>
      );
    }
    render(
      <IntlProvider>
        <Demo />
      </IntlProvider>,
    );
    expect(screen.getByText(/^Enregistrer\|Connexion au serveur impossible/)).toBeTruthy();
  });
});
