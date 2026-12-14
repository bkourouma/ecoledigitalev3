"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useMemo, useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { tableOrNote, type OwnerReportContent } from "@/lib/utils/owner-report";
import { VIZ_STATUS } from "@/components/owner/charts/palette";
import { useOwnerPedagogie, buildQueryString } from "@/lib/hooks/use-owner-pedagogie";
import { useOwnerFilters } from "@/components/owner/filters/owner-filters-context";
import type { OwnerUeCategorie } from "@ecoledigitale/contracts";

/**
 * Rattrapages — la session 2, vue comme un chantier et non comme un taux.
 *
 * LA QUESTION À LAQUELLE CET ONGLET RÉPOND
 *
 * L'onglet Professionnel dit déjà quelle PART des validations vient du
 * rattrapage. Celui-ci répond à la question d'avant : **qui est concerné, et
 * est-ce que ça marche ?**
 *
 * Une session de rattrapage coûte des salles, des surveillants et des
 * corrections. Si sa moyenne ne dépasse pas celle de la session normale, elle
 * ne rattrape personne — elle repousse. Les deux moyennes sont donc affichées
 * côte à côte : c'est le seul moyen de trancher, et aucune des deux ne se lit
 * seule.
 *
 * Les ECUE les plus reprises disent où le programme casse. Deux ECUE qui
 * concentrent les rattrapages d'une promotion justifient de revoir leur
 * volume horaire ou leur enseignant, pas d'ajouter une session.
 */

/** Une note absente n'est pas une note à zéro. */
function note(v: number | null): string {
  return v === null ? "—" : v.toFixed(2);
}

export function Rattrapages() {
  const { anneeScolaire, filiereIds, semestreId, nomClasse, categorie } = useOwnerFilters();
  const [statut] = useState<"en_cours" | "termine" | "tous">("tous");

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

  const construireRapport = (): OwnerReportContent => {
    const r = data!.rattrapage;
    return {
      filename: "rattrapages",
      blocks: [
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Étudiants en rattrapage", String(r.etudiantsConcernes)],
            ["Notes de session 2", String(r.notesSession2)],
            ["Moyenne session 2", note(r.moyenneSession2)],
            ["Moyenne session 1", note(r.moyenneSession1)],
          ],
        },
        { kind: "heading", text: "ECUE les plus reprises", level: 1 },
        tableOrNote(
          [
            { header: "ECUE" },
            { header: "Classe", width: 60 },
            { header: "Étudiants", width: 28, align: "right" },
            { header: "Moyenne", width: 28, align: "right" },
          ],
          r.ecueLesPlusReprises.map((e) => [
            `${e.code} — ${e.libelle}`,
            e.filiereName ?? "—",
            String(e.etudiants),
            note(e.moyenne),
          ]),
          "Aucune note de session 2 sur ce périmètre."
        ),
      ],
    };
  };

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
        {tx("screens.owner.pedagogie.rattrapages.chargementDesRattrapages")}
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="max-w-lg border-red-200 bg-red-50">
        <CardContent className="p-6 text-sm text-red-700">
          {error instanceof Error ? error.message : tx("screens.common.impossibleDeChargerLesDonnees")}
        </CardContent>
      </Card>
    );
  }

  const r = data.rattrapage;
  /* Le rattrapage n'a d'intérêt que s'il fait progresser : on compare, on ne
     commente pas une moyenne isolée. `null` des deux côtés quand rien n'est
     mesurable — une session sans note n'a pas de moyenne. */
  const progresse =
    r.moyenneSession1 !== null && r.moyenneSession2 !== null
      ? r.moyenneSession2 - r.moyenneSession1
      : null;

  return (
    <div className="space-y-6">
      <OwnerPageHeader
        title={tx("screens.common.rattrapages")}
        question={tx("screens.owner.pedagogie.rattrapages.quiRepasseEtEstCeQue")}
        precision={tx("screens.owner.pedagogie.rattrapages.session2DesUnitesDEnseignement")}
        pdf={data ? construireRapport : undefined}
        csv={{
          endpoint: "/api/v1/owner/pedagogie",
          queryString: `${buildQueryString(params)}&format=csv`,
          filename: "rattrapages.csv",
        }}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              {tx("screens.owner.pedagogie.rattrapages.etudiantsEnRattrapage")}
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">
              {r.etudiantsConcernes}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {txn("screens.owner.pedagogie.rattrapages.noteSDeSession2", { notesSession2: r.notesSession2 })}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              {tx("screens.owner.pedagogie.rattrapages.moyenneSession2")}
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">
              {note(r.moyenneSession2)}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {txn("screens.owner.pedagogie.rattrapages.session1", { moyenneSession1: note(r.moyenneSession1) })}
            </div>
          </CardContent>
        </Card>
        <Card className="sm:col-span-2">
          <CardContent className="p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              {tx("screens.owner.pedagogie.rattrapages.laSession2FaitElleProgresser")}
            </div>
            {progresse === null ? (
              /* Ni verdict ni flèche sans les deux moyennes : une couleur seule
                 n'est pas une information. */
              <div className="mt-1 text-sm italic text-muted-foreground">
                {tx("screens.owner.pedagogie.rattrapages.nonMesurableIlFautDesNotes")}
              </div>
            ) : (
              <>
                <div
                  className="mt-1 text-2xl font-semibold tabular-nums"
                  style={{
                    color: progresse > 0 ? VIZ_STATUS.good : VIZ_STATUS.critical,
                  }}
                >
                  {txn("screens.owner.pedagogie.rattrapages.pointS", { value: progresse > 0 ? "+" : "", progresse: progresse.toFixed(2) })}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {progresse > 0
                    ? tx("screens.owner.pedagogie.rattrapages.laSession2ReleveLeNiveau")
                    : tx("screens.owner.pedagogie.rattrapages.laSession2NeRelevePas")}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <RotateCcw className="h-4 w-4" />
            {tx("screens.owner.pedagogie.rattrapages.ecueLesPlusReprises")}
          </CardTitle>
          <p className="text-xs font-normal text-muted-foreground">
            {tx("screens.owner.pedagogie.rattrapages.laOuLeProgrammeCasseDeux")}
          </p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ECUE</TableHead>
                <TableHead>{tx("screens.common.classe")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.etudiants")}</TableHead>
                <TableHead className="text-right">{tx("screens.common.moyenne")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {r.ecueLesPlusReprises.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-sm text-muted-foreground">
                    {tx("screens.owner.pedagogie.rattrapages.aucuneNoteDeSession2Sur")}
                  </TableCell>
                </TableRow>
              ) : (
                r.ecueLesPlusReprises.map((e) => (
                  <TableRow key={e.ecueId}>
                    <TableCell>
                      <div className="font-medium">{e.code}</div>
                      <div className="text-xs text-muted-foreground">{e.libelle}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {e.filiereName ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{e.etudiants}</TableCell>
                    <TableCell
                      className="text-right tabular-nums"
                      style={
                        e.moyenne !== null && e.moyenne < 10
                          ? { color: VIZ_STATUS.critical }
                          : undefined
                      }
                    >
                      {note(e.moyenne)}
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
