"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Button,
  Progress,
  Input,
  Alert,
  AlertDescription,
} from "@ecoledigitale/ui";
import {
  GraduationCap,
  Loader2,
  Layers,
  Search,
  Users,
  Award,
  CheckCircle2,
  Download,
  AlertCircle,
  Settings2,
  CalendarDays,
  ShieldCheck,
} from "lucide-react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { ExportButtons } from "@/components/ExportButtons";
import { openDiplomeListePdf } from "@/lib/utils/diplome-report";
import {
  useCycleGroups,
  useEnsureCycleDiploma,
  useDiplomaCandidates,
  useAwardDiploma,
  fetchDiplomaAttestation,
} from "@/lib/hooks/use-professional-diplomas";
import { useNotesNoms } from "@/lib/hooks/use-professional-bulletins";
import { fetchStudent } from "@/lib/hooks/use-students";
import { fetchSignataires, indexSignataires } from "@/lib/hooks/use-professional-signataires";
import { openDiplomePdf, type DiplomePdfInput } from "@/lib/diplome-pdf";
import { openAttestationAuthenticitePdf } from "@/lib/attestation-authenticite-pdf";
import {
  academicYearFromDate,
  intituleDiplomeComplet,
  specialiteOf,
  anneeObtentionLabel,
} from "@/lib/diplome-format";

type StatutFilter = "tous" | "eligibles" | "obtenus";

const GRADE_LABEL: Record<string, string> = { get LICENCE() { return tx("screens.common.licence"); }, get MASTER() { return tx("screens.common.master"); } };

