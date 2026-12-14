#!/usr/bin/env node
/**
 * Extraction des textes français codés en dur des écrans historiques vers le catalogue `messages/screens/fr-CI.json`.
 *
 *   node scripts/i18n/extract-screens.cjs [--write] [--report fichier.json] <fichiers ou dossiers…>
 *
 * Chaque texte d'interface devient un appel `tx("screens.<fichier>.<clé>")` (voir src/platform/i18n/tx.ts) :
 *   - texte JSX                          →  {tx("…")}
 *   - texte JSX mêlé d'expressions       →  {txn("…", { nom: expression })}   (un seul message, variables nommées)
 *   - attribut / propriété de libellé    →  tx("…")
 *   - gabarit `… ${x} …`                 →  tx("…", { x })
 *   - propriété de libellé d'une constante de module → accesseur `get label() { return tx("…"); }` (évalué au rendu)
 *
 * Garantie : en français, le texte produit est identique au texte d'origine (le catalogue fr reprend la chaîne exacte).
 * Sans --write, rien n'est modifié : le script ne fait que compter. Il est idempotent (un fichier déjà migré ne change plus).
 * Ce qui ne peut pas être migré sans risque (valeur comparée ailleurs, tableau de chaînes au niveau du module, etc.)
 * est listé dans le rapport, pas modifié.
 */
const fs = require("fs");
const path = require("path");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const CATALOG = path.join(ROOT, "messages", "screens", "fr-CI.json");

const args = process.argv.slice(2);
const WRITE = args.includes("--write");
const reportIdx = args.indexOf("--report");
const REPORT = reportIdx >= 0 ? args[reportIdx + 1] : null;
const targets = args.filter((a, i) => !a.startsWith("--") && !(reportIdx >= 0 && i === reportIdx + 1));

// ───────────────────────────── Reconnaissance des textes ─────────────────────────────

const ACCENT = /[àâäçéèêëîïôöûùüÿœæÀÂÄÇÉÈÊËÎÏÔÖÛÙÜŸŒÆ]/;
const LETTERS = /[A-Za-zÀ-ÿ]{2,}/;
const FR_WORDS =
  /(?:^|[^A-Za-zÀ-ÿ])(le|la|les|un|une|des|du|de|et|ou|est|sont|pour|avec|dans|sur|par|pas|aucun|aucune|votre|vos|notre|nos|ce|cette|ces|que|qui|ne|se|au|aux|en|à|veuillez|impossible|erreur|chargement|tous|toutes|non|oui|voir|ajouter|modifier|supprimer|enregistrer|annuler|retour|nouveau|nouvelle|liste|élèves?|eleves?|classes?|notes?|paiements?|cours)(?:$|[^A-Za-zÀ-ÿ])/i;
const SKIP = new Set(["EcoleDigitale", "ScolarFlow", "FCFA", "F CFA", "XOF", "CFA", "PDF", "CSV", "XLSX", "Excel", "N/A", "OK", "ID", "URL", "SMS", "WhatsApp", "Email", "E-mail", "Google", "Zoom", "ED"]);

