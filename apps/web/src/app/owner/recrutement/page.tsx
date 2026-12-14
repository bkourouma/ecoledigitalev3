"use client";

import { tx } from "@/platform/i18n/tx";
import { useMemo, useState } from "react";
import { Loader2, Inbox, CheckCheck, Timer, Hourglass } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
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
import { useOwnerRecrutement, buildQueryString } from "@/lib/hooks/use-owner-recrutement";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { jourFr, tableOrNote, type OwnerReportContent } from "@/lib/utils/owner-report";
import { StatCard } from "@/components/owner/charts/StatCard";
import { ChartCard } from "@/components/owner/charts/ChartCard";
import { BarChartCard } from "@/components/owner/charts/BarChartCard";
import { LineChartCard } from "@/components/owner/charts/LineChartCard";
import { DonutChartCard } from "@/components/owner/charts/DonutChartCard";
import {
  VIZ_SERIES,
  VIZ_SEQUENTIAL,
  VIZ_STATUS,
  formatPct,
} from "@/components/owner/charts/palette";

const ALL = "__all__";

const STATUS_LABELS = {
  get pending() { return tx("screens.common.enAttente2"); },
  get approved() { return tx("screens.common.validee"); },
  get rejected() { return tx("screens.common.rejetee"); },
} as const;

const STATUS_COLORS = {
  pending: VIZ_STATUS.warning,
  approved: VIZ_STATUS.good,
  rejected: VIZ_STATUS.critical,
} as const;

