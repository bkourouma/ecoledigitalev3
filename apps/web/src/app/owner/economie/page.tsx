"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useState } from "react";
import { AlertTriangle, Info, Users } from "lucide-react";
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
import { formatFcfa, VIZ_STATUS } from "@/components/owner/charts/palette";
import { useOwnerEconomie, type BaseExercice } from "@/lib/hooks/use-owner-economie";
import { useOwnerFilters } from "@/components/owner/filters/owner-filters-context";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { OwnerTabs } from "@/components/owner/OwnerTabs";
import { SaisieCharges } from "./SaisieCharges";
import { jourFr, tableOrNote, type OwnerReportContent } from "@/lib/utils/owner-report";

/**
 * Économie de l'établissement.
 *
 * Règle qui gouverne tout l'écran : le mot « marge » suppose que les charges
 * soient saisies. Tant qu'elles ne le sont pas, on affiche « marge brute
 * pédagogique » et un bandeau qui dit pourquoi. Une marge de 100 % n'est pas une
 * performance, c'est une comptabilité absente — et le laisser deviner serait le
 * mensonge le plus coûteux de tout le pilotage.
 *
 * La courbe de prévision de trésorerie à 13 semaines et sa carte « Rupture » ont
 * été retirées : faute d'échéancier, elles annonçaient zéro recette face à des
 * salaires comptés cinq fois, donc une rupture en semaine 1 sur toute base. Le
 * détail de la mesure est dans owner-economie.service.ts.
 */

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