function isUrlLike(t) {
  return /^(https?:|\/[\w\-[\]/]*$|\.\/|#\w|mailto:|tel:)/.test(t) || /^[\w.+-]+@[\w.-]+\.\w+$/.test(t);
}

function looksLikeCode(t) {
  if (isUrlLike(t)) return true;
  if (!/\s/.test(t)) {
    if (ACCENT.test(t)) return false;
    if (/^[a-z0-9]+([_\-.:/@][a-zA-Z0-9]+)+$/.test(t)) return true; // kebab, snake, chemin, a.b.c, nom@version
    if (/^[a-z]+[A-Z]\w*$/.test(t)) return true; // camelCase
    if (/^[a-z0-9_]+$/.test(t)) return true; // jeton en minuscules : valeur de code
    if (/^[A-Z0-9_-]+$/.test(t)) return true; // sigle, CONSTANTE, valeur d'énumération (ENTERED), code (ABJ-PORT)
    return false;
  }
  const tokens = t.split(/\s+/);
  if (!ACCENT.test(t) && tokens.every((x) => /^[a-z0-9:\-/[\].%!#()_,&>*=+'"]+$/.test(x)) && tokens.some((x) => /[-:[]/.test(x))) return true; // classes CSS
  if (/^[dMyYHhmsaEL\s/\-:.,']+$/.test(t)) return true; // format de date
  return false;
}

/** Le texte `text` est-il un texte d'interface, vu la position où il se trouve ? */
function qualifies(text, strength) {
  const t = text.trim();
  if (!LETTERS.test(t) || SKIP.has(t)) return false;
  if (!/[a-zà-ÿ]/.test(t) && t.length <= 4) return false; // sigle court
  if (/[{}]/.test(t)) return false; // accolades littérales : hors du format simple des messages
  switch (strength) {
    case "jsx":
      return !isUrlLike(t);
    case "attr":
      return !looksLikeCode(t);
    case "label":
      return !looksLikeCode(t) && !isMarkup(t) && (ACCENT.test(t) || /\s/.test(t) || /^[A-ZÀ-Ý]/.test(t) || /[.!?…:]$/.test(t));
    case "french":
    case "generic":
      return !looksLikeCode(t) && !isMarkup(t) && (ACCENT.test(t) || (/\s/.test(t) && FR_WORDS.test(t)));
    case "labelUp": // élément d'un tableau de libellés : majuscule initiale ou plusieurs mots
      return !looksLikeCode(t) && !isMarkup(t) && (/^[A-ZÀ-Ý]/.test(t) || /\s/.test(t));
    case "calendar":
      return CALENDAR.test(t);
    case "sentence": {
      const words = t.split(/\s+/).length;
      return !looksLikeCode(t) && (ACCENT.test(t) || FR_WORDS.test(t)) && (words >= 3 || (words >= 2 && /[.!?…]$/.test(t)));
    }
    default:
      return false;
  }
}

// Jours et mois (entiers ou abrégés) : un tableau qui en contient plusieurs est un tableau de libellés.
const CALENDAR =
  /^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre|lun|mar|mer|jeu|ven|sam|dim|janv?|f[ée]vr?|avr|juil|sept?|oct|nov|d[ée]c)\.?$/i;

/** Balisage (HTML construit à la main pour une impression) : laissé tel quel. */
function isMarkup(t) {
  return /^\s*<[a-zA-Z!/]/.test(t) || /<\/?[a-zA-Z][^>]*>/.test(t);
}

/** Français sans ambiguïté : sert au rapport des textes laissés en place. */
function clearlyFrench(text) {
  const t = text.trim();
  if (!LETTERS.test(t) || looksLikeCode(t)) return false;
  return ACCENT.test(t) || (/\s/.test(t) && FR_WORDS.test(t));
}

// Attributs JSX dont la valeur est toujours un texte montré à l'utilisateur.
const ATTR_ALWAYS = new Set([
  "placeholder", "title", "alt", "aria-label", "aria-description", "aria-placeholder", "aria-roledescription", "aria-valuetext",
  "label", "description", "subtitle", "tooltip", "helperText", "hint", "caption", "emptyText", "emptyMessage", "okText",
  "cancelText", "confirmText", "confirmLabel", "cancelLabel", "submitLabel", "loadingText", "heading", "message",
  "errorMessage", "successMessage", "noDataText", "notFoundContent", "summary", "legend", "buttonText", "buttonLabel",
  "actionLabel", "pageTitle", "sectionTitle", "dialogTitle", "modalTitle", "emptyLabel", "emptyTitle", "emptyDescription",
  "searchPlaceholder", "titre", "libelle", "sousTitre", "texte",
]);
// Attributs qui ne portent jamais de texte d'interface.
const ATTR_NEVER =
  /^(className|class|id|key|href|src|to|type|name|value|defaultValue|htmlFor|for|role|rel|target|method|action|variant|size|color|style|width|height|viewBox|d|fill|stroke|xmlns|pattern|accept|autoComplete|inputMode|lang|dir|dataIndex|rowKey|mode|align|justify|direction|placement|position|side|orientation|layout|format|as|slot|path|icon|field|accessor|accessorKey|queryKey|locale|testId|data-.*|aria-(?!label$|description$|placeholder$|roledescription$|valuetext$).*)$/;
// Propriétés d'objet dont la valeur est un libellé.
const PROP_LABEL = new Set([
  "label", "title", "description", "placeholder", "tooltip", "subtitle", "heading", "emptyText", "helperText", "hint",
  "caption", "okText", "cancelText", "confirmText", "message", "errorMessage", "successMessage", "loadingText", "header",
  "summary", "legend", "question", "libelle", "titre", "sousTitre", "texte", "intitule", "subLabel", "sublabel", "shortLabel",
  "emptyMessage", "tab", "text", "content", "detail", "details", "info", "help", "note", "required_error",
  "invalid_type_error", "error", "warning", "success", "reason", "raison", "motif", "unit", "unite", "suffix", "prefix",
  "footer", "extra", "addonAfter", "addonBefore",
]);
// Propriétés qui portent une donnée (valeur de formulaire, identifiant, code) : seules de vraies phrases y sont traduites.
const PROP_DATA = new Set([
  "value", "defaultValue", "key", "id", "type", "role", "code", "kind", "variant", "mode", "method", "field", "slug",
  "path", "href", "url", "icon", "color", "className", "format", "locale", "dataIndex", "accessorKey", "queryKey",
  "htmlFor", "target", "rel", "src", "pattern", "regex", "accept", "encoding", "charset", "filename", "fileName",
  "sheetName", "endpoint", "queryFn", "mimeType", "contentType", "extension",
]);
// Contextes qui composent un DOCUMENT (PDF, Word, Excel, impression) : pièces rédigées en français quelle que soit la
// langue de l'interface (la police des PDF ne sait d'ailleurs pas écrire l'arabe). Leurs textes restent en place.
const DOC_TYPE = /Report(Spec|Block|Content|Table|Column)|OwnerReport|jsPDF|Worksheet|Workbook/;
const DOC_KIND = new Set(["heading", "keyValues", "table", "note", "pageBreak", "paragraph"]);
const DOC_CALLEE = /^(doc|pdf|worksheet|sheet|workbook|wb|ws|XLSX|autoTable|jsPDF|saveAs)\b/;
const DOC_WORD = /^(export|exports|exporter|exporte|imprimer|imprime|impression|print|printing|pdf|docx|word|excel|csv|xlsx|rapport|worksheet|workbook|spec|specs)$/;
const DOC_COMPANION = /^(build|construire|generer|generate|make|create|content|contenu|blocks?|rows?|columns?|headers?|contexte|context|spec|doc|document)$/;
const UI_WORD = /^(schema|form|card|cards|page|menu|items?|filters?|query|stats|types?|status|options?|tabs?|dialog|modal|open|loading|error|errors|visible|show|is|has|can|label|labels|button|buttons)$/;
/** `name` désigne-t-il la composition d'un document (`construireRapport`, `handleExportPdf`, `exportContexte`) ? */
function isDocName(name) {
  if (!name || !/^[a-z_]/.test(name) || /^use[A-Z]/.test(name)) return false;
  const words = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (words.some((w) => UI_WORD.test(w))) return false;
  if (words.some((w) => DOC_WORD.test(w))) return true;
  return words.includes("report") && words.some((w) => DOC_COMPANION.test(w));
}
// Composants dont l'attribut `value` est une donnée de formulaire, pas un texte affiché.
const VALUE_IS_DATA =
  /^[a-z]|(Select|Option|Radio|Tab|Toggle|Checkbox|Input|Textarea|Switch|Slider|Picker|Combobox|Autocomplete|Command|Accordion|Collapse|Segmented|Dropdown|Menu|Field|Form|Item|Trigger|Content|Panel|Provider|Step|Context|Editor|Upload|Rate|Progress|Chart|Gauge|Meter)/;
const NAV_SIBLINGS = new Set(["href", "icon", "path", "to", "url", "link", "route", "Icon"]);
const LABELISH_NAME =
  /([Ll]abel|[Ll]ibell|[Tt]itle|[Tt]itre|[Tt]exte?$|[Mm]essage|[Dd]escri|[Dd]isplay|[Hh]umanize|[Bb]adge|[Cc]aption|[Pp]laceholder|[Tt]ooltip|[Hh]eading|[Ss]ubtitle)/;
const LABEL_MAP_NAME = /(LABEL|LIBELLE|TITLE|TITRE|TEXT|MESSAGE|DESCRIPTION|NAMES?$|NOMS?$)/i;
const TOAST_CALLEE =
  /^(toast(\.\w+)?|message\.(success|error|info|warning|loading)|notification\.\w+|alert|confirm|prompt|window\.(alert|confirm|prompt)|showToast|showError|showSuccess|showNotification|addToast|notify(\.\w+)?|enqueueSnackbar)$/;
const SETTER_CALLEE = /^set\w*(Error|Message|Success|Warning|Feedback|Notice)\w*$/;

// ───────────────────────────── Texte JSX ─────────────────────────────

const ENTITIES = {
  nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç",
  ecirc: "ê", ocirc: "ô", ucirc: "û", icirc: "î", acirc: "â", euml: "ë", iuml: "ï", ugrave: "ù", Eacute: "É", Egrave: "È",
  Agrave: "À", Ccedil: "Ç", laquo: "«", raquo: "»", hellip: "…", rarr: "→", larr: "←", mdash: "—", ndash: "–", copy: "©",
  reg: "®", deg: "°", euro: "€", times: "×", bull: "•", middot: "·", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”",
  oelig: "œ", check: "✓",
};

/** Décode les entités HTML ; `null` si une entité est inconnue (le nœud est alors laissé tel quel). */
function decodeEntities(raw) {
  let unknown = false;
  const out = raw.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (m, body) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return String.fromCodePoint(code);
    }
    if (Object.prototype.hasOwnProperty.call(ENTITIES, body)) return ENTITIES[body];
    unknown = true;
    return m;
  });
  return unknown ? null : out;
}

/** Texte rendu par React pour un nœud JsxText (mêmes règles d'espaces que le compilateur JSX). */
function jsxText(raw) {
  const lines = raw.split(/\r\n|\n|\r/);
  let lastNonEmpty = -1;
  for (let i = 0; i < lines.length; i++) if (/[^ \t]/.test(lines[i])) lastNonEmpty = i;
  let out = "";
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].replace(/\t/g, " ");
    if (i !== 0) line = line.replace(/^[ ]+/, "");
    if (i !== lines.length - 1) line = line.replace(/[ ]+$/, "");
    if (line) {
      if (i !== lastNonEmpty) line += " ";
      out += line;
    }
  }
  return decodeEntities(out);
}

const WS = /^[ \t\r\n]*/;
const WS_END = /[ \t\r\n]*$/;

// ───────────────────────────── Clés et catalogue ─────────────────────────────

