"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@ecoledigitale/ui";
import { AlertTriangle, Compass, Loader2, Radar } from "lucide-react";
import { StatCard } from "@/components/owner/charts/StatCard";
import { BarChartCard } from "@/components/owner/charts/BarChartCard";
import { DonutChartCard } from "@/components/owner/charts/DonutChartCard";
import { VIZ_SERIES, VIZ_STATUS, formatFcfa } from "@/components/owner/charts/palette";
import { useProspectionDashboard } from "@/lib/hooks/use-prospection";
import { PROVENANCE_CANAL_LABELS } from "@ecoledigitale/contracts";
import { formatAmountFCFA } from "@/lib/utils";

/**
 * Tableau de bord de la prospection — d'où viennent les étudiants, ce que
 * chaque canal rapporte, et ce qui reste dû aux commerciaux.
 *
 * L'axe du temps date l'étudiant par le DÉBUT DE SA PREMIÈRE CLASSE, pas par la
 * date de saisie de sa fiche : sur une base reprise, toutes les fiches portent
 * le même horodatage et la courbe se tasserait sur un seul mois.
 */

/** Quatre familles pour l'histogramme : un canal par barre serait illisible. */
const FAMILLES = [
  { key: "commercial", get label() { return tx("screens.common.commerciaux"); }, color: VIZ_SERIES[0] },
  { key: "medias", get label() { return tx("screens.professionnel.admin.prospection.page.mediasGoogleFacebookRadioTeleJournal"); }, color: VIZ_SERIES[1] },
  { key: "bouche_a_oreille", get label() { return tx("screens.common.boucheAOreille"); }, color: VIZ_SERIES[2] },
  { key: "autre", get label() { return tx("screens.common.autre"); }, color: VIZ_SERIES[3] },
];

function moisLabel(mois: string): string {
  const [annee, m] = mois.split("-");
  const date = new Date(Number(annee), Number(m) - 1, 1);
  return isNaN(date.getTime())
    ? mois
    : date.toLocaleDateString(formatLocale(), { month: "short", year: "2-digit" });
}

