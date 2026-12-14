"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useMemo } from "react";
import {
  AlertTriangle,
  BadgePercent,
  UserCheck,
  Loader2,
  Megaphone,
  Users,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OWNER_PROSPECTION_CANAL_LABELS } from "@ecoledigitale/contracts";
import type { OwnerProspectionCanal } from "@ecoledigitale/contracts";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { useOwnerFilters } from "@/components/owner/filters/owner-filters-context";
import {
  buildProspectionQueryString,
  useOwnerProspection,
} from "@/lib/hooks/use-owner-prospection";
import { StatCard } from "@/components/owner/charts/StatCard";
import { BarChartCard } from "@/components/owner/charts/BarChartCard";
import { LineChartCard } from "@/components/owner/charts/LineChartCard";
import { DonutChartCard } from "@/components/owner/charts/DonutChartCard";
import {
  VIZ_SERIES,
  VIZ_SEQUENTIAL,
  VIZ_STATUS,
  formatFcfa,
  formatFcfaCompact,
  formatPct,
} from "@/components/owner/charts/palette";
import { jourFr, tableOrNote, type OwnerReportContent } from "@/lib/utils/owner-report";

/**
 * Prospection — lecture propriétaire.
 *
 * L'écran d'exploitation vit ailleurs (`/professionnel/admin/prospection`) :
 * on y saisit une provenance, on y règle une commission ligne à ligne. Ici,
 * rien ne se saisit. Trois questions, dans cet ordre :
 *
 *   1. SAIT-ON D'OÙ VIENNENT LES ÉTUDIANTS ? La couverture ouvre la page, avant
 *      toute répartition, parce qu'elle la qualifie. Une part de canal établie
 *      sur un tiers des fiches décrit ce tiers — l'afficher sans le dire
 *      transformerait un trou de saisie en décision marketing.
 *   2. QUEL CANAL RAPPORTE ? Pas « lequel amène le plus de monde » : le tableau
 *      par canal porte l'encaissé, l'encaissé par étudiant et le net après
 *      commission. Un canal qui amène beaucoup d'impayés ne rapporte rien.
 *   3. COMBIEN COÛTENT LES COMMERCIAUX, et combien leur reste-t-il dû ?
 *
 * MAILLE — un étudiant appartient à l'année et à la filière de sa première
 * ouverture de classe, et tout ce qu'il a payé lui reste rattaché, même des
 * années plus tard. Une commission rémunère un étudiant amené : ce coût
 * appartient à la cohorte qui l'a engendré.
 *
 * OÙ NAÎT LA DONNÉE — la provenance se saisit à la création de l'étudiant, et
 * elle y est FACULTATIVE : une fiche créée sans ce bloc reste sans provenance,
 * et rien ne la réclamera ensuite. C'est l'origine mécanique du trou de
 * couverture, et c'est pourquoi le bandeau nomme cet écran plutôt que de dire
 * « saisissez mieux ».
 */

/** Couleur par canal, stable d'un bloc à l'autre de l'écran. */
const CANAL_COLORS: Record<OwnerProspectionCanal, string> = {
  commercial: VIZ_SERIES[0],
  google: VIZ_SERIES[1],
  facebook: VIZ_SERIES[2],
  autre_media: VIZ_SERIES[3],
  connaissance: VIZ_SERIES[4],
  etudiant: VIZ_SERIES[5 % VIZ_SERIES.length],
  autre: VIZ_SEQUENTIAL[1],
  // L'inconnu se lit comme un manque, pas comme un canal de plus.
  non_renseigne: VIZ_STATUS.warning,
};

const canalLabel = (canal: OwnerProspectionCanal): string =>
  OWNER_PROSPECTION_CANAL_LABELS[canal] ?? canal;

const fcfa0 = (n: number | null): string => (n === null ? "—" : formatFcfa(n));

