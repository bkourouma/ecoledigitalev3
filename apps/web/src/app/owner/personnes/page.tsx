"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useMemo, useState } from "react";
import { Loader2, Users, GraduationCap, UserCog, Scale, KeyRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useOwnerPersonnes, buildQueryString } from "@/lib/hooks/use-owner-personnes";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { jourFr, tableOrNote, type OwnerReportContent } from "@/lib/utils/owner-report";
import { useOwnerFilters } from "@/components/owner/filters/owner-filters-context";
import { StatCard } from "@/components/owner/charts/StatCard";
import { BarChartCard } from "@/components/owner/charts/BarChartCard";
import { DonutChartCard } from "@/components/owner/charts/DonutChartCard";
import { FiliereFilter } from "@/components/owner/charts/FiliereFilter";
import { VIZ_SEQUENTIAL, formatFcfa } from "@/components/owner/charts/palette";

const GENDER_LABELS: Record<string, string> = {
  get masculin() { return tx("screens.common.masculin"); },
  get feminin() { return tx("screens.common.feminin"); },
  get m() { return tx("screens.common.masculin"); },
  get f() { return tx("screens.common.feminin"); },
  get male() { return tx("screens.common.masculin"); },
  get female() { return tx("screens.common.feminin"); },
};

const CONTRACT_LABELS: Record<string, string> = {
  get permanent() { return tx("screens.owner.personnes.page.permanent"); },
  get temporary() { return tx("screens.owner.personnes.page.temporaire"); },
  get freelance() { return tx("screens.common.vacataire"); },
};

function genderLabel(g: string | null): string {
  if (!g) return tx("screens.common.nonRenseigne");
  return GENDER_LABELS[g] ?? g;
}