export default function DiplomesPage() {
  const router = useRouter();

  const [statut, setStatut] = useState<StatutFilter>("tous");
  // Le nom de classe pilote la page : il désigne une classe, dont on déduit
  // le cycle, donc le diplôme. « classeId|nom ».
  const [anneeClasse, setAnneeClasse] = useState("");
  const [nomKey, setNomKey] = useState("");
  const [search, setSearch] = useState("");
  const [diplomaId, setDiplomaId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const groupsQuery = useCycleGroups();
  const groups: any[] = (groupsQuery.data as any[]) ?? [];
  const classeId = nomKey ? nomKey.split("|")[0] : "";
  const classeNom = nomKey ? nomKey.split("|").slice(1).join("|") : "";
  const ensureMut = useEnsureCycleDiploma();
  const awardMut = useAwardDiploma();

  const nomsQuery = useNotesNoms();
  const candidatesQuery = useDiplomaCandidates(diplomaId);
  const candidates: any[] = (candidatesQuery.data as any[]) ?? [];

  // Le cycle affiché découle du nom choisi : il contient sa classe.
  const selectedGroup = useMemo(
    () => groups.find((g: any) => (g.filieres ?? []).some((f: any) => f.id === classeId)),
    [groups, classeId]
  );

  // Prépare (crée/resynchronise) le diplôme du cycle contenant la classe du
  // nom choisi → id. L'API résout le cycle à partir de n'importe quelle
  // classe qui en fait partie.
  useEffect(() => {
    if (!classeId) {
      setDiplomaId(null);
      return;
    }
    let cancelled = false;
    setDiplomaId(null);
    setError(null);
    ensureMut
      .mutateAsync(classeId)
      .then((d: any) => {
        if (!cancelled) setDiplomaId(d.id);
      })
      .catch((e: any) => {
        if (!cancelled) setError(e?.message ?? tx("screens.professionnel.admin.diplomes.page.erreurLorsDeLaPreparationDu"));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classeId]);

  // Années scolaires et noms de classe, dérivés des classes elles-mêmes : ils
  // doivent exister avant tout chargement de diplôme, puisque c'est le nom
  // choisi qui détermine lequel charger.
  const anneeClasseOptions = useMemo(() => {
    const set = new Set<string>();
    for (const n of nomsQuery.data ?? []) if (n.annee_scolaire) set.add(n.annee_scolaire);
    return Array.from(set)
      .sort((a, b) => b.localeCompare(a))
      .map((value) => ({ value, label: value }));
  }, [nomsQuery.data]);

  const nomOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of nomsQuery.data ?? []) {
      if (anneeClasse && n.annee_scolaire !== anneeClasse) continue;
      map.set(`${n.classe_id}|${n.nom}`, n.nom);
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [nomsQuery.data, anneeClasse]);

  // Première année proposée par défaut.
  useEffect(() => {
    if (!anneeClasse && anneeClasseOptions.length > 0) {
      setAnneeClasse(anneeClasseOptions[0].value);
    }
  }, [anneeClasseOptions, anneeClasse]);

  // Changer d'année peut faire disparaître le nom retenu.
  useEffect(() => {
    if (nomKey && !nomOptions.some((o) => o.value === nomKey)) setNomKey("");
  }, [nomOptions, nomKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      const obtenu = c.statut_octroi === "obtenu";
      if (statut === "eligibles" && !(c.eligible && !obtenu)) return false;
      if (statut === "obtenus" && !obtenu) return false;
      // Le cycle couvre plusieurs classes : on ne garde que celle du nom choisi.
      if (classeNom && c.classe_nom !== classeNom) return false;
      if (q) {
        const hay = `${c.nom_complet ?? ""} ${c.student_number ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [candidates, statut, classeNom, search]);

  const stats = useMemo(() => {
    const obtenu = candidates.filter((c) => c.statut_octroi === "obtenu").length;
    const eligible = candidates.filter((c) => c.statut_octroi !== "obtenu" && c.eligible).length;
    return { total: candidates.length, eligible, obtenu, shown: filtered.length };
  }, [candidates, filtered]);

  /** Périmètre exporté : le tableau tel qu'il est filtré à l'écran. */
  const exportContexte = useMemo(
    () => ({
      grade: selectedGroup?.grade
        ? (GRADE_LABEL[selectedGroup.grade] ?? selectedGroup.grade)
        : "—",
      cycle: selectedGroup?.libelle ?? "—",
      annees: (selectedGroup?.filieres ?? []).map((f: any) => f.code).join(", "),
      annee: anneeClasse || "Toutes les années",
      statut:
        statut === "eligibles"
          ? "Éligibles uniquement"
          : statut === "obtenus"
            ? "Diplômés uniquement"
            : "Tous les étudiants du cycle",
      recherche: search.trim() || undefined,
    }),
    [selectedGroup, anneeClasse, statut, search]
  );

  /**
   * Génère le diplôme et l'ouvre dans un nouvel onglet du navigateur
   * (visionneuse PDF native : imprimer / télécharger). Onglet ouvert de façon
   * synchrone pour ne pas être bloqué, PDF injecté une fois prêt. Si l'étudiant
   * est éligible mais pas encore diplômé, le diplôme lui est octroyé
   * automatiquement au préalable (la génération l'exige côté serveur).
   */
  async function handleGenerate(c: any, kind: "diplome" | "authenticite" = "diplome") {
    if (!diplomaId || busyId) return;
    const studentId = c.student_id as string;
    const matricule = (c.student_number ?? null) as string | null;
    setError(null);
    setBusyId(`${kind}:${studentId}`);
    const win = window.open("", "_blank");
    if (!win) {
      // Le navigateur a bloqué l'ouverture du nouvel onglet (popup) : sans ce
      // check, le PDF serait généré pour rien puisqu'il n'y aurait nulle part
      // où l'afficher — et l'échec passerait inaperçu (pas d'exception ici).
      setError(
        tx("screens.common.leNavigateurABloqueLOuverture")
      );
      setBusyId(null);
      return;
    }
    try {
      // Octroi automatique si l'étudiant n'a pas encore le diplôme.
      if (c.statut_octroi !== "obtenu") {
        await awardMut.mutateAsync({ id: diplomaId, student_id: studentId, force: false });
        candidatesQuery.refetch();
      }
      const [attestation, student, signatairesList] = await Promise.all([
        fetchDiplomaAttestation(diplomaId, studentId) as Promise<any>,
        fetchStudent(studentId).catch(() => null) as Promise<any>,
        fetchSignataires().catch(() => []),
      ]);
      const sig = indexSignataires(signatairesList);
      const anneeAcademique =
        attestation.annee_academique ?? academicYearFromDate(attestation.date_obtention);

      if (kind === "authenticite") {
        const annee = anneeObtentionLabel(anneeAcademique, attestation.date_obtention);
        await openAttestationAuthenticitePdf(
          {
            reference: attestation.authenticite_reference,
            titulaire: attestation.etudiant.nom_complet,
            nature_document: tx("screens.common.diplome2"),
            intitule: intituleDiplomeComplet(attestation.diplome.filiere_libelle),
            filiere:
              specialiteOf(attestation.diplome.filiere_libelle) ||
              attestation.diplome.filiere_libelle,
            annee_obtention: annee || academicYearFromDate(attestation.date_obtention),
            signataire: sig.authenticite ?? null,
          },
          win
        );
      } else {
        const input: DiplomePdfInput = {
          reference: attestation.reference,
          diplome: attestation.diplome,
          etudiant: {
            nom_complet: attestation.etudiant.nom_complet,
            // Repli sur le matricule porte par l'attestation : la ligne de
            // candidat ne le fournit pas toujours, et un diplome sans
            // matricule n'identifie pas son titulaire.
            matricule: matricule ?? attestation.etudiant?.matricule ?? null,
            date_naissance: student?.dateOfBirth
              ? String(student.dateOfBirth)
              : attestation.etudiant?.date_naissance
                ? String(attestation.etudiant.date_naissance)
                : null,
            lieu_naissance:
              student?.placeOfBirth ?? attestation.etudiant?.lieu_naissance ?? null,
          },
          date_obtention: attestation.date_obtention,
          annee_academique: anneeAcademique,
          mention: attestation.mention ?? null,
          signataire_gauche: sig.diplome_gauche ?? null,
          signataire_droite: sig.diplome_droite ?? null,
        };
        await openDiplomePdf(input, win);
      }
    } catch (e: any) {
      if (win && !win.closed) win.close();
      setError(
        e?.message ??
          tx("screens.professionnel.admin.diplomes.page.erreurLorsDeLaGenerationDe", { value: kind === "authenticite" ? tx("screens.professionnel.admin.diplomes.page.lAttestationDAuthenticite") : tx("screens.professionnel.admin.diplomes.page.duDiplome") })
      );
    } finally {
      setBusyId(null);
    }
  }

  const preparing = !!classeId && !diplomaId && !error;

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 sm:p-6">
      {/* En-tête */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent flex items-center gap-2">
          <GraduationCap className="h-7 w-7 text-emerald-500" />
          {tx("screens.common.diplomes")}
        </h1>
        <p className="text-muted-foreground max-w-3xl whitespace-nowrap text-sm md:text-base">
          {tx("screens.professionnel.admin.diplomes.page.leDiplomeCouvreToutLeCycle")}
        </p>
        {/* Export de la LISTE — le diplôme et son attestation d'authenticité,
            eux, se génèrent ligne par ligne dans le tableau. */}
        <div className="flex flex-wrap gap-2 mt-3">
          <ExportButtons
            formats={["pdf"]}
            disabled={!diplomaId || candidatesQuery.isLoading || filtered.length === 0}
            onExportPdf={(win) =>
              openDiplomeListePdf(filtered, exportContexte, academicYearFromDate, win)
            }
            onError={setError}
          />
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Barre de filtres */}
      <Card className="shadow-sm border-emerald-100">
        <CardContent className="p-4 space-y-4">


          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                {tx("screens.common.anneeScolaire")}
              </label>
              <SearchableSelect
                value={anneeClasse}
                onChange={(v) => {
                  setAnneeClasse(v);
                  setNomKey("");
                }}
                icon={<CalendarDays className="h-4 w-4 text-gray-400" />}
                placeholder={nomsQuery.isLoading ? tx("screens.common.chargement") : tx("screens.common.anneeScolaire")}
                searchPlaceholder={tx("screens.common.rechercherUneAnnee")}
                options={anneeClasseOptions}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                {tx("screens.common.nomDeClasse")}
              </label>
              <SearchableSelect
                value={nomKey}
                onChange={setNomKey}
                icon={<Layers className="h-4 w-4 text-gray-400" />}
                disabled={!anneeClasse}
                placeholder={tx("screens.common.nomDeClasse")}
                searchPlaceholder={tx("screens.common.rechercherUnNomDeClasse")}
                options={nomOptions}
              />
            </div>
          </div>

          {/* La recherche occupe sa propre ligne, pleine largeur, sous les deux sélecteurs. */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
              {tx("screens.common.rechercherUnEtudiant2")}
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tx("screens.common.nomOuMatricule")}
                className="pl-9"
                disabled={!diplomaId}
              />
            </div>
          </div>

          {diplomaId && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">{tx("screens.common.afficher2")}</span>
              <FilterPill active={statut === "tous"} onClick={() => setStatut("tous")}>
                {tx("screens.professionnel.admin.diplomes.page.tousLesCandidats")}
              </FilterPill>
              <FilterPill active={statut === "eligibles"} onClick={() => setStatut("eligibles")}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                {tx("screens.common.eligibles")}
              </FilterPill>
              <FilterPill active={statut === "obtenus"} onClick={() => setStatut("obtenus")}>
                <Award className="h-3.5 w-3.5" />
                {tx("screens.common.diplomes2")}
              </FilterPill>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Statistiques */}
      {diplomaId && !candidatesQuery.isLoading && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            icon={<Users className="h-5 w-5" />}
            label={tx("screens.professionnel.admin.diplomes.page.candidatsDuCycle")}
            value={stats.total}
            gradient="from-emerald-500 to-teal-600"
          />
          <StatCard
            icon={<CheckCircle2 className="h-5 w-5" />}
            label={tx("screens.common.eligiblesNonOctroyes")}
            value={stats.eligible}
            gradient="from-blue-500 to-indigo-600"
          />
          <StatCard
            icon={<Award className="h-5 w-5" />}
            label={tx("screens.common.diplomesObtenus")}
            value={stats.obtenu}
            gradient="from-amber-500 to-orange-600"
          />
          <StatCard
            icon={<GraduationCap className="h-5 w-5" />}
            label={tx("screens.common.resultatsAffiches")}
            value={stats.shown}
            gradient="from-sky-500 to-cyan-600"
          />
        </div>
      )}

      {/* Contenu */}
      {!nomKey ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <div className="rounded-full bg-emerald-50 p-4">
              <GraduationCap className="h-8 w-8 text-emerald-500" />
            </div>
            <p className="text-muted-foreground max-w-md">
              {tx("screens.professionnel.admin.diplomes.page.choisissezUneAnneeScolairePuisUn")}
            </p>
          </CardContent>
        </Card>
      ) : preparing || candidatesQuery.isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-10 w-10 animate-spin text-emerald-500" />
        </div>
      ) : (
        <Card className="shadow-sm overflow-hidden">
          <CardHeader className="border-b bg-muted/20">
            <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2 whitespace-nowrap text-2xl leading-tight md:text-3xl">
                  <GraduationCap className="h-4 w-4 text-emerald-500" />
                  {selectedGroup?.libelle}
                </CardTitle>
                <CardDescription>
                  {txn("screens.professionnel.admin.diplomes.page.anneeDuCycle", { value: selectedGroup?.filieres?.length ?? 0, value2: (selectedGroup?.filieres?.length ?? 0) > 1 ? "s" : "" })}{" "}
                  {(selectedGroup?.filieres ?? [])
                    .map((f: any) => f.code)
                    .join(", ")}
                </CardDescription>
              </div>
              {diplomaId && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/professionnel/admin/diplomes/${diplomaId}`)}
                >
                  <Settings2 className="h-4 w-4 mr-2" />
                  {tx("screens.professionnel.admin.diplomes.page.gestionDetaillee")}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            {filtered.length === 0 ? (
              <div className="py-16 text-center text-muted-foreground text-sm">
                {tx("screens.common.aucunEtudiantNeCorrespondAuxFiltres")}
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b bg-muted/30">
                    <th className="px-4 py-3 whitespace-nowrap">{tx("screens.common.etudiant")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{tx("screens.common.matricule2")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{tx("screens.common.nomDeClasse")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{tx("screens.professionnel.admin.diplomes.page.anneeDObtention")}</th>
                    <th className="px-4 py-3 text-center">{tx("screens.professionnel.admin.diplomes.page.progressionDuCycle")}</th>
                    <th className="px-4 py-3 text-center">{tx("screens.common.statut")}</th>
                    <th className="px-4 py-3 text-right">{tx("screens.common.action")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => {
                    const obtenu = c.statut_octroi === "obtenu";
                    const revoque = c.statut_octroi === "revoque";
                    const busyGen = busyId === `diplome:${c.student_id}`;
                    const busyAuth = busyId === `authenticite:${c.student_id}`;
                    const canGenerate = obtenu || c.eligible;
                    const badge = obtenu
                      ? { label: tx("screens.common.diplome"), cls: "bg-green-100 text-green-700" }
                      : revoque
                        ? { label: tx("screens.common.revoque"), cls: "bg-red-100 text-red-700" }
                        : c.eligible
                          ? { label: tx("screens.common.eligible"), cls: "bg-blue-100 text-blue-700" }
                          : { label: tx("screens.common.enCours"), cls: "bg-gray-100 text-gray-600" };
                    return (
                      <tr key={c.student_id} className="border-b last:border-0 hover:bg-emerald-50/40">
                        <td className="px-4 py-2.5 font-medium whitespace-nowrap">{c.nom_complet}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {c.student_number ?? "—"}
                        </td>
                        <td className="px-4 py-2.5 text-xs whitespace-nowrap">
                          {c.classe_nom ? (
                            <>
                              <span>{c.classe_nom}</span>
                              {c.annee_classe && (
                                <span className="block text-muted-foreground">
                                  {c.annee_classe}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          {obtenu && c.date_obtention ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                              <CalendarDays className="h-3 w-3" />
                              {c.annee_classe || academicYearFromDate(c.date_obtention) || "—"}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2 min-w-[140px]">
                            <Progress value={c.pourcentage} className="h-2 flex-1" />
                            <span className="text-xs font-mono w-10 text-right">{c.pourcentage}%</span>
                          </div>
                          <div className="text-[11px] text-muted-foreground text-center mt-0.5">
                            {txn("screens.professionnel.admin.diplomes.page.uvValidees", { uv_validees: c.uv_validees })}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${badge.cls}`}
                          >
                            {obtenu && <Award className="h-3.5 w-3.5" />}
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <div className="flex justify-end items-center gap-1.5 flex-nowrap">
                            {revoque ? (
                              <span className="text-xs text-muted-foreground">
                                {txn("screens.professionnel.admin.diplomes.page.diplomeRevoque", { value: c.motif_revocation ? (" " + tx("screens.professionnel.admin.diplomes.page.motif", { motif_revocation: c.motif_revocation })) : "" })}
                              </span>
                            ) : (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 whitespace-nowrap border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed"
                                  disabled={busyAuth || !canGenerate}
                                  title={
                                    !canGenerate
                                      ? tx("screens.professionnel.admin.diplomes.page.disponibleUneFoisLEtudiantEligible")
                                      : tx("screens.professionnel.admin.diplomes.page.genererLAttestationDAuthenticiteDu")
                                  }
                                  onClick={() => handleGenerate(c, "authenticite")}
                                >
                                  {busyAuth ? (
                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                  ) : (
                                    <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
                                  )}
                                  {tx("screens.professionnel.admin.diplomes.page.authenticite")}
                                </Button>
                                <Button
                                  size="sm"
                                  className="h-8 whitespace-nowrap bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                                  disabled={busyGen || !canGenerate}
                                  title={
                                    !canGenerate
                                      ? tx("screens.professionnel.admin.diplomes.page.lEtudiantDoitValiderToutesLes")
                                      : undefined
                                  }
                                  onClick={() => handleGenerate(c, "diplome")}
                                >
                                  {busyGen ? (
                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                  ) : (
                                    <Download className="h-3.5 w-3.5 mr-1.5" />
                                  )}
                                  {tx("screens.professionnel.admin.diplomes.page.genererLeDiplome")}
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/* --------------------------- Sous-composants --------------------------- */

function FilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
        active
          ? "bg-emerald-500 text-white shadow-sm"
          : "bg-muted text-muted-foreground hover:bg-emerald-100 hover:text-emerald-700"
      }`}
    >
      {children}
    </button>
  );
}

function StatCard({
  icon,
  label,
  value,
  gradient,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  gradient: string;
}) {
  return (
    <div className={`rounded-xl p-4 text-white bg-gradient-to-br ${gradient} shadow`}>
      <div className="flex items-center justify-between">
        <p className="text-white/80 text-xs font-medium">{label}</p>
        <span className="text-white/70">{icon}</span>
      </div>
      <p className="text-2xl sm:text-3xl font-bold mt-1">{value}</p>
    </div>
  );
}
