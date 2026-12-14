import * as React from "react";
import type { ReactNode } from "react";
import { DEFAULT_LOCALE, resolveLocale } from "./config";
import { getMessages, localeOf } from "./messages";

/**
 * Traduction SANS hook, pour les écrans historiques (catalogue `screens.*`, extrait par `scripts/i18n/extract-screens.cjs`).
 *
 * `useTranslations()` reste la règle pour le code neuf. `tx()` existe parce que les écrans historiques posent leurs libellés
 * partout où un hook est interdit : constantes de module (tables de libellés, menus, colonnes), fonctions utilitaires,
 * gestionnaires d'événements. `tx(clé)` lit le catalogue de la langue active au moment de l'APPEL :
 *
 *  - dans le navigateur, la langue active est posée par `IntlProvider` (une seule langue par chargement de page :
 *    `LocaleSwitcher` recharge la page) ;
 *  - au rendu serveur des composants clients, elle est lue dans le contexte React de la requête (`TxContext`), ce qui
 *    évite qu'une requête concurrente dans une autre langue ne s'y mélange ;
 *  - sur le serveur hors de ce contexte (composant serveur, initialisation d'un module), on retombe sur le français —
 *    c'est-à-dire exactement le texte d'origine. Un composant serveur utilise `const { tx } = await getTx()` (`tx.server.ts`).
 *
 * Les messages acceptent des variables simples `{nom}` et le pluriel ICU `{n, plural, one {# élève} other {# élèves}}`
 * (catégories de la langue active, `=0` pour une valeur exacte, `#` pour la valeur), avec l'échappement ICU des apostrophes
 * (`''` = apostrophe, `'{'` = accolade littérale) : la même syntaxe que next-intl, sans ses autres formats.
 */

type Tree = { [key: string]: string | Tree };
type Plural = { name: string; plural: Record<string, Part[]> };
type Part = string | { name: string } | Plural;

let active: Tree | null = null;
let activeLocale: string | null = null;

/**
 * Posé par `IntlProvider` à chaque rendu (navigateur) ; `null` fait relire la langue du document au prochain appel.
 * `locale` (règles de pluriel) n'est utile que pour un catalogue qui ne vient pas de `getMessages`.
 */
export function setActiveMessages(messages: unknown, locale?: string): void {
  active = (messages as Tree | null) ?? null;
  activeLocale = locale ?? null;
}

/**
 * Catalogue de la requête en cours, fourni par `IntlProvider`. `createContext` n'existe pas dans le React des composants
 * serveur : le contexte y vaut `null` et `tx()` retombe sur le français.
 */
export const TxContext: React.Context<unknown> | null =
  typeof React.createContext === "function" ? React.createContext<unknown>(null) : null;

const ON_SERVER = typeof window === "undefined";

type Internals = { H?: unknown; ReactCurrentDispatcher?: { current: unknown } };

/**
 * Vrai pendant le rendu d'un composant. Appeler `useContext` hors rendu lève une exception ET journalise « Invalid hook
 * call » en développement : on consulte donc d'abord le répartiteur de hooks de React (19 puis 18). Si React ne l'expose
 * plus, on tente l'appel — l'exception éventuelle est rattrapée par l'appelant.
 */
function rendering(): boolean {
  const internals = React as unknown as Record<string, Internals | undefined>;
  const react19 = internals.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  if (react19) return react19.H != null;
  const react18 = internals.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  if (react18?.ReactCurrentDispatcher) return react18.ReactCurrentDispatcher.current != null;
  return true;
}

/**
 * Catalogue de la langue active, ou `null` pour le français.
 * Serveur : uniquement le contexte de la requête (lire un contexte n'est pas soumis à l'ordre des hooks) — jamais la
 * variable de module, que partagent les requêtes concurrentes. Navigateur : la langue posée par `IntlProvider`.
 */
function current(): Tree | null {
  if (ON_SERVER) {
    if (!TxContext || typeof React.useContext !== "function" || !rendering()) return null;
    try {
      return (React.useContext(TxContext) as Tree | null) ?? null;
    } catch {
      return null;
    }
  }
  // Avant le premier rendu d'`IntlProvider` (initialisation d'un module) : la langue est déjà celle du document.
  if (!active) active = getMessages(resolveLocale(document.documentElement.lang)) as unknown as Tree;
  return active;
}

const lookups = new WeakMap<Tree, Map<string, string | null>>();

function lookup(tree: Tree, key: string): string | null {
  let cache = lookups.get(tree);
  if (!cache) lookups.set(tree, (cache = new Map()));
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let node: string | Tree | undefined = tree;
  for (const part of key.split(".")) {
    node = typeof node === "object" && node !== null ? node[part] : undefined;
    if (node === undefined) break;
  }
  const found = typeof node === "string" ? node : null;
  cache.set(key, found);
  return found;
}

function message(key: string, tree: Tree | null = current()): { text: string; locale: string } {
  const found = tree && lookup(tree, key);
  if (found !== null) return { text: found, locale: (tree === active && activeLocale) || localeOf(tree) };
  const fallback = lookup(getMessages(DEFAULT_LOCALE) as unknown as Tree, key);
  if (fallback === null) {
    if (process.env.NODE_ENV !== "production") console.warn("[i18n] clé absente :", key);
    return { text: key, locale: DEFAULT_LOCALE };
  }
  return { text: fallback, locale: DEFAULT_LOCALE };
}

const parsed = new Map<string, Part[]>();

/**
 * Découpe un message en texte, variables `{nom}` et pluriels `{nom, plural, one {…} other {…}}` (`#` = la valeur).
 * Toute autre syntaxe entre accolades est rendue telle quelle.
 */