let catalog = {};
if (fs.existsSync(CATALOG)) catalog = JSON.parse(fs.readFileSync(CATALOG, "utf8"));
const nsOwners = new Map(); // espace de noms → fichier
const COMMON = new Set(); // textes rangés sous `screens.common`
let collecting = null; // première passe : texte → fichiers qui l'emploient

function segment(raw) {
  // `(groupe)` et `[param]` gardent une marque, pour ne jamais se confondre avec un dossier ordinaire du même nom.
  const marked = raw.replace(/^\((.*)\)$/, "g $1").replace(/^\[(?:\.\.\.)?(.*)\]$/, "p $1");
  const words = marked.split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (!words.length) return "x";
  const s = words.map((w, i) => (i === 0 ? w[0].toLowerCase() + w.slice(1) : w[0].toUpperCase() + w.slice(1))).join("");
  return /^[0-9]/.test(s) ? "n" + s : s;
}

function namespaceOf(file) {
  const rel = path.relative(SRC, file).replace(/\.(tsx|ts)$/, "");
  let parts = rel.split(path.sep);
  if (parts[0] === "app") parts = parts.slice(1);
  const ns = parts.map(segment);
  const key = ns.join(".");
  if (nsOwners.has(key) && nsOwners.get(key) !== file) throw new Error(`espace de noms ${key} déjà pris par ${nsOwners.get(key)}`);
  nsOwners.set(key, file);
  return ns;
}

function slug(text) {
  const words = text
    .replace(/\{[A-Za-z_]\w*\}/g, " ")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/œ/g, "oe")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6);
  let s = words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join("");
  if (!s) s = "texte";
  if (/^[0-9]/.test(s)) s = "n" + s;
  return s.slice(0, 44);
}

function bucket(ns, create) {
  let node = catalog;
  for (const part of ns) {
    if (typeof node[part] !== "object" || node[part] === null) {
      if (!create) return null;
      node[part] = {};
    }
    node = node[part];
  }
  return node;
}

/** Clé (stable d'une exécution à l'autre) du message `text` dans l'espace de noms `ns`. */
function keyFor(ns, text) {
  const node = bucket(ns, true);
  for (const [k, v] of Object.entries(node)) if (v === text) return k;
  const base = slug(text);
  let k = base;
  let n = 2;
  while (Object.prototype.hasOwnProperty.call(node, k)) k = base + n++;
  node[k] = text;
  return k;
}

/** Échappement ICU minimal : une apostrophe suivie d'une apostrophe, d'une accolade ou d'une variable est doublée. */
function icuLiteral(text, beforePlaceholder) {
  const out = text.replace(/'(?=['{}])/g, "''");
  return beforePlaceholder && out.endsWith("'") ? out + "'" : out;
}

/** Même lecture des messages que `tx()` (src/platform/i18n/tx.ts) : sert à vérifier qu'un message redonne le texte d'origine. */
function readMessage(text) {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'") {
      const next = text[i + 1];
      if (next === "'") {
        out += "'";
        i++;
      } else if (next === "{" || next === "}") {
        let j = i + 1;
        while (j < text.length) {
          if (text[j] === "'") {
            if (text[j + 1] === "'") {
              out += "'";
              j += 2;
              continue;
            }
            break;
          }
          out += text[j++];
        }
        i = j;
      } else out += ch;
    } else if (ch === "{") {
      const end = text.indexOf("}", i);
      const name = end === -1 ? "" : text.slice(i + 1, end).trim();
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
        out += `\u0000${name}\u0000`;
        i = end;
      } else out += ch;
    } else out += ch;
  }
  return out;
}

/** Assemble un message à partir de textes bruts et de noms de variables ; `null` si l'aller-retour n'est pas exact. */
function buildMessage(pieces) {
  let message = "";
  let expected = "";
  pieces.forEach((p, i) => {
    if (typeof p === "string") {
      message += icuLiteral(p, i + 1 < pieces.length && typeof pieces[i + 1] !== "string");
      expected += p;
    } else {
      message += `{${p.name}}`;
      expected += `\u0000${p.name}\u0000`;
    }
  });
  return readMessage(message) === expected ? message : null;
}

// ───────────────────────────── Transformation d'un fichier ─────────────────────────────

