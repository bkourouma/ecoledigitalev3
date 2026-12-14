"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useMemo, useState } from "react";
import { AlertTriangle, Phone, TrendingDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { tableOrNote, type OwnerReportContent } from "@/lib/utils/owner-report";
import { ChartCard } from "@/components/owner/charts/ChartCard";
import { VIZ_STATUS, VIZ_SERIES, formatFcfa } from "@/components/owner/charts/palette";
import { buildQueryString, useOwnerRisque } from "@/lib/hooks/use-owner-risque";
import { useOwnerFilters } from "@/components/owner/filters/owner-filters-context";
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/**
 * Qualité & risque.
 *
 * Le haut de l'écran est une LISTE D'APPELS À PASSER, pas un tableau de bord :
 * nom, téléphone, motif dominant. C'est la seule sortie de l'espace
 * propriétaire qui se traduit directement en action dans la journée.
 *
 * Le reste répond aux deux questions qui suivent : qui bloque la chaîne
 * (avancement de saisie, nommément), et l'assiduité pèse-t-elle vraiment sur
 * les résultats (le nuage le montre au lieu de l'affirmer).
 */

/* --------------------------------- Outils --------------------------------- */

function scoreColor(score: number): string {
  if (score >= 70) return VIZ_STATUS.critical;
  if (score >= 40) return VIZ_STATUS.warning;
  return VIZ_STATUS.good;
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div
          className="mt-1 text-2xl font-semibold tabular-nums"
          style={tone ? { color: tone } : undefined}
        >
          {value}
        </div>
        {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
}

/* --------------------------------- Page ----------------------------------- */

export function QualiteRisque() {
  const { filiereIds, nomClasse } = useOwnerFilters();
  const { data, isLoading, isError, error, refetch } = useOwnerRisque({
    filiereIds,
    nomClasse: nomClasse ?? undefined,
  });
  const [showAll, setShowAll] = useState(false);

  const k = data?.kpis;

  const aRappeler = useMemo(
    () => (data?.students ?? []).filter((s) => s.score >= (k?.seuilRisque ?? 70)),
    [data, k]
  );
  const aSurveiller = useMemo(
    () => (data?.students ?? []).filter((s) => s.score >= 40 && s.score < (k?.seuilRisque ?? 70)),
    [data, k]
  );
  const listeAffichee = useMemo(() => {
    const base = [...aRappeler, ...aSurveiller];
    return showAll ? base : base.slice(0, 20);
  }, [aRappeler, aSurveiller, showAll]);

  const chutes = useMemo(
    () => (data?.presence ?? []).filter((p) => p.ecart !== null && p.ecart <= -10),
    [data]
  );

  /**
   * La liste d'appels imprimée porte les coordonnées : c'est un document de
   * travail, pas un tableau de bord. Elle sort TOUS les étudiants au-dessus du
   * seuil, là où l'écran s'arrête à vingt derrière un « voir plus ».
   */
  const construireRapport = (): OwnerReportContent => {
    const d = data!;
    const pct = (v: number | null) => (v === null ? "—" : `${v.toFixed(1)} %`);
    const aRisque = d.students.filter((s) => s.score >= d.kpis.seuilRisque);
    return {
      filename: "points-de-vigilance",
      blocks: [
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Étudiants suivis", String(d.kpis.etudiantsSuivis)],
            ["À risque", String(d.kpis.aRisque)],
            ["À surveiller", String(d.kpis.aSurveiller)],
            ["Seuil de risque", String(d.kpis.seuilRisque)],
            ["Enseignants en retard de saisie", String(d.kpis.enseignantsEnRetardSaisie)],
            ["Enseignants sous-pointant les appels", String(d.kpis.enseignantsSousAppel)],
          ],
        },
        // Sans cette mention, un score bâti sur trois signaux se lirait comme un
        // score bâti sur quatre — et paraîtrait plus rassurant qu'il ne l'est.
        ...(d.kpis.supportsMesurables
          ? []
          : [
              {
                kind: "note" as const,
                text: "Le signal « consultation des supports » est retiré du score : aucun support déposé, ou aucune consultation jamais enregistrée. Les scores ci-dessous reposent donc sur un signal de moins.",
              },
            ]),
        { kind: "heading", text: "Étudiants à rappeler", level: 1 },
        tableOrNote(
          [
            { header: "Étudiant" },
            { header: "Matricule", width: 28 },
            { header: "Téléphone", width: 34 },
            { header: "Filière", width: 42 },
            { header: "Score", width: 20, align: "right" },
            { header: "Motif dominant", width: 46 },
            { header: "Absence", width: 26, align: "right" },
            { header: "Moyenne", width: 24, align: "right" },
            { header: "Reste dû", width: 34, align: "right" },
          ],
          aRisque.map((s) => [
            s.nom,
            s.matricule ?? "—",
            s.telephone ?? "—",
            s.filiereName ?? "—",
            String(s.score),
            s.motifDominant,
            pct(s.tauxAbsence),
            s.moyenne === null ? "—" : s.moyenne.toFixed(2),
            formatFcfa(s.resteDu),
          ]),
          "Aucun étudiant au-dessus du seuil de risque."
        ),
        { kind: "heading", text: "Avancement de la saisie, par enseignant", level: 1 },
        tableOrNote(
          [
            { header: "Enseignant" },
            { header: "Notes attendues", width: 38, align: "right" },
            { header: "Notes saisies", width: 34, align: "right" },
            { header: "Taux de saisie", width: 34, align: "right" },
            { header: "Séances (30 j)", width: 34, align: "right" },
            { header: "Séances pointées", width: 38, align: "right" },
            { header: "Taux d'appel", width: 30, align: "right" },
          ],
          d.enseignants.map((t) => [
            t.nom,
            String(t.notesAttendues),
            String(t.notesSaisies),
            pct(t.tauxSaisie),
            String(t.seances30j),
            String(t.seancesPointees30j),
            pct(t.tauxAppels),
          ]),
          "Aucune saisie attendue sur ce périmètre."
        ),
        { kind: "heading", text: "Présence par filière — 30 jours contre 7 jours", level: 1 },
        tableOrNote(
          [
            { header: "Filière" },
            { header: "30 jours", width: 34, align: "right" },
            { header: "7 jours", width: 34, align: "right" },
            { header: "Écart", width: 30, align: "right" },
          ],
          d.presence.map((p) => [
            p.filiereName,
            pct(p.taux30j),
            pct(p.taux7j),
            p.ecart === null ? "—" : `${p.ecart > 0 ? "+" : ""}${p.ecart.toFixed(1)} pts`,
          ]),
          "Aucun pointage sur ce périmètre."
        ),
      ],
    };
  };

  if (isError) {
    return (
      <Card className="max-w-lg border-red-200 bg-red-50">
        <CardHeader>
          <CardTitle className="text-base text-red-800">{tx("screens.owner.risque.qualiteRisque.analyseDuRisqueIndisponible")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-red-700">
          <p>{error instanceof Error ? error.message : tx("screens.common.chargementImpossible")}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            {tx("screens.common.reessayer")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <OwnerPageHeader
        title={tx("screens.common.pointsDeVigilance")}
        question={tx("screens.owner.risque.qualiteRisque.quiRisqueDeDecrocherEtQu")}
        precision={tx("screens.owner.risque.qualiteRisque.scoreDeDecrochageAvancementDeLa")}
        pdf={data ? construireRapport : undefined}
        csv={{
          endpoint: "/api/v1/owner/risque",
          /* Le fichier exporte doit porter le perimetre affiche a l ecran :
             un en-tete qui ment sur son contenu est pire que pas d en-tete. */
          queryString: [
            "format=csv",
            buildQueryString({ filiereIds, nomClasse: nomClasse ?? undefined }),
          ]
            .filter(Boolean)
            .join("&"),
          filename: "etudiants-a-risque.csv",
        }}
      />

      {/* Indicateurs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={tx("screens.owner.risque.qualiteRisque.aRappeler")}
          value={isLoading && !data ? "…" : String(k?.aRisque ?? 0)}
          tone={(k?.aRisque ?? 0) > 0 ? VIZ_STATUS.critical : VIZ_STATUS.good}
          hint={tx("screens.owner.risque.qualiteRisque.scoreSur100", { value: k?.seuilRisque ?? 70 })}
        />
        <Stat
          label={tx("screens.common.aSurveiller")}
          value={isLoading && !data ? "…" : String(k?.aSurveiller ?? 0)}
          tone={(k?.aSurveiller ?? 0) > 0 ? VIZ_STATUS.warning : undefined}
          hint={tx("screens.owner.risque.qualiteRisque.scoreEntre40Et69")}
        />
        <Stat
          label={tx("screens.owner.risque.qualiteRisque.enseignantsEnRetardDeSaisie")}
          value={isLoading && !data ? "…" : String(k?.enseignantsEnRetardSaisie ?? 0)}
          tone={(k?.enseignantsEnRetardSaisie ?? 0) > 0 ? VIZ_STATUS.warning : VIZ_STATUS.good}
          hint={tx("screens.owner.risque.qualiteRisque.bloquentLaGenerationDesBulletins")}
        />
        <Stat
          label={tx("screens.common.etudiantsSuivis")}
          value={isLoading && !data ? "…" : String(k?.etudiantsSuivis ?? 0)}
          hint={tx("screens.owner.risque.qualiteRisque.inscritsSurUneCohorteNonAnnulee")}
        />
      </div>

      {/*
        Un score fondé sur trois signaux ne vaut pas un score fondé sur quatre.
        Le taire ferait passer une mesure partielle pour une mesure complète.
      */}
      {data && !k?.supportsMesurables && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {tx("screens.owner.risque.qualiteRisque.leSignalSupportsDeCoursNon")}
        </div>
      )}

      {/* Chute de présence */}
      {chutes.length > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="flex flex-wrap items-start gap-3 p-4 text-sm text-red-800">
            <TrendingDown className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">
                {txn("screens.owner.risque.qualiteRisque.filiereSDecrochentDePlusDe", { chutesLength: chutes.length })}
              </p>
              <ul className="mt-1 space-y-0.5">
                {chutes.map((p) => (
                  <li key={p.filiereId}>
                    {txn("screens.owner.risque.qualiteRisque.cetteSemaineContreSurLeMois", { filiereName: p.filiereName, taux7j: p.taux7j, taux30j: p.taux30j })}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {/* La liste d'appels */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Phone className="h-4 w-4" />
            {tx("screens.owner.risque.qualiteRisque.etudiantsARappeler")}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {tx("screens.owner.risque.qualiteRisque.classesParScoreDeDecrochageLe")}
          </p>
        </CardHeader>
        <CardContent className="space-y-3 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16 text-right">{tx("screens.common.score")}</TableHead>
                <TableHead>{tx("screens.common.etudiant")}</TableHead>
                <TableHead>{tx("screens.owner.risque.qualiteRisque.motifDominant")}</TableHead>
                <TableHead>{tx("screens.common.contact")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.absences")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.moyenne")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.resteDu")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {listeAffichee.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-sm text-muted-foreground">
                    {isLoading
                      ? tx("screens.common.chargement")
                      : (tx("screens.owner.risque.qualiteRisque.aucunEtudiantAuDessusDuSeuil") + " ")}
                  </TableCell>
                </TableRow>
              ) : (
                listeAffichee.map((s) => (
                  <TableRow key={s.studentId}>
                    <TableCell className="text-right">
                      <span
                        className="font-semibold tabular-nums"
                        style={{ color: scoreColor(s.score) }}
                      >
                        {s.score}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{s.nom}</div>
                      <div className="text-xs text-muted-foreground">
                        {s.matricule ?? "—"}
                        {s.filiereName ? ` · ${s.filiereName}` : ""}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{s.motifDominant}</span>
                      {/* Un score sur 2 signaux n'a pas la même valeur qu'un score sur 4. */}
                      {s.signauxMesures.length < 4 && (
                        <div className="text-xs text-muted-foreground">
                          {txn("screens.owner.risque.qualiteRisque.signalAuxSur4Mesures", { signauxMesuresLength: s.signauxMesures.length })}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {s.telephone ? (
                        <a href={`tel:${s.telephone}`} className="underline underline-offset-2">
                          {s.telephone}
                        </a>
                      ) : (
                        <span className="text-muted-foreground">{tx("screens.owner.risque.qualiteRisque.pasDeTelephone")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.heuresTotal > 0 ? (
                        <>
                          {s.heuresAbsence} h
                          <span className="text-muted-foreground"> / {s.heuresTotal} h</span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">{tx("screens.common.nonMesure")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.moyenne === null ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : (
                        <span
                          style={s.moyenne < 10 ? { color: VIZ_STATUS.critical } : undefined}
                        >
                          {s.moyenne}
                        </span>
                      )}
                      {s.nbEliminees > 0 && (
                        <div className="text-xs" style={{ color: VIZ_STATUS.critical }}>
                          {txn("screens.owner.risque.qualiteRisque.eliminatoireS", { nbEliminees: s.nbEliminees })}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.resteDu > 0 ? (
                        <>
                          {new Intl.NumberFormat(formatLocale()).format(s.resteDu)}
                          {s.joursRetardPaiement !== null && (
                            <div className="text-xs text-muted-foreground">
                              {txn("screens.owner.risque.qualiteRisque.jDeRetard", { joursRetardPaiement: s.joursRetardPaiement })}
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {/* Aucune troncature silencieuse. */}
          {aRappeler.length + aSurveiller.length > listeAffichee.length && (
            <Button variant="outline" size="sm" onClick={() => setShowAll(true)}>
              {txn("screens.owner.risque.qualiteRisque.afficherLesEtudiantsRestants", { value: aRappeler.length + aSurveiller.length - listeAffichee.length })}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Avancement de la saisie */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.owner.risque.qualiteRisque.avancementDeLaSaisieParEnseignant")}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {tx("screens.owner.risque.qualiteRisque.notesDExamenAttenduesSurLes")}
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.common.enseignant")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.notesSaisies")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.risque.qualiteRisque.tauxDeSaisie")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.risque.qualiteRisque.seancesPointees")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.risque.qualiteRisque.tauxDAppels")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data || data.enseignants.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-sm text-muted-foreground">
                    {isLoading ? tx("screens.common.chargement") : tx("screens.owner.risque.qualiteRisque.aucunEnseignantAffecteSurLePerimetre")}
                  </TableCell>
                </TableRow>
              ) : (
                data.enseignants.map((e) => (
                  <TableRow key={e.teacherId}>
                    <TableCell className="font-medium">{e.nom}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {e.notesSaisies}
                      <span className="text-muted-foreground"> / {e.notesAttendues}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {e.tauxSaisie === null ? (
                        <span className="text-xs text-muted-foreground">{tx("screens.owner.risque.qualiteRisque.rienAttendu")}</span>
                      ) : (
                        <span
                          style={{
                            color: e.tauxSaisie >= 100 ? VIZ_STATUS.good : VIZ_STATUS.warning,
                          }}
                        >
                          {e.tauxSaisie} %
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {e.seances30j > 0 ? (
                        <>
                          {e.seancesPointees30j}
                          <span className="text-muted-foreground"> / {e.seances30j}</span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">{tx("screens.owner.risque.qualiteRisque.aucuneSeance")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {e.tauxAppels === null ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : (
                        <span
                          style={{
                            color: e.tauxAppels >= 90 ? VIZ_STATUS.good : VIZ_STATUS.critical,
                          }}
                        >
                          {e.tauxAppels} %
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

      {/* Corrélation assiduité / résultats */}
      <ChartCard
        title={tx("screens.owner.risque.qualiteRisque.assiduiteEtResultats")}
        subtitle={tx("screens.owner.risque.qualiteRisque.unPointParEtudiantHeuresD")}
        footnote={tx("screens.owner.risque.qualiteRisque.sertADefendreLaPolitiqueD")}
        isEmpty={!data || data.correlation.length === 0}
        emptyLabel={tx("screens.owner.risque.qualiteRisque.pasEncoreAssezDePointagesEt")}
      >
        <ResponsiveContainer width="100%" height={280}>
          <ScatterChart margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--viz-grid)" />
            <XAxis
              type="number"
              dataKey="heuresAbsence"
              name="Heures d'absence"
              tick={{ fontSize: 11 }}
              label={{ value: "Heures d'absence", position: "insideBottom", offset: -12, fontSize: 11 }}
            />
            <YAxis
              type="number"
              dataKey="moyenne"
              name="Moyenne"
              domain={[0, 20]}
              tick={{ fontSize: 11 }}
            />
            <Tooltip
              cursor={{ strokeDasharray: "3 3" }}
              formatter={(value: number, name: string) => [value, name]}
            />
            <Scatter data={data?.correlation ?? []} fill={VIZ_SERIES[0]} />
          </ScatterChart>
        </ResponsiveContainer>
      </ChartCard>

      {data && (
        <p className="text-xs text-muted-foreground">
          {txn("screens.common.donneesAu", { value: new Date(data.computedAt).toLocaleString(formatLocale()) })}
        </p>
      )}
    </div>
  );
}
