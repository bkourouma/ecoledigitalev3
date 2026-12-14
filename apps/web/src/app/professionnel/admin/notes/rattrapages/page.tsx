"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, Button, Input } from "@ecoledigitale/ui";
import {
  Layers,
  CalendarRange,
  Loader2,
  RotateCcw,
  ArrowLeft,
  Search,
  CheckCircle2,
  AlertTriangle,
  Users,
} from "lucide-react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { ExportButtons } from "@/components/ExportButtons";
import { openRattrapagePdf } from "@/lib/utils/rattrapage-report";
import {
  useRattrapageNoms,
  useRattrapageSemestres,
  useSemestreRattrapages,
  useUpsertManualNote,
} from "@/lib/hooks/use-professional-bulletins";

/**
 * Rattrapages (Session 2) — Module Professionnel (admin / enseignant).
 *
 * Liste, pour un semestre, TOUS les étudiants ayant au moins une ECUE non
 * validée en Session 1 : ce sont exactement les lignes qui apparaissent en
 * rouge / ambre dans l'historique des notes. La note d'examen saisie ici est
 * enregistrée en Session 2 et remplace celle de Session 1 dans le calcul ; le
 * résultat de l'ECUE est recalculé immédiatement côté API.
 *
 * Conséquence directe : dès qu'une ECUE repasse à ≥ 10, elle disparaît de la
 * liste (et l'étudiant avec, s'il ne lui reste rien à rattraper), tandis que la
 * nouvelle note s'affiche dans
 * `/professionnel/admin/notes/historique` avec le badge « S2 ».
 *
 * La saisie de la Session 1 reste sur `/professionnel/admin/notes`, qui ne
 * traite plus du tout le rattrapage.
 *
 * Les deux sélecteurs ne proposent QUE ce qui a effectivement un rattrapage en
 * attente (API `/rattrapages/noms` et `/rattrapages/semestres`) : pas de
 * filtre d'année, et aucun choix qui mènerait à un écran vide.
 */

function fmt(x: number | null | undefined): string {
  return x == null ? "—" : Number(x).toFixed(2).replace(".", ",");
}

interface RattrapageRow {
  result_id: string;
  student_id: string;
  ecue_id: string;
  ue_session_id: string;
  session_statut: string | null;
  ue_code: string | null;
  ue_libelle: string | null;
  ecue_code: string | null;
  ecue_libelle: string | null;
  credits: number | null;
  moyenne: number | null;
  moyenne_devoirs: number | null;
  note_examen: number | null;
  eliminee: boolean | null;
  first_name: string;
  last_name: string;
  matricule: string | null;
  note_examen_s1: number | null;
  note_s2_id: string | null;
  note_examen_s2: number | null;
}

/**
 * Nom de classe porté par une ligne : le libellé de sa session, amputé du
 * suffixe « — CODE UE ».
 */
function nomDeClasseOf(r: any): string {
  const lib = String(r.session_libelle ?? "").trim();
  const code = String(r.ue_code ?? "").trim();
  if (code && lib.endsWith(code)) {
    return lib.slice(0, lib.length - code.length).replace(/[\s—–-]+$/u, "").trim() || lib;
  }
  return lib;
}