function processFile(file) {
  const source = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const ns = namespaceOf(file);
  const stats = { file: path.relative(ROOT, file), edits: 0, leftovers: [] };
  let edits = [];
  let fnDepth = 0;
  let used = { tx: false, txn: false };

  // Noms locaux : `tx`/`txn` peuvent déjà exister dans le fichier (une transaction, par exemple).
  const idents = new Set();
  (function scan(n) {
    if (ts.isIdentifier(n)) idents.add(n.text);
    ts.forEachChild(n, scan);
  })(sf);
  const alreadyImports = /from\s+["']@\/platform\/i18n\/tx["']/.test(source);
  const TX = !alreadyImports && idents.has("tx") ? "i18nTx" : "tx";
  const TXN = !alreadyImports && idents.has("txn") ? "i18nTxn" : "txn";

  const text = (n) => source.slice(n.getStart(sf), n.getEnd());
  const lineOf = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  let quiet = 0;
  const leftover = (n, value, why) => {
    if (!quiet && clearlyFrench(value)) stats.leftovers.push({ line: lineOf(n), why, text: value.trim().slice(0, 80) });
  };
  const fullKey = (message) => {
    if (collecting) {
      if (!collecting.has(message)) collecting.set(message, new Set());
      collecting.get(message).add(file);
    }
    // Un texte présent dans plusieurs fichiers n'a qu'une entrée, sous `screens.common`.
    const target = COMMON.has(message) ? ["common"] : ns;
    return `screens.${target.join(".")}.${keyFor(target, message)}`;
  };
  let lazy = false; // vrai dans la valeur d'une propriété de module, qui deviendra un accesseur évalué au rendu
  // Chaîne d'appels zod (`z.string().min(1, "…")`) : ses messages ne sont lus qu'à la validation, jamais au premier rendu ;
  // ils peuvent donc être traduits même à l'initialisation du module (voir `tx.ts`, langue active dès le chargement).
  let zod = 0;
  const canEdit = () => fnDepth > 0 || lazy || zod > 0;
  let doc = 0; // > 0 : on compose un document, les textes restent en français
  let feedback = 0; // > 0 : message à l'utilisateur (toast, erreur), traduit même dans un contexte de document
  const inDoc = () => doc > 0 && feedback === 0;
  /** `eager` : la modification serait évaluée à l'initialisation du module (donc à envelopper dans un accesseur). */
  const push = (edit) => {
    edits.push({ ...edit, eager: fnDepth === 0 && zod === 0 });
    stats.edits++;
  };

  /** Exécute `fn` en récoltant ses modifications à part, et rend le texte de `node` une fois celles-ci appliquées. */
  function rendered(node, fn) {
    const saved = edits;
    edits = [];
    fn();
    const inner = edits;
    edits = saved;
    return applyEdits(source, inner, node.getStart(sf), node.getEnd());
  }

  function callTx(message, values) {
    const key = JSON.stringify(fullKey(message));
    if (!values || !values.length) {
      used.tx = true;
      return `${TX}(${key})`;
    }
    used.tx = true;
    return `${TX}(${key}, { ${values.map(([n, src]) => (n === src ? n : `${n}: ${src}`)).join(", ")} })`;
  }

  // ── Noms des variables d'un message ──
  function placeholderBase(expr) {
    if (ts.isParenthesizedExpression(expr) || ts.isNonNullExpression(expr) || ts.isAsExpression(expr)) return placeholderBase(expr.expression);
    if (ts.isIdentifier(expr)) return expr.text;
    if (ts.isPropertyAccessExpression(expr)) {
      const last = expr.name.text;
      if (/^(length|name|nom|id|value|label|count|total|title|data|toString|toFixed|toLocaleString)$/.test(last)) {
        const base = placeholderBase(expr.expression);
        if (base && base !== "value") return last.startsWith("to") ? base : base + last[0].toUpperCase() + last.slice(1);
      }
      return last;
    }
    if (ts.isCallExpression(expr)) {
      const arg = expr.arguments[0];
      if (ts.isPropertyAccessExpression(expr.expression) && /^(toFixed|toLocaleString|toLocaleDateString|toString|trim|toUpperCase|toLowerCase|join)$/.test(expr.expression.name.text)) {
        return placeholderBase(expr.expression.expression);
      }
      if (arg && (ts.isIdentifier(arg) || ts.isPropertyAccessExpression(arg))) return placeholderBase(arg);
      return placeholderBase(expr.expression);
    }
    if (ts.isElementAccessExpression(expr)) return placeholderBase(expr.expression);
    return "value";
  }
  function namer() {
    const bySource = new Map();
    const taken = new Set();
    return (expr) => {
      const src = text(expr);
      if (bySource.has(src)) return bySource.get(src);
      let base = placeholderBase(expr).replace(/[^A-Za-z0-9_]/g, "");
      if (!base || /^[0-9]/.test(base)) base = "value";
      if (/^[A-Z0-9_]+$/.test(base)) base = base.toLowerCase().replace(/_+([a-z0-9])/g, (_, c) => c.toUpperCase()).replace(/_/g, "") || "value";
      base = base[0].toLowerCase() + base.slice(1);
      let name = base;
      let n = 2;
      while (taken.has(name)) name = base + n++;
      taken.add(name);
      bySource.set(src, name);
      return name;
    };
  }

  // ── Littéraux ──
  /** Remplace un littéral de chaîne par `tx(…)`, en gardant les espaces de bord hors du message. */
  function literalCall(value) {
    const lead = value.match(WS)[0];
    const trail = value.slice(lead.length).match(WS_END)[0];
    const core = value.slice(lead.length, value.length - trail.length);
    const message = buildMessage([core]);
    if (message === null) return null;
    const call = callTx(message);
    if (!lead && !trail) return call;
    return `(${lead ? JSON.stringify(lead) + " + " : ""}${call}${trail ? " + " + JSON.stringify(trail) : ""})`;
  }

  /** Gabarit ou concaténation : un seul message à variables. `pieces` alterne textes (string) et expressions (nœuds). */
  function patternCall(pieces, strength) {
    const literal = pieces.filter((p) => typeof p === "string").join(" ");
    if (typeof pieces[0] === "string" && /^\s*(\/|https?:|\?|#|\.\/|\.\.\/|data:|mailto:|tel:)/.test(pieces[0])) return null; // adresse
    const strings = pieces.filter((p) => typeof p === "string");
    if (strings.every((p) => /^[\w\-./?&=#:@%+~[\]]*$/.test(p)) && strings.some((p) => /[/?&=]/.test(p))) return null; // adresse : `${BASE}/notes/${id}`
    if (!qualifies(literal, strength)) return null;
    const name = namer();
    const values = [];
    const parts = pieces.map((p) => {
      if (typeof p === "string") return p;
      const n = name(p);
      if (!values.some(([existing]) => existing === n)) values.push([n, rendered(p, () => visitExpr(p, strength === "jsx" ? "label" : strength))]);
      return { name: n };
    });
    // Espaces de bord : hors du message.
    let lead = "";
    let trail = "";
    if (typeof parts[0] === "string") {
      lead = parts[0].match(WS)[0];
      parts[0] = parts[0].slice(lead.length);
    }
    const lastIdx = parts.length - 1;
    if (typeof parts[lastIdx] === "string") {
      trail = parts[lastIdx].match(WS_END)[0];
      parts[lastIdx] = parts[lastIdx].slice(0, parts[lastIdx].length - trail.length);
    }
    const message = buildMessage(parts.filter((p) => p !== ""));
    if (message === null || !message) return null;
    const call = callTx(message, values);
    if (!lead && !trail) return call;
    return `(${lead ? JSON.stringify(lead) + " + " : ""}${call}${trail ? " + " + JSON.stringify(trail) : ""})`;
  }

  function flattenConcat(node, out) {
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      flattenConcat(node.left, out);
      flattenConcat(node.right, out);
    } else if (ts.isParenthesizedExpression(node) && ts.isBinaryExpression(node.expression) && node.expression.operatorToken.kind === ts.SyntaxKind.PlusToken && false) {
      flattenConcat(node.expression, out);
    } else out.push(node);
    return out;
  }

  const isStringish = (n) => ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n);

  /**
   * Visite une expression en « position de valeur » : ses littéraux sont des textes candidats, de force `strength`.
   * Rend vrai si une modification directe a été faite (hors propriété d'objet imbriquée ou fonction imbriquée).
   */
  function visitExpr(node, strength) {
    if (!node) return false;
    if (inDoc() && strength !== "none") strength = "doc";
    if (isStringish(node)) {
      const value = node.text;
      if (strength !== "none" && qualifies(value, strength)) {
        if (!canEdit()) {
          // Texte reconnu mais évalué à l'initialisation du module : à reprendre à la main (toujours signalé).
          if (!quiet) stats.leftovers.push({ line: lineOf(node), why: "module", text: value.trim().slice(0, 80) });
          return false;
        }
        const call = literalCall(value);
        if (call === null) return void leftover(node, value, "format");
        push({ start: node.getStart(sf), end: node.getEnd(), text: call });
        return true;
      }
      leftover(node, value, strength === "none" ? "position" : strength === "doc" ? "document" : "ambigu");
      return false;
    }
    if (ts.isTemplateExpression(node)) {
      const pieces = [node.head.text];
      for (const span of node.templateSpans) pieces.push(span.expression, span.literal.text);
      if (strength !== "none" && canEdit()) {
        const call = patternCall(pieces.filter((p) => p !== ""), strength);
        if (call) {
          push({ start: node.getStart(sf), end: node.getEnd(), text: call });
          return true;
        }
      }
      if (!/^\s*(\/|https?:|\?|#|\.\/|\.\.\/|data:)/.test(node.head.text)) leftover(node, pieces.filter((p) => typeof p === "string").join(" "), strength === "doc" ? "document" : "gabarit");
      for (const span of node.templateSpans) visitExpr(span.expression, strength === "jsx" ? "label" : strength);
      return false;
    }
    if (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) return visitExpr(node.expression, strength);
    if (ts.isAsExpression(node) || (ts.isSatisfiesExpression && ts.isSatisfiesExpression(node))) return visitExpr(node.expression, strength);
    if (ts.isConditionalExpression(node)) {
      visitNode(node.condition);
      // `cond ? "Parent" : "Étudiant"` : si une branche est du français sans ambiguïté, l'autre est un libellé elle aussi.
      let branch = strength;
      if ((strength === "french" || strength === "generic") && isStringish(node.whenTrue) && isStringish(node.whenFalse)) {
        if (qualifies(node.whenTrue.text, "french") || qualifies(node.whenFalse.text, "french")) branch = "labelUp";
      }
      const a = visitExpr(node.whenTrue, branch);
      const b = visitExpr(node.whenFalse, branch);
      return a || b;
    }
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
        const a = visitExpr(node.left, strength);
        const b = visitExpr(node.right, strength);
        return a || b;
      }
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
        visitNode(node.left);
        return visitExpr(node.right, strength);
      }
      if (op === ts.SyntaxKind.PlusToken) {
        const operands = flattenConcat(node, []);
        const first = operands[0];
        if (strength !== "none" && canEdit() && (isStringish(first) || ts.isTemplateExpression(first)) && operands.some((o) => !isStringish(o))) {
          const pieces = [];
          for (const o of operands) {
            if (isStringish(o)) pieces.push(o.text);
            else if (ts.isTemplateExpression(o)) {
              pieces.push(o.head.text);
              for (const span of o.templateSpans) pieces.push(span.expression, span.literal.text);
            } else pieces.push(o);
          }
          const call = patternCall(pieces.filter((p) => p !== ""), strength);
          if (call) {
            push({ start: node.getStart(sf), end: node.getEnd(), text: call });
            return true;
          }
        }
        let any = false;
        for (const o of operands) any = visitExpr(o, strength) || any;
        return any;
      }
    }
    if (ts.isArrayLiteralExpression(node)) {
      let any = false;
      if (strength === "none" || strength === "doc" || strength === "label" || strength === "jsx" || strength === "attr") {
        if (strength !== "none" && strength !== "doc") promoteSiblings(node.elements.filter(ts.isObjectLiteralExpression));
        for (const el of node.elements) any = visitExpr(el, strength) || any;
        return any;
      }
      promoteSiblings(node.elements.filter(ts.isObjectLiteralExpression));
      // Tableau quelconque : dès qu'un élément est du français sans ambiguïté, ses voisins sont des libellés eux aussi
      // (en-têtes de tableau, onglets) ; trois jours ou mois en font un tableau de calendrier.
      const strings = node.elements.filter(isStringish).map((el) => el.text);
      const calendar = strings.filter((t) => CALENDAR.test(t.trim())).length >= 3;
      const promoted = strings.some((t) => qualifies(t, "french"));
      for (const el of node.elements) {
        const s = !isStringish(el) ? strength : calendar && CALENDAR.test(el.text.trim()) ? "calendar" : promoted ? "labelUp" : strength;
        any = visitExpr(el, s) || any;
      }
      return any;
    }
    visitNode(node);
    return false;
  }

  // ── Enfants JSX ──
  function isInlineValue(expr) {
    const src = text(expr);
    if (src.includes("\n") || src.length > 70) return false;
    if (ts.isIdentifier(expr) && /^(children|icon|Icon)$/.test(expr.text)) return false;
    if (ts.isObjectLiteralExpression(expr) || ts.isArrayLiteralExpression(expr) || ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) return false;
    let ok = true;
    (function scan(n) {
      if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n)) ok = false;
      if (ok) ts.forEachChild(n, scan);
    })(expr);
    return ok;
  }

  function visitJsxChildren(parent) {
    const tag = ts.isJsxElement(parent) ? parent.openingElement.tagName.getText(sf) : "";
    const verbatim = /^(style|script|code|pre|kbd|samp)$/.test(tag);
    const stringOnly = /^(option|title|textarea)$/.test(tag); // enfants obligatoirement textuels : pas de fragment
    let run = [];
    const flush = () => {
      if (run.length) emitRun(run);
      run = [];
    };
    for (const child of parent.children) {
      if (verbatim) {
        if (!ts.isJsxText(child)) visitNode(child);
        continue;
      }
      if (ts.isJsxText(child)) run.push({ kind: "text", node: child });
      else if (ts.isJsxExpression(child) && child.expression && isStringish(child.expression)) run.push({ kind: "string", node: child });
      else if (!stringOnly && ts.isJsxExpression(child) && child.expression && !child.dotDotDotToken && isInlineValue(child.expression)) run.push({ kind: "expr", node: child });
      else {
        flush();
        visitNode(child);
      }
    }
    flush();
  }

  function emitRun(run) {
    // Les espaces purs en bordure ne font pas partie du message.
    const blank = (p) => p.kind === "text" && !/[^ \t\r\n]/.test(p.node.text);
    while (run.length && blank(run[0])) run.shift();
    while (run.length && blank(run[run.length - 1])) run.pop();
    if (!run.length) return;

    const texts = [];
    let failed = false;
    for (const p of run) {
      if (p.kind === "text") {
        p.value = jsxText(source.slice(p.node.pos, p.node.end));
        if (p.value === null) failed = true;
        else texts.push(p.value);
      } else if (p.kind === "string") {
        p.value = p.node.expression.text;
        texts.push(p.value);
      }
    }
    const hasExpr = run.some((p) => p.kind === "expr");
    const translatable = !failed && texts.some((t) => qualifies(t, "jsx"));

    if (!translatable) {
      for (const p of run) {
        if (p.kind === "expr") visitExpr(p.node.expression, "jsx");
        else if (p.kind === "text" && failed && p.value !== null && clearlyFrench(p.value)) stats.leftovers.push({ line: lineOf(p.node), why: "entité", text: p.value.trim().slice(0, 80) });
      }
      return;
    }

    // Un texte seul : on ne remplace que son cœur, les espaces autour restent dans le source.
    const first = run[0];
    const last = run[run.length - 1];
    const start = first.kind === "text" ? first.node.pos + source.slice(first.node.pos, first.node.end).match(WS)[0].length : first.node.getStart(sf);
    const end = last.kind === "text" ? last.node.end - source.slice(last.node.pos, last.node.end).match(WS_END)[0].length : last.node.getEnd();

    const name = namer();
    const values = [];
    const parts = run.map((p) => {
      if (p.kind !== "expr") return p.value;
      const expr = p.node.expression;
      const n = name(expr);
      if (!values.some(([existing]) => existing === n)) values.push([n, rendered(expr, () => visitExpr(expr, "jsx"))]);
      return { name: n };
    });
    // Espaces significatifs en bordure : laissés au source (voir `start`/`end`), retirés du message.
    let lead = "";
    let trail = "";
    if (typeof parts[0] === "string") {
      lead = parts[0].match(/^ */)[0];
      parts[0] = parts[0].slice(lead.length);
    }
    const lastIdx = parts.length - 1;
    if (typeof parts[lastIdx] === "string") {
      trail = parts[lastIdx].match(/ *$/)[0];
      parts[lastIdx] = parts[lastIdx].slice(0, parts[lastIdx].length - trail.length);
    }
    const core = buildMessage(parts.filter((p) => p !== ""));
    if (!core) {
      stats.leftovers.push({ line: lineOf(first.node), why: "format", text: texts.join(" ").trim().slice(0, 80) });
      return;
    }
    if (!canEdit()) {
      stats.leftovers.push({ line: lineOf(first.node), why: "module", text: core.slice(0, 80) });
      return;
    }
    const key = JSON.stringify(fullKey(core));
    let call;
    if (hasExpr) {
      used.txn = true;
      call = `${TXN}(${key}, { ${values.map(([n, src]) => (n === src ? n : `${n}: ${src}`)).join(", ")} })`;
    } else {
      used.tx = true;
      call = `${TX}(${key})`;
    }
    // Bordures du run qui ne sont pas du texte JSX (chaînes `{" "}`) : leurs espaces ne sont plus dans le source.
    const leadSrc = first.kind === "text" ? "" : lead;
    const trailSrc = last.kind === "text" ? "" : trail;
    push({ start, end, text: `${leadSrc ? `{${JSON.stringify(leadSrc)}}` : ""}{${call}}${trailSrc ? `{${JSON.stringify(trailSrc)}}` : ""}` });
  }

  // ── Attributs JSX ──
  function visitAttribute(attr, tag) {
    const name = attr.name.getText(sf);
    const init = attr.initializer;
    if (!init) return;
    const displayValue = (name === "value" || name === "defaultValue") && tag && !VALUE_IS_DATA.test(tag);
    const strength = ATTR_ALWAYS.has(name) ? "attr" : displayValue ? "french" : ATTR_NEVER.test(name) ? "none" : "french";
    if (ts.isStringLiteral(init)) {
      const raw = source.slice(init.getStart(sf) + 1, init.getEnd() - 1);
      const value = decodeEntities(raw);
      if (value !== null && inDoc()) return leftover(init, value, "document");
      if (value !== null && strength !== "none" && qualifies(value, strength)) {
        if (!canEdit()) return leftover(init, value, "module");
        const call = literalCall(value);
        if (call === null) return leftover(init, value, "format");
        push({ start: init.getStart(sf), end: init.getEnd(), text: `{${call}}` });
      } else if (value !== null && strength !== "none") leftover(init, value, "attribut");
      return;
    }
    if (ts.isJsxExpression(init) && init.expression) visitExpr(init.expression, strength);
  }

  // ── Propriétés d'objet ──
  function propertyStrength(prop) {
    if (!ts.isIdentifier(prop.name) && !ts.isStringLiteral(prop.name)) return "sentence";
    const name = prop.name.text;
    if (PROP_LABEL.has(name)) return "label";
    if (name === "name" || name === "nom") {
      const obj = prop.parent;
      if (obj.properties.some((p) => p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && NAV_SIBLINGS.has(p.name.text))) return "label";
    }
    return PROP_DATA.has(name) ? "sentence" : "french";
  }

  const promotedProps = new WeakMap(); // propriété → force imposée par ses voisines

  const propName = (prop) => (ts.isPropertyAssignment(prop) && (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) || ts.isNumericLiteral(prop.name)) ? prop.name.text : null);

  /** Dans un groupe de textes voisins, un seul texte français sans ambiguïté suffit à faire de tous des libellés. */
  function promote(props) {
    const texts = props.map((p) => p.initializer.text.trim());
    const calendar = texts.filter((t) => CALENDAR.test(t)).length >= 3;
    const french = texts.some((t) => qualifies(t, "french"));
    if (!calendar && !french) return;
    for (const p of props) {
      const t = p.initializer.text.trim();
      if (calendar && CALENDAR.test(t)) promotedProps.set(p, "calendar");
      else if (french) promotedProps.set(p, "labelUp");
    }
  }

  /** Objets voisins d'un tableau (`[{ name: "Présent" }, { name: "Absent" }]`) : promotion par nom de propriété. */
  function promoteSiblings(objects) {
    const byName = new Map();
    for (const obj of objects) {
      for (const p of obj.properties) {
        const name = propName(p);
        if (name === null || PROP_DATA.has(name) || !isStringish(p.initializer)) continue;
        if (!byName.has(name)) byName.set(name, []);
        byName.get(name).push(p);
      }
    }
    for (const props of byName.values()) if (props.length >= 2) promote(props);
  }

  /** Objet dont toutes les valeurs sont des chaînes (`{ 1: "Lundi", 2: "Mardi" }`) : une table de libellés. */
  function promoteObject(obj) {
    const props = obj.properties.filter((p) => propName(p) !== null);
    if (props.length < 2 || props.length !== obj.properties.length || !props.every((p) => isStringish(p.initializer))) return;
    promote(props.filter((p) => !PROP_DATA.has(propName(p))));
  }

  function visitProperty(prop, forced) {
    if (isDocName(propName(prop)) && !isStringish(prop.initializer) && !ts.isTemplateExpression(prop.initializer)) {
      doc++;
      visitExpr(prop.initializer, "french");
      doc--;
      return;
    }
    const own = forced || propertyStrength(prop);
    const strength = own === "label" ? own : promotedProps.get(prop) || own;
    if (fnDepth > 0) return void visitExpr(prop.initializer, strength);
    // Niveau module : la valeur n'est traduisible que si elle est évaluée au rendu → accesseur. Seule la propriété la plus
    // proche du texte est enveloppée (les objets englobants gardent leur identité).
    const saved = edits;
    const savedLazy = lazy;
    edits = [];
    lazy = true;
    visitExpr(prop.initializer, strength);
    lazy = savedLazy;
    const inner = edits;
    edits = saved;
    if (!inner.some((e) => e.eager)) {
      edits.push(...inner);
      return;
    }
    const body = applyEdits(source, inner, prop.initializer.getStart(sf), prop.initializer.getEnd());
    edits.push({ start: prop.getStart(sf), end: prop.getEnd(), text: `get ${prop.name.getText(sf)}() { return ${body}; }`, eager: false });
  }

  function functionName(fn) {
    if (fn.name && ts.isIdentifier(fn.name)) return fn.name.text;
    const p = fn.parent;
    if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text;
    if (p && ts.isPropertyAssignment(p) && ts.isIdentifier(p.name)) return p.name.text;
    if (p && ts.isJsxExpression(p) && p.parent && ts.isJsxAttribute(p.parent)) return p.parent.name.getText(sf);
    return "";
  }
  const fnNames = [];
  const returnStrength = () => {
    const name = fnNames.length ? fnNames[fnNames.length - 1] : "";
    if (PROP_DATA.has(name)) return "none"; // `path: (v) => …`, `queryFn: …`
    return LABELISH_NAME.test(name) ? "label" : "french";
  };

  function calleeName(expr) {
    if (ts.isIdentifier(expr)) return expr.text;
    if (ts.isPropertyAccessExpression(expr)) {
      const left = calleeName(expr.expression);
      return left ? `${left}.${expr.name.text}` : expr.name.text;
    }
    return "";
  }

  function visitJsxOpening(node) {
    for (const attr of node.attributes.properties) {
      if (ts.isJsxAttribute(attr)) {
        const docAttr = isDocName(attr.name.getText(sf)) && attr.initializer && ts.isJsxExpression(attr.initializer) && attr.initializer.expression && !isStringish(attr.initializer.expression);
        if (docAttr) doc++;
        visitAttribute(attr, node.tagName.getText(sf));
        if (docAttr) doc--;
      } else visitNode(attr);
    }
  }

  // ── Parcours général ──
  function visitNode(node) {
    if (!node) return;
    switch (node.kind) {
      case ts.SyntaxKind.ImportDeclaration:
      case ts.SyntaxKind.ExportDeclaration:
      case ts.SyntaxKind.InterfaceDeclaration:
      case ts.SyntaxKind.TypeAliasDeclaration:
      case ts.SyntaxKind.EnumDeclaration:
      case ts.SyntaxKind.ModuleDeclaration:
        return;
    }
    if (ts.isTypeNode(node)) return;
    // `// i18n-ignore` au-dessus d'une instruction ou d'une propriété : ses textes sont des données, à laisser en place.
    if (ts.isStatement(node) || ts.isPropertyAssignment(node)) {
      const comments = ts.getLeadingCommentRanges(source, node.getFullStart()) || [];
      if (comments.some((c) => source.slice(c.pos, c.end).includes("i18n-ignore"))) return;
    }

    if (ts.isJsxElement(node) || ts.isJsxFragment(node) || ts.isJsxSelfClosingElement(node)) {
      // Du JSX est toujours de l'interface, même au milieu d'une fonction d'export.
      const savedDoc = doc;
      doc = 0;
      if (ts.isJsxElement(node)) {
        visitNode(node.openingElement);
        visitJsxChildren(node);
      } else if (ts.isJsxFragment(node)) visitJsxChildren(node);
      else visitJsxOpening(node);
      doc = savedDoc;
      return;
    }
    if (ts.isJsxOpeningElement(node)) return visitJsxOpening(node);
    if (ts.isJsxExpression(node)) return void visitExpr(node.expression, "jsx");

    if (ts.isFunctionLike(node) && !ts.isTypeNode(node)) {
      fnDepth++;
      fnNames.push(functionName(node));
      const docFn = isDocName(fnNames[fnNames.length - 1]) || (node.type && DOC_TYPE.test(text(node.type)));
      if (docFn) doc++;
      const savedLazy = lazy;
      const savedQuiet = quiet;
      lazy = false;
      quiet = 0; // un corps de fonction repart de zéro, même passé en argument d'un appel « silencieux »
      for (const param of node.parameters || []) visitNode(param);
      if (node.body) {
        if (ts.isBlock(node.body)) visitNode(node.body);
        else visitExpr(node.body, returnStrength());
      }
      lazy = savedLazy;
      quiet = savedQuiet;
      if (docFn) doc--;
      fnNames.pop();
      fnDepth--;
      return;
    }
    if (ts.isClassLike(node)) {
      fnDepth++;
      ts.forEachChild(node, visitNode);
      fnDepth--;
      return;
    }
    if (ts.isReturnStatement(node)) return void visitExpr(node.expression, returnStrength());

    if (ts.isVariableDeclaration(node) && node.initializer) {
      const name = ts.isIdentifier(node.name) ? node.name.text : "";
      // Métadonnées Next : résolues hors du rendu, jamais traduites ici.
      if (fnDepth === 0 && /^(metadata|viewport)$/.test(name)) return;
      if ((isDocName(name) && !isStringish(node.initializer) && !ts.isTemplateExpression(node.initializer)) || (node.type && DOC_TYPE.test(text(node.type)))) {
        doc++;
        visitExpr(node.initializer, "french");
        doc--;
        return;
      }
      let init = node.initializer;
      while (ts.isAsExpression(init) || ts.isParenthesizedExpression(init) || (ts.isSatisfiesExpression && ts.isSatisfiesExpression(init))) init = init.expression;
      if (ts.isObjectLiteralExpression(init) && LABEL_MAP_NAME.test(name)) {
        // Table de libellés : toutes ses valeurs directes sont des libellés.
        for (const prop of init.properties) {
          if (ts.isPropertyAssignment(prop)) visitProperty(prop, isStringish(prop.initializer) || ts.isTemplateExpression(prop.initializer) ? "label" : undefined);
          else visitNode(prop);
        }
        return;
      }
      return void visitExpr(node.initializer, LABELISH_NAME.test(name) ? "label" : "french");
    }
    if (ts.isBindingElement(node) || ts.isParameter(node)) {
      if (node.initializer) {
        const name = ts.isIdentifier(node.name) ? node.name.text : "";
        const prop = node.propertyName && ts.isIdentifier(node.propertyName) ? node.propertyName.text : "";
        visitExpr(node.initializer, LABELISH_NAME.test(name) || LABELISH_NAME.test(prop) || ATTR_ALWAYS.has(name) || ATTR_ALWAYS.has(prop) ? "label" : "french");
      }
      if (!ts.isIdentifier(node.name)) visitNode(node.name);
      return;
    }
    if (ts.isPropertyAssignment(node)) return visitProperty(node);
    if (ts.isObjectLiteralExpression(node) && !quiet) {
      const block = node.properties.some((p) => propName(p) === "kind" && isStringish(p.initializer) && DOC_KIND.has(p.initializer.text));
      if (block) doc++;
      else promoteObject(node);
      ts.forEachChild(node, visitNode);
      if (block) doc--;
      return;
    }

    if (ts.isTaggedTemplateExpression(node)) return void visitNode(node.tag);
    if (ts.isComputedPropertyName(node)) return;

    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const callee = calleeName(node.expression);
      const method = callee.split(".").pop();
      // Journaux, comparaisons de chaînes, clés de stockage, formats de date : jamais des libellés, sans intérêt pour le rapport.
      const silent =
        node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        /^(console|logger|log|Sentry|safeLog|debugLog|require|useTranslations|getTranslations|t|tx|txn|i18nTx|i18nTxn|clsx|cn|classNames|cva|twMerge|fetch|encodeURIComponent|decodeURIComponent|parseInt|parseFloat|Number|RegExp|URL|URLSearchParams|Date|Intl)\b/.test(callee) ||
        /^(includes|startsWith|endsWith|indexOf|lastIndexOf|match|matchAll|test|replace|replaceAll|split|getItem|setItem|removeItem|get|has|delete|append|set|addEventListener|removeEventListener|querySelector|querySelectorAll|getElementById|format|formatDate|formatDistance|parse|parseISO|localeCompare|padStart|padEnd|createElement|getAttribute|setAttribute|invalidateQueries|setQueryData|getQueryData|searchParams|literal|enum|nativeEnum|discriminatedUnion)$/.test(method);
      // Le receveur d'une méthode de comparaison (`["a", "b"].includes(x)`) est une liste de valeurs.
      const quietReceiver = silent && ts.isPropertyAccessExpression(node.expression);
      if (quietReceiver) quiet++;
      visitNode(node.expression);
      if (quietReceiver) quiet--;

      let root = node.expression;
      while (ts.isPropertyAccessExpression(root) || ts.isCallExpression(root) || ts.isNonNullExpression(root)) root = root.expression;
      const zodChain = ts.isCallExpression(node) && ts.isIdentifier(root) && root.text === "z" && ts.isPropertyAccessExpression(node.expression);

      let strength = "generic";
      if (silent) strength = "none";
      else if (zodChain) strength = "french";
      else if (ts.isCallExpression(node) && (TOAST_CALLEE.test(callee) || SETTER_CALLEE.test(method))) strength = "label";
      else if (ts.isNewExpression(node)) strength = /Error$/.test(callee) ? "french" : "none";
      else if (/^use(State|Ref|Reducer|LocalStorage|SessionStorage|SearchParams|QueryState)$/.test(method)) strength = "none"; // état : valeur comparée ailleurs
      const docCall = DOC_CALLEE.test(callee);
      const userFeedback = strength === "label" || (ts.isNewExpression(node) && strength === "french");
      if (silent) quiet++;
      if (zodChain) zod++;
      if (docCall) doc++;
      if (userFeedback) feedback++;
      for (const arg of node.arguments || []) visitExpr(arg, strength);
      if (userFeedback) feedback--;
      if (docCall) doc--;
      if (zodChain) zod--;
      if (silent) quiet--;
      return;
    }
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      if (op === ts.SyntaxKind.EqualsToken && fnDepth > 0) {
        visitNode(node.left);
        const left = ts.isIdentifier(node.left) ? node.left.text : ts.isPropertyAccessExpression(node.left) ? node.left.name.text : "";
        return void visitExpr(node.right, LABELISH_NAME.test(left) ? "label" : "french");
      }
      // Comparaisons et autres opérateurs : les littéraux sont des valeurs, jamais des libellés.
      quiet++;
      visitExpr(node.left, "none");
      visitExpr(node.right, "none");
      quiet--;
      return;
    }
    if (ts.isCaseClause(node)) {
      for (const st of node.statements) visitNode(st);
      return;
    }
    if (ts.isPropertyAccessExpression(node)) return visitNode(node.expression);
    if (ts.isElementAccessExpression(node)) {
      visitNode(node.expression);
      return;
    }
    if (isStringish(node) || ts.isTemplateExpression(node)) return void visitExpr(node, quiet ? "none" : "generic");
    if (ts.isArrayLiteralExpression(node)) return void visitExpr(node, quiet ? "none" : "generic");
    ts.forEachChild(node, visitNode);
  }

  visitNode(sf);

  if (!edits.length) return { stats, changed: false };

  // Import de tx/txn, après les directives ("use client") et avant le premier import.
  if (!alreadyImports) {
    const names = [];
    if (used.tx) names.push(TX === "tx" ? "tx" : `tx as ${TX}`);
    if (used.txn) names.push(TXN === "txn" ? "txn" : `txn as ${TXN}`);
    let anchor = null;
    for (const st of sf.statements) {
      if (ts.isExpressionStatement(st) && ts.isStringLiteral(st.expression)) continue; // directive
      anchor = st;
      break;
    }
    let pos = source.length;
    if (anchor && ts.isImportDeclaration(anchor)) pos = anchor.getStart(sf);
    else if (anchor) {
      // Pas d'import : juste après les directives, avant le commentaire qui précède la première instruction.
      pos = anchor.getFullStart();
      if (source.startsWith("\r\n", pos)) pos += 2;
      else if (source[pos] === "\n") pos += 1;
    }
    edits.push({ start: pos, end: pos, text: `import { ${names.join(", ")} } from "@/platform/i18n/tx";\n` });
  } else {
    // Import déjà présent : on le complète si besoin.
    const m = source.match(/import\s*\{([^}]*)\}\s*from\s+["']@\/platform\/i18n\/tx["'];?/);
    if (m) {
      const have = new Set(m[1].split(",").map((s) => s.trim()).filter(Boolean));
      if (used.tx) have.add("tx");
      if (used.txn) have.add("txn");
      edits.push({ start: m.index, end: m.index + m[0].length, text: `import { ${[...have].sort().join(", ")} } from "@/platform/i18n/tx";` });
    }
  }

  const output = applyEdits(source, edits, 0, source.length);
  // Garde-fou : le résultat doit rester du TypeScript syntaxiquement valide.
  const check = ts.createSourceFile(file, output, ts.ScriptTarget.Latest, false, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  if (check.parseDiagnostics && check.parseDiagnostics.length) {
    stats.error = ts.flattenDiagnosticMessageText(check.parseDiagnostics[0].messageText, "\n");
    return { stats, changed: false };
  }
  if (WRITE && !collecting) fs.writeFileSync(file, output);
  return { stats, changed: true };
}

function applyEdits(source, edits, from, to) {
  const sorted = [...edits].sort((a, b) => a.start - b.start || a.end - b.end);
  let out = "";
  let pos = from;
  for (const e of sorted) {
    if (e.start < pos) throw new Error(`modifications qui se chevauchent à ${e.start}`);
    out += source.slice(pos, e.start) + e.text;
    pos = e.end;
  }
  return out + source.slice(pos, to);
}

// ───────────────────────────── Programme principal ─────────────────────────────

function listFiles(target) {
  const abs = path.resolve(ROOT, target);
  if (!fs.existsSync(abs)) return [];
  if (fs.statSync(abs).isFile()) return [abs];
  const out = [];
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    out.push(...listFiles(path.join(target, entry.name)));
  }
  return out;
}

