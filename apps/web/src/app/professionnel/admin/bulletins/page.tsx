"use client";

import { tx } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, Button } from "@ecoledigitale/ui";
import {
  GraduationCap,
  Layers,
  CalendarRange,
  Loader2,
  RefreshCw,
  Eye,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Award,
  Lock,
} from "lucide-react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { useProfessionalSemestres } from "@/lib/hooks/use-professional-semestres";
import {
  useBulletinsNoms,
  useBulletinRoster,
  useRecomputeBulletins,
  useGenerateBulletins,
  useCloturerBulletins,
  fetchFullBulletins,
  fetchBulletin,
  fetchBulletinBts,
} from "@/lib/hooks/use-professional-bulletins";
import { openAllBulletinsPdf, openBulletinPdf } from "@/lib/bulletin-pdf";
import { openBulletinBtsPdf } from "@/lib/bulletin-pdf-bts";
import { isLicenceUnOuDeux } from "@/lib/bulletin-format";

const DECISION: Record<string, { label: string; cls: string; Icon: any }> = {
  admis: { get label() { return tx("screens.common.admis"); }, cls: "bg-green-100 text-green-700", Icon: CheckCircle2 },
  rattrapage: { get label() { return tx("screens.common.rattrapage"); }, cls: "bg-amber-100 text-amber-700", Icon: AlertTriangle },
  ajourne: { get label() { return tx("screens.common.ajourne"); }, cls: "bg-red-100 text-red-700", Icon: XCircle },
};

function fmt(x: number | null | undefined): string {
  return x == null ? "—" : x.toFixed(2).replace(".", ",");
}

