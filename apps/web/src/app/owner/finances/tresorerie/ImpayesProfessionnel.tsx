"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Loader2,
  AlertTriangle,
  Banknote,
  Coins,
  Info,
  Percent,
  Wallet,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { useOwnerFinancesPro, buildQueryString } from "@/lib/hooks/use-owner-finances-pro";
import {
  useOwnerTresorerie,
} from "@/lib/hooks/use-owner-tresorerie";
import { useOwnerFilters } from "@/components/owner/filters/owner-filters-context";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { jourFr, tableOrNote, type OwnerReportContent } from "@/lib/utils/owner-report";
import type { ReportBlock } from "@/lib/utils/report-doc";
import { StatCard } from "@/components/owner/charts/StatCard";
import { ChartCard } from "@/components/owner/charts/ChartCard";
import { BarChartCard } from "@/components/owner/charts/BarChartCard";
import { LineChartCard } from "@/components/owner/charts/LineChartCard";
import { DonutChartCard } from "@/components/owner/charts/DonutChartCard";
import {
  VIZ_SEQUENTIAL,
  VIZ_SERIES,
  VIZ_STATUS,
  formatFcfa,
  formatFcfaCompact,
  formatPct,
  recoveryColor,
} from "@/components/owner/charts/palette";
import type {
  OwnerFinancesProMode,
  OwnerFinancesProPeriod,
  OwnerFinancesProResponse,
} from "@ecoledigitale/contracts";

const MODE_LABELS: Record<OwnerFinancesProMode, string> = {
  get especes() { return tx("screens.common.especes"); },
  get mobile_money() { return tx("screens.common.mobileMoney"); },
  get virement() { return tx("screens.common.virement"); },
  get autre() { return tx("screens.common.autre"); },
};

/**
 * États de règlement, vocabulaire de l'écran admin Paiements.
 *
 * Une seule entrée s'en écarte, et volontairement : le « Tous » de
 * l'administration inclut les étudiants soldés, ce qu'un écran intitulé
 * « Impayés » ne peut pas prendre pour défaut. L'étiquette dit donc ce que le
 * filtre fait réellement — montrer les non soldés — plutôt que d'emprunter un
 * mot qui promettrait autre chose.
 */
const ETAT_LABELS = {
  get tous() { return tx("screens.owner.finances.tresorerie.impayesProfessionnel.nonSoldesDefaut"); },
  get non_regle() { return tx("screens.common.nonRegles"); },
  get partiel() { return tx("screens.common.partiels"); },
  get solde() { return tx("screens.common.soldes"); },
} as const;

