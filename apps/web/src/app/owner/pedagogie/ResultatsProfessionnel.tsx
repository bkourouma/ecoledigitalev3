"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useMemo, useState } from "react";
import { Loader2, Award, GaugeCircle, GraduationCap, RefreshCcw, FileCheck2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useOwnerPedagogie, buildQueryString } from "@/lib/hooks/use-owner-pedagogie";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { tableOrNote, type OwnerReportContent } from "@/lib/utils/owner-report";
import { useOwnerFilters } from "@/components/owner/filters/owner-filters-context";
import { StatCard } from "@/components/owner/charts/StatCard";
import { ChartCard } from "@/components/owner/charts/ChartCard";
import { BarChartCard } from "@/components/owner/charts/BarChartCard";
import { LineChartCard } from "@/components/owner/charts/LineChartCard";
import {
  VIZ_STATUS,
  VIZ_SEQUENTIAL,
  formatPct,
  seriesColorFor,
  VIZ_MAX_SERIES,
} from "@/components/owner/charts/palette";
import type { OwnerUeCategorie } from "@ecoledigitale/contracts";


const CATEGORIE_LABELS: Record<OwnerUeCategorie, string> = {
  get fondamentale() { return tx("screens.common.fondamentale"); },
  get specialite() { return tx("screens.common.specialite"); },
  get culture_generale() { return tx("screens.common.cultureGenerale"); },
};