export default function OwnerPersonnesPage() {
  /**
   * Année ET filières. Les deux agissent réellement depuis que le périmètre se
   * lit sur les inscriptions professionnelles : auparavant le filtre filière
   * passait par `student_enrollments`, table vide, et vidait l'écran entier.
   */
  const { anneeScolaire, filiereIds, nomClasse } = useOwnerFilters();

  const params = useMemo(
    () => ({
      anneeScolaire: anneeScolaire ?? undefined,
      filiereIds: filiereIds.length > 0 ? filiereIds : undefined,
      nomClasse: nomClasse ?? undefined,
    }),
    [anneeScolaire, filiereIds, nomClasse]
  );

  const { data, isLoading, error } = useOwnerPersonnes(params);

  /**
   * La couverture des données ferme le rapport plutôt que de l'ouvrir : ce sont
   * des trous à combler, pas des chiffres à lire. Mais elle y figure — un
   * effectif dont un quart des dates de naissance manque se lit autrement.
   */
  const construireRapport = (): OwnerReportContent => {
    const d = data!;
    return {
      filename: "effectifs",
      orientation: "portrait",
      blocks: [
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Étudiants actifs", String(d.kpis.activeStudents)],
            ["Enseignants actifs", String(d.kpis.activeTeachers)],
            ["Parents", String(d.kpis.parents)],
            [
              "Ratio étudiants / enseignant",
              d.kpis.studentTeacherRatio === null
                ? "Non mesuré"
                : d.kpis.studentTeacherRatio.toFixed(1),
            ],
            ["Comptes sans identifiants", String(d.kpis.accountsWithoutCredentials)],
          ],
        },
        { kind: "heading", text: "Effectifs par filière", level: 1 },
        tableOrNote(
          [
            { header: "Filière" },
            { header: "Cycle", width: 45 },
            { header: "Étudiants", width: 30, align: "right" },
          ],
          d.headcountByFiliere.map((f) => [
            f.filiereName,
            f.cycleName ?? "—",
            String(f.count),
          ]),
          "Aucun étudiant rattaché à une filière.",
          [
            "Total",
            "",
            String(d.headcountByFiliere.reduce((s, f) => s + f.count, 0)),
          ]
        ),
        { kind: "heading", text: "Répartition par sexe", level: 1 },
        tableOrNote(
          [{ header: "Sexe" }, { header: "Étudiants", width: 30, align: "right" }],
          d.genderDistribution.map((g) => [genderLabel(g.gender), String(g.count)]),
          "Aucune donnée de sexe renseignée."
        ),
        { kind: "heading", text: "Pyramide des âges", level: 1 },
        tableOrNote(
          [{ header: "Tranche d'âge" }, { header: "Étudiants", width: 30, align: "right" }],
          d.agePyramid.map((a) => [
            `${a.bucketStart} – ${a.bucketStart + 1} ans`,
            String(a.count),
          ]),
          "Aucune date de naissance exploitable."
        ),
        { kind: "heading", text: "Nationalités les plus représentées", level: 1 },
        tableOrNote(
          [{ header: "Nationalité" }, { header: "Étudiants", width: 30, align: "right" }],
          d.topNationalities.map((n) => [n.nationality, String(n.count)]),
          "Aucune nationalité renseignée."
        ),
        { kind: "heading", text: "Enseignants par type de contrat", level: 1 },
        tableOrNote(
          [{ header: "Contrat" }, { header: "Enseignants", width: 30, align: "right" }],
          d.teachersByContract.map((c) => [
            CONTRACT_LABELS[c.contractType] ?? c.contractType,
            String(c.count),
          ]),
          "Aucun type de contrat renseigné."
        ),
        { kind: "pageBreak" },
        { kind: "heading", text: "Enseignants", level: 1 },
        tableOrNote(
          [
            { header: "Nom" },
            { header: "Contrat", width: 30 },
            { header: "Statut", width: 26 },
            { header: "Embauche", width: 28, align: "right" },
            { header: "Ancienneté", width: 26, align: "right" },
            { header: "ECUE", width: 20, align: "right" },
            { header: "Filières", width: 22, align: "right" },
            { header: "Compte", width: 22 },
          ],
          d.teachers.map((t) => [
            t.teacherName,
            CONTRACT_LABELS[t.contractType] ?? t.contractType,
            t.status,
            t.hireDate ? jourFr(t.hireDate) : "—",
            t.seniorityYears === null ? "—" : `${t.seniorityYears.toFixed(1)} an(s)`,
            String(t.ecueCount),
            String(t.filiereCount),
            t.hasUserAccount ? "Oui" : "Non",
          ]),
          "Aucun enseignant enregistré."
        ),
        /* Les deux files de relance figurent AUSSI à l'imprimé : ce sont les
           seules pages de ce rapport qui se traduisent en appels, et un PDF
           qu'on emporte en réunion sans elles perd ce qui s'y décide. */
        { kind: "heading", text: "À réinscrire", level: 1 },
        tableOrNote(
          [
            { header: "Étudiant" },
            { header: "Matricule", width: 34 },
            { header: "Dernière classe", width: 60 },
            { header: "Année", width: 26 },
            { header: "Contact", width: 50 },
          ],
          d.aRelancer.map((e) => [
            e.nom,
            e.matricule ?? "—",
            e.derniereClasse ?? "—",
            e.derniereAnnee ?? "—",
            e.telephone ?? e.email ?? "—",
          ]),
          "Tous les anciens étudiants sont réinscrits sur cette année."
        ),
        { kind: "heading", text: "Enseignants sans affectation", level: 1 },
        tableOrNote(
          [
            { header: "Enseignant" },
            { header: "Contrat", width: 34 },
            { header: "Coût mensuel", width: 40, align: "right" },
          ],
          d.enseignantsInactifs.map((t) => [
            t.nom,
            CONTRACT_LABELS[t.contractType ?? ""] ?? t.contractType ?? "—",
            t.coutMensuel === null ? "non mesuré" : formatFcfa(t.coutMensuel),
          ]),
          "Tous les enseignants ont au moins une affectation."
        ),
        {
          kind: "note",
          text: `Sur ${d.relances.enseignantsSansAffectation} enseignant(s) sans affectation, ${d.relances.permanentsSansAffectation} sous contrat permanent : seuls ceux-là représentent un coût fixe qui ne produit rien.${
            d.relances.coutMesure
              ? ""
              : " Aucun tarif n'étant saisi, ce coût ne peut pas être chiffré."
          }`,
        },
        { kind: "heading", text: "Couverture des données", level: 1 },
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Étudiants sans parent rattaché", String(d.coverage.studentsWithoutParent)],
            ["Parents sans enfant rattaché", String(d.coverage.parentsWithoutChild)],
            ["Enseignants sans compte", String(d.coverage.teachersWithoutAccount)],
            [
              "Étudiants sans date de naissance",
              String(d.coverage.studentsWithoutBirthDate),
            ],
          ],
        },
      ],
    };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
        <Loader2 className="h-6 w-6 animate-spin" />
        {tx("screens.owner.personnes.page.chargementDeLaDemographie")}
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="max-w-lg border-red-200 bg-red-50">
        <CardHeader>
          <CardTitle className="text-red-800 text-base">{tx("screens.common.erreur")}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-red-700">
          {error instanceof Error ? error.message : tx("screens.common.impossibleDeChargerLesDonnees")}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <OwnerPageHeader
        title={tx("screens.common.personnes")}
        question={tx("screens.owner.personnes.page.combienDElevesQuiSontIls")}
        precision={tx("screens.owner.personnes.page.lesTotauxPortentSurLEnsemble", { value: anneeScolaire
            ? tx("screens.owner.personnes.page.perimetre", { anneeScolaire })
            : tx("screens.owner.personnes.page.toutesAnneesCumuleesUnEtudiantPasse") })}
        pdf={construireRapport}
        csv={{
          endpoint: "/api/v1/owner/personnes/export",
          queryString: buildQueryString(params),
          filename: "effectifs.csv",
        }}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label={tx("screens.common.etudiantsActifs2")}
          value={String(data.kpis.activeStudents)}
          icon={GraduationCap}
        />
        <StatCard
          label={tx("screens.owner.personnes.page.enseignantsActifs")}
          value={String(data.kpis.activeTeachers)}
          icon={UserCog}
        />
        <StatCard label={tx("screens.common.parents")} value={String(data.kpis.parents)} icon={Users} />
        <StatCard
          label={tx("screens.owner.personnes.page.ratioEtudiantsEnseignant")}
          value={
            data.kpis.studentTeacherRatio === null
              ? "—"
              : data.kpis.studentTeacherRatio.toFixed(1)
          }
          icon={Scale}
        />
        <StatCard
          label={tx("screens.owner.personnes.page.comptesSansIdentifiants")}
          value={String(data.kpis.accountsWithoutCredentials)}
          hint={tx("screens.owner.personnes.page.etudiantsParentsEtEnseignantsDuPerimetre")}
          icon={KeyRound}
          deltaPolarity="lower-is-better"
        />
      </div>

      <Card className="border-border bg-muted/30">
        <CardContent className="py-4 text-sm text-muted-foreground">
          <p>
            <span className="font-medium text-foreground">{tx("screens.owner.personnes.page.porteeDuDernierIndicateur")}</span>{" "}{tx("screens.owner.personnes.page.aucuneColonneDeLaBaseNe")}<em>{tx("screens.owner.personnes.page.envoi")}</em> {tx("screens.owner.personnes.page.desIdentifiantsCeCompteurMesureLes")}
          </p>
          <p className="mt-2">
            {tx("screens.owner.personnes.page.lIndicateurEtudiantsRedoublantsDuCahier")}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <DonutChartCard
          title={tx("screens.owner.personnes.page.repartitionParSexe")}
          subtitle={tx("screens.owner.personnes.page.etudiantsActifsDuPerimetre")}
          slices={data.genderDistribution.map((g) => ({
            key: g.gender ?? "inconnu",
            label: genderLabel(g.gender),
            value: g.count,
          }))}
          centerLabel={tx("screens.common.etudiants3")}
          centerValue={String(data.kpis.activeStudents)}
        />

        <DonutChartCard
          title={tx("screens.owner.personnes.page.enseignantsParTypeDeContrat")}
          slices={data.teachersByContract.map((c) => ({
            key: c.contractType,
            label: CONTRACT_LABELS[c.contractType] ?? c.contractType,
            value: c.count,
          }))}
          centerLabel="enseignants"
          centerValue={String(data.kpis.activeTeachers)}
        />

        <BarChartCard
          className="lg:col-span-2"
          title={tx("screens.owner.personnes.page.pyramideDesAges")}
          subtitle={tx("screens.owner.personnes.page.tranchesDe2AnsCalculeesDepuis")}
          data={data.agePyramid.map((a) => ({
            tranche: `${a.bucketStart}-${a.bucketStart + 1} ans`,
            effectif: a.count,
          }))}
          categoryKey="tranche"
          height={260}
          series={[{ key: "effectif", label: tx("screens.common.etudiants"), color: VIZ_SEQUENTIAL[2] }]}
          footnote={
            data.coverage.studentsWithoutBirthDate > 0
              ? tx("screens.owner.personnes.page.etudiantSansDateDeNaissanceNe", { studentsWithoutBirthDate: data.coverage.studentsWithoutBirthDate, value: data.coverage.studentsWithoutBirthDate > 1 ? "s" : "", value2: data.coverage.studentsWithoutBirthDate > 1 ? "nt" : "" })
              : undefined
          }
        />

        <BarChartCard
          title={tx("screens.owner.personnes.page.effectifsParFiliere")}
          data={data.headcountByFiliere.map((h) => ({
            filiere: h.filiereName,
            effectif: h.count,
          }))}
          categoryKey="filiere"
          orientation="horizontal"
          height={Math.max(220, data.headcountByFiliere.length * 26 + 60)}
          series={[{ key: "effectif", label: tx("screens.common.etudiants"), color: VIZ_SEQUENTIAL[2] }]}
        />

        <BarChartCard
          title={tx("screens.owner.personnes.page.nationalites")}
          subtitle={tx("screens.owner.personnes.page.dixNationalitesLesPlusRepresentees")}
          data={data.topNationalities.map((n) => ({
            nationalite: n.nationality,
            effectif: n.count,
          }))}
          categoryKey="nationalite"
          orientation="horizontal"
          height={Math.max(220, data.topNationalities.length * 26 + 60)}
          series={[{ key: "effectif", label: tx("screens.common.etudiants"), color: VIZ_SEQUENTIAL[1] }]}
        />
      </div>

      {/*
        DEUX FILES DE RELANCE, UNE SEULE QUESTION : qui, nommément, représente
        de l'argent qu'on ne fait pas travailler ? Elles passent avant la
        couverture des données parce qu'elles se traduisent en appels dans la
        journée, là où un rattachement manquant attend.
      */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {tx("screens.owner.personnes.page.aReinscrire")}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {data.relances.etudiantsARelancer}
              </span>
            </CardTitle>
            <p className="text-xs font-normal text-muted-foreground">
              {txn("screens.owner.personnes.page.anciensEtudiantsSansInscriptionSurIls", { value: anneeScolaire ?? tx("screens.owner.personnes.page.lAnneeEnCours") })}
            </p>
          </CardHeader>
          <CardContent>
            {data.aRelancer.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {tx("screens.owner.personnes.page.tousLesAnciensEtudiantsSontReinscrits")}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tx("screens.common.etudiant")}</TableHead>
                    <TableHead>{tx("screens.owner.personnes.page.derniereClasse")}</TableHead>
                    <TableHead>{tx("screens.common.contact")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.aRelancer.slice(0, 10).map((e) => (
                    <TableRow key={e.studentId}>
                      <TableCell>
                        <div className="font-medium">{e.nom}</div>
                        {e.matricule && (
                          <div className="font-mono text-xs text-muted-foreground">
                            {e.matricule}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {e.derniereClasse ?? "—"}
                        {e.derniereAnnee && (
                          <div className="text-xs">{e.derniereAnnee}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {e.telephone ?? e.email ?? (
                          <span className="text-muted-foreground">{tx("screens.owner.personnes.page.aucunContact")}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {data.relances.etudiantsARelancer > data.aRelancer.length && (
              <p className="mt-2 text-xs text-muted-foreground">
                {txn("screens.owner.personnes.page.etAutreS", { value: data.relances.etudiantsARelancer - data.aRelancer.length })}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {tx("screens.owner.personnes.page.enseignantsSansAffectation")}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {data.relances.enseignantsSansAffectation}
              </span>
            </CardTitle>
            {/*
              Le type de contrat fait toute la valeur de cette liste : un
              permanent sans affectation est un coût fixe dormant, un freelance
              sans affectation ne coûte rien. Les mélanger ne servirait aucune
              décision.
            */}
            <p className="text-xs font-normal text-muted-foreground">
              {tx("screens.common.dont")} <strong>{txn("screens.owner.personnes.page.permanentS", { permanentsSansAffectation: data.relances.permanentsSansAffectation })}</strong> {tx("screens.owner.personnes.page.seulsCeuxLaRepresententUnCout")}
              {!data.relances.coutMesure &&
                (" " + tx("screens.owner.personnes.page.aucunTarifNEtantSaisiCe"))}
            </p>
          </CardHeader>
          <CardContent>
            {data.enseignantsInactifs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {tx("screens.owner.personnes.page.tousLesEnseignantsOntAuMoins")}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tx("screens.common.enseignant")}</TableHead>
                    <TableHead>{tx("screens.owner.personnes.page.contrat")}</TableHead>
                    <TableHead className="text-right">{tx("screens.owner.personnes.page.coutMensuel")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.enseignantsInactifs.slice(0, 10).map((t) => (
                    <TableRow key={t.teacherId}>
                      <TableCell className="font-medium">{t.nom}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {t.contractType ?? "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {/* « non mesuré », jamais 0 : un zéro se lirait
                            « cet enseignant est gratuit ». */}
                        {t.coutMensuel === null ? (
                          <span className="text-xs italic text-muted-foreground">{tx("screens.common.nonMesure")}</span>
                        ) : (
                          formatFcfa(t.coutMensuel)
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {data.relances.enseignantsSansAffectation > data.enseignantsInactifs.length && (
              <p className="mt-2 text-xs text-muted-foreground">
                {tx("screens.owner.personnes.page.et")}{" "}
                {data.relances.enseignantsSansAffectation - data.enseignantsInactifs.length}{" "}{tx("screens.owner.personnes.page.autreS")}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.owner.personnes.page.couvertureDesDonnees")}</CardTitle>
          <p className="text-xs text-muted-foreground font-normal">
            {tx("screens.owner.personnes.page.rattachementsManquantsATraiterAvantToute")}
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 text-sm">
          {[
            {
              label: tx("screens.owner.personnes.page.etudiantsSansParentRattache"),
              value: data.coverage.studentsWithoutParent,
            },
            { label: tx("screens.owner.personnes.page.parentsSansEnfant"), value: data.coverage.parentsWithoutChild },
            {
              label: tx("screens.owner.personnes.page.enseignantsSansCompte"),
              value: data.coverage.teachersWithoutAccount,
            },
            {
              label: tx("screens.owner.personnes.page.etudiantsSansDateDeNaissance"),
              value: data.coverage.studentsWithoutBirthDate,
            },
          ].map((item) => (
            <div key={item.label} className="rounded-lg border p-3">
              <p className="text-2xl font-semibold tabular-nums">{item.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{item.label}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.common.enseignants")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.common.enseignant")}</TableHead>
                <TableHead>{tx("screens.owner.personnes.page.contrat")}</TableHead>
                <TableHead>{tx("screens.common.statut")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.anciennete")}</TableHead>
                <TableHead className="text-right">ECUE</TableHead>
                <TableHead className="text-right">{tx("screens.common.filieres")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.compte")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.teachers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground text-sm">
                    {tx("screens.owner.personnes.page.aucunEnseignant")}
                  </TableCell>
                </TableRow>
              ) : (
                data.teachers.map((t) => (
                  <TableRow key={t.teacherId}>
                    <TableCell className="font-medium">{t.teacherName}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {CONTRACT_LABELS[t.contractType] ?? t.contractType}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{t.status}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {t.seniorityYears === null ? "—" : tx("screens.owner.personnes.page.an", { seniorityYears: t.seniorityYears, value: t.seniorityYears > 1 ? "s" : "" })}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{t.ecueCount}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {t.filiereCount}
                    </TableCell>
                    <TableCell className="text-right">
                      {t.hasUserAccount ? (
                        <span className="text-muted-foreground">{tx("screens.common.oui")}</span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          {tx("screens.common.aucun")}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