function parse(text: string): Part[] {
  let parts = parsed.get(text);
  if (!parts) parsed.set(text, (parts = parseRange(text, 0, null).parts));
  return parts;
}

/** `within` : nom de la variable du pluriel dont on lit une branche (s'arrête à son `}`), sinon `null`. */
function parseRange(text: string, from: number, within: string | null): { parts: Part[]; end: number } {
  const parts: Part[] = [];
  let literal = "";
  const flush = () => {
    if (literal) parts.push(literal);
    literal = "";
  };
  let i = from;
  for (; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'") {
      const next = text[i + 1];
      if (next === "'") {
        literal += "'";
        i++;
      } else if (next === "{" || next === "}" || (within !== null && next === "#")) {
        // Section entre apostrophes : littérale jusqu'à l'apostrophe fermante.
        let j = i + 1;
        while (j < text.length) {
          if (text[j] === "'") {
            if (text[j + 1] === "'") {
              literal += "'";
              j += 2;
              continue;
            }
            break;
          }
          literal += text[j++];
        }
        i = j;
      } else {
        literal += ch;
      }
    } else if (ch === "}" && within !== null) {
      break;
    } else if (ch === "#" && within !== null) {
      flush();
      parts.push({ name: within });
    } else if (ch === "{") {
      const argument = parseArgument(text, i);
      if (argument) {
        flush();
        parts.push(argument.part);
        i = argument.end;
      } else {
        literal += ch;
      }
    } else {
      literal += ch;
    }
  }
  flush();
  return { parts, end: i };
}

const NAME = /\s*([A-Za-z_][A-Za-z0-9_]*)\s*/y;
const PLURAL = /,\s*plural\s*,\s*/y;
const BRANCH = /\s*(=\d+|zero|one|two|few|many|other)\s*\{/y;
const BLANK = /\s*/y;

/** Lit l'argument ouvert en `open` ; `end` est l'indice de son accolade fermante. `null` : ce n'est pas un argument. */
function parseArgument(text: string, open: number): { part: Part; end: number } | null {
  NAME.lastIndex = open + 1;
  const name = NAME.exec(text);
  if (!name) return null;
  let i = NAME.lastIndex;
  if (text[i] === "}") return { part: { name: name[1] }, end: i };
  PLURAL.lastIndex = i;
  if (!PLURAL.exec(text)) return null;
  i = PLURAL.lastIndex;
  const plural: Record<string, Part[]> = {};
  for (;;) {
    BRANCH.lastIndex = i;
    const branch = BRANCH.exec(text);
    if (!branch) break;
    const body = parseRange(text, BRANCH.lastIndex, name[1]);
    if (text[body.end] !== "}") return null;
    plural[branch[1]] = body.parts;
    i = body.end + 1;
  }
  BLANK.lastIndex = i;
  BLANK.exec(text);
  i = BLANK.lastIndex;
  if (text[i] !== "}" || !plural.other) return null;
  return { part: { name: name[1], plural }, end: i };
}

const rules = new Map<string, Intl.PluralRules>();

/** Branche du pluriel pour `value` : valeur exacte (`=0`), puis catégorie de la langue, sinon `other`. */
function branch(part: Plural, value: unknown, locale: string): Part[] {
  const count = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  if (!Number.isNaN(count)) {
    const exact = part.plural[`=${count}`];
    if (exact) return exact;
    let rule = rules.get(locale);
    if (!rule) rules.set(locale, (rule = new Intl.PluralRules(locale)));
    const category = part.plural[rule.select(count)];
    if (category) return category;
  }
  return part.plural.other;
}

function render<T>(parts: Part[], values: Record<string, T> | undefined, locale: string, out: (T | string)[]): void {
  for (const part of parts) {
    if (typeof part === "string") out.push(part);
    else if ("plural" in part) render(branch(part, values?.[part.name], locale), values, locale, out);
    else out.push(values && part.name in values ? values[part.name] : `{${part.name}}`);
  }
}

/** Noms des variables d'un message (branches de pluriel comprises) — pour les tests de cohérence des catalogues. */
export function variablesOf(text: string): string[] {
  const names = new Set<string>();
  const visit = (parts: Part[]) => {
    for (const part of parts) {
      if (typeof part === "string") continue;
      names.add(part.name);
      if ("plural" in part) Object.values(part.plural).forEach(visit);
    }
  };
  visit(parse(text));
  return [...names].sort();
}

function format(found: { text: string; locale: string }, values?: Record<string, unknown>): string {
  const { text, locale } = found;
  if (!values && !text.includes("{") && !text.includes("'")) return text;
  const out: unknown[] = [];
  render(parse(text), values, locale, out);
  return out.map(String).join("");
}

function formatNodes(found: { text: string; locale: string }, values: Record<string, ReactNode>): ReactNode {
  const children: ReactNode[] = [];
  render(parse(found.text), values, found.locale, children);
  return React.createElement(React.Fragment, null, ...children);
}

/** Texte traduit. Les variables sont insérées comme le ferait un gabarit de chaîne (`String(valeur)`). */
export function tx(key: string, values?: Record<string, unknown>): string {
  return format(message(key), values);
}

/** Variante pour le JSX : les variables peuvent être n'importe quel nœud React et sont rendues comme des enfants JSX. */
export function txn(key: string, values: Record<string, ReactNode>): ReactNode {
  return formatNodes(message(key), values);
}

/** `tx` / `txn` liés à un catalogue donné — pour les composants serveur, voir `getTx()` (`tx.server.ts`). */
export function txFor(messages: unknown): { tx: typeof tx; txn: typeof txn } {
  const tree = (messages as Tree | null) ?? null;
  return {
    tx: (key, values) => format(message(key, tree), values),
    txn: (key, values) => formatNodes(message(key, tree), values),
  };
}