export default function ProspectionDashboardPage() {
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const query = useProspectionDashboard({
    date_debut: dateDebut || undefined,
    date_fin: dateFin || undefined,
  });
  const data = query.data;

  const parMois = useMemo(
    () =>
      (data?.par_mois ?? []).map((m) => ({
        mois: moisLabel(m.mois),
        commercial: m.commercial,
        medias: m.medias,
        bouche_a_oreille: m.bouche_a_oreille,
        autre: m.autre,
      })),
    [data?.par_mois]
  );

  const slices = useMemo(
    () =>
      (data?.par_canal ?? []).map((c) => ({
        key: c.canal,
        label: PROVENANCE_CANAL_LABELS[c.canal],
        value: c.etudiants,
      })),
    [data?.par_canal]
  );

  const tauxRenseigne =
    data && data.total_etudiants > 0 ? (data.renseignes / data.total_etudiants) * 100 : 0;

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
        <div>
          <h1 className="font-bold bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent flex items-center gap-2 whitespace-nowrap text-2xl leading-tight md:text-3xl">
            <Radar className="h-7 w-7 text-indigo-500" />
            {tx("screens.common.prospection")}
          </h1>
          <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
            {tx("screens.professionnel.admin.prospection.page.dOuViennentLesEtudiantsEt")}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="text-xs font-medium text-muted-foreground">{tx("screens.common.du2")}</label>
            <Input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">{tx("screens.common.au")}</label>
            <Input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} />
          </div>
          <Link href="/professionnel/admin/prospection/provenances">
            <Button variant="outline">
              <Compass className="h-4 w-4 mr-2" />
              {tx("screens.professionnel.admin.prospection.page.provenances")}
            </Button>
          </Link>
        </div>
      </div>

      {query.isLoading ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
          {tx("screens.common.chargement")}
        </p>
      ) : query.isError ? (
        <p className="py-16 text-center text-sm text-red-600">
          <AlertTriangle className="h-4 w-4 inline mr-2" />
          {(query.error as Error)?.message ?? tx("screens.common.chargementImpossible")}
        </p>
      ) : data ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label={tx("screens.common.etudiants")}
              value={String(data.total_etudiants)}
              hint={tx("screens.professionnel.admin.prospection.page.toutesLesFichesEtudiantsDeL")}
            />
            <StatCard
              label={tx("screens.professionnel.admin.prospection.page.provenanceRenseignee")}
              value={`${Math.round(tauxRenseigne)} %`}
              hint={tx("screens.professionnel.admin.prospection.page.renseigneesSansProvenance", { renseignes: data.renseignes, non_renseignes: data.non_renseignes })}
            />
            <StatCard
              label={tx("screens.common.amenesParUnCommercial")}
              value={String(data.via_commercial)}
              hint={tx("screens.professionnel.admin.prospection.page.seulCanalOuvrantDroitACommission")}
            />
            <StatCard
              label={tx("screens.professionnel.admin.prospection.page.commissionsDues")}
              value={formatAmountFCFA(Math.round(data.commission_due))}
              hint={tx("screens.professionnel.admin.prospection.page.acquisVerses", { formatAmountFCFA: formatAmountFCFA(Math.round(data.commission_acquise)), formatAmountFCFA2: formatAmountFCFA(
                Math.round(data.commission_versee)
              ) })}
            />
          </div>

          {/* Information, pas alerte : ne pas avoir de provenance est un cas
              normal — tous les étudiants ne sont pas venus par quelqu'un. */}
          {data.non_renseignes > 0 && (
            <div className="rounded-md border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
              {txn("screens.professionnel.admin.prospection.page.lesChiffresCiDessousNePortent", { renseignes: data.renseignes, value: data.renseignes > 1 ? "s" : "", non_renseignes: data.non_renseignes, value2: data.non_renseignes > 1 ? "s" : "", value3: data.non_renseignes > 1 ? (" " + tx("screens.professionnel.admin.prospection.page.ont")) : " a" })}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <DonutChartCard
              title={tx("screens.professionnel.admin.prospection.page.repartitionParProvenance")}
              subtitle={tx("screens.professionnel.admin.prospection.page.nombreDEtudiantsParCanalDeclare")}
              slices={slices}
              centerLabel={tx("screens.professionnel.admin.prospection.page.renseignes")}
              centerValue={String(data.renseignes)}
              footnote={tx("screens.professionnel.admin.prospection.page.lesFichesSansProvenanceNeSont")}
            />
            <BarChartCard
              title={tx("screens.common.arriveesParMois")}
              subtitle={tx("screens.professionnel.admin.prospection.page.etudiantsDatesParLeDebutDe")}
              data={parMois}
              categoryKey="mois"
              stacked
              series={FAMILLES}
              footnote={tx("screens.professionnel.admin.prospection.page.unEtudiantSansClasseOuverteN")}
            />
          </div>

          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="text-base">{tx("screens.common.ceQueRapporteChaqueCanal")}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {tx("screens.professionnel.admin.prospection.page.ligneScolariteDuBaremeEffectivementEncaissee")}
              </p>
            </CardHeader>
            <CardContent>
              {data.par_canal.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {tx("screens.professionnel.admin.prospection.page.aucuneProvenanceRenseigneePourLInstant")}
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="py-2 pr-3">{tx("screens.common.canal")}</th>
                      <th className="py-2 pr-3 text-right">{tx("screens.common.etudiants")}</th>
                      <th className="py-2 pr-3 text-right">{tx("screens.common.scolariteEncaissee")}</th>
                      <th className="py-2 text-right">{tx("screens.professionnel.admin.prospection.page.encaisseParEtudiant")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.par_canal.map((c) => (
                      <tr key={c.canal}>
                        <td className="py-2 pr-3 font-medium">
                          {PROVENANCE_CANAL_LABELS[c.canal]}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">{c.etudiants}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {formatFcfa(c.scolarite_encaissee)}
                        </td>
                        <td className="py-2 text-right tabular-nums text-muted-foreground">
                          {c.etudiants > 0
                            ? formatFcfa(Math.round(c.scolarite_encaissee / c.etudiants))
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">{tx("screens.professionnel.admin.prospection.page.commerciauxLesPlusActifs")}</CardTitle>
              <Link href="/professionnel/admin/prospection/commissions/historique">
                <Button variant="outline" size="sm">
                  {tx("screens.common.commissionsAPayer")}
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {data.top_commerciaux.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {tx("screens.professionnel.admin.prospection.page.aucunEtudiantNEstEncoreRattache")}
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="py-2 pr-3">{tx("screens.common.commercial")}</th>
                      <th className="py-2 pr-3 text-right">{tx("screens.common.etudiants")}</th>
                      <th className="py-2 pr-3 text-right">{tx("screens.professionnel.admin.prospection.page.scolariteApportee")}</th>
                      <th className="py-2 pr-3 text-right">{tx("screens.common.commissionAcquise")}</th>
                      <th className="py-2 text-right">{tx("screens.professionnel.admin.prospection.page.soldeDu")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.top_commerciaux.map((c) => (
                      <tr key={c.commercial_id}>
                        <td className="py-2 pr-3 font-medium">{c.nom}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{c.etudiants}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {formatFcfa(c.scolarite_encaissee)}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {formatFcfa(c.commission_acquise)}
                        </td>
                        <td
                          className="py-2 text-right tabular-nums font-semibold"
                          style={{ color: c.solde > 0 ? VIZ_STATUS.warning : undefined }}
                        >
                          {formatFcfa(c.solde)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