function Rentabilite() {
  const { anneeScolaire, filiereIds } = useOwnerFilters();
  /*
     La base d'exercice vit SUR L'ÉCRAN et non dans la barre de filtres : un
     résultat porte sur UN exercice, là où la barre accepte « toutes années ».
     La mettre dans la barre l'aurait proposée aux écrans qui ne la lisent pas.
  */
  const [baseExercice, setBaseExercice] = useState<BaseExercice>("scolaire");
  const { data, isLoading, isError, error, refetch } = useOwnerEconomie(
    anneeScolaire,
    filiereIds,
    baseExercice
  );

  const k = data?.kpis;
  const cov = data?.couverture;
  const interpretable = cov?.margeInterpretable ?? false;

  /**
   * La couverture des données ouvre le rapport, avant tout chiffre de marge.
   * Une « marge » calculée sans charges saisies n'est pas une marge : c'est un
   * solde. Imprimée sans cet avertissement, elle serait lue comme un résultat.
   */
  const construireRapport = (): OwnerReportContent => {
    const d = data!;
    const pct = (v: number | null) => (v === null ? "Non mesuré" : `${v.toFixed(1)} %`);
    const fcfaOuNon = (v: number | null) => (v === null ? "Non mesuré" : formatFcfa(v));
    return {
      filename: "rentabilite",
      blocks: [
        {
          kind: "keyValues",
          columns: 2,
          items: [["Périmètre", d.anneeScolaire ?? "Toutes années cumulées"]],
        },
        { kind: "heading", text: "Ce que ces chiffres couvrent", level: 2 },
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Coût enseignant saisi", d.couverture.coutEnseignantSaisi ? "Oui" : "Non"],
            [
              "Charges d'exploitation saisies",
              d.couverture.chargesSaisies
                ? `${d.couverture.nombreCharges} charges, dont ${d.couverture.chargesAffectees} affectées`
                : "Non",
            ],
            [
              "Historique des statuts depuis",
              d.couverture.historiqueStatutsDepuis
                ? jourFr(d.couverture.historiqueStatutsDepuis)
                : "Non disponible",
            ],
          ],
        },
        ...(d.couverture.margeInterpretable
          ? []
          : [
              {
                kind: "note" as const,
                text: "Les charges d'exploitation ne sont pas saisies : les montants ci-dessous sont des SOLDES (encaissements moins coût enseignant), et non des marges. Ils surestiment la rentabilité réelle.",
              },
            ]),
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Encaissé", formatFcfa(d.kpis.encaisseTotal)],
            ["Coût total", formatFcfa(d.kpis.coutTotal)],
            [
              d.couverture.margeInterpretable ? "Marge brute" : "Solde",
              formatFcfa(d.kpis.margeBruteTotale),
            ],
            ["Taux", pct(d.kpis.tauxMargeBrute)],
            ["Familles suivies", String(d.kpis.famillesSuivies)],
            ["Fratries", String(d.kpis.fratries)],
          ],
        },
        { kind: "heading", text: "Marge par filière", level: 1 },
        tableOrNote(
          [
            { header: "Filière" },
            { header: "Encaissé", width: 38, align: "right" },
            { header: "Coût enseignant", width: 38, align: "right" },
            { header: "Charges affectées", width: 38, align: "right" },
            { header: "Marge", width: 38, align: "right" },
            { header: "Taux", width: 24, align: "right" },
            { header: "Par étudiant", width: 34, align: "right" },
          ],
          d.marges.map((m) => [
            m.filiereName,
            formatFcfa(m.encaisse),
            formatFcfa(m.coutEnseignant),
            formatFcfa(m.chargesAffectees),
            formatFcfa(m.margeBrute),
            pct(m.tauxMarge),
            fcfaOuNon(m.margeParEtudiant),
          ]),
          "Aucune filière avec des encaissements sur ce périmètre.",
          [
            "Total",
            formatFcfa(d.kpis.encaisseTotal),
            "",
            "",
            formatFcfa(d.kpis.margeBruteTotale),
            pct(d.kpis.tauxMargeBrute),
            "",
          ]
        ),
        { kind: "heading", text: "Rétention inter-semestres", level: 1 },
        tableOrNote(
          [
            { header: "Filière" },
            { header: "Cohorte", width: 30, align: "right" },
            { header: "Poursuivis", width: 30, align: "right" },
            { header: "Taux", width: 26, align: "right" },
          ],
          d.retention.map((r) => [
            r.filiereName,
            String(r.cohorte),
            String(r.poursuivis),
            pct(r.tauxRetention),
          ]),
          "Pas assez d'historique pour mesurer la rétention."
        ),
        { kind: "heading", text: "Familles les plus contributrices", level: 1 },
        tableOrNote(
          [
            { header: "Famille" },
            { header: "Enfants", width: 26, align: "right" },
            { header: "Encaissé", width: 42, align: "right" },
            { header: "Années de présence", width: 36, align: "right" },
            { header: "Revenu annuel moyen", width: 42, align: "right" },
          ],
          d.familles.map((f) => [
            f.parentNom,
            String(f.enfants),
            formatFcfa(f.encaisseTotal),
            f.anneesPresence === null ? "—" : f.anneesPresence.toFixed(1),
            fcfaOuNon(f.revenuAnnuelMoyen),
          ]),
          "Aucune famille rattachée à des encaissements."
        ),
      ],
    };
  };

  const paramsExport = (() => {
    const q = new URLSearchParams({ format: "csv" });
    if (anneeScolaire) q.set("anneeScolaire", anneeScolaire);
    if (filiereIds.length) q.set("filiereIds", filiereIds.join(","));
    return q.toString();
  })();

  if (isError) {
    return (
      <Card className="max-w-lg border-red-200 bg-red-50">
        <CardHeader>
          <CardTitle className="text-base text-red-800">{tx("screens.owner.economie.page.analyseEconomiqueIndisponible")}</CardTitle>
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
        title={tx("screens.common.rentabilite")}
        question={tx("screens.owner.economie.page.estCeQueJeGagneDe")}
        precision={tx("screens.owner.economie.page.margeBrutePedagogiqueParFiliereValeur", { value: anneeScolaire
            ? tx("screens.owner.economie.page.classesOuvertesEn", { anneeScolaire })
            : tx("screens.owner.economie.page.toutesAnneesCumuleesDepuisLOuverture") })}
        pdf={data ? construireRapport : undefined}
        csv={{
          endpoint: "/api/v1/owner/economie",
          queryString: paramsExport,
          filename: "rentabilite.csv",
        }}
      />

      {/*
        COMPTE DE RÉSULTAT À DEUX COLONNES — la lecture d'un expert-comptable.
        Ce que l'école a GAGNÉ, et ce qui est PASSÉ par la banque. L'écart entre
        les deux n'est pas une anomalie : il se lit dans les trois soldes de
        clôture, et chacun est un décalage de trésorerie, pas une perte.
      */}
      {data?.compteDeResultat && (
        <Card>
          <CardHeader className="flex flex-col gap-3 pb-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">{tx("screens.owner.economie.page.compteDeResultat")}</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {data.compteDeResultat.libelle}
                {data.compteDeResultat.debut
                  ? (" " + tx("screens.owner.economie.page.duAu", { debut: jourFr(data.compteDeResultat.debut), fin: jourFr(
                      data.compteDeResultat.fin
                    ) }))
                  : ""}
              </p>
            </div>
            {/* Le sélecteur commande ce tableau : il se tient à côté de lui. */}
            <div className="flex shrink-0 gap-1 rounded-md border p-1">
              {(["scolaire", "civil"] as const).map((base) => (
                <Button
                  key={base}
                  size="sm"
                  variant={baseExercice === base ? "default" : "ghost"}
                  onClick={() => setBaseExercice(base)}
                >
                  {base === "scolaire" ? tx("screens.owner.economie.page.exerciceScolaire") : tx("screens.owner.economie.page.anneeCivile")}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("screens.common.poste")}</TableHead>
                  <TableHead className="text-right">{tx("screens.owner.economie.page.engagement")}</TableHead>
                  <TableHead className="text-right">{tx("screens.owner.economie.page.caisse")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.compteDeResultat.lignes.map((l) => (
                  <TableRow key={l.cle}>
                    <TableCell>
                      <div className="font-medium">
                        {l.sens === "charge" ? "− " : "+ "}
                        {l.libelle}
                      </div>
                      {l.note && <div className="text-xs text-muted-foreground">{l.note}</div>}
                    </TableCell>
                    {/* Une ligne non mesurée s'écrit « non mesuré », jamais 0 :
                        un zéro se lirait « cette charge n'existe pas ». */}
                    <TableCell className="text-right tabular-nums">
                      {l.engagement === null ? (
                        <span className="text-xs italic text-muted-foreground">{tx("screens.common.nonMesure")}</span>
                      ) : (
                        formatFcfa(l.engagement)
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {l.caisse === null ? (
                        <span className="text-xs italic text-muted-foreground">{tx("screens.common.nonMesure")}</span>
                      ) : (
                        formatFcfa(l.caisse)
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2">
                  <TableCell className="font-semibold">
                    {data.compteDeResultat.resultat.interpretable
                      ? tx("screens.owner.economie.page.resultatDeLExercice")
                      : tx("screens.owner.economie.page.resultatNonCalculable")}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {data.compteDeResultat.resultat.engagement === null
                      ? "—"
                      : formatFcfa(data.compteDeResultat.resultat.engagement)}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {data.compteDeResultat.resultat.caisse === null
                      ? "—"
                      : formatFcfa(data.compteDeResultat.resultat.caisse)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>

            {!data.compteDeResultat.resultat.interpretable && (
              <p className="text-sm text-muted-foreground">
                {tx("screens.owner.economie.page.leResultatNEstPasCalcule")}
              </p>
            )}

            {/* Les trois soldes qui expliquent l'écart entre les deux colonnes. */}
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  [
                    tx("screens.owner.economie.page.creancesClients"),
                    data.compteDeResultat.soldes.creancesClients,
                    tx("screens.owner.economie.page.factureNonEncaisse"),
                  ],
                  [
                    tx("screens.owner.economie.page.salairesDus"),
                    data.compteDeResultat.soldes.salairesDus,
                    tx("screens.owner.economie.page.paieApprouveeNonVersee"),
                  ],
                  [
                    tx("screens.owner.economie.page.dettesFournisseurs"),
                    data.compteDeResultat.soldes.dettesFournisseurs,
                    tx("screens.owner.economie.page.chargesEngageesNonDecaissees"),
                  ],
                ] as Array<[string, number | null, string]>
              ).map(([label, valeur, hint]) => (
                <div key={label} className="rounded-md border p-3">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    {label}
                  </div>
                  <div className="mt-1 text-lg font-semibold tabular-nums">
                    {valeur === null ? (
                      <span className="text-sm italic text-muted-foreground">{tx("screens.common.nonMesure")}</span>
                    ) : (
                      formatFcfa(valeur)
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/*
        Le bandeau le plus important de l'écran : sans charges saisies, le
        chiffre affiché est un chiffre d'affaires, pas une marge.
      */}
      {data && !interpretable && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="flex items-start gap-3 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-medium">
                {tx("screens.owner.economie.page.lesMontantsCiDessousSontUn")}
              </p>
              <p>
                {tx("screens.owner.economie.page.aucunCoutEnseignantNEstEnregistre")}
                {cov?.chargesSaisies
                  ? ""
                  : (" " + tx("screens.owner.economie.page.etAucuneChargeLoyerEnergieFournitures"))}
                {tx("screens.owner.economie.page.unTauxProcheDe100Ne")}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {data && interpretable && !cov?.chargesSaisies && (
        <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {tx("screens.owner.economie.page.marge")} <strong>{tx("screens.owner.economie.page.brutePedagogique")}</strong> {tx("screens.owner.economie.page.elleDeduitLeCoutEnseignantMais")}
          </span>
        </div>
      )}

      {/* Indicateurs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={tx("screens.common.encaisse")}
          value={isLoading && !data ? "…" : formatFcfa(k?.encaisseTotal ?? 0)}
          hint={anneeScolaire ? tx("screens.owner.economie.page.classesOuvertesEn2", { anneeScolaire }) : tx("screens.owner.economie.page.toutesAnneesCumulees")}
        />
        <Stat
          label={tx("screens.owner.economie.page.coutEnseignant")}
          value={isLoading && !data ? "…" : formatFcfa(k?.coutTotal ?? 0)}
          hint={
            cov?.chargesSaisies
              ? tx("screens.owner.economie.page.salairesVersesEtChargesAffectees")
              : tx("screens.owner.economie.page.salairesVersesAucuneAutreChargeSaisie")
          }
        />
        <Stat
          label={interpretable ? tx("screens.owner.economie.page.margeBrutePedagogique") : tx("screens.owner.economie.page.encaisseMoinsCoutsConnus")}
          value={isLoading && !data ? "…" : formatFcfa(k?.margeBruteTotale ?? 0)}
          tone={(k?.margeBruteTotale ?? 0) < 0 ? VIZ_STATUS.critical : undefined}
          hint={
            interpretable
              ? tx("screens.owner.economie.page.deLEncaisse", { value: k?.tauxMargeBrute ?? 0 })
              : tx("screens.owner.economie.page.aucunCoutEnregistreLectureImpossible")
          }
        />
        <Stat
          label={tx("screens.owner.economie.page.famillesSuivies")}
          value={isLoading && !data ? "…" : String(k?.famillesSuivies ?? 0)}
          hint={tx("screens.owner.economie.page.dontFratrieSBaseDUne", { value: k?.fratries ?? 0 })}
        />
      </div>

      {/* Marge par filière */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {interpretable ? tx("screens.owner.economie.page.margeBrutePedagogiqueParFiliere") : tx("screens.owner.economie.page.encaisseParFiliere")}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {tx("screens.owner.economie.page.encaisseRepartiAuProrataDesInscriptions")}
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.common.filiere")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.etudiants")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.encaisse")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.economie.page.coutEnseignant")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.economie.page.chargesAffectees")}</TableHead>
                <TableHead className="text-right">
                  {interpretable ? tx("screens.owner.economie.page.margeBrute") : tx("screens.common.reste")}
                </TableHead>
                <TableHead className="text-right">{tx("screens.common.parEtudiant")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data || data.marges.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-sm text-muted-foreground">
                    {isLoading ? tx("screens.common.chargement") : tx("screens.owner.economie.page.aucuneFiliereAvecDeLActivite")}
                  </TableCell>
                </TableRow>
              ) : (
                data.marges.map((m) => (
                  <TableRow key={m.filiereId}>
                    <TableCell className="font-medium">{m.filiereName}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.etudiants}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatFcfa(m.encaisse)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {m.coutEnseignant > 0 ? (
                        formatFcfa(m.coutEnseignant)
                      ) : (
                        <span className="text-xs text-muted-foreground">{tx("screens.owner.economie.page.nonSaisi")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {m.chargesAffectees > 0 ? (
                        formatFcfa(m.chargesAffectees)
                      ) : (
                        <span className="text-xs text-muted-foreground">{tx("screens.owner.economie.page.nonSaisi")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      <span style={m.margeBrute < 0 ? { color: VIZ_STATUS.critical } : undefined}>
                        {formatFcfa(m.margeBrute)}
                      </span>
                      {m.tauxMarge !== null && (
                        <div className="text-xs text-muted-foreground">{m.tauxMarge} %</div>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {m.margeParEtudiant === null ? "—" : formatFcfa(m.margeParEtudiant)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Rétention */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("screens.owner.economie.page.retentionInterSemestres")}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {tx("screens.owner.economie.page.partDesEtudiantsQuiSeReinscrivent")}
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.common.filiere")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.cohorte")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.economie.page.poursuivent")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.economie.page.tauxDeRetention")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data || data.retention.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-sm text-muted-foreground">
                    {isLoading ? tx("screens.common.chargement") : tx("screens.owner.economie.page.pasEncoreDeParcoursSurPlusieurs")}
                  </TableCell>
                </TableRow>
              ) : (
                data.retention.map((r) => (
                  <TableRow key={r.filiereId}>
                    <TableCell className="font-medium">{r.filiereName}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.cohorte}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.poursuivis}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.tauxRetention === null ? (
                        "—"
                      ) : (
                        <span
                          style={{
                            color:
                              r.tauxRetention >= 70
                                ? VIZ_STATUS.good
                                : r.tauxRetention >= 40
                                  ? VIZ_STATUS.warning
                                  : VIZ_STATUS.critical,
                          }}
                        >
                          {r.tauxRetention} %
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

      {/* LTV par famille */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" />
            {tx("screens.owner.economie.page.valeurParFamille")}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {tx("screens.owner.economie.page.lUniteEconomiqueEstLeFoyer")} <strong>{tx("screens.owner.economie.page.realises")}</strong>{tx("screens.owner.economie.page.pasProjetes")}
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tx("screens.owner.economie.page.famille")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.enfants")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.encaisse")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.anciennete")}</TableHead>
                <TableHead className="text-right">{tx("screens.owner.economie.page.revenuAnnuelMoyen")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data || data.familles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-sm text-muted-foreground">
                    {isLoading ? tx("screens.common.chargement") : tx("screens.owner.economie.page.aucuneFamilleRattacheeAUnEleve")}
                  </TableCell>
                </TableRow>
              ) : (
                data.familles.slice(0, 25).map((fam) => (
                  <TableRow key={fam.parentId}>
                    <TableCell className="font-medium">
                      {fam.parentNom}
                      {fam.enfants > 1 && (
                        <span
                          className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs"
                          title={tx("screens.owner.economie.page.cibleDUneRemiseFratrie")}
                        >
                          {tx("screens.owner.economie.page.fratrie")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{fam.enfants}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatFcfa(fam.encaisseTotal)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fam.anneesPresence === null ? "—" : tx("screens.owner.economie.page.anS", { anneesPresence: fam.anneesPresence })}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fam.revenuAnnuelMoyen === null ? "—" : formatFcfa(fam.revenuAnnuelMoyen)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {data && data.familles.length > 25 && (
            <p className="mt-3 text-xs text-muted-foreground">
              {txn("screens.owner.economie.page.n25FamillesAfficheesSurLExport", { famillesLength: data.familles.length })}
            </p>
          )}
        </CardContent>
      </Card>

      {data && (
        <p className="text-xs text-muted-foreground">
          {txn("screens.common.donneesAu", { value: new Date(data.computedAt).toLocaleString(formatLocale()) })}
          {cov?.historiqueStatutsDepuis && (
            <>
              {" "}{tx("screens.owner.economie.page.historiqueDesStatutsEleveConstitueDepuis")}{" "}
              {new Date(cov.historiqueStatutsDepuis).toLocaleDateString(formatLocale())} {tx("screens.owner.economie.page.lesDepartsAnterieursACetteDate")}
            </>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * Rentabilité et Charges, deux onglets d un même écran.
 *
 * La charge se saisit LÀ OÙ ELLE SE LIT. Une route séparée obligerait à quitter
 * la Rentabilité pour corriger le chiffre qu on vient d y lire, puis à y
 * revenir pour vérifier — deux navigations pour une correction, et l occasion
 * d oublier ce qu on cherchait.
 *
 * C est aussi la raison pour laquelle toute mutation de charge invalide
 * "owner-economie" : les deux moitiés de cet écran ne doivent jamais se
 * contredire.
 */
export default function OwnerEconomiePage() {
  return (
    <OwnerTabs
      tabs={[
        { value: "rentabilite", label: tx("screens.common.rentabilite"), content: <Rentabilite /> },
        { value: "charges", label: tx("screens.common.charges"), content: <SaisieCharges /> },
      ]}
    />
  );
}