export default function OwnerProspectionPage() {
  const { anneeScolaire, filiereIds, nomClasse } = useOwnerFilters();
  const { data, isLoading, error } = useOwnerProspection(anneeScolaire, filiereIds, nomClasse);

  const queryString = useMemo(
    () => buildProspectionQueryString(anneeScolaire, filiereIds, nomClasse),
    [anneeScolaire, filiereIds, nomClasse]
  );

  /**
   * La couverture ouvre le rapport, comme elle ouvre l'écran : imprimé sans
   * elle, un camembert de canaux se lit comme une vérité d'établissement.
   */
  const construireRapport = (): OwnerReportContent => {
    const d = data!;
    return {
      filename: "prospection",
      orientation: "landscape",
      blocks: [
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Étudiants du périmètre", String(d.couverture.etudiants)],
            [
              "Provenance connue",
              `${d.couverture.renseignes} (${formatPct(d.kpis.couverture)})`,
            ],
            ["Provenance inconnue", String(d.couverture.nonRenseignes)],
            ["Scolarité encaissée", formatFcfa(d.kpis.scolariteEncaissee)],
            [
              "Scolarité non rattachée à un canal",
              formatFcfa(d.couverture.scolariteNonRattachee),
            ],
            ["Étudiants amenés par un commercial", String(d.kpis.viaCommercial)],
            ["Commission acquise", formatFcfa(d.kpis.commissionAcquise)],
            ["Commission versée", formatFcfa(d.kpis.commissionVersee)],
            ["Reste dû aux commerciaux", formatFcfa(d.kpis.commissionDue)],
            ["Taux effectif consenti", formatPct(d.kpis.tauxEffectif)],
          ],
        },
        ...(d.couverture.representative
          ? []
          : [
              {
                kind: "note" as const,
                text:
                  `Provenance connue pour ${d.couverture.renseignes} étudiant(s) sur ` +
                  `${d.couverture.etudiants}. La répartition par canal ci-dessous décrit ` +
                  `cette part-là, pas l'établissement. La provenance se renseigne à la ` +
                  `création de la fiche de l'étudiant, où elle est facultative.`,
              },
            ]),
        { kind: "heading", text: "Par canal", level: 1 },
        tableOrNote(
          [
            { header: "Canal" },
            { header: "Étudiants", width: 24, align: "right" },
            { header: "Part", width: 20, align: "right" },
            { header: "Scolarité encaissée", width: 38, align: "right" },
            { header: "Par étudiant", width: 32, align: "right" },
            { header: "Commission", width: 32, align: "right" },
            { header: "Net", width: 38, align: "right" },
          ],
          d.parCanal.map((c) => [
            canalLabel(c.canal),
            String(c.etudiants),
            formatPct(c.part),
            formatFcfa(c.scolariteEncaissee),
            fcfa0(c.scolariteParEtudiant),
            formatFcfa(c.commissionAcquise),
            formatFcfa(c.net),
          ]),
          "Aucun étudiant dans le périmètre."
        ),
        { kind: "heading", text: "Commerciaux", level: 1 },
        tableOrNote(
          [
            { header: "Commercial" },
            { header: "Étudiants", width: 24, align: "right" },
            { header: "Scolarité encaissée", width: 38, align: "right" },
            { header: "Commission acquise", width: 36, align: "right" },
            { header: "Versée", width: 32, align: "right" },
            { header: "Reste dû", width: 32, align: "right" },
            { header: "Taux effectif", width: 26, align: "right" },
          ],
          d.commerciaux.map((c) => [
            c.actif ? c.nom : `${c.nom} (inactif)`,
            String(c.etudiants),
            formatFcfa(c.scolariteEncaissee),
            formatFcfa(c.commissionAcquise),
            formatFcfa(c.commissionVersee),
            formatFcfa(c.solde),
            formatPct(c.tauxEffectif),
          ]),
          "Aucun commercial n'a amené d'étudiant dans ce périmètre."
        ),
        { kind: "heading", text: "Dette de commissions", level: 1 },
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Montant dû", formatFcfa(d.dette.total)],
            ["Lignes à régler", String(d.dette.lignes)],
            ["Commerciaux concernés", String(d.dette.commerciaux)],
            [
              "Plus ancien encaissement dû",
              d.dette.plusAncienne
                ? `${jourFr(d.dette.plusAncienne)} (${d.dette.ageJours} jour(s))`
                : "—",
            ],
          ],
        },
        { kind: "heading", text: "Arrivées par mois", level: 1 },
        tableOrNote(
          [
            { header: "Mois" },
            { header: "Total", width: 22, align: "right" },
            { header: "Commercial", width: 28, align: "right" },
            { header: "Médias", width: 24, align: "right" },
            { header: "Bouche-à-oreille", width: 34, align: "right" },
            { header: "Autre / inconnu", width: 32, align: "right" },
          ],
          d.parMois.map((m) => [
            m.mois,
            String(m.total),
            String(m.commercial),
            String(m.medias),
            String(m.boucheAOreille),
            String(m.autre),
          ]),
          "Aucune ouverture de classe ne date les étudiants du périmètre."
        ),
        ...(d.etudiantsSansDate > 0
          ? [
              {
                kind: "note" as const,
                text:
                  `${d.etudiantsSansDate} étudiant(s) n'apparaissent pas dans les ` +
                  `arrivées mensuelles : aucune ouverture de classe ne les date. Ils ` +
                  `restent comptés dans les effectifs et les encaissements.`,
              },
            ]
          : []),
      ],
    };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
        {tx("screens.owner.prospection.page.chargementDeLaProspection")}
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="max-w-lg border-red-200 bg-red-50">
        <CardHeader>
          <CardTitle className="text-base text-red-800">{tx("screens.common.erreur")}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-red-700">
          {error instanceof Error ? error.message : tx("screens.common.impossibleDeChargerLesDonnees")}
        </CardContent>
      </Card>
    );
  }

  const cov = data.couverture;
  const detteTone = data.dette.total > 0 ? VIZ_STATUS.warning : undefined;
  const rendementCommercial = data.parCanal.find((c) => c.canal === "commercial") ?? null;

  return (
    <div className="space-y-8">
      <OwnerPageHeader
        title={tx("screens.common.prospectionCommissions")}
        pdf={construireRapport}
        csv={{
          endpoint: "/api/v1/owner/prospection/export",
          queryString,
          filename: "prospection.csv",
        }}
      />

      {!cov.representative && cov.etudiants > 0 ? (
        <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
          <CardContent className="flex gap-3 p-4 text-sm">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
              aria-hidden
            />
            <div className="space-y-1">
              <p className="font-medium text-amber-900 dark:text-amber-200">
                {txn("screens.owner.prospection.page.laProvenanceNEstConnueQue", { renseignes: cov.renseignes, etudiants: cov.etudiants })}
              </p>
              <p className="text-amber-800 dark:text-amber-300">
                {txn("screens.owner.prospection.page.toutCeQuiSuitDecritCette", { nonRenseignes: cov.nonRenseignes, scolariteNonRattachee: formatFcfa(cov.scolariteNonRattachee) })}
              </p>
              <p className="text-amber-800 dark:text-amber-300">
                {tx("screens.owner.prospection.page.laProvenanceSeRenseigne")} <strong>{tx("screens.owner.prospection.page.aLaCreationDeLaFiche")}</strong>{tx("screens.owner.prospection.page.dansLeBlocProvenanceDe")}{" "}
                <span className="font-medium">{tx("screens.owner.prospection.page.scolariteNouvelEtudiant")}</span> {tx("screens.owner.prospection.page.etElleYEstFacultativeUne")}{" "}
                <span className="font-medium">{tx("screens.owner.prospection.page.prospectionProvenances")}</span>.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={tx("screens.owner.prospection.page.provenanceConnue")}
          value={formatPct(data.kpis.couverture)}
          hint={tx("screens.owner.prospection.page.surEtudiants", { renseignes: cov.renseignes, etudiants: cov.etudiants })}
          icon={Users}
        />
        <StatCard
          label={tx("screens.common.amenesParUnCommercial")}
          value={String(data.kpis.viaCommercial)}
          hint={
            cov.renseignes > 0
              ? tx("screens.owner.prospection.page.desProvenancesConnues", { formatPct: formatPct(
                  Math.round((data.kpis.viaCommercial * 1000) / cov.renseignes) / 10
                ) })
              : tx("screens.owner.prospection.page.aucuneProvenanceRenseignee")
          }
          icon={UserCheck}
        />
        <StatCard
          label={tx("screens.common.scolariteEncaissee")}
          value={formatFcfa(data.kpis.scolariteEncaissee)}
          hint={tx("screens.owner.prospection.page.ligneScolariteDuBaremePaiementsConfirmes")}
          icon={Wallet}
        />
        <StatCard
          label={tx("screens.owner.prospection.page.resteDuAuxCommerciaux")}
          value={formatFcfa(data.kpis.commissionDue)}
          hint={
            data.dette.lignes > 0
              ? tx("screens.owner.prospection.page.ligneSCommercialAux", { lignes: data.dette.lignes, commerciaux: data.dette.commerciaux })
              : tx("screens.common.toutEstRegle")
          }
          icon={BadgePercent}
          deltaPolarity="lower-is-better"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DonutChartCard
          title={tx("screens.owner.prospection.page.dOuViennentLesEtudiants")}
          slices={data.parCanal.map((c) => ({
            key: c.canal,
            label: canalLabel(c.canal),
            value: c.etudiants,
            color: CANAL_COLORS[c.canal],
          }))}
          centerLabel={tx("screens.common.etudiants3")}
          centerValue={String(cov.etudiants)}
        />

        <BarChartCard
          title={tx("screens.common.ceQueRapporteChaqueCanal")}
          data={data.parCanal.map((c) => ({
            canal: canalLabel(c.canal),
            net: Math.round(c.net),
          }))}
          categoryKey="canal"
          orientation="horizontal"
          height={Math.max(220, data.parCanal.length * 30 + 60)}
          series={[{ key: "net", label: tx("screens.owner.prospection.page.netEncaisse"), color: VIZ_SEQUENTIAL[2] }]}
          valueFormatter={formatFcfa}
          axisFormatter={formatFcfaCompact}
        />

        <LineChartCard
          className="lg:col-span-2"
          title={tx("screens.common.arriveesParMois")}
          data={data.parMois.map((m) => ({
            mois: m.mois,
            commercial: m.commercial,
            medias: m.medias,
            bouche: m.boucheAOreille,
            autre: m.autre,
          }))}
          categoryKey="mois"
          height={260}
          series={[
            { key: "commercial", label: tx("screens.common.commercial"), color: VIZ_SERIES[0] },
            { key: "medias", label: tx("screens.common.medias"), color: VIZ_SERIES[1] },
            { key: "bouche", label: tx("screens.common.boucheAOreille"), color: VIZ_SERIES[2] },
            { key: "autre", label: tx("screens.owner.prospection.page.autreInconnu"), color: VIZ_STATUS.warning },
          ]}
          footnote={
            data.etudiantsSansDate > 0
              ? tx("screens.owner.prospection.page.etudiantSManquentACetteCourbe", { etudiantsSansDate: data.etudiantsSansDate })
              : undefined
          }
        />
      </div>

      {/*
        Le rendement ne se détaille que pour « Commercial IPAM ». Les autres
        canaux n'engagent aucune dépense : leur commission est nulle par
        construction et leur « net » retombe donc sur l'encaissé, colonne pour
        colonne. Leurs effectifs et leurs parts restent lisibles sur le
        camembert ci-dessus.
      */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.owner.prospection.page.rendementDuCanalCommercial")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.common.canal")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.etudiants")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.prospection.page.part")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.scolariteEncaissee")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.parEtudiant")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.commission")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.prospection.page.netPourLEcole")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rendementCommercial === null ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-sm text-muted-foreground">
                    {tx("screens.owner.prospection.page.aucunEtudiantAmeneParUnCommercial")}
                  </TableCell>
                </TableRow>
              ) : (
                <TableRow>
                  <TableCell className="font-medium">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: CANAL_COLORS.commercial }}
                        aria-hidden
                      />
                      {canalLabel("commercial")}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {rendementCommercial.etudiants}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatPct(rendementCommercial.part)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatFcfa(rendementCommercial.scolariteEncaissee)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fcfa0(rendementCommercial.scolariteParEtudiant)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {rendementCommercial.commissionAcquise > 0
                      ? formatFcfa(rendementCommercial.commissionAcquise)
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatFcfa(rendementCommercial.net)}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Megaphone className="h-4 w-4 opacity-70" aria-hidden />
            {tx("screens.common.commerciaux")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border p-3">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                {tx("screens.common.commissionAcquise")}
              </div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {formatFcfa(data.kpis.commissionAcquise)}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {txn("screens.owner.prospection.page.tauxEffectifConsenti", { tauxEffectif: formatPct(data.kpis.tauxEffectif) })}
              </div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                {tx("screens.owner.prospection.page.dejaVersee")}
              </div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {formatFcfa(data.kpis.commissionVersee)}
              </div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                {tx("screens.common.resteDu")}
              </div>
              <div
                className="mt-1 text-xl font-semibold tabular-nums"
                style={detteTone ? { color: detteTone } : undefined}
              >
                {formatFcfa(data.dette.total)}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {data.dette.plusAncienne
                  ? tx("screens.owner.prospection.page.plusAncienEncaissementDuJ", { plusAncienne: jourFr(data.dette.plusAncienne), ageJours: data.dette.ageJours })
                  : tx("screens.owner.prospection.page.aucuneLigneEnAttente")}
              </div>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.common.commercial")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.etudiants")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.scolariteEncaissee")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.commissionAcquise")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.versee")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.resteDu")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.prospection.page.tauxEffectif")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.commerciaux.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-sm text-muted-foreground">
                    {tx("screens.owner.prospection.page.aucunCommercialNAAmeneD")}
                  </TableCell>
                </TableRow>
              ) : (
                data.commerciaux.map((c) => (
                  <TableRow key={c.commercialId}>
                    <TableCell className="font-medium">
                      {c.nom}
                      {c.actif ? null : (
                        <span className="ml-2 text-xs text-muted-foreground">{tx("screens.owner.prospection.page.inactif")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{c.etudiants}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatFcfa(c.scolariteEncaissee)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatFcfa(c.commissionAcquise)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatFcfa(c.commissionVersee)}
                    </TableCell>
                    <TableCell
                      className="text-right font-medium tabular-nums"
                      style={c.solde > 0 ? { color: VIZ_STATUS.warning } : undefined}
                    >
                      {formatFcfa(c.solde)}
                      {c.lignesDues > 0 ? (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          ({c.lignesDues})
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPct(c.tauxEffectif)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <p className="text-xs text-muted-foreground">
            {tx("screens.owner.prospection.page.entreParenthesesLeNombreDEncaissements")}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
