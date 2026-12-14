"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useMemo } from "react";
import {
  Loader2,
  UserCheck,
  Clock,
  ClipboardCheck,
  DoorOpen,
  CalendarClock,
  AlertTriangle,
} from "lucide-react";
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
import { useOwnerAssiduite, buildQueryString } from "@/lib/hooks/use-owner-assiduite";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { jourFr, tableOrNote, type OwnerReportContent } from "@/lib/utils/owner-report";
import { useOwnerFilters } from "@/components/owner/filters/owner-filters-context";
import { StatCard } from "@/components/owner/charts/StatCard";
import { BarChartCard } from "@/components/owner/charts/BarChartCard";
import { LineChartCard } from "@/components/owner/charts/LineChartCard";
import { HeatmapGrid } from "@/components/owner/charts/HeatmapGrid";
import { VIZ_SEQUENTIAL, VIZ_STATUS, formatPct } from "@/components/owner/charts/palette";


const JOURS = [
  { key: "1", get label() { return tx("screens.common.lundi"); } },
  { key: "2", get label() { return tx("screens.common.mardi"); } },
  { key: "3", get label() { return tx("screens.common.mercredi"); } },
  { key: "4", get label() { return tx("screens.common.jeudi"); } },
  { key: "5", get label() { return tx("screens.common.vendredi"); } },
  { key: "6", get label() { return tx("screens.common.samedi"); } },
];

/** Amplitude affichée, alignée sur l'amplitude ouvrable retenue par l'API. */
const HEURES = Array.from({ length: 12 }, (_, i) => ({
  key: String(i + 8),
  label: `${String(i + 8).padStart(2, "0")}h`,
}));

/**
 * Fenêtre de dates déduite de la période globale.
 *
 * L'écran avait ses deux champs de dates ; la barre globale porte déjà une
 * période, « Personnalisée » comprise. Deux sélecteurs pour la même dimension,
 * c'est la garantie qu'ils divergent — et qu'on lise un taux de présence sur un
 * mois en croyant lire l'année.
 *
 * `undefined` laisse l'API choisir sa fenêtre par défaut, qu'elle renvoie et
 * que l'en-tête affiche : on n'invente pas de bornes ici.
 */
function fenetreDe(
  period: string,
  dateDebut?: string,
  dateFin?: string
): { dateDebut?: string; dateFin?: string } {
  if (period === "custom") return { dateDebut, dateFin };
  const jours = period === "month" ? 29 : period === "quarter" ? 89 : 364;
  const fin = new Date();
  const debut = new Date(fin);
  debut.setUTCDate(debut.getUTCDate() - jours);
  return {
    dateDebut: debut.toISOString().slice(0, 10),
    dateFin: fin.toISOString().slice(0, 10),
  };
}

