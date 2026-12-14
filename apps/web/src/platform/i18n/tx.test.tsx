// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import "./catalogs.server";
import { IntlProvider } from "./IntlProvider";
import { getMessages } from "./messages";
import { setActiveMessages, tx, txFor, txn, variablesOf } from "./tx";

const catalog = (messages: Record<string, string>, locale = "fr-CI") => setActiveMessages({ t: messages }, locale);

afterEach(() => {
  setActiveMessages(null);
  document.documentElement.lang = "";
});

describe("tx", () => {
  it("texte simple, variables et clé absente", () => {
    catalog({ plain: "Enregistrer", hello: "Bonjour {name}, {count} messages", twice: "{a}-{a}-{b}" });
    expect(tx("t.plain")).toBe("Enregistrer");
    expect(tx("t.hello", { name: "Awa", count: 3 })).toBe("Bonjour Awa, 3 messages");
    expect(tx("t.twice", { a: 1, b: "x" })).toBe("1-1-x");
    // Variable non fournie : le message reste lisible, jamais d'exception.
    expect(tx("t.hello", { name: "Awa" })).toBe("Bonjour Awa, {count} messages");
    expect(tx("t.absente")).toBe("t.absente");
  });

  it("apostrophes ICU : '' = apostrophe, '{…}' = accolades littérales", () => {
    catalog({ a: "L''élève {name} n'a rien", b: "Écrire '{name}' tel quel", c: "{n} % d'absences" });
    expect(tx("t.a", { name: "Awa" })).toBe("L'élève Awa n'a rien");
    expect(tx("t.b", { name: "Awa" })).toBe("Écrire {name} tel quel");
    expect(tx("t.c", { n: 12 })).toBe("12 % d'absences");
  });

  it("toute autre syntaxe entre accolades est rendue telle quelle", () => {
    catalog({ a: "{ pas une variable } et {x, select, a {b} other {c}} puis {n}" });
    expect(tx("t.a", { n: 1 })).toBe("{ pas une variable } et {x, select, a {b} other {c}} puis 1");
  });

  it("pluriel : catégories de la langue, valeur exacte, # = la valeur", () => {
    catalog({ p: "{n, plural, =0 {aucun élève} one {# élève inscrit} other {# élèves inscrits}} en {classe}" });
    expect(tx("t.p", { n: 0, classe: "6e" })).toBe("aucun élève en 6e");
    expect(tx("t.p", { n: 1, classe: "6e" })).toBe("1 élève inscrit en 6e");
    expect(tx("t.p", { n: 12, classe: "6e" })).toBe("12 élèves inscrits en 6e");
    // Chaîne numérique acceptée ; valeur non numérique : branche `other`.
    expect(tx("t.p", { n: "1", classe: "6e" })).toBe("1 élève inscrit en 6e");
    expect(tx("t.p", { n: "—", classe: "6e" })).toBe("— élèves inscrits en 6e");
  });

  it("pluriel : le français compte 0 au singulier, l'anglais au pluriel", () => {
    const messages = { p: "{n, plural, one {# note} other {# notes}}" };
    catalog(messages, "fr-CI");
    expect(tx("t.p", { n: 0 })).toBe("0 note");
    catalog(messages, "en");
    expect(tx("t.p", { n: 0 })).toBe("0 notes");
  });

  it("pluriel arabe : six formes", () => {
    catalog({ p: "{n, plural, zero {Z} one {O} two {T} few {F#} many {M#} other {X#}}" }, "ar");
    expect([0, 1, 2, 3, 10, 11, 99, 100, 102].map((n) => tx("t.p", { n }))).toEqual(["Z", "O", "T", "F3", "F10", "M11", "M99", "X100", "X102"]);
  });

  it("pluriel : branche absente → `other` ; pluriel mal formé → rendu tel quel", () => {
    catalog({ a: "{n, plural, other {# séances}}", b: "{n, plural, one {# séance}}" }, "ar");
    expect(tx("t.a", { n: 2 })).toBe("2 séances");
    expect(tx("t.b", { n: 2 })).toBe("{n, plural, one {# séance}}");
  });

  it("variablesOf : variables d'un message, branches de pluriel comprises", () => {
    expect(variablesOf("{b} et {a}, {a}")).toEqual(["a", "b"]);
    expect(variablesOf("{n, plural, one {# de {total}} other {# sur {total}}} · {suite}")).toEqual(["n", "suite", "total"]);
    expect(variablesOf("sans variable, '{name}' cité")).toEqual([]);
  });

  it("txn : les variables sont des nœuds React", () => {
    catalog({ a: "Total : {amount} sur {n, plural, one {# reçu} other {# reçus}}" });
    const { container } = render(<p>{txn("t.a", { amount: <strong>1 500</strong>, n: 2 })}</p>);
    expect(container.innerHTML).toBe("<p>Total : <strong>1 500</strong> sur 2 reçus</p>");
  });
});

describe("txFor (composants serveur)", () => {
  it("lit le catalogue fourni, quelle que soit la langue active ; sans catalogue, le français", () => {
    const es = txFor(getMessages("es"));
    expect(es.tx("screens.common.annuler")).toBe("Cancelar");
    expect(txFor(null).tx("screens.common.annuler")).toBe("Annuler");
    // Règles de pluriel de la langue du catalogue.
    const ar = (getMessages("ar") as unknown as { screens: { parent: { components: { grades: { assignmentGrades: { note: string } } } } } }).screens.parent
      .components.grades.assignmentGrades.note;
    expect(ar).toContain("plural");
    const forms = [1, 2, 5, 50].map((gradesLength) => txFor(getMessages("ar")).tx("screens.parent.components.grades.assignmentGrades.note", { gradesLength }));
    expect(new Set(forms).size).toBe(4);
  });
});

describe("langue active", () => {
  it("sans fournisseur : la langue du document, le français par défaut", () => {
    expect(tx("screens.common.annuler")).toBe("Annuler");
    setActiveMessages(null);
    document.documentElement.lang = "en";
    expect(tx("screens.common.annuler")).toBe("Cancel");
  });

  it("IntlProvider pose la langue des écrans historiques", () => {
    function Demo() {
      return <button>{tx("screens.common.annuler")}</button>;
    }
    const { container } = render(
      <IntlProvider locale="es">
        <Demo />
      </IntlProvider>,
    );
    expect(container.textContent).toBe("Cancelar");
    // Rendu serveur des composants clients : le catalogue vient du contexte de la requête.
    expect(renderToString(<IntlProvider locale="ar"><Demo /></IntlProvider>)).toContain(
      String((getMessages("ar") as unknown as { screens: { common: { annuler: string } } }).screens.common.annuler),
    );
  });
});