export default function RattrapagesPage() {
  // L'année scolaire commande la sélection : elle restreint les noms.
  const [annee, setAnnee] = useState("");
  // Sélection au grain du nom de classe : « classeId|nom ».
  const [nomKey, setNomKey] = useState("");
  const [semestreId, setSemestreId] = useState("");
  // Libellés du choix courant : une filière (ou un semestre) sort de la liste
  // dès son dernier rattrapage validé, or l'utilisateur est encore dessus.
  const [filiereLabel, setFiliereLabel] = useState("");
  const [semestreLabel, setSemestreLabel] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const filiereId = nomKey ? nomKey.split("|")[0] : "";

  const nomsQuery = useRattrapageNoms();
  const semestresQuery = useRattrapageSemestres(filiereId || null);
  const rattrapagesQuery = useSemestreRattrapages(semestreId || null);

  const noms: any[] = (nomsQuery.data as any[]) ?? [];
  const semestres: any[] = filiereId ? ((semestresQuery.data as any[]) ?? []) : [];

  /**
   * Options du sélecteur, en y réinjectant le choix courant s'il vient d'en
   * sortir : sans cela, valider le dernier rattrapage viderait le sélecteur
   * sous les doigts de l'utilisateur au moment précis où il finit sa saisie.
   */
  const filiereOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of noms) {
      if (annee && n.annee_scolaire !== annee) continue;
      map.set(`${n.classe_id}|${n.nom}`, n.nom);
    }
    const opts = Array.from(map.entries()).map(([value, label]) => ({ value, label }));
    if (nomKey && !opts.some((o) => o.value === nomKey) && filiereLabel) {
      opts.push({ value: nomKey, label: filiereLabel });
    }
    return opts;
  }, [noms, annee, nomKey, filiereLabel]);

  // Années scolaires ayant encore un rattrapage. L'API restreint déjà ces
  // lignes aux ECUE de l'enseignant connecté : il ne voit que les siennes.
  const anneeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const n of noms) if (n.annee_scolaire) set.add(n.annee_scolaire);
    return Array.from(set)
      .sort((a, b) => b.localeCompare(a))
      .map((value) => ({ value, label: value }));
  }, [noms]);

  // Première année proposée par défaut.
  useEffect(() => {
    if (!annee && anneeOptions.length > 0) setAnnee(anneeOptions[0].value);
  }, [anneeOptions, annee]);

  const semestreOptions = useMemo(() => {
    const opts = semestres.map((s) => ({
      value: s.id as string,
      label: `${s.libelle}${s.nb_rattrapages ? ` · ${s.nb_rattrapages}` : ""}`,
    }));
    if (semestreId && !opts.some((o) => o.value === semestreId) && semestreLabel) {
      opts.push({ value: semestreId, label: semestreLabel });
    }
    return opts;
  }, [semestres, semestreId, semestreLabel]);

  // Un semestre peut porter deux noms de classe : on ne mélange pas leurs
  // rattrapages.
  const nomClasse = nomKey ? nomKey.split("|").slice(1).join("|") : "";
  const rows: RattrapageRow[] = useMemo(() => {
    const list = (rattrapagesQuery.data as RattrapageRow[]) ?? [];
    return nomClasse ? list.filter((r) => nomDeClasseOf(r) === nomClasse) : list;
  }, [rattrapagesQuery.data, nomClasse]);
  // Plus aucune filière concernée = plus rien à afficher, sélecteurs compris.
  // Conditionné à `isSuccess` : une requête en échec, en attente ou en pause
  // n'est pas une preuve qu'il n'y a rien à rattraper.
  const aucunRattrapage = nomsQuery.isSuccess && filiereOptions.length === 0;

  // Regroupement par étudiant : une carte par étudiant, ses ECUE à repasser.
  const groupes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const m = new Map<string, { student: RattrapageRow; rows: RattrapageRow[] }>();
    for (const r of rows) {
      if (q) {
        const hay = `${r.first_name} ${r.last_name} ${r.matricule ?? ""}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      const g = m.get(r.student_id);
      if (g) g.rows.push(r);
      else m.set(r.student_id, { student: r, rows: [r] });
    }
    return Array.from(m.values());
  }, [rows, search]);

  const nbEcues = groupes.reduce((n, g) => n + g.rows.length, 0);

  /**
   * Périmètre exporté : exactement ce que la liste affiche, recherche comprise.
   * Les libellés viennent des sélecteurs, qui gardent le choix courant même
   * lorsqu’il vient de sortir de la liste des filières / semestres concernés.
   */
  const exportContexte = useMemo(
    () => ({
      filiere: filiereLabel || filiereOptions.find((o) => o.value === filiereId)?.label || "—",
      semestre: semestreLabel || semestreOptions.find((o) => o.value === semestreId)?.label || "—",
      recherche: search.trim() || undefined,
    }),
    [filiereLabel, filiereOptions, filiereId, semestreLabel, semestreOptions, semestreId, search]
  );

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto p-6">
      {/* En-tête */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <div>
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-amber-600 to-orange-600 bg-clip-text text-transparent flex items-center gap-2 text-2xl leading-tight md:text-3xl">
            <RotateCcw className="h-7 w-7 text-amber-500" />
            {tx("screens.professionnel.admin.notes.rattrapages.page.rattrapagesSession2")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {tx("screens.professionnel.admin.notes.rattrapages.page.tousLesEtudiantsAyantAuMoins")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportButtons
            formats={["pdf"]}
            disabled={rattrapagesQuery.isLoading || groupes.length === 0}
            onExportPdf={(win) => openRattrapagePdf(groupes, exportContexte, win)}
            onError={setError}
          />
          <Link href="/professionnel/admin/notes">
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              {tx("screens.common.saisieDesNotes")}
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Sélecteurs — année, nom de classe puis semestre, restreints à ce qui a un rattrapage */}
      {!aucunRattrapage && (
      <Card className="shadow-sm">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <SearchableSelect
              className="md:col-span-2"
              value={annee}
              onChange={(v) => {
                setAnnee(v);
                setNomKey("");
                setFiliereLabel("");
                setSemestreId("");
                setSemestreLabel("");
              }}
              icon={<CalendarRange className="h-4 w-4 text-gray-400" />}
              placeholder={nomsQuery.isLoading ? tx("screens.common.chargement") : tx("screens.common.anneeScolaire")}
              searchPlaceholder={tx("screens.common.rechercherUneAnnee")}
              options={anneeOptions}
            />
            <SearchableSelect
              value={nomKey}
              onChange={(v) => {
                setNomKey(v);
                setFiliereLabel(filiereOptions.find((o) => o.value === v)?.label ?? "");
                setSemestreId("");
                setSemestreLabel("");
              }}
              icon={<Layers className="h-4 w-4 text-gray-400" />}
              disabled={!annee}
              placeholder={tx("screens.common.nomDeClasse")}
              searchPlaceholder={tx("screens.common.rechercherUnNomDeClasse")}
              options={filiereOptions}
            />
            <SearchableSelect
              value={semestreId}
              onChange={(v) => {
                setSemestreId(v);
                setSemestreLabel(semestreOptions.find((o) => o.value === v)?.label ?? "");
              }}
              icon={<CalendarRange className="h-4 w-4 text-gray-400" />}
              placeholder={
                !nomKey
                  ? tx("screens.common.choisirUnNomDeClasse")
                  : semestresQuery.isError
                  ? tx("screens.common.erreurDeChargement")
                  : semestresQuery.isSuccess && semestreOptions.length === 0
                  ? tx("screens.professionnel.admin.notes.rattrapages.page.aucunSemestreConcerne")
                  : semestresQuery.isSuccess
                  ? tx("screens.common.semestre")
                  : tx("screens.common.chargement")
              }
              searchPlaceholder={tx("screens.common.rechercherUnSemestre")}
              options={semestreOptions}
            />
          </div>
          {semestreId && rows.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-800">
                <Users className="h-4 w-4" />
                {txn("screens.professionnel.admin.notes.rattrapages.page.etudiantEnRattrapage", { groupesLength: groupes.length, value: groupes.length > 1 ? "s" : "" })}
              </span>
              <span className="text-sm text-muted-foreground">
                {txn("screens.professionnel.admin.notes.rattrapages.page.ecueARepasser", { nbEcues })}
              </span>
              <div className="relative ml-auto w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tx("screens.common.rechercherUnEtudiant3")}
                  className="pl-9"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      )}

      {/* Liste des rattrapages */}
      {nomsQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center text-center py-16 gap-3">
            <div className="rounded-full bg-red-50 p-4">
              <AlertTriangle className="h-8 w-8 text-red-500" />
            </div>
            <p className="text-red-700 max-w-md">
              {txn("screens.professionnel.admin.notes.rattrapages.page.impossibleDeChargerLesClassesConcernees", { value: (nomsQuery.error as any)?.message ?? tx("screens.common.erreurInconnue2") })}
            </p>
            <Button variant="outline" onClick={() => nomsQuery.refetch()}>
              {tx("screens.common.reessayer")}
            </Button>
          </CardContent>
        </Card>
      ) : aucunRattrapage ? (
        // Plus rien à rattraper nulle part : ni sélecteur, ni liste.
        <Card>
          <CardContent className="flex flex-col items-center justify-center text-center py-16 gap-3">
            <div className="rounded-full bg-green-50 p-4">
              <CheckCircle2 className="h-8 w-8 text-green-500" />
            </div>
            <p className="text-muted-foreground max-w-md">
              {tx("screens.professionnel.admin.notes.rattrapages.page.aucunRattrapageEnAttenteToutesLes")}
            </p>
          </CardContent>
        </Card>
      ) : !semestreId ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center text-center py-16 gap-3">
            <div className="rounded-full bg-amber-50 p-4">
              <RotateCcw className="h-8 w-8 text-amber-500" />
            </div>
            <p className="text-muted-foreground max-w-md">
              {tx("screens.professionnel.admin.notes.rattrapages.page.choisissezUneClassePuisUnSemestre")}
            </p>
          </CardContent>
        </Card>
      ) : rattrapagesQuery.isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-10 w-10 animate-spin text-amber-500" />
        </div>
      ) : rattrapagesQuery.isError ? (
        // Sans ce cas, une requête en échec afficherait « aucun rattrapage »,
        // c'est-à-dire l'exact contraire d'une liste simplement non chargée.
        <Card>
          <CardContent className="flex flex-col items-center justify-center text-center py-16 gap-3">
            <div className="rounded-full bg-red-50 p-4">
              <AlertTriangle className="h-8 w-8 text-red-500" />
            </div>
            <p className="text-red-700 max-w-md">
              {txn("screens.professionnel.admin.notes.rattrapages.page.impossibleDeChargerLesRattrapages", { value: (rattrapagesQuery.error as any)?.message ?? tx("screens.common.erreurInconnue2") })}
            </p>
            <Button variant="outline" onClick={() => rattrapagesQuery.refetch()}>
              {tx("screens.common.reessayer")}
            </Button>
          </CardContent>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center text-center py-16 gap-3">
            <div className="rounded-full bg-green-50 p-4">
              <CheckCircle2 className="h-8 w-8 text-green-500" />
            </div>
            <p className="text-muted-foreground max-w-md">
              {tx("screens.professionnel.admin.notes.rattrapages.page.aucunRattrapageSurCeSemestreToutes")}
            </p>
          </CardContent>
        </Card>
      ) : groupes.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            {txn("screens.professionnel.admin.notes.rattrapages.page.aucunEtudiantNeCorrespondA", { search })}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {groupes.map((g) => (
            <Card key={g.student.student_id} className="shadow-sm">
              <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/40 px-4 py-3">
                <span className="font-semibold">
                  {g.student.first_name} {g.student.last_name}
                </span>
                {g.student.matricule && (
                  <span className="font-mono text-xs text-muted-foreground">
                    {g.student.matricule}
                  </span>
                )}
                <span className="ml-auto rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                  {txn("screens.professionnel.admin.notes.rattrapages.page.ecueARattraper", { rowsLength: g.rows.length })}
                </span>
              </div>
              <CardContent className="p-0 overflow-x-auto">
                <table className="min-w-full text-[15px] border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-xs text-muted-foreground">
                      <th className="px-4 py-2.5 text-left font-medium whitespace-nowrap">UE</th>
                      <th className="px-4 py-2.5 text-left font-medium whitespace-nowrap">ECUE</th>
                      <th className="px-4 py-2.5 text-center font-medium whitespace-nowrap">
                        {tx("screens.common.devoirs20")}
                      </th>
                      <th className="px-4 py-2.5 text-center font-medium whitespace-nowrap">
                        {tx("screens.common.examenS120")}
                      </th>
                      <th className="px-4 py-2.5 text-center font-medium whitespace-nowrap">
                        {tx("screens.common.noteActuelle")}
                      </th>
                      <th className="px-4 py-2.5 text-center font-medium whitespace-nowrap">
                        {tx("screens.common.examenS220")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((r) => (
                      <RattrapageLine key={r.result_id} row={r} onError={setError} />
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {semestreId && rows.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {tx("screens.professionnel.admin.notes.rattrapages.page.laNoteSaisieEstEnregistreeComme")}{" "}
          <span className="font-medium">{tx("screens.common.session2")}</span> {tx("screens.professionnel.admin.notes.rattrapages.page.elleRemplaceCelleDeSession1")}{" "}
          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
            S2
          </span>{" "}{tx("screens.professionnel.admin.notes.rattrapages.page.dansL")}
          <Link
            href="/professionnel/admin/notes/historique"
            className="font-medium underline underline-offset-2"
          >
            {tx("screens.professionnel.admin.notes.rattrapages.page.historiqueDesNotes")}
          </Link>
          {tx("screens.professionnel.admin.notes.rattrapages.page.uneNote520ResteEliminatoire")}
        </p>
      )}
    </div>
  );
}

/**
 * Une ECUE à rattraper : rappel des notes de Session 1 + saisie de l'examen de
 * Session 2. L'API recalcule le résultat dans la foulée, donc la ligne
 * disparaît d'elle-même si la nouvelle note valide l'ECUE.
 */
function RattrapageLine({
  row,
  onError,
}: {
  row: RattrapageRow;
  onError: (m: string | null) => void;
}) {
  const [value, setValue] = useState(row.note_examen_s2 != null ? String(row.note_examen_s2) : "");
  const [saved, setSaved] = useState(false);
  const upsert = useUpsertManualNote();

  useEffect(() => {
    setValue(row.note_examen_s2 != null ? String(row.note_examen_s2) : "");
  }, [row.note_examen_s2]);

  async function save() {
    const raw = value.trim();
    if (raw === "") return;
    const v = parseFloat(raw.replace(",", "."));
    if (isNaN(v)) return;
    if (v < 0 || v > 20) {
      onError(tx("screens.professionnel.admin.notes.rattrapages.page.laNoteDeRattrapageDoitEtre"));
      return;
    }
    if (row.note_examen_s2 != null && Number(row.note_examen_s2) === v) return;
    onError(null);
    try {
      await upsert.mutateAsync({
        ecueId: row.ecue_id,
        student_id: row.student_id,
        ue_session_id: row.ue_session_id,
        nature: "examen",
        note: v,
        note_max: 20,
        session: 2,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e: any) {
      onError(e?.message ?? tx("screens.professionnel.admin.notes.rattrapages.page.erreurLorsDeLEnregistrementDe"));
    }
  }

  return (
    <tr className="border-b border-border/60 align-middle hover:bg-muted/20">
      <td className="px-4 py-3 whitespace-nowrap">
        <span className="font-mono text-xs opacity-70">{row.ue_code}</span> {row.ue_libelle}
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <span className="font-mono text-xs opacity-70">{row.ecue_code}</span> {row.ecue_libelle}
        {row.credits != null && (
          <span className="text-xs text-muted-foreground"> {txn("screens.common.cr", { credits: row.credits })}</span>
        )}
      </td>
      <td className="px-4 py-3 text-center font-mono whitespace-nowrap">
        {fmt(row.moyenne_devoirs)}
      </td>
      <td className="px-4 py-3 text-center font-mono whitespace-nowrap">
        {fmt(row.note_examen_s1 ?? (row.note_examen_s2 == null ? row.note_examen : null))}
      </td>
      <td className="px-4 py-3 text-center whitespace-nowrap">
        <span
          className={`inline-block rounded px-2.5 py-1 text-sm font-mono font-semibold ${
            row.eliminee ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
          }`}
          title={row.eliminee ? tx("screens.professionnel.admin.notes.rattrapages.page.eliminatoire520") : tx("screens.professionnel.admin.notes.rattrapages.page.insuffisant1020")}
        >
          {fmt(row.moyenne)}
        </span>
      </td>
      <td className="px-4 py-3 text-center whitespace-nowrap">
        <div className="flex items-center justify-center gap-2">
          <Input
            type="number"
            min={0}
            max={20}
            step="0.25"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            onBlur={save}
            placeholder="—"
            className="h-9 w-24"
            disabled={upsert.isPending}
          />
          {upsert.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin text-amber-500" />
          ) : saved ? (
            // La ligne n'est encore là que si l'ECUE reste non validée : la
            // « Note actuelle » ci-contre montre le nouveau calcul.
            <span
              className="inline-flex items-center gap-1 text-xs font-medium text-green-600"
              title={tx("screens.professionnel.admin.notes.rattrapages.page.noteDeRattrapageEnregistreeEtEcue")}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {tx("screens.common.enregistre")}
            </span>
          ) : row.note_examen_s2 != null ? (
            <span
              className="rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-700"
              title={tx("screens.professionnel.admin.notes.rattrapages.page.noteDeRattrapageEnregistreeElleRemplace")}
            >
              S2
            </span>
          ) : null}
        </div>
      </td>
    </tr>
  );
}