export function ResultatsProfessionnel() {
  // Année, filières, semestre et catégorie viennent tous de la barre globale.
  // Ne reste ici que le statut des sessions : il ne concerne que cet écran, et
  // le hisser dans la barre l'afficherait, inerte, sur douze autres.
  //
  // L'invalidation du semestre au changement de filière est faite par le
  // contexte lui-même : chaque page n'a plus à s'en souvenir — ni à l'oublier.
  const { anneeScolaire, filiereIds, semestreId, nomClasse, categorie, options: filters } =
    useOwnerFilters();
  const [statut, setStatut] = useState<"en_cours" | "termine" | "tous">("tous");

  const params = useMemo(
    () => ({
      anneeScolaire,
      filiereIds: filiereIds.length > 0 ? filiereIds : undefined,
      semestreId,
      nomClasse: nomClasse ?? undefined,
      statut,
      categorie: categorie as OwnerUeCategorie | undefined,
    }),
    [anneeScolaire, filiereIds, semestreId, nomClasse, statut, categorie]
  );

  const { data, isLoading, error } = useOwnerPedagogie(params);

  /**
   * Les ECUE les plus échouées viennent tôt dans le document : ce sont elles
   * qui appellent une décision — changer d'enseignant, dédoubler, revoir le
   * volume horaire. Les moyennes globales, elles, ne se décident pas.
   */
  const construireRapport = (): OwnerReportContent => {
    const d = data!;
    return {
      filename: "resultats-professionnel",
      blocks: [
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Bulletins pris en compte", String(d.kpis.bulletinCount)],
            ["Taux de réussite", `${d.kpis.successRate.toFixed(1)} %`],
            ["Moyenne générale", d.kpis.averageGrade.toFixed(2)],
            [
              "Crédits validés",
              `${d.kpis.creditsValidated} / ${d.kpis.creditsTotal} (${d.kpis.creditsRate.toFixed(
                1
              )} %)`,
            ],
            ["Part de rattrapage", `${d.kpis.retakeRate.toFixed(1)} %`],
            ["Bulletins définitifs", `${d.kpis.finalBulletinRate.toFixed(1)} %`],
            [
              "Validations obtenues en session 2",
              `${d.session2.validatedSession2} sur ${d.session2.validatedTotal} (${d.session2.rate.toFixed(
                1
              )} %)`,
            ],
          ],
        },
        { kind: "heading", text: "ECUE les plus échouées", level: 1 },
        tableOrNote(
          [
            { header: "Code", width: 28 },
            { header: "ECUE" },
            { header: "Évalués", width: 26, align: "right" },
            { header: "Échecs", width: 26, align: "right" },
            { header: "Notes éliminatoires", width: 40, align: "right" },
            { header: "Taux d'échec", width: 34, align: "right" },
          ],
          d.topFailedEcue.map((e) => [
            e.code,
            e.libelle,
            String(e.evaluated),
            String(e.failed),
            String(e.eliminated),
            `${e.failRate.toFixed(1)} %`,
          ]),
          "Aucune ECUE évaluée sur ce périmètre."
        ),
        { kind: "heading", text: "Décisions par filière", level: 1 },
        tableOrNote(
          [
            { header: "Filière" },
            { header: "Admis", width: 26, align: "right" },
            { header: "Rattrapage", width: 32, align: "right" },
            { header: "Ajournés", width: 28, align: "right" },
            { header: "Total", width: 26, align: "right" },
          ],
          d.decisionsByFiliere.map((f) => [
            f.filiereName,
            String(f.admis),
            String(f.rattrapage),
            String(f.ajourne),
            String(f.total),
          ]),
          "Aucune décision de jury sur ce périmètre.",
          [
            "Total",
            String(d.decisionsByFiliere.reduce((s, f) => s + f.admis, 0)),
            String(d.decisionsByFiliere.reduce((s, f) => s + f.rattrapage, 0)),
            String(d.decisionsByFiliere.reduce((s, f) => s + f.ajourne, 0)),
            String(d.decisionsByFiliere.reduce((s, f) => s + f.total, 0)),
          ]
        ),
        {
          kind: "note",
          text: "Un semestre est validé quand toutes ses UE le sont — la règle appliquée par le service de bulletins, et non le seuil de 20 crédits.",
        },
        { kind: "heading", text: "Moyennes par semestre et par filière", level: 1 },
        tableOrNote(
          [
            { header: "Semestre", width: 40 },
            { header: "Filière" },
            { header: "Étudiants", width: 30, align: "right" },
            { header: "Moyenne", width: 30, align: "right" },
          ],
          d.averagesBySemestre.map((s) => [
            s.semestreLabel,
            s.filiereName,
            String(s.studentCount),
            s.averageGrade.toFixed(2),
          ]),
          "Aucun semestre noté sur ce périmètre."
        ),
        { kind: "heading", text: "Distribution des moyennes", level: 1 },
        tableOrNote(
          [{ header: "Tranche" }, { header: "Étudiants", width: 30, align: "right" }],
          d.gradeDistribution.map((g) => [g.bucket, String(g.count)]),
          "Aucune moyenne de session calculée."
        ),
        { kind: "pageBreak" },
        { kind: "heading", text: "Santé par UE", level: 1 },
        tableOrNote(
          [
            { header: "Code", width: 26 },
            { header: "Unité d'enseignement" },
            { header: "Filière", width: 42 },
            { header: "Catégorie", width: 30 },
            { header: "Étudiants", width: 26, align: "right" },
            { header: "Moyenne", width: 26, align: "right" },
            { header: "Validation", width: 28, align: "right" },
            { header: "Éliminés", width: 26, align: "right" },
            { header: "Session 2", width: 28, align: "right" },
          ],
          d.ueHealth.map((u) => [
            u.code,
            u.libelle,
            u.filiereName,
            u.categorie ? CATEGORIE_LABELS[u.categorie] : "—",
            String(u.studentCount),
            u.averageGrade === null ? "—" : u.averageGrade.toFixed(2),
            `${u.validationRate.toFixed(1)} %`,
            `${u.eliminatedRate.toFixed(1)} %`,
            `${u.session2Rate.toFixed(1)} %`,
          ]),
          "Aucune UE évaluée sur ce périmètre."
        ),
      ],
    };
  };

  // Ordre de référence des filières : fixé par le référentiel, pas par les données
  // renvoyées — c'est ce qui garantit qu'une filière garde sa couleur quand un
  // filtre en retire d'autres.
  const filiereOrder = useMemo(
    () => (filters?.filieres ?? []).map((f) => f.id),
    [filters]
  );

  /**
   * Pivot pour la courbe multi-séries : une ligne par semestre, une colonne par
   * filière. Ce n'est pas un calcul de KPI — juste une mise en forme du résultat
   * déjà agrégé par SQL.
   */
  const semestreSeries = useMemo(() => {
    if (!data) return { rows: [], series: [] };
    const labels: string[] = [];
    const byLabel = new Map<string, Record<string, unknown>>();
    const filieres = new Map<string, string>();

    for (const r of data.averagesBySemestre) {
      if (!byLabel.has(r.semestreLabel)) {
        byLabel.set(r.semestreLabel, { semestre: r.semestreLabel });
        labels.push(r.semestreLabel);
      }
      byLabel.get(r.semestreLabel)![r.filiereId] = r.averageGrade;
      filieres.set(r.filiereId, r.filiereName);
    }

    const series = [...filieres.entries()]
      .filter(([id]) => filiereOrder.indexOf(id) < VIZ_MAX_SERIES)
      .map(([id, name]) => ({
        key: id,
        label: name,
        color: seriesColorFor(id, filiereOrder),
      }));

    return { rows: labels.map((l) => byLabel.get(l)!), series };
  }, [data, filiereOrder]);

  const failedRows = useMemo(() => {
    if (!data) return [];
    return data.topFailedEcue.map((e) => ({
      label: `${e.code} — ${e.libelle}`,
      // Segments disjoints : leur somme vaut `failed`, sinon on compterait
      // deux fois les notes éliminatoires.
      echecs: e.failed - e.eliminated,
      eliminatoires: e.eliminated,
      failRate: e.failRate,
      evaluated: e.evaluated,
    }));
  }, [data]);

  const distributionRows = useMemo(
    () => (data ? data.gradeDistribution.map((d) => ({ tranche: d.bucket, effectif: d.count })) : []),
    [data]
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
        <Loader2 className="h-6 w-6 animate-spin" />
        {tx("screens.owner.pedagogie.resultatsProfessionnel.chargementDuPilotagePedagogique")}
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

  const noBulletins = data.kpis.bulletinCount === 0;

  return (
    <div className="space-y-8">
      <OwnerPageHeader
        title={tx("screens.owner.pedagogie.resultatsProfessionnel.notesBulletinsProfessionnel")}
        question={tx("screens.owner.pedagogie.resultatsProfessionnel.estCeQueMesEtudiantsValident")}
        precision={tx("screens.owner.pedagogie.resultatsProfessionnel.moduleProfessionnelLmdLesIndicateursSont")}
        pdf={construireRapport}
        csv={{
          endpoint: "/api/v1/owner/pedagogie/export",
          queryString: buildQueryString(params),
          filename: "resultats-professionnel.csv",
        }}
      />

      {/*
        Année, filières, semestre et catégorie d'UE sont portés par la barre de
        filtre globale. Ne subsiste ici que le statut des sessions : il n'a de
        sens que sur cet écran, et le hisser dans la barre l'afficherait, inerte,
        sur les douze autres.
      */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] space-y-1.5">
          <Label className="text-xs text-muted-foreground">{tx("screens.owner.pedagogie.resultatsProfessionnel.statutDesSessions")}</Label>
          <Select value={statut} onValueChange={(v) => setStatut(v as typeof statut)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="tous">{tx("screens.common.toutes")}</SelectItem>
              <SelectItem value="en_cours">{tx("screens.common.enCours")}</SelectItem>
              <SelectItem value="termine">{tx("screens.common.terminees")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {noBulletins ? (
        <Card className="border-amber-200/80 bg-amber-50/40 dark:bg-amber-950/20">
          <CardContent className="py-6 text-sm">
            {tx("screens.owner.pedagogie.resultatsProfessionnel.aucunBulletinSurCePerimetreLes")}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label={tx("screens.common.tauxDeReussite")}
          value={formatPct(data.kpis.successRate)}
          hint={`${data.kpis.bulletinCount} bulletins`}
          icon={Award}
        />
        <StatCard
          label={tx("screens.common.moyenneGenerale")}
          value={`${data.kpis.averageGrade.toFixed(2)} / 20`}
          hint={tx("screens.owner.pedagogie.resultatsProfessionnel.moyenneDesMoyennesDeSession")}
          icon={GraduationCap}
        />
        <StatCard
          label={tx("screens.common.creditsValides")}
          value={formatPct(data.kpis.creditsRate)}
          hint={tx("screens.owner.pedagogie.resultatsProfessionnel.credits", { creditsValidated: data.kpis.creditsValidated, creditsTotal: data.kpis.creditsTotal })}
          icon={GaugeCircle}
        />
        <StatCard
          label={tx("screens.owner.pedagogie.resultatsProfessionnel.tauxDeRattrapage")}
          value={formatPct(data.kpis.retakeRate)}
          hint={tx("screens.owner.pedagogie.resultatsProfessionnel.decisionRattrapage")}
          icon={RefreshCcw}
          deltaPolarity="lower-is-better"
        />
        <StatCard
          label={tx("screens.owner.pedagogie.resultatsProfessionnel.bulletinsDefinitifs")}
          value={formatPct(data.kpis.finalBulletinRate)}
          hint={tx("screens.owner.pedagogie.resultatsProfessionnel.resteEnProvisoireAuDela")}
          icon={FileCheck2}
        />
      </div>

      <BarChartCard
        title={tx("screens.owner.pedagogie.resultatsProfessionnel.decisionsParFiliere")}
        subtitle={tx("screens.owner.pedagogie.resultatsProfessionnel.unSemestreEstValideQuandToutes")}
        data={data.decisionsByFiliere.map((d) => ({
          filiere: d.filiereName,
          admis: d.admis,
          rattrapage: d.rattrapage,
          ajourne: d.ajourne,
        }))}
        categoryKey="filiere"
        stacked
        height={320}
        series={[
          { key: "admis", label: tx("screens.common.admis"), color: VIZ_STATUS.good },
          { key: "rattrapage", label: tx("screens.common.rattrapage"), color: VIZ_STATUS.warning },
          { key: "ajourne", label: tx("screens.common.ajourne"), color: VIZ_STATUS.critical },
        ]}
      />

      <LineChartCard
        title={tx("screens.owner.pedagogie.resultatsProfessionnel.evolutionDeLaMoyenneParSemestre")}
        subtitle={tx("screens.owner.pedagogie.resultatsProfessionnel.uneSerieParFiliereLesSemestres")}
        data={semestreSeries.rows}
        categoryKey="semestre"
        series={semestreSeries.series}
        yDomain={[0, 20]}
        height={320}
        valueFormatter={(v) => `${v.toFixed(2)} / 20`}
        footnote={
          filiereOrder.length > VIZ_MAX_SERIES
            ? tx("screens.owner.pedagogie.resultatsProfessionnel.seulesLesPremieresFilieresSontTracees", { vizMaxSeries: VIZ_MAX_SERIES })
            : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <BarChartCard
          className="lg:col-span-2"
          title={tx("screens.owner.pedagogie.resultatsProfessionnel.ecueLesPlusEchouees")}
          subtitle={tx("screens.owner.pedagogie.resultatsProfessionnel.partDeResultatsNonValidesLes")}
          data={failedRows}
          categoryKey="label"
          orientation="horizontal"
          stacked
          height={Math.max(240, failedRows.length * 28 + 60)}
          series={[
            { key: "echecs", label: tx("screens.owner.pedagogie.resultatsProfessionnel.echecsNote10"), color: VIZ_STATUS.serious },
            { key: "eliminatoires", label: tx("screens.owner.pedagogie.resultatsProfessionnel.eliminatoiresNote5"), color: VIZ_STATUS.critical },
          ]}
        />

        <ChartCard
          title={tx("screens.owner.pedagogie.resultatsProfessionnel.poidsDeLaSession2")}
          subtitle={tx("screens.owner.pedagogie.resultatsProfessionnel.partDesValidationsDEcueObtenues")}
          isEmpty={data.session2.validatedTotal === 0}
        >
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-semibold tabular-nums">
              {formatPct(data.session2.rate)}
            </span>
            <span className="text-sm text-muted-foreground">
              {txn("screens.owner.pedagogie.resultatsProfessionnel.surValidations", { validatedSession2: data.session2.validatedSession2, validatedTotal: data.session2.validatedTotal })}
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, Math.max(0, data.session2.rate))}%`,
                background: VIZ_STATUS.warning,
              }}
            />
          </div>
        </ChartCard>

        <BarChartCard
          title={tx("screens.owner.pedagogie.resultatsProfessionnel.distributionDesMoyennes")}
          subtitle={tx("screens.owner.pedagogie.resultatsProfessionnel.repartitionDesMoyennesDeSessionLes")}
          data={distributionRows}
          categoryKey="tranche"
          height={260}
          series={[{ key: "effectif", label: tx("screens.common.etudiants"), color: VIZ_SEQUENTIAL[2] }]}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.owner.pedagogie.resultatsProfessionnel.santeParUe")}</CardTitle>
          <p className="text-xs text-muted-foreground font-normal">
            {tx("screens.owner.pedagogie.resultatsProfessionnel.trieeParTauxDeValidationCroissant")}
          </p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>UE</TableHead>
                <TableHead>{tx("screens.common.filiere")}</TableHead>
                <TableHead>{tx("screens.common.categorie")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.etudiants")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.moyenne")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.validation")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.pedagogie.resultatsProfessionnel.eliminatoires")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.session2")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.ueHealth.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-muted-foreground text-sm">
                    {tx("screens.owner.pedagogie.resultatsProfessionnel.aucunResultatDUeSurCe")}
                  </TableCell>
                </TableRow>
              ) : (
                data.ueHealth.map((u) => (
                  <TableRow key={u.ueId}>
                    <TableCell className="font-medium">
                      {u.code} — {u.libelle}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{u.filiereName}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {u.categorie ? CATEGORIE_LABELS[u.categorie] : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{u.studentCount}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {u.averageGrade === null ? "—" : u.averageGrade.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPct(u.validationRate)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPct(u.eliminatedRate)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPct(u.session2Rate)}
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