const EXCLUDE = [
  /\.test\.[tj]sx?$/, /\.d\.ts$/, /[/\\]__tests__[/\\]/, /[/\\]_test[/\\]/, /[/\\]test[/\\]/, /[/\\]src[/\\]app[/\\]api[/\\]/,
  /[/\\]src[/\\]platform[/\\]i18n[/\\]/, /[/\\]src[/\\]data[/\\]/, /\.server\.ts$/,
  // Code mort (aucun import, hors du routeur) : homonyme de `src/app/teacher`.
  /[/\\]src[/\\]teacher[/\\]/, /[/\\]src[/\\]__tests__[/\\]/,
  // Documents générés (PDF, Excel, Word) : pièces officielles, rédigées en français quelle que soit la langue de l'interface.
  /-(report|export|pdf|docx)(-[\w-]+)?\.ts$/, /[/\\]lib[/\\]utils[/\\]export\.ts$/, /[/\\]lib[/\\].*(pdf|docx|excel)[^/\\]*\.ts$/i,
  /[/\\]lib[/\\](bulletin-format|diplome-format|emploi-temps-model)\.ts$/, /[/\\]platform[/\\]ui[/\\]pdf\.ts$/,
  // Code exécuté côté serveur uniquement (authentification, résolution du tenant) : hors de toute langue d'interface.
  /[/\\]lib[/\\]auth-options\.ts$/, /[/\\]platform[/\\]auth[/\\]iam-(next-auth|server)\.ts$/, /[/\\]platform[/\\]tenant[/\\]resolve-tenant\.ts$/,
  /[/\\]instrumentation(-node)?\.ts$/, /[/\\]middleware\.ts$/,
];