export default function OwnerRecrutementPage() {
  const [dateDebut, setDateDebut] = useState<string>("");
  const [dateFin, setDateFin] = useState<string>("");
  const [accountType, setAccountType] = useState<string>(ALL);
  const [status, setStatus] = useState<string>(ALL);

  const params = useMemo(
    () => ({
      dateDebut: dateDebut || undefined,
      dateFin: dateFin || undefined,
      accountType:
        accountType === ALL ? undefined : (accountType as "student" | "parent"),
      status:
        status === ALL
          ? undefined
          : (status as "pending" | "approved" | "rejected"),
    }),
    [dateDebut, dateFin, accountType, status]
  );

  const { data, isLoading, error } = useOwnerRecrutement(params);

  /**
   * L'entonnoir ouvre le rapport : c'est le seul bloc où l'on voit combien de
   * demandes se perdent entre le dépôt et l'identifiant remis, donc combien
   * d'élèves sont déjà venus frapper sans jamais entrer.
   */
  const construireRapport = (): OwnerReportContent => {
    const d = data!;
    const f = d.funnel;
    const perte = (de: number, vers: number) =>
      de === 0 ? "—" : `${(((de - vers) / de) * 100).toFixed(1)} %`;
    return {
      filename: "recrutement",
      orientation: "portrait",
      blocks: [
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Fenêtre", `Du ${d.dateDebut} au ${d.dateFin}`],
            ["Demandes reçues", String(d.kpis.received)],
            ["Taux de validation", `${d.kpis.approvalRate.toFixed(1)} %`],
            [
              "Délai moyen de traitement",
              d.kpis.avgProcessingDays === null
                ? "Non mesuré"
                : `${d.kpis.avgProcessingDays.toFixed(1)} jour(s)`,
            ],
            ["Demandes en attente", String(d.kpis.pending)],
          ],
        },
        { kind: "heading", text: "Entonnoir d'acquisition", level: 1 },
        {
          kind: "table",
          table: {
            columns: [
              { header: "Étape" },
              { header: "Volume", width: 30, align: "right" },
              { header: "Perte depuis l'étape précédente", width: 60, align: "right" },
            ],
            rows: [
              ["Demandes reçues", String(f.received), "—"],
              ["Validées", String(f.approved), perte(f.received, f.approved)],
              ["Comptes créés", String(f.accountsCreated), perte(f.approved, f.accountsCreated)],
              [
                "Identifiants générés",
                String(f.credentialsIssued),
                perte(f.accountsCreated, f.credentialsIssued),
              ],
            ],
          },
        },
        { kind: "heading", text: "Répartition par statut", level: 1 },
        tableOrNote(
          [{ header: "Statut" }, { header: "Demandes", width: 30, align: "right" }],
          d.byStatus.map((s) => [STATUS_LABELS[s.status], String(s.count)]),
          "Aucune demande sur la période."
        ),
        { kind: "heading", text: "Délai de traitement", level: 1 },
        tableOrNote(
          [{ header: "Délai" }, { header: "Demandes", width: 30, align: "right" }],
          d.processingDelays.map((p) => [p.bucket, String(p.count)]),
          "Aucune demande traitée sur la période."
        ),
        { kind: "heading", text: "Demandes par semaine", level: 1 },
        tableOrNote(
          [
            { header: "Semaine du" },
            { header: "Étudiants", width: 30, align: "right" },
            { header: "Parents", width: 30, align: "right" },
          ],
          d.weekly.map((w) => [jourFr(w.weekStart), String(w.student), String(w.parent)]),
          "Aucune demande sur la période."
        ),
        { kind: "heading", text: "Niveaux souhaités", level: 1 },
        tableOrNote(
          [{ header: "Niveau" }, { header: "Demandes", width: 30, align: "right" }],
          d.desiredLevels.map((l) => [l.level, String(l.count)]),
          "Aucun niveau renseigné sur la période."
        ),
        { kind: "heading", text: "Motifs de rejet", level: 1 },
        tableOrNote(
          [{ header: "Motif" }, { header: "Demandes", width: 30, align: "right" }],
          d.rejectionReasons.map((r) => [r.reason, String(r.count)]),
          "Aucun rejet sur la période."
        ),
      ],
    };
  };

  const funnelSteps = useMemo(() => {
    if (!data) return [];
    const f = data.funnel;
    return [
      { label: tx("screens.owner.recrutement.page.demandesRecues"), value: f.received },
      { label: tx("screens.common.validees"), value: f.approved },
      { label: tx("screens.owner.recrutement.page.comptesCrees"), value: f.accountsCreated },
      { label: tx("screens.owner.recrutement.page.identifiantsGeneres"), value: f.credentialsIssued },
    ];
  }, [data]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
        <Loader2 className="h-6 w-6 animate-spin" />
        {tx("screens.owner.recrutement.page.chargementDuRecrutement")}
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
        title={tx("screens.common.recrutement")}
        question={tx("screens.owner.recrutement.page.estCeQueJeFaisEntrer")}
        precision={tx("screens.owner.recrutement.page.demandesDInscriptionDeposeesDepuisLe", { dateDebut: data.dateDebut, dateFin: data.dateFin })}
        pdf={construireRapport}
        csv={{
          endpoint: "/api/v1/owner/recrutement/export",
          queryString: buildQueryString(params),
          filename: "recrutement.csv",
        }}
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{tx("screens.common.filtres")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-2">
            <Label htmlFor="rec-debut">{tx("screens.common.du2")}</Label>
            <Input
              id="rec-debut"
              type="date"
              value={dateDebut}
              max={dateFin || undefined}
              onChange={(e) => setDateDebut(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rec-fin">{tx("screens.common.au")}</Label>
            <Input
              id="rec-fin"
              type="date"
              value={dateFin}
              min={dateDebut || undefined}
              onChange={(e) => setDateFin(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>{tx("screens.common.typeDeCompte")}</Label>
            <Select value={accountType} onValueChange={setAccountType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{tx("screens.common.tous")}</SelectItem>
                <SelectItem value="student">{tx("screens.common.etudiant")}</SelectItem>
                <SelectItem value="parent">{tx("screens.common.parent")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{tx("screens.common.statut")}</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{tx("screens.common.tous")}</SelectItem>
                {Object.entries(STATUS_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={tx("screens.owner.recrutement.page.demandesRecues")}
          value={String(data.kpis.received)}
          icon={Inbox}
        />
        <StatCard
          label={tx("screens.common.tauxDeValidation")}
          value={formatPct(data.kpis.approvalRate)}
          hint={tx("screens.owner.recrutement.page.horsDemandesEnAttente")}
          icon={CheckCheck}
        />
        <StatCard
          label={tx("screens.owner.recrutement.page.delaiMoyenDeTraitement")}
          value={
            data.kpis.avgProcessingDays === null
              ? "—"
              : `${data.kpis.avgProcessingDays.toFixed(1)} j`
          }
          icon={Timer}
          deltaPolarity="lower-is-better"
        />
        <StatCard
          label={tx("screens.common.enAttente2")}
          value={String(data.kpis.pending)}
          hint={tx("screens.common.aTraiter")}
          icon={Hourglass}
          deltaPolarity="lower-is-better"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title={tx("screens.owner.recrutement.page.entonnoirDAcquisition")}
          subtitle={tx("screens.owner.recrutement.page.deLaDemandeDeposeeJusquA")}
          isEmpty={data.funnel.received === 0}
          footnote={tx("screens.owner.recrutement.page.aucuneColonneNeTraceLEnvoi")}
        >
          <ul className="space-y-3">
            {funnelSteps.map((step) => {
              const base = data.funnel.received || 1;
              const share = Math.round((step.value * 1000) / base) / 10;
              return (
                <li key={step.label} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{step.label}</span>
                    <span className="tabular-nums">
                      {step.value}
                      <span className="text-muted-foreground"> · {formatPct(share)}</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, share)}%`,
                        background: VIZ_SEQUENTIAL[2],
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </ChartCard>

        <DonutChartCard
          title={tx("screens.owner.recrutement.page.repartitionParStatut")}
          slices={data.byStatus.map((s) => ({
            key: s.status,
            label: STATUS_LABELS[s.status],
            value: s.count,
            color: STATUS_COLORS[s.status],
          }))}
          centerLabel="demandes"
          centerValue={String(data.kpis.received)}
        />

        <LineChartCard
          className="lg:col-span-2"
          title={tx("screens.owner.recrutement.page.demandesParSemaine")}
          subtitle={tx("screens.owner.recrutement.page.seriesDistinctesPourLesComptesEtudiants")}
          data={data.weekly.map((w) => ({
            semaine: w.weekStart.slice(5),
            etudiant: w.student,
            parent: w.parent,
          }))}
          categoryKey="semaine"
          height={260}
          series={[
            { key: "etudiant", label: tx("screens.common.etudiant"), color: VIZ_SERIES[0] },
            { key: "parent", label: tx("screens.common.parent"), color: VIZ_SERIES[1] },
          ]}
        />

        <BarChartCard
          title={tx("screens.owner.recrutement.page.delaiDeTraitement")}
          subtitle={tx("screens.owner.recrutement.page.ecartEntreLeDepotEtLa")}
          data={data.processingDelays.map((d) => ({
            tranche: d.bucket,
            demandes: d.count,
          }))}
          categoryKey="tranche"
          height={240}
          series={[{ key: "demandes", label: tx("screens.owner.recrutement.page.demandes"), color: VIZ_SEQUENTIAL[2] }]}
        />

        <BarChartCard
          title={tx("screens.owner.recrutement.page.niveauxSouhaites")}
          subtitle={tx("screens.owner.recrutement.page.champLibreDuFormulairePublicNormalise")}
          data={data.desiredLevels.map((l) => ({
            niveau: l.level,
            demandes: l.count,
          }))}
          categoryKey="niveau"
          orientation="horizontal"
          height={Math.max(220, data.desiredLevels.length * 26 + 60)}
          series={[{ key: "demandes", label: tx("screens.owner.recrutement.page.demandes"), color: VIZ_SEQUENTIAL[1] }]}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.owner.recrutement.page.motifsDeRejet")}</CardTitle>
          <p className="text-xs text-muted-foreground font-normal">
            {tx("screens.owner.recrutement.page.regroupesParLibelleExactDesMotifs")}
          </p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.common.motif")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.recrutement.page.occurrences")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rejectionReasons.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2} className="text-muted-foreground text-sm">
                    {tx("screens.owner.recrutement.page.aucunMotifDeRejetRenseigneSur")}
                  </TableCell>
                </TableRow>
              ) : (
                data.rejectionReasons.map((r) => (
                  <TableRow key={r.reason}>
                    <TableCell>{r.reason}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.count}</TableCell>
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