export function Presences() {
  // Filières, semestre et période viennent tous de la barre globale. L'écran
  // n'a plus d'état de filtre du tout.
  const {
    anneeScolaire,
    filiereIds,
    nomClasse,
    semestreId,
    period,
    dateDebut,
    dateFin,
    options: filters,
  } = useOwnerFilters();

  const params = useMemo(() => {
    const fenetre = fenetreDe(period, dateDebut, dateFin);
    return {
      ...fenetre,
      anneeScolaire: anneeScolaire ?? undefined,
      filiereIds: filiereIds.length > 0 ? filiereIds : undefined,
      nomClasse: nomClasse ?? undefined,
      semestreId,
    };
  }, [period, dateDebut, dateFin, anneeScolaire, filiereIds, nomClasse, semestreId]);

  const { data, isLoading, error } = useOwnerAssiduite(params);

  /**
   * Les étudiants les plus absents ouvrent le rapport : c'est la seule partie
   * nominative, donc la seule sur laquelle on convoque quelqu'un. Le reste
   * décrit l'établissement, pas des personnes.
   */
  const construireRapport = (): OwnerReportContent => {
    const d = data!;
    return {
      filename: "assiduite",
      blocks: [
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Fenêtre", `Du ${d.dateDebut} au ${d.dateFin}`],
            ["Taux de présence", `${d.kpis.presenceRate.toFixed(1)} %`],
            ["Heures d'absence", d.kpis.absenceHours.toFixed(1)],
            ["Taux d'appel effectué", `${d.kpis.callRate.toFixed(1)} %`],
            ["Occupation des salles", `${d.kpis.roomOccupancyRate.toFixed(1)} %`],
            ["Heures planifiées", d.kpis.plannedHours.toFixed(1)],
            ["Amplitude ouvrable retenue", `${d.openingHoursPerWeek} h / semaine`],
          ],
        },
        { kind: "heading", text: "Étudiants les plus absents", level: 1 },
        tableOrNote(
          [
            { header: "Étudiant" },
            { header: "Matricule", width: 34 },
            { header: "Heures d'absence", width: 38, align: "right" },
            { header: "dont excusées", width: 34, align: "right" },
            { header: "Absences", width: 28, align: "right" },
          ],
          d.topAbsentStudents.map((s) => [
            s.studentName,
            s.matricule ?? "—",
            s.absenceHours.toFixed(1),
            s.excusedHours.toFixed(1),
            String(s.absenceCount),
          ]),
          "Aucune absence enregistrée sur la période."
        ),
        { kind: "heading", text: "Présence par semaine et par filière", level: 1 },
        tableOrNote(
          [
            { header: "Semaine du", width: 34 },
            { header: "Filière" },
            { header: "Taux de présence", width: 40, align: "right" },
            { header: "Pointages", width: 30, align: "right" },
          ],
          d.attendanceByWeek.map((c) => [
            jourFr(c.weekStart),
            c.filiereName,
            `${c.presentRate.toFixed(1)} %`,
            String(c.totalRecords),
          ]),
          "Aucun pointage saisi sur la période."
        ),
        { kind: "heading", text: "Évolution du taux de présence", level: 1 },
        tableOrNote(
          [
            { header: "Semaine du", width: 40 },
            { header: "Taux de présence", width: 44, align: "right" },
            { header: "Pointages", width: 34, align: "right" },
          ],
          d.presenceTrend.map((t) => [
            jourFr(t.weekStart),
            `${t.presentRate.toFixed(1)} %`,
            String(t.totalRecords),
          ]),
          "Aucun pointage saisi sur la période."
        ),
        { kind: "pageBreak" },
        { kind: "heading", text: "Utilisation des salles", level: 1 },
        tableOrNote(
          [
            { header: "Salle" },
            { header: "Code", width: 28 },
            { header: "Bâtiment", width: 40 },
            { header: "Capacité", width: 26, align: "right" },
            { header: "Heures / semaine", width: 38, align: "right" },
            { header: "Occupation", width: 32, align: "right" },
          ],
          d.roomUsage.map((r) => [
            r.name,
            r.code,
            r.building ?? "—",
            String(r.capacity),
            r.weeklyHours.toFixed(1),
            `${r.occupancyRate.toFixed(1)} %`,
          ]),
          "Aucune salle active sur ce périmètre."
        ),
        { kind: "heading", text: "Charge par enseignant", level: 1 },
        tableOrNote(
          [
            { header: "Enseignant" },
            { header: "Heures / semaine", width: 38, align: "right" },
            { header: "ECUE", width: 24, align: "right" },
            { header: "Filières", width: 26, align: "right" },
            { header: "Compte", width: 24 },
          ],
          d.teacherLoad.map((t) => [
            t.teacherName,
            t.weeklyHours.toFixed(1),
            String(t.ecueCount),
            String(t.filiereCount),
            t.hasUserAccount ? "Oui" : "Non",
          ]),
          "Aucune charge planifiée sur ce périmètre."
        ),
        { kind: "heading", text: "ECUE sans enseignant affecté", level: 1 },
        tableOrNote(
          [
            { header: "UE", width: 30 },
            { header: "Code ECUE", width: 34 },
            { header: "ECUE" },
            { header: "Filière", width: 50 },
          ],
          d.unassignedEcue.map((u) => [u.ueCode, u.ecueCode, u.ecueLibelle, u.filiereName]),
          "Toutes les ECUE programmées ont un enseignant affecté."
        ),
      ],
    };
  };

  const semestreOptions = useMemo(() => {
    const all = filters?.semestres ?? [];
    if (filiereIds.length === 0) return all;
    return all.filter((s) => filiereIds.includes(s.filiereId));
  }, [filters, filiereIds]);

  // Heatmap assiduité : lignes = filières, colonnes = semaines.
  const attendanceHeatmap = useMemo(() => {
    if (!data) return { rows: [], cols: [], cells: [] };
    const weeks: string[] = [];
    const filieres = new Map<string, string>();
    for (const c of data.attendanceByWeek) {
      if (!weeks.includes(c.weekStart)) weeks.push(c.weekStart);
      filieres.set(c.filiereId, c.filiereName);
    }
    weeks.sort();
    return {
      rows: [...filieres.entries()].map(([key, label]) => ({ key, label })),
      cols: weeks.map((w) => ({ key: w, label: w.slice(5) })),
      cells: data.attendanceByWeek.map((c) => ({
        rowKey: c.filiereId,
        colKey: c.weekStart,
        value: c.presentRate,
        hint: `${c.totalRecords} pointages`,
      })),
    };
  }, [data]);

  // Heatmap occupation : lignes = jours, colonnes = créneaux horaires.
  const occupancyHeatmap = useMemo(() => {
    if (!data) return [];
    return data.roomOccupancy.map((s) => ({
      rowKey: String(s.jour),
      colKey: String(s.hour),
      value: s.rate,
      hint: `${s.occupiedRooms} salle${s.occupiedRooms > 1 ? "s" : ""}`,
    }));
  }, [data]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
        <Loader2 className="h-6 w-6 animate-spin" />
        {tx("screens.owner.assiduite.presences.chargementDeLAssiduite")}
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
        title={tx("screens.common.presences")}
        question={tx("screens.owner.assiduite.presences.estCeQueMesElevesViennent")}
        precision={tx("screens.owner.assiduite.presences.duAuLesTauxDePresence", { dateDebut: data.dateDebut, dateFin: data.dateFin })}
        pdf={construireRapport}
        csv={{
          endpoint: "/api/v1/owner/assiduite/export",
          queryString: buildQueryString(params),
          filename: "assiduite.csv",
        }}
      />

      {/*
        Aucune carte « Filtres » ici : filières, semestre et période sont tous
        portés par la barre globale, en haut de l'écran. La fenêtre de dates
        réellement retenue est celle qu'annonce l'API, rappelée sous le titre.
      */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label={tx("screens.common.tauxDePresence")}
          value={formatPct(data.kpis.presenceRate)}
          hint={tx("screens.owner.assiduite.presences.retardsComptesPresents")}
          icon={UserCheck}
        />
        <StatCard
          label={tx("screens.common.heuresDAbsence")}
          value={`${data.kpis.absenceHours.toFixed(1)} h`}
          hint={tx("screens.owner.assiduite.presences.absencesNonExcusees")}
          icon={Clock}
          deltaPolarity="lower-is-better"
        />
        <StatCard
          label={tx("screens.common.appelsEffectues")}
          value={formatPct(data.kpis.callRate)}
          hint={tx("screens.owner.assiduite.presences.seancesPasseesPointees")}
          icon={ClipboardCheck}
        />
        <StatCard
          label={tx("screens.owner.assiduite.presences.occupationDesSalles")}
          value={formatPct(data.kpis.roomOccupancyRate)}
          hint={tx("screens.owner.assiduite.presences.baseHOuvrablesSemaine", { openingHoursPerWeek: data.openingHoursPerWeek })}
          icon={DoorOpen}
        />
        <StatCard
          label={tx("screens.owner.assiduite.presences.heuresPlanifiees")}
          value={`${data.kpis.plannedHours.toFixed(1)} h`}
          hint={tx("screens.owner.assiduite.presences.parSemaineEmploiDuTemps")}
          icon={CalendarClock}
        />
      </div>

      {data.unassignedEcue.length > 0 ? (
        <Card className="border-red-300/70 bg-red-50/50 dark:bg-red-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-600" aria-hidden />
              {tx("screens.owner.assiduite.presences.ecueObligatoiresSansEnseignant")}
              <span className="text-sm font-normal text-muted-foreground">
                — {data.unassignedEcue.length}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <p className="text-muted-foreground mb-2">
              {tx("screens.owner.assiduite.presences.cesSessionsSontOuvertesAuxInscriptions")}
            </p>
            <ul className="space-y-1">
              {data.unassignedEcue.slice(0, 10).map((u) => (
                <li key={`${u.ueSessionId}-${u.ecueId}`} className="flex flex-wrap gap-x-2">
                  <span className="font-medium">
                    {u.ecueCode} — {u.ecueLibelle}
                  </span>
                  <span className="text-muted-foreground">
                    · UE {u.ueCode} · {u.filiereName}
                  </span>
                </li>
              ))}
            </ul>
            {data.unassignedEcue.length > 10 ? (
              <p className="text-xs text-muted-foreground pt-1">
                {txn("screens.owner.assiduite.presences.etAutre", { value: data.unassignedEcue.length - 10, value2: data.unassignedEcue.length - 10 > 1 ? "s" : "" })}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <HeatmapGrid
        title={tx("screens.owner.assiduite.presences.assiduiteParSemaineEtParFiliere")}
        subtitle={tx("screens.owner.assiduite.presences.tauxDePresenceHebdomadaireUneCase")}
        rows={attendanceHeatmap.rows}
        cols={attendanceHeatmap.cols}
        cells={attendanceHeatmap.cells}
        scaleLabel={tx("screens.owner.assiduite.presences.presence0100")}
      />

      <LineChartCard
        title={tx("screens.common.evolutionDuTauxDePresence")}
        subtitle={tx("screens.owner.assiduite.presences.toutesFilieresDuPerimetreConfondues")}
        data={data.presenceTrend.map((t) => ({
          semaine: t.weekStart.slice(5),
          presence: t.presentRate,
        }))}
        categoryKey="semaine"
        series={[{ key: "presence", label: tx("screens.common.presence"), color: VIZ_SEQUENTIAL[2] }]}
        yDomain={[0, 100]}
        height={240}
        valueFormatter={(v) => formatPct(v)}
        axisFormatter={(v) => `${v} %`}
      />

      <HeatmapGrid
        title={tx("screens.owner.assiduite.presences.occupationDesSalles")}
        subtitle={tx("screens.owner.assiduite.presences.partDesSallesActivesOccupeesPar")}
        rows={JOURS}
        cols={HEURES}
        cells={occupancyHeatmap}
        scaleLabel="Occupation 0 → 100 %"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <BarChartCard
          className="lg:col-span-2"
          title={tx("screens.owner.assiduite.presences.etudiantsLesPlusAbsents")}
          subtitle={tx("screens.owner.assiduite.presences.heuresDAbsenceNonExcuseesCumulees")}
          data={data.topAbsentStudents.map((s) => ({
            etudiant: s.studentName,
            absences: s.absenceHours,
            excusees: s.excusedHours,
          }))}
          categoryKey="etudiant"
          orientation="horizontal"
          stacked
          height={Math.max(220, data.topAbsentStudents.length * 26 + 60)}
          series={[
            { key: "absences", label: tx("screens.common.absences"), color: VIZ_STATUS.critical },
            { key: "excusees", label: tx("screens.owner.assiduite.presences.absencesExcusees"), color: VIZ_STATUS.serious },
          ]}
          valueFormatter={(v) => `${v.toFixed(1)} h`}
        />

        <BarChartCard
          className="lg:col-span-2"
          title={tx("screens.owner.assiduite.presences.chargeParEnseignant")}
          subtitle={tx("screens.owner.assiduite.presences.heuresHebdomadairesIssuesDeLEmploi")}
          data={data.teacherLoad.map((t) => ({
            enseignant: t.teacherName,
            heures: t.weeklyHours,
          }))}
          categoryKey="enseignant"
          orientation="horizontal"
          height={Math.max(220, data.teacherLoad.length * 26 + 60)}
          series={[{ key: "heures", label: tx("screens.owner.assiduite.presences.heuresSemaine"), color: VIZ_SEQUENTIAL[2] }]}
          valueFormatter={(v) => `${v.toFixed(1)} h`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.common.enseignants")}</CardTitle>
          <p className="text-xs text-muted-foreground font-normal">
            {tx("screens.owner.assiduite.presences.unEnseignantPeutExisterSansCompte")}
          </p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.common.enseignant")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.assiduite.presences.heuresSemaine")}</TableHead>
                <TableHead className="text-right">ECUE</TableHead>
                <TableHead className="text-right">{tx("screens.common.filieres")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.compte")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.teacherLoad.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground text-sm">
                    {tx("screens.owner.assiduite.presences.aucunEnseignantPlanifieSurCePerimetre")}
                  </TableCell>
                </TableRow>
              ) : (
                data.teacherLoad.map((t) => (
                  <TableRow key={t.teacherId}>
                    <TableCell className="font-medium">{t.teacherName}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {t.weeklyHours.toFixed(1)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{t.ecueCount}</TableCell>
                    <TableCell className="text-right tabular-nums">{t.filiereCount}</TableCell>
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.owner.assiduite.presences.sallesSousUtilisees")}</CardTitle>
          <p className="text-xs text-muted-foreground font-normal">
            {tx("screens.owner.assiduite.presences.trieesParHeuresCroissantesCroiserLa")}
          </p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.common.salle")}</TableHead>
                <TableHead>{tx("screens.common.batiment")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.capacite")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.assiduite.presences.heuresSemaine")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.taux")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.roomUsage.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground text-sm">
                    {tx("screens.owner.assiduite.presences.aucuneSalleActive")}
                  </TableCell>
                </TableRow>
              ) : (
                data.roomUsage.slice(0, 20).map((r) => (
                  <TableRow key={r.classroomId}>
                    <TableCell className="font-medium">
                      {r.name} <span className="text-muted-foreground">({r.code})</span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {r.building ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.capacity}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.weeklyHours.toFixed(1)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPct(r.occupancyRate)}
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