const files = targets
  .flatMap(listFiles)
  .filter((f) => /\.(tsx|ts)$/.test(f) && !EXCLUDE.some((re) => re.test(f)))
  .sort();

const before = JSON.stringify(catalog);

// Première passe, à blanc : repère les textes communs à plusieurs fichiers (ou déjà rangés sous `common`).
for (const value of Object.values(catalog.common || {})) if (typeof value === "string") COMMON.add(value);
collecting = new Map();
for (const file of files) {
  try {
    processFile(file);
  } catch {
    // l'erreur sera rapportée à la seconde passe
  }
}
for (const [message, owners] of collecting) if (owners.size >= 2) COMMON.add(message);
collecting = null;
catalog = JSON.parse(before);
nsOwners.clear();

const report = [];
let changedFiles = 0;
let totalEdits = 0;
for (const file of files) {
  let result;
  try {
    result = processFile(file);
  } catch (error) {
    result = { stats: { file: path.relative(ROOT, file), edits: 0, leftovers: [], error: String(error.message || error) }, changed: false };
  }
  if (result.changed) {
    changedFiles++;
    totalEdits += result.stats.edits;
  }
  if (result.stats.edits || result.stats.leftovers.length || result.stats.error) report.push(result.stats);
}

function sortTree(node) {
  if (typeof node !== "object" || node === null) return node;
  const out = {};
  for (const key of Object.keys(node).sort()) {
    const value = sortTree(node[key]);
    if (typeof value === "object" && !Object.keys(value).length) continue;
    out[key] = value;
  }
  return out;
}

if (WRITE && JSON.stringify(catalog) !== before) {
  fs.mkdirSync(path.dirname(CATALOG), { recursive: true });
  fs.writeFileSync(CATALOG, JSON.stringify(sortTree(catalog), null, 2) + "\n");
}
if (REPORT) fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));

const leftovers = report.reduce((n, r) => n + r.leftovers.length, 0);
const errors = report.filter((r) => r.error);
console.log(`${files.length} fichiers lus, ${changedFiles} ${WRITE ? "modifiés" : "à modifier"}, ${totalEdits} textes extraits, ${leftovers} textes laissés en place, ${errors.length} erreurs.`);
for (const e of errors) console.log(`  ERREUR ${e.file} : ${e.error}`);