/** Veille d'une date ISO, en UTC. */
function isoVeille(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function ImpayesProfessionnel() {
  const [etat, setEtat] = useState<keyof typeof ETAT_LABELS>("tous");

  // Année, classe et semestre viennent du filtre global ; l'état de règlement
  // reste propre au tableau des impayés.
  const { anneeScolaire, filiereIds, nomClasse, semestreId } = useOwnerFilters();

  /** Recherche du tableau des impayés, reprise du champ « Étudiant… » admin. */
  const [rechercheInput, setRechercheInput] = useState("");
  const [recherche, setRecherche] = useState("");

  /**
   * La fenêtre est TOUJOURS celle de l'année scolaire choisie.
   *
   * L'écran n'a plus de sélecteur de période : « Ce trimestre » posé par-dessus
   * « 2023-2024 » posait deux questions de temps à la fois. On ne lit donc plus
   * `period` de la barre — un `?per=month` hérité d'un autre écran piloterait
   * en silence des chiffres dont plus aucun contrôle ne rendrait compte.
   *
   * `academic_year` est le nom que cet endpoint donne à la fenêtre de l'année
   * académique, du 1er septembre au 31 août.
   */
  const params = useMemo(
    () => ({
      period: "academic_year" as OwnerFinancesProPeriod,
      anneeScolaire,
      filiereIds: filiereIds.length > 0 ? filiereIds : undefined,
      nomClasse,
      semestreId,
      etat,
      recherche: recherche || undefined,
    }),
    [anneeScolaire, filiereIds, nomClasse, semestreId, etat, recherche]
  );

  const { data, isLoading, error } = useOwnerFinancesPro(params);

  /**
   * Fenêtre des blocs de trésorerie : celle que l'API de recouvrement a
   * RETENUE, pas une que l'écran recalculerait de son côté.
   *
   * Ces blocs viennent d'un second endpoint (`/owner/tresorerie`) qui prend des
   * bornes de dates, là où le recouvrement prend une période nommée. Les laisser
   * dériver leur propre fenêtre afficherait la balance âgée de 90 jours glissants
   * sous des totaux calculés sur 2023-2024 : deux périmètres sur le même écran,
   * sans que rien ne le dise. C'est le montage déjà retenu par le tableau de bord,
   * où la courbe reprend la fenêtre du pouls.
   *
   * `periodEnd` est une borne EXCLUE côté serveur : sur une année scolaire, le
   * 1er septembre suivant. La trésorerie, elle, filtre en `BETWEEN` inclusif —
   * sans ce retrait d'un jour, une classe ouverte le 1er septembre entrerait
   * dans le périmètre de l'année précédente.
   */
  const tresoFilters = useMemo(() => {
    const dateDebut = data?.periodStart;
    const dateFin = data ? isoVeille(data.periodEnd) : undefined;
    // Le pas suit l'amplitude : garder le pas du jour sur 365 points rendrait la
    // courbe illisible.
    const span =
      dateDebut && dateFin
        ? (Date.parse(dateFin) - Date.parse(dateDebut)) / (1000 * 60 * 60 * 24)
        : 90;
    const granularity: "day" | "week" | "month" =
      span <= 45 ? "day" : span <= 200 ? "week" : "month";
    /*
       LE PÉRIMÈTRE COMPLET, ET NON PLUS SA SEULE FILIÈRE.

       Ces blocs ne recevaient que la filière, parce que l'endpoint de
       trésorerie ne connaissait qu'elle : la classe y était dégradée par un
       split sur la clé « filiereId|nom ». Choisir « LICENCE 1 A » restreignait
       donc les totaux du haut de l'écran pendant que la balance âgée, la
       courbe, les modes de règlement et le journal décrivaient l'école entière
       — deux périmètres sur la même page, sans que rien ne le dise.

       Depuis l'adoption du socle commun (owner-perimetre.sql), l'endpoint
       accepte les quatre dimensions. L'écran les transmet telles quelles.
    */
    return {
      dateDebut,
      dateFin,
      granularity,
      anneeScolaire,
      filiereIds: filiereIds.length > 0 ? filiereIds : undefined,
      nomClasse,
      semestreId,
    };
  }, [data, anneeScolaire, filiereIds, nomClasse, semestreId]);

  const treso = useOwnerTresorerie(tresoFilters);

  const anomalies = treso.data?.anomalies;
  const hasAnomalies =
    (anomalies?.ordersPaidWithoutPayment.count ?? 0) > 0 ||
    (anomalies?.paymentsWithoutReceipt.count ?? 0) > 0;

  const monthlyRows = useMemo(
    () =>
      data
        ? data.monthlyCollections.map((m) => ({
            mois: m.month,
            montant: m.amount,
            transactions: m.transactionCount,
          }))
        : [],
    [data]
  );

  const funnelRows = useMemo(() => {
    if (!data) return [];
    const f = data.enrollmentFunnel;
    return [
      { etape: tx("screens.owner.finances.tresorerie.impayesProfessionnel.creees"), valeur: f.created },
      { etape: tx("screens.common.confirmees"), valeur: f.confirmed },
      { etape: tx("screens.common.terminees"), valeur: f.completed },
      { etape: tx("screens.common.annulees"), valeur: f.cancelled, critique: true },
    ];
  }, [data]);

  /**
   * Le rapport suit l'ordre de la relance : combien manque, à qui, puis sur
   * quelles filières et quelles UE. Les impayés nominatifs viennent en premier
   * parce que ce sont eux qu'on décroche le téléphone pour appeler.
   */
  const construireRapport = (): OwnerReportContent => {
    const d = data!;
    const blocks: ReportBlock[] = [
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Fenêtre", `Du ${d.periodStart} au ${d.periodEnd}`],
            ["Attendu", formatFcfa(d.totals.expected)],
            ["Encaissé", formatFcfa(d.totals.collected)],
            ["Reste à recouvrer", formatFcfa(d.totals.outstanding)],
            [
              "Taux de recouvrement",
              d.totals.recoveryRate === null
                ? "Non mesuré — aucun montant attendu"
                : formatPct(d.totals.recoveryRate),
            ],
            ["Étudiants non soldés", String(d.totals.unsettledStudents)],
          ],
        },
        {
          kind: "note",
          text: "Les UE de catégorie « Conduite » sont incluses dans ces montants : c'est du chiffre d'affaires réel. L'écran administrateur des paiements, lui, les exclut — d'où un écart normal entre les deux.",
        },
        ...(d.totals.outstanding === 0
          ? [
              {
                kind: "note" as const,
                text: "Aucun impayé sur ce périmètre : tout ce qui était attendu a été encaissé.",
              },
            ]
          : []),
        { kind: "heading", text: "Impayés par étudiant", level: 1 },
        tableOrNote(
          [
            { header: "Étudiant" },
            { header: "Matricule", width: 32 },
            { header: "Filière(s)", width: 55 },
            { header: "Dû", width: 34, align: "right" },
            { header: "Réglé", width: 34, align: "right" },
            { header: "Reste", width: 34, align: "right" },
            { header: "Plus ancien", width: 28, align: "right" },
          ],
          d.topUnpaid.map((u) => [
            u.studentName,
            u.matricule ?? "—",
            u.filiereNames ?? "—",
            formatFcfa(u.due),
            formatFcfa(u.paid),
            formatFcfa(u.outstanding),
            u.oldestUnpaidAt ? jourFr(u.oldestUnpaidAt) : "—",
          ]),
          "Aucun impayé sur ce périmètre.",
          [
            d.totals.unsettledStudents > d.topUnpaid.length
              ? `Total affiché (${d.topUnpaid.length} / ${d.totals.unsettledStudents})`
              : "Total affiché",
            "",
            "",
            "",
            "",
            formatFcfa(d.topUnpaid.reduce((s, u) => s + u.outstanding, 0)),
            "",
          ]
        ),
        { kind: "heading", text: "Recouvrement par filière", level: 1 },
        tableOrNote(
          [
            { header: "Filière" },
            { header: "Attendu", width: 40, align: "right" },
            { header: "Encaissé", width: 40, align: "right" },
            { header: "Taux", width: 26, align: "right" },
          ],
          d.recoveryByFiliere.map((f) => [
            f.filiereName,
            formatFcfa(f.expected),
            formatFcfa(f.collected),
            formatPct(f.recoveryRate),
          ]),
          "Aucune filière sur ce périmètre."
        ),
        { kind: "heading", text: "Chiffre d'affaires par UE", level: 1 },
        tableOrNote(
          [
            { header: "Code", width: 28 },
            { header: "Unité d'enseignement" },
            { header: "Filière", width: 50 },
            { header: "Inscrits", width: 26, align: "right" },
            { header: "CA", width: 42, align: "right" },
          ],
          d.revenueByUe.map((u) => [
            u.code,
            u.libelle,
            u.filiereName,
            String(u.confirmedEnrollments),
            formatFcfa(u.revenue),
          ]),
          "Aucune inscription confirmée sur ce périmètre."
        ),
        { kind: "heading", text: "Encaissements par mode de règlement", level: 1 },
        tableOrNote(
          [
            { header: "Mode" },
            { header: "Règlements", width: 36, align: "right" },
            { header: "Montant", width: 44, align: "right" },
          ],
          d.byPaymentMode.map((m) => [
            MODE_LABELS[m.mode] ?? m.mode,
            String(m.count),
            formatFcfa(m.amount),
          ]),
          "Aucun encaissement sur la période."
        ),
        { kind: "heading", text: "Entonnoir des inscriptions", level: 1 },
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Commandes créées", String(d.enrollmentFunnel.created)],
            ["Confirmées", String(d.enrollmentFunnel.confirmed)],
            ["Terminées", String(d.enrollmentFunnel.completed)],
            ["Annulées", String(d.enrollmentFunnel.cancelled)],
          ],
        },
    ];

    /*
      Les écarts de caisse viennent du second endpoint, et n'entrent dans le
      document que s'il a répondu. Un rapport de recouvrement qui tait un
      encaissement fantôme est un rapport faux : ils ferment le document, mais
      ils y sont.

      Pas de balance âgée ici non plus : elle se calcule sur des dates
      d'exigibilité que ce module ne saisit pas. L'ancienneté du document est
      celle de la colonne « Plus ancien » du tableau des impayés, datée sur la
      commande.
    */
    const t = treso.data;
    if (t && hasAnomalies) {
      blocks.push(
        { kind: "heading", text: "Écarts de caisse", level: 1 },
        {
          kind: "keyValues",
          columns: 1,
          items: [
            [
              "Commandes « payées » sans ligne de paiement",
              `${t.anomalies.ordersPaidWithoutPayment.count} pour ${formatFcfa(
                t.anomalies.ordersPaidWithoutPayment.amount
              )}`,
            ],
            [
              "Encaissements sans numéro de reçu (plus de 48 h)",
              `${t.anomalies.paymentsWithoutReceipt.count} pour ${formatFcfa(
                t.anomalies.paymentsWithoutReceipt.amount
              )}`,
            ],
          ],
        }
      );
    }

    return { filename: "impayes-professionnel", blocks };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
        <Loader2 className="h-6 w-6 animate-spin" />
        {tx("screens.owner.finances.tresorerie.impayesProfessionnel.chargementDuRecouvrement")}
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

  // Le type le déclare requis, et il l'est — mais seulement d'une API à jour.
  // Le cast dit la vérité du runtime plutôt que de la masquer : cf. le
  // commentaire du bloc de rapprochement plus bas.
  const conduite = data.totals.conduite as
    | OwnerFinancesProResponse["totals"]["conduite"]
    | undefined;

  return (
    <div className="space-y-8">
      <OwnerPageHeader
        title={tx("screens.owner.finances.tresorerie.impayesProfessionnel.impayesProfessionnel")}
        question={tx("screens.owner.finances.tresorerie.impayesProfessionnel.quiMeDoitCombienSurLes")}
        precision={tx("screens.owner.finances.tresorerie.impayesProfessionnel.duAuRecouvrementDesInscriptionsAux", { periodStart: data.periodStart, periodEnd: data.periodEnd, value: data.nomClasse ? ` · ${data.nomClasse.split("|").slice(1).join("|")}` : "" })}
        pdf={construireRapport}
        csv={{
          endpoint: "/api/v1/owner/finances/professionnel/export",
          queryString: buildQueryString(params),
          filename: "impayes-professionnel.csv",
        }}
      />

      {/*
        RAPPROCHEMENT AVEC L'ÉCRAN ADMIN PAIEMENTS.

        Cet écran et /admin/finances/student-payments lisent les mêmes commandes,
        avec un périmètre volontairement différent : l'administration écarte les
        UE de conduite de son plan de facturation, le propriétaire ne le peut
        pas — sur cette base elles portent des commandes intégralement encaissées,
        et les retirer ferait disparaître de l'argent réellement entré en caisse.

        Plutôt que de laisser un fondateur buter sur deux chiffres qui ne
        tombent pas juste, on écrit l'écart : « ici, moins la conduite, égale
        là-bas ». La ligne ne s'affiche que si de la conduite existe au
        périmètre — sinon il n'y a rien à rapprocher.

        LECTURE DÉFENSIVE : `conduite` est un champ RÉCENT de la réponse. L'API
        de ce projet ne recharge pas à chaud — un serveur démarré avant ce
        déploiement répond sans lui, et un accès direct faisait tomber TOUT
        l'écran sur un `TypeError`. Un écran qui perd une note de rapprochement
        reste utilisable ; un écran blanc, non.
      */}
      {conduite && conduite.expected > 0 && (
        <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {tx("screens.common.dont")} <strong>{formatFcfa(conduite.expected)}</strong> {txn("screens.owner.finances.tresorerie.impayesProfessionnel.dUeDeConduiteEncaissesL", { collected: formatFcfa(conduite.collected) })}{" "}
            <em>{tx("screens.common.paiements")}</em> {tx("screens.owner.finances.tresorerie.impayesProfessionnel.deLAdministrationNeLesFacture")}{" "}
            <strong>
              {formatFcfa(data.totals.expected - conduite.expected)}
            </strong>
            .
          </span>
        </div>
      )}

      {/*
        DÉLAI INSCRIPTION → PREMIER RÈGLEMENT.
        Au-delà du seuil, ce n'est plus un retard de paiement : c'est une
        politique d'acompte qui ne tient pas, et l'école a livré des heures de
        cours avant d'avoir vu le premier franc. Le délai par classe dit
        laquelle renégocier.
      */}
      {treso.data?.delaiPaiement && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              {tx("screens.owner.finances.tresorerie.impayesProfessionnel.delaiEntreLInscriptionEtLe")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {treso.data.delaiPaiement.mesure ? (
              <>
                <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
                  <span>
                    {tx("screens.common.moyenne")}{" "}
                    <strong className="tabular-nums">
                      {treso.data.delaiPaiement.moyenJours} j
                    </strong>
                  </span>
                  <span>
                    {tx("screens.owner.finances.tresorerie.impayesProfessionnel.mediane")}{" "}
                    <strong className="tabular-nums">
                      {treso.data.delaiPaiement.medianeJours} j
                    </strong>
                  </span>
                  <span className="text-muted-foreground">
                    {txn("screens.owner.finances.tresorerie.impayesProfessionnel.surInscriptionSRegleeSSeuil", { lotsPayes: treso.data.delaiPaiement.lotsPayes, seuilJours: treso.data.delaiPaiement.seuilJours })}
                  </span>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tx("screens.common.classe")}</TableHead>
                      <TableHead className="text-right">{tx("screens.owner.finances.tresorerie.impayesProfessionnel.reglees")}</TableHead>
                      <TableHead className="text-right">{tx("screens.owner.finances.tresorerie.impayesProfessionnel.delaiMoyen")}</TableHead>
                      <TableHead className="text-right">{tx("screens.owner.finances.tresorerie.impayesProfessionnel.mediane")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {treso.data.delaiPaiement.parClasse.map((c) => (
                      <TableRow key={c.filiereId ?? c.filiereName}>
                        <TableCell className="font-medium">{c.filiereName}</TableCell>
                        <TableCell className="text-right tabular-nums">{c.lots}</TableCell>
                        <TableCell
                          className="text-right tabular-nums"
                          style={
                            c.moyenJours !== null &&
                            c.moyenJours > treso.data!.delaiPaiement.seuilJours
                              ? { color: VIZ_STATUS.critical }
                              : undefined
                          }
                        >
                          {/* Une classe sans règlement n'a pas un délai de zéro :
                              elle n'en a pas. */}
                          {c.moyenJours === null ? "—" : `${c.moyenJours} j`}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {c.medianeJours === null ? "—" : `${c.medianeJours} j`}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </>
            ) : (
              /* Aucun chiffre quand les dates ne décrivent pas des faits : un
                 délai de 0 jour se lirait « tout le monde paie le jour même ». */
              <p className="text-muted-foreground">
                {treso.data.delaiPaiement.raisonNonMesure}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Écarts de caisse : en tête, parce qu'ils ne devraient pas exister. */}
      {hasAnomalies && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="flex flex-wrap items-start gap-3 p-4 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              {anomalies!.ordersPaidWithoutPayment.count > 0 && (
                <p>
                  <strong>{anomalies!.ordersPaidWithoutPayment.count}</strong> {txn("screens.owner.finances.tresorerie.impayesProfessionnel.commandeSMarqueeSPayeeSans", { amount: formatFcfa(anomalies!.ordersPaidWithoutPayment.amount) })}
                </p>
              )}
              {anomalies!.paymentsWithoutReceipt.count > 0 && (
                <p>
                  <strong>{anomalies!.paymentsWithoutReceipt.count}</strong> {txn("screens.owner.finances.tresorerie.impayesProfessionnel.encaissementSSansNumeroDeRecu", { amount: formatFcfa(anomalies!.paymentsWithoutReceipt.amount) })}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label={tx("screens.owner.finances.tresorerie.impayesProfessionnel.chiffreDAffairesAttendu")}
          value={formatFcfa(data.totals.expected)}
          hint={tx("screens.owner.finances.tresorerie.impayesProfessionnel.commandesHorsAnnulees")}
          icon={Banknote}
        />
        <StatCard
          label={tx("screens.common.encaisse")}
          value={formatFcfa(data.totals.collected)}
          hint={tx("screens.owner.finances.tresorerie.impayesProfessionnel.paiementsConfirmesUniquement")}
          icon={Coins}
        />
        <StatCard
          label={tx("screens.common.tauxDeRecouvrement")}
          value={formatPct(data.totals.recoveryRate)}
          hint={
            data.totals.recoveryRate === null
              ? tx("screens.owner.finances.tresorerie.impayesProfessionnel.aucunMontantAttenduLeRapportN")
              : tx("screens.owner.finances.tresorerie.impayesProfessionnel.encaisseAttendu")
          }
          icon={Percent}
        />
        <StatCard
          label={tx("screens.owner.finances.tresorerie.impayesProfessionnel.resteARecouvrer")}
          value={formatFcfa(data.totals.outstanding)}
          hint={tx("screens.owner.finances.tresorerie.impayesProfessionnel.surLaCohorteDeLaPeriode")}
          icon={Wallet}
          deltaPolarity="lower-is-better"
        />
        <StatCard
          label={tx("screens.owner.finances.tresorerie.impayesProfessionnel.etudiantsNonSoldes")}
          value={String(data.totals.unsettledStudents)}
          hint={tx("screens.owner.finances.tresorerie.impayesProfessionnel.resteDuSuperieurA05")}
          icon={Users}
          deltaPolarity="lower-is-better"
        />
      </div>

      {/* Deux mesures d'échelles différentes : deux graphiques, jamais deux axes
          verticaux sur le même tracé — la comparaison visuelle y serait arbitraire. */}
      <div className="grid gap-6 lg:grid-cols-2">
        <BarChartCard
          className="lg:col-span-2"
          title={tx("screens.owner.finances.tresorerie.impayesProfessionnel.encaissementsMensuels")}
          subtitle={tx("screens.owner.finances.tresorerie.impayesProfessionnel.n12MoisGlissantsToutesCohortesConfondues")}
          data={monthlyRows}
          categoryKey="mois"
          height={280}
          series={[{ key: "montant", label: tx("screens.common.encaisse"), color: VIZ_SEQUENTIAL[2] }]}
          valueFormatter={formatFcfa}
          axisFormatter={formatFcfaCompact}
        />

        <LineChartCard
          className="lg:col-span-2"
          title={tx("screens.owner.finances.tresorerie.impayesProfessionnel.transactionsMensuelles")}
          subtitle={tx("screens.owner.finances.tresorerie.impayesProfessionnel.reglementsDistinctsEtNonLignesDe")}
          data={monthlyRows}
          categoryKey="mois"
          height={200}
          series={[{ key: "transactions", label: tx("screens.common.transactions"), color: VIZ_SEQUENTIAL[1] }]}
        />
      </div>

      {/*
        Rien à recouvrer : on le dit, au lieu de laisser un tableau d'impayés
        vide se lire comme un filtre trop étroit.
      */}
      {data.totals.outstanding === 0 && (
        <Card className="border-emerald-300/70 bg-emerald-50/50 dark:bg-emerald-950/20">
          <CardContent className="py-3 text-sm">
            <strong>{tx("screens.owner.finances.tresorerie.impayesProfessionnel.aucunImpayeSurCePerimetre")}</strong> {tx("screens.owner.finances.tresorerie.impayesProfessionnel.toutCeQuiEtaitAttenduA")}
          </CardContent>
        </Card>
      )}

      {/*
        NI BALANCE ÂGÉE NI TRANCHES D'ANCIENNETÉ SUR CET ÉCRAN, ET C'EST DÉFINITIF.

        Les deux se calculent sur une date d'exigibilité, que seule
        `professional_order_installments` porte — une table que le module
        professionnel n'alimente pas : ici, on ne gère pas d'échéancier. Cinq
        tranches vides ne décrivaient donc pas une dette saine, elles décrivaient
        une mesure impossible, et le bandeau qui les accompagnait promettait une
        saisie d'échéanciers qui n'aura pas lieu.

        L'ancienneté existe quand même, autrement : le tableau des impayés date
        chaque dette à la plus ancienne COMMANDE non soldée de l'étudiant
        (`MIN(professional_orders.created_at)`, colonne « Depuis »). C'est la
        seule ancienneté que ce module puisse produire honnêtement.
      */}
      {treso.data && (
        <>
          <LineChartCard
            title={tx("screens.owner.finances.tresorerie.impayesProfessionnel.courbeDeTresorerie")}
            subtitle={tx("screens.owner.finances.tresorerie.impayesProfessionnel.encaissementsDeLaPeriodeComparesA")}
            data={treso.data.cashflow as unknown as Record<string, unknown>[]}
            categoryKey="label"
            series={[
              { key: "total", label: tx("screens.common.encaisse"), color: VIZ_SERIES[0] },
              { key: "totalAnneePrecedente", label: tx("screens.owner.finances.tresorerie.impayesProfessionnel.memePeriodeN1"), color: VIZ_SERIES[1] },
            ]}
            height={300}
            valueFormatter={formatFcfa}
            axisFormatter={formatFcfaCompact}
          />

        </>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <DonutChartCard
          title={tx("screens.owner.finances.tresorerie.impayesProfessionnel.repartitionParModeDeReglement")}
          slices={data.byPaymentMode.map((m) => ({
            key: m.mode,
            label: MODE_LABELS[m.mode],
            value: m.amount,
          }))}
          valueFormatter={formatFcfa}
          centerLabel={tx("screens.owner.finances.tresorerie.impayesProfessionnel.encaisse")}
          centerValue={formatFcfaCompact(data.totals.collected)}
        />

        <BarChartCard
          title={tx("screens.common.recouvrementParFiliere")}
          subtitle={tx("screens.owner.finances.tresorerie.impayesProfessionnel.attenduRepartiAuProrataDesInscriptions")}
          data={data.recoveryByFiliere.map((r) => ({
            filiere: r.filiereName,
            taux: r.recoveryRate,
          }))}
          categoryKey="filiere"
          orientation="horizontal"
          height={Math.max(220, data.recoveryByFiliere.length * 28 + 60)}
          series={[{ key: "taux", label: tx("screens.common.tauxDeRecouvrement"), color: VIZ_STATUS.good }]}
          colorByRow={(row) => recoveryColor(Number(row.taux))}
          valueFormatter={(v) => formatPct(v)}
          axisFormatter={(v) => `${v} %`}
          footnote={tx("screens.owner.finances.tresorerie.impayesProfessionnel.vertAuMoins80AmbreAu")}
        />

        <BarChartCard
          title={tx("screens.owner.finances.tresorerie.impayesProfessionnel.chiffreDAffairesParUe")}
          subtitle={tx("screens.owner.finances.tresorerie.impayesProfessionnel.sommeDesPrixFigesAL")}
          data={data.revenueByUe.map((u) => ({
            ue: `${u.code} — ${u.libelle}`,
            ca: u.revenue,
          }))}
          categoryKey="ue"
          orientation="horizontal"
          height={Math.max(220, data.revenueByUe.length * 26 + 60)}
          series={[{ key: "ca", label: "CA", color: VIZ_SEQUENTIAL[2] }]}
          valueFormatter={formatFcfa}
          axisFormatter={formatFcfaCompact}
        />

        <ChartCard
          title={tx("screens.owner.finances.tresorerie.impayesProfessionnel.entonnoirDesInscriptions")}
          subtitle={tx("screens.owner.finances.tresorerie.impayesProfessionnel.surLaCohorteDeCommandesDe")}
          isEmpty={data.enrollmentFunnel.created === 0}
        >
          <ul className="space-y-3">
            {funnelRows.map((step) => {
              const base = data.enrollmentFunnel.created || 1;
              const share = Math.round((step.valeur * 1000) / base) / 10;
              return (
                <li key={step.etape} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{step.etape}</span>
                    <span className="tabular-nums">
                      {step.valeur}
                      <span className="text-muted-foreground"> · {formatPct(share)}</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, share)}%`,
                        background:
                          "critique" in step && step.critique ? VIZ_STATUS.critical : VIZ_SEQUENTIAL[2],
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </ChartCard>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="text-base">{tx("screens.common.impayes")}</CardTitle>
              <p className="text-xs text-muted-foreground font-normal mt-1">
                {data.totals.unsettledStudents > data.topUnpaid.length
                  ? tx("screens.owner.finances.tresorerie.impayesProfessionnel.listePlafonneeAEtudiantsNonSoldes", { topUnpaidLength: data.topUnpaid.length, unsettledStudents: data.totals.unsettledStudents })
                  : tx("screens.owner.finances.tresorerie.impayesProfessionnel.restesARecouvrerLesPlusEleves")}
                {recherche && (
                  <> {txn("screens.owner.finances.tresorerie.impayesProfessionnel.rechercheElleNeRestreintQueCe", { recherche })}</>
                )}
              </p>
            </div>
            <div className="flex shrink-0 items-end gap-2">
              {/*
                Recherche nom / matricule, comme le champ « Étudiant… » de la
                page admin Paiements. Validée à l'Entrée plutôt qu'à la frappe :
                elle repart au serveur, et une requête par caractère saturerait
                l'API pour rien.
              */}
              <form
                className="w-56"
                onSubmit={(e) => {
                  e.preventDefault();
                  setRecherche(rechercheInput.trim());
                }}
              >
                <Input
                  value={rechercheInput}
                  onChange={(e) => setRechercheInput(e.target.value)}
                  placeholder={tx("screens.owner.finances.tresorerie.impayesProfessionnel.etudiant")}
                  aria-label={tx("screens.owner.finances.tresorerie.impayesProfessionnel.rechercherUnEtudiantParNomOu")}
                />
              </form>
              <div className="w-56">
                <Select
                  value={etat}
                  onValueChange={(v) => setEtat(v as keyof typeof ETAT_LABELS)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ETAT_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.common.etudiant")}</TableHead>
                <TableHead>{tx("screens.common.matricule2")}</TableHead>
                <TableHead>{tx("screens.common.filieres")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.du")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.paye")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.reste")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.finances.tresorerie.impayesProfessionnel.depuis")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.topUnpaid.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground text-sm">
                    {etat === "tous"
                      ? tx("screens.owner.finances.tresorerie.impayesProfessionnel.aucunImpayeSurCePerimetre")
                      : tx("screens.owner.finances.tresorerie.impayesProfessionnel.aucunEtudiantDansCetEtatDe")}
                  </TableCell>
                </TableRow>
              ) : (
                data.topUnpaid.map((s) => (
                  <TableRow key={s.studentId}>
                    <TableCell className="font-medium">{s.studentName}</TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {s.matricule ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {s.filiereNames ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatFcfa(s.due)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatFcfa(s.paid)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatFcfa(s.outstanding)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {s.oldestUnpaidAt ?? "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <p className="text-xs text-muted-foreground mt-3">
            {tx("screens.owner.finances.tresorerie.impayesProfessionnel.pourEncaisserUnReglementRendezVous")}{" "}
            <Link
              href="/admin/finances/student-payments"
              className="underline underline-offset-2 hover:text-foreground"
            >
              {tx("screens.common.paiementsEtudiants")}
            </Link>
            .
          </p>
        </CardContent>
      </Card>

      {/*
        LE JOURNAL DE CAISSE N'EST PLUS ICI. Il vivait sur cet écran par accident
        d'histoire — les deux lisent professional_payments — mais il répond à la
        question inverse : « qu'est-ce qui EST rentré, ligne par ligne », quand
        cet écran-ci traite de ce qui n'est PAS rentré. Il est désormais sur
        « Paiements », avec les écarts de caisse qui permettent de le lire.
        Composant partagé : components/owner/JournalDeCaisse.tsx.
      */}
      {treso.data && (
        <p className="text-xs text-muted-foreground">
          {txn("screens.owner.finances.tresorerie.impayesProfessionnel.tresorerieAuLeJournalDeCaisse", { value: new Date(treso.data.computedAt).toLocaleString(formatLocale()), value2: treso.isFetching ? (" " + tx("screens.owner.finances.tresorerie.impayesProfessionnel.actualisationEnCours")) : "" })}
        </p>
      )}
    </div>
  );
}