export default function BulletinsPage() {
  // Sélection au grain du nom de classe : « classeId|nom ».
  const [nomKey, setNomKey] = useState("");
  const [semestreId, setSemestreId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [genInfo, setGenInfo] = useState<string | null>(null);
  const [openingAll, setOpeningAll] = useState(false);
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);
  const [busyBtsStudentId, setBusyBtsStudentId] = useState<string | null>(null);
  const nomsQuery = useBulletinsNoms();
  const filiereId = nomKey ? nomKey.split("|")[0] : "";
  const nomClasse = nomKey ? nomKey.split("|").slice(1).join("|") : "";
  const semestresQuery = useProfessionalSemestres(filiereId ? { filiere_id: filiereId } : {});
  const rosterQuery = useBulletinRoster(semestreId || null);
  const recomputeMut = useRecomputeBulletins();
  const generateMut = useGenerateBulletins();
  const cloturerMut = useCloturerBulletins();
  // Confirmation de clôture affichée dans la page (et non par window.confirm).
  const [confirmerCloture, setConfirmerCloture] = useState(false);

  // Noms restreints à ceux où il reste un semestre non clôturé : une fois la
  // dernière clôture faite, le nom sort du sélecteur.
  const noms: any[] = (nomsQuery.data as any[]) ?? [];
  const nomOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of noms) map.set(`${n.classe_id}|${n.nom}`, n.nom);
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [noms]);
  const semestres: any[] = useMemo(() => {
    const list = (semestresQuery.data as any)?.data ?? (semestresQuery.data as any[]) ?? [];
    // Semestres ayant au moins une session créée ET dont les bulletins ne sont
    // pas clôturés : les clôturés sont passés à l'historique, en lecture seule.
    return filiereId
      ? list.filter((s: any) => (s.nb_sessions ?? 0) > 0 && !s.bulletins_clotures_at)
      : [];
  }, [semestresQuery.data, filiereId]);

  // Après une clôture, le nom choisi peut ne plus être ouvert : on vide la
  // sélection plutôt que de laisser un libellé fantôme dans le champ.
  useEffect(() => {
    if (nomsQuery.isLoading || !nomKey) return;
    if (!nomOptions.some((o) => o.value === nomKey)) {
      setNomKey("");
      setSemestreId("");
    }
  }, [nomOptions, nomKey, nomsQuery.isLoading]);

  const roster: any = rosterQuery.data ?? null;
  const students: any[] = roster?.students ?? [];

  // Bulletin BTS : réservé aux Licence 1 et Licence 2. C'est le nom de la
  // CLASSE qui décide, pas le nom donné à l'ouverture.
  const selectedFiliere = noms.find((n) => `${n.classe_id}|${n.nom}` === nomKey);
  const isBtsEligible = isLicenceUnOuDeux(selectedFiliere?.classe_nom);

  // Étudiants dont la décision n'est pas arrêtée : ni bulletin consultable, ni
  // bulletin généré, tant que le rattrapage n'a pas été saisi.
  const nbSession2 = students.filter((s) => s.statut_etudiant === "session2").length;

  const stats = useMemo(() => {
    const admis = students.filter((s) => s.decision === "admis").length;
    const rattr = students.filter((s) => s.decision === "rattrapage").length;
    const ajour = students.filter((s) => s.decision === "ajourne").length;
    return { total: students.length, admis, rattr, ajour };
  }, [students]);

  async function handleRecompute() {
    if (!semestreId) return;
    setError(null);
    try {
      await recomputeMut.mutateAsync(semestreId);
    } catch (err: any) {
      setError(err?.message ?? tx("screens.common.erreurLorsDuRecalcul"));
    }
  }

  async function handleGenerate() {
    if (!semestreId) return;
    setError(null);
    setGenInfo(null);
    try {
      const r: any = await generateMut.mutateAsync(semestreId);
      const ignores = Number(r.ignores ?? 0);
      setGenInfo(
        tx("screens.professionnel.admin.bulletins.page.bulletinSGenereSDefinitifS", { generated: r.generated, definitifs: r.definitifs, provisoires: r.provisoires, value: (ignores > 0
            ? (" " + tx("screens.professionnel.admin.bulletins.page.etudiantSEnAttenteDeSession", { ignores }))
            : "") })
      );
    } catch (err: any) {
      setError(err?.message ?? tx("screens.professionnel.admin.bulletins.page.erreurLorsDeLaGenerationDes"));
    }
  }

  /**
   * Clôture les bulletins du semestre : ils sont arrêtés et le semestre quitte
   * cet écran pour l'Historique, en lecture seule. Geste irréversible depuis
   * l'interface — d'où la confirmation.
   */
  const libelleSemestreCloture =
    semestres.find((s: any) => s.id === semestreId)?.libelle ?? tx("screens.common.ceSemestre2");

  async function handleCloturer() {
    setConfirmerCloture(false);
    setError(null);
    setGenInfo(null);
    try {
      await cloturerMut.mutateAsync(semestreId);
      // Le semestre n'est plus dans cette liste : on repart d'une sélection vide.
      setSemestreId("");
    } catch (err: any) {
      setError(err?.message ?? tx("screens.professionnel.admin.bulletins.page.erreurLorsDeLaClotureDes"));
    }
  }

  // Ouvre le PDF combiné de tous les bulletins du semestre dans le navigateur.
  async function handleOpenAll() {
    if (!semestreId) return;
    setError(null);
    // Onglet ouvert de façon synchrone (évite le blocage popup après le fetch).
    const win = typeof window !== "undefined" ? window.open("", "_blank") : null;
    if (!win) {
      setError(
        tx("screens.common.leNavigateurABloqueLOuverture")
      );
      return;
    }
    setOpeningAll(true);
    try {
      const list = await fetchFullBulletins(semestreId);
      if (!list || list.length === 0) {
        win?.close();
        setError(
          nbSession2 > 0
            ? tx("screens.professionnel.admin.bulletins.page.aucunBulletinAOuvrirLesEtudiants")
            : tx("screens.common.aucunBulletinAOuvrirPourCe")
        );
        return;
      }
      await openAllBulletinsPdf(list, win);
    } catch (err: any) {
      win?.close();
      setError(err?.message ?? tx("screens.professionnel.admin.bulletins.page.impossibleDOuvrirLesBulletins"));
    } finally {
      setOpeningAll(false);
    }
  }

  /**
   * Ouvre le relevé de notes d'un étudiant comme document PDF dans un nouvel
   * onglet du navigateur (visionneuse native), à l'identique de la page
   * Diplômes — plus de page applicative intermédiaire.
   */
  async function handleConsulter(studentId: string) {
    if (!semestreId || busyStudentId) return;
    setError(null);
    setBusyStudentId(studentId);
    const win = typeof window !== "undefined" ? window.open("", "_blank") : null;
    if (!win) {
      setError(
        tx("screens.common.leNavigateurABloqueLOuverture")
      );
      setBusyStudentId(null);
      return;
    }
    try {
      const bulletin = await fetchBulletin(semestreId, studentId);
      await openBulletinPdf(bulletin, win);
    } catch (err: any) {
      win?.close();
      setError(err?.message ?? tx("screens.professionnel.admin.bulletins.page.impossibleDOuvrirLeBulletin"));
    } finally {
      setBusyStudentId(null);
    }
  }

  /** Ouvre le bulletin de style BTS d'un étudiant (Licence 1/2 uniquement). */
  async function handleConsulterBts(studentId: string) {
    if (!semestreId || busyBtsStudentId) return;
    setError(null);
    setBusyBtsStudentId(studentId);
    const win = typeof window !== "undefined" ? window.open("", "_blank") : null;
    if (!win) {
      setError(
        tx("screens.common.leNavigateurABloqueLOuverture")
      );
      setBusyBtsStudentId(null);
      return;
    }
    try {
      const data = await fetchBulletinBts(semestreId, studentId);
      await openBulletinBtsPdf(data, win);
    } catch (err: any) {
      win?.close();
      setError(err?.message ?? tx("screens.professionnel.admin.bulletins.page.impossibleDOuvrirLeBulletinBts"));
    } finally {
      setBusyBtsStudentId(null);
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-6">
      <ConfirmationDialog
        open={confirmerCloture}
        onOpenChange={setConfirmerCloture}
        title={tx("screens.professionnel.admin.bulletins.page.cloturerLesBulletinsDe", { libelleSemestreCloture })}
        description={
          (tx("screens.professionnel.admin.bulletins.page.ilsNePourrontPlusEtreRegeneres") + " ") +
          tx("screens.professionnel.admin.bulletins.page.lHistoriqueDesBulletinsEnLecture")
        }
        confirmText={tx("screens.common.cloturer")}
        variant="destructive"
        loading={cloturerMut.isPending}
        onConfirm={() => void handleCloturer()}
      />
      {/* Header — actions sous le titre : à droite, cinq boutons écrasaient le titre. */}
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-bold bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent flex items-center gap-2 whitespace-nowrap text-2xl leading-tight md:text-3xl">
            <FileSpreadsheet className="h-7 w-7 text-indigo-500" />
            {tx("screens.professionnel.admin.bulletins.page.bulletinsMoyennes")}
          </h1>
          <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
            {tx("screens.professionnel.admin.bulletins.page.selectionnezUneClasseEtUnSemestre")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/professionnel/admin/bulletins/historique">
            <Button variant="outline">
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              {tx("screens.common.historique")}
            </Button>
          </Link>
          <Button
            onClick={handleOpenAll}
            disabled={!semestreId || openingAll}
            variant="outline"
            title={!semestreId ? tx("screens.professionnel.admin.bulletins.page.selectionnezUneClasseEtUnSemestre2") : undefined}
          >
            {openingAll ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4 mr-2" />
            )}
            {tx("screens.professionnel.admin.bulletins.page.tousLesBulletins")}
          </Button>
          <Link href="/professionnel/admin/notes">
            <Button variant="outline">
              <GraduationCap className="h-4 w-4 mr-2" />
              {tx("screens.common.saisieDesNotes")}
            </Button>
          </Link>
          <Button
            onClick={handleRecompute}
            disabled={!semestreId || recomputeMut.isPending}
            variant="outline"
          >
            {recomputeMut.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            {tx("screens.common.recalculer")}
          </Button>
          <Button
            onClick={handleGenerate}
            disabled={!semestreId || generateMut.isPending}
            className="bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white"
          >
            {generateMut.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4 mr-2" />
            )}
            {tx("screens.common.genererLesBulletins")}
          </Button>
          {/* Clôture : archive le semestre. L'API la refuse tant qu'aucun
              bulletin n'est généré, le bouton le dit avant le clic. */}
          <Button
            variant="outline"
            onClick={() => setConfirmerCloture(true)}
            disabled={!semestreId || cloturerMut.isPending || nbSession2 > 0}
            title={
              !semestreId
                ? tx("screens.professionnel.admin.bulletins.page.selectionnezUneClasseEtUnSemestre2")
                : nbSession2 > 0
                  ? tx("screens.professionnel.admin.bulletins.page.clotureBloqueeEtudiantSEnAttente", { nbSession2 })
                  : tx("screens.professionnel.admin.bulletins.page.cloturerLesBulletinsEtBasculerLe")
            }
            className="bg-amber-50 border-amber-200 hover:bg-amber-100 text-amber-700 hover:text-amber-800"
          >
            {cloturerMut.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Lock className="h-4 w-4 mr-2" />
            )}
            {tx("screens.common.cloturer")}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {genInfo && (
        <div className="rounded-md border border-green-300 bg-green-50 px-4 py-2 text-sm text-green-700">
          {genInfo}
        </div>
      )}

      {/* Filtres */}
      <Card className="shadow-sm">
        <CardContent className="p-4 flex flex-col lg:flex-row gap-3 lg:items-center">
          <div className="flex-1 min-w-0">
            <SearchableSelect
              value={nomKey}
              onChange={(v) => {
                setNomKey(v);
                setSemestreId("");
              }}
              icon={<Layers className="h-4 w-4 text-gray-400" />}
              placeholder={
                nomsQuery.isLoading ? tx("screens.common.chargement") : tx("screens.common.selectionnerUnNomDeClasse")
              }
              searchPlaceholder={tx("screens.common.rechercherUnNomDeClasse")}
              options={nomOptions}
            />
          </div>
          <div className="lg:w-72">
            <SearchableSelect
              value={semestreId}
              onChange={setSemestreId}
              icon={<CalendarRange className="h-4 w-4 text-gray-400" />}
              placeholder={
                !nomKey
                  ? tx("screens.common.choisirDAbordUnNomDe")
                  : semestresQuery.isLoading
                  ? tx("screens.common.chargement")
                  : semestres.length === 0
                  ? tx("screens.common.aucunSemestre")
                  : tx("screens.common.selectionnerUnSemestre")
              }
              options={semestres.map((s) => ({ value: s.id, label: s.libelle }))}
            />
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      {semestreId && !rosterQuery.isLoading && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label={tx("screens.common.etudiants")} value={stats.total} color="from-indigo-500 to-blue-600" />
          <StatCard label={tx("screens.common.admis")} value={stats.admis} color="from-green-500 to-emerald-600" />
          <StatCard label={tx("screens.common.rattrapage")} value={stats.rattr} color="from-amber-500 to-orange-600" />
          <StatCard label={tx("screens.professionnel.admin.bulletins.page.ajournes")} value={stats.ajour} color="from-red-500 to-rose-600" />
        </div>
      )}

      {/* Tableau */}
      {!semestreId ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center text-center py-16 gap-3">
            <div className="rounded-full bg-indigo-50 p-4">
              <FileSpreadsheet className="h-8 w-8 text-indigo-500" />
            </div>
            <p className="text-muted-foreground max-w-md">
              {tx("screens.professionnel.admin.bulletins.page.choisissezUneClassePuisUnSemestre")}
            </p>
          </CardContent>
        </Card>
      ) : rosterQuery.isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
        </div>
      ) : students.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            {tx("screens.professionnel.admin.bulletins.page.aucunEtudiantInscritSurCeSemestre")}
          </CardContent>
        </Card>
      ) : (
        <Card className="shadow-sm overflow-hidden">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b border-border bg-muted/30">
                  <th className="px-4 py-3 font-medium whitespace-nowrap">{tx("screens.common.etudiant")}</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">{tx("screens.common.matricule2")}</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap text-center">{tx("screens.common.moyenne")}</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap text-center">{tx("screens.common.credits2")}</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap text-center">{tx("screens.professionnel.admin.bulletins.page.decision")}</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap text-center">{tx("screens.professionnel.admin.bulletins.page.statutBulletin")}</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap text-center">{tx("screens.professionnel.admin.bulletins.page.genereLe")}</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap text-right">{tx("screens.common.bulletin")}</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const dec = DECISION[s.decision] ?? DECISION.ajourne;
                  const Icon = dec.Icon;
                  return (
                    <tr key={s.student_id} className="border-b border-border/60 last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-2.5 whitespace-nowrap font-medium">
                        {s.first_name} {s.last_name}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap font-mono text-xs text-muted-foreground">
                        {s.matricule ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-center font-mono font-semibold">
                        {fmt(s.moyenne_session)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-center font-mono">
                        {s.credits_valides}/{s.credits_total}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-center">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${dec.cls}`}>
                          <Icon className="h-3.5 w-3.5" />
                          {dec.label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-center">
                        {(() => {
                          // Statut LMD : validé / non validé — session 2 / en dette.
                          const st = s.statut_etudiant;
                          const cls =
                            st === "valide"
                              ? "bg-green-100 text-green-700"
                              : st === "session2"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-red-100 text-red-700";
                          const label =
                            st === "valide"
                              ? tx("screens.common.valide")
                              : st === "session2"
                              ? tx("screens.professionnel.admin.bulletins.page.nonValideSession2")
                              : tx("screens.professionnel.admin.bulletins.page.enDette");
                          return (
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>
                              {label}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-center text-xs text-muted-foreground">
                        {s.generated_at
                          ? new Date(s.generated_at).toLocaleDateString(formatLocale())
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-right">
                        {s.statut_etudiant === "session2" ? (
                          // Décision non arrêtée : aucun bulletin n'est encore
                          // consultable ni généré (l'API refuse également).
                          <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                            <span>{tx("screens.professionnel.admin.bulletins.page.enAttenteDeSession2")}</span>
                            <Link
                              href="/professionnel/admin/notes/rattrapages"
                              className="font-medium text-amber-700 underline underline-offset-2"
                              title={tx("screens.professionnel.admin.bulletins.page.saisirLaNoteDeRattrapagePour")}
                            >
                              {tx("screens.common.rattrapages")}
                            </Link>
                          </div>
                        ) : (
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8"
                              disabled={busyStudentId === s.student_id}
                              onClick={() => handleConsulter(s.student_id)}
                            >
                              {busyStudentId === s.student_id ? (
                                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                              ) : (
                                <Eye className="h-3.5 w-3.5 mr-1.5" />
                              )}
                              {tx("screens.common.consulter")}
                            </Button>
                            {isBtsEligible && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8"
                                disabled={busyBtsStudentId === s.student_id}
                                onClick={() => handleConsulterBts(s.student_id)}
                                title={tx("screens.professionnel.admin.bulletins.page.bulletinDeStyleBts")}
                              >
                                {busyBtsStudentId === s.student_id ? (
                                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                ) : (
                                  <Award className="h-3.5 w-3.5 mr-1.5" />
                                )}
                                {tx("screens.professionnel.admin.bulletins.page.bulletinBts")}
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className={`rounded-xl p-4 text-white bg-gradient-to-br ${color} shadow`}>
      <p className="text-white/80 text-sm font-medium">{label}</p>
      <p className="text-3xl font-bold mt-1">{value}</p>
    </div>
  );
}
