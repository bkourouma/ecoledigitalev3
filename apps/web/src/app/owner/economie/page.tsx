"use client";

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
          <CardTitle className="text-base text-red-800">Analyse économique indisponible</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-red-700">
          <p>{error instanceof Error ? error.message : "Chargement impossible."}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Réessayer
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <OwnerPageHeader
        title="Rentabilité"
        question="Est-ce que je gagne de l'argent, et sur quelle filière ?"
        precision={`Marge brute pédagogique par filière, valeur par famille et rétention. ${
          anneeScolaire
            ? `Classes ouvertes en ${anneeScolaire}.`
            : "Toutes années cumulées depuis l'ouverture."
        }`}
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
              <CardTitle className="text-base">Compte de résultat</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {data.compteDeResultat.libelle}
                {data.compteDeResultat.debut
                  ? ` · du ${jourFr(data.compteDeResultat.debut)} au ${jourFr(
                      data.compteDeResultat.fin
                    )}`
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
                  {base === "scolaire" ? "Exercice scolaire" : "Année civile"}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Poste</TableHead>
                  <TableHead className="text-right">Engagement</TableHead>
                  <TableHead className="text-right">Caisse</TableHead>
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
                        <span className="text-xs italic text-muted-foreground">non mesuré</span>
                      ) : (
                        formatFcfa(l.engagement)
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {l.caisse === null ? (
                        <span className="text-xs italic text-muted-foreground">non mesuré</span>
                      ) : (
                        formatFcfa(l.caisse)
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2">
                  <TableCell className="font-semibold">
                    {data.compteDeResultat.resultat.interpretable
                      ? "Résultat de l'exercice"
                      : "Résultat — non calculable"}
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
                Le résultat n&apos;est pas calculé tant qu&apos;une ligne de charge n&apos;est pas
                mesurée : l&apos;additionner comme si elle valait zéro annoncerait un bénéfice qui
                n&apos;existe pas.
              </p>
            )}

            {/* Les trois soldes qui expliquent l'écart entre les deux colonnes. */}
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  [
                    "Créances clients",
                    data.compteDeResultat.soldes.creancesClients,
                    "Facturé, non encaissé",
                  ],
                  [
                    "Salaires dus",
                    data.compteDeResultat.soldes.salairesDus,
                    "Paie approuvée, non versée",
                  ],
                  [
                    "Dettes fournisseurs",
                    data.compteDeResultat.soldes.dettesFournisseurs,
                    "Charges engagées, non décaissées",
                  ],
                ] as Array<[string, number | null, string]>
              ).map(([label, valeur, hint]) => (
                <div key={label} className="rounded-md border p-3">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    {label}
                  </div>
                  <div className="mt-1 text-lg font-semibold tabular-nums">
                    {valeur === null ? (
                      <span className="text-sm italic text-muted-foreground">non mesuré</span>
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
                Les montants ci-dessous sont un chiffre d&apos;affaires, pas une marge.
              </p>
              <p>
                Aucun coût enseignant n&apos;est enregistré
                {cov?.chargesSaisies
                  ? ""
                  : " et aucune charge (loyer, énergie, fournitures) n'est saisie"}
                . Un taux proche de 100 % ne traduit donc pas une rentabilité, mais l&apos;absence
                de dépenses en base. Saisissez les charges pour que cet écran devienne un vrai
                résultat d&apos;exploitation.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {data && interpretable && !cov?.chargesSaisies && (
        <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Marge <strong>brute pédagogique</strong> : elle déduit le coût enseignant, mais aucune
            charge d&apos;établissement n&apos;est saisie. Ce n&apos;est pas un résultat
            d&apos;exploitation.
          </span>
        </div>
      )}

      {/* Indicateurs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Encaissé"
          value={isLoading && !data ? "…" : formatFcfa(k?.encaisseTotal ?? 0)}
          hint={anneeScolaire ? `Classes ouvertes en ${anneeScolaire}` : "Toutes années cumulées"}
        />
        <Stat
          label="Coût enseignant"
          value={isLoading && !data ? "…" : formatFcfa(k?.coutTotal ?? 0)}
          hint={
            cov?.chargesSaisies
              ? "Salaires versés et charges affectées"
              : "Salaires versés — aucune autre charge saisie"
          }
        />
        <Stat
          label={interpretable ? "Marge brute pédagogique" : "Encaissé moins coûts connus"}
          value={isLoading && !data ? "…" : formatFcfa(k?.margeBruteTotale ?? 0)}
          tone={(k?.margeBruteTotale ?? 0) < 0 ? VIZ_STATUS.critical : undefined}
          hint={
            interpretable
              ? `${k?.tauxMargeBrute ?? 0} % de l'encaissé`
              : "Aucun coût enregistré : lecture impossible"
          }
        />
        <Stat
          label="Familles suivies"
          value={isLoading && !data ? "…" : String(k?.famillesSuivies ?? 0)}
          hint={`dont ${k?.fratries ?? 0} fratrie(s) — base d'une remise fratrie`}
        />
      </div>

      {/* Marge par filière */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {interpretable ? "Marge brute pédagogique par filière" : "Encaissé par filière"}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Encaissé réparti au prorata des inscriptions. Les charges d&apos;établissement
            (loyer, énergie) ne sont jamais réparties automatiquement : une clé inventée
            fabriquerait des marges sans signification comptable.
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Filière</TableHead>
                <TableHead className="text-right">Étudiants</TableHead>
                <TableHead className="text-right">Encaissé</TableHead>
                <TableHead className="text-right">Coût enseignant</TableHead>
                <TableHead className="text-right">Charges affectées</TableHead>
                <TableHead className="text-right">
                  {interpretable ? "Marge brute" : "Reste"}
                </TableHead>
                <TableHead className="text-right">Par étudiant</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data || data.marges.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-sm text-muted-foreground">
                    {isLoading ? "Chargement…" : "Aucune filière avec de l'activité sur le périmètre."}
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
                        <span className="text-xs text-muted-foreground">non saisi</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {m.chargesAffectees > 0 ? (
                        formatFcfa(m.chargesAffectees)
                      ) : (
                        <span className="text-xs text-muted-foreground">non saisi</span>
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
          <CardTitle className="text-base">Rétention inter-semestres</CardTitle>
          <p className="text-sm text-muted-foreground">
            Part des étudiants qui se réinscrivent sur une cohorte démarrant après la fin de la
            précédente. Le meilleur prédicteur du chiffre d&apos;affaires de l&apos;an prochain.
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Filière</TableHead>
                <TableHead className="text-right">Cohorte</TableHead>
                <TableHead className="text-right">Poursuivent</TableHead>
                <TableHead className="text-right">Taux de rétention</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data || data.retention.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-sm text-muted-foreground">
                    {isLoading ? "Chargement…" : "Pas encore de parcours sur plusieurs semestres."}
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
            Valeur par famille
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            L&apos;unité économique est le foyer, pas l&apos;élève : une fratrie qui part, ce sont
            plusieurs scolarités perdues le même jour. Montants <strong>réalisés</strong>, pas
            projetés.
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Famille</TableHead>
                <TableHead className="text-right">Enfants</TableHead>
                <TableHead className="text-right">Encaissé</TableHead>
                <TableHead className="text-right">Ancienneté</TableHead>
                <TableHead className="text-right">Revenu annuel moyen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data || data.familles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-sm text-muted-foreground">
                    {isLoading ? "Chargement…" : "Aucune famille rattachée à un élève payant."}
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
                          title="Cible d'une remise fratrie"
                        >
                          fratrie
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{fam.enfants}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatFcfa(fam.encaisseTotal)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fam.anneesPresence === null ? "—" : `${fam.anneesPresence} an(s)`}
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
              25 familles affichées sur {data.familles.length}. L&apos;export contient la liste
              complète.
            </p>
          )}
        </CardContent>
      </Card>

      {data && (
        <p className="text-xs text-muted-foreground">
          Données au {new Date(data.computedAt).toLocaleString(formatLocale())}.
          {cov?.historiqueStatutsDepuis && (
            <>
              {" "}
              Historique des statuts élève constitué depuis le{" "}
              {new Date(cov.historiqueStatutsDepuis).toLocaleDateString(formatLocale())} : les départs
              antérieurs à cette date ne sont pas datables.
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
        { value: "rentabilite", label: "Rentabilité", content: <Rentabilite /> },
        { value: "charges", label: "Charges", content: <SaisieCharges /> },
      ]}
    />
  );
}
