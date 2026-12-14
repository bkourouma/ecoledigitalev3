"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useMemo, useState } from "react";
import { Loader2, Settings, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OwnerPageHeader } from "@/components/owner/OwnerPageHeader";
import { type OwnerReportContent } from "@/lib/utils/owner-report";
import { VIZ_STATUS, formatFcfa } from "@/components/owner/charts/palette";
import { useOwnerPayroll } from "@/lib/hooks/use-owner-payroll";
import type { OwnerPayrollArchive } from "@ecoledigitale/contracts";

/**
 * Configuration & validation — les deux entrées du menu administrateur qui
 * n'avaient aucun pendant propriétaire.
 *
 * POURQUOI LES DEUX SONT SUR LE MÊME ONGLET
 *
 * Elles répondent à une seule question : **pourquoi rien n'est payable ?** Un
 * enseignant sans configuration ne peut pas recevoir de bulletin ; une séance
 * non validée n'est pas due ; une séance validée sans tarif résoluble n'est pas
 * chiffrable. Les séparer obligerait à visiter deux écrans pour comprendre un
 * seul blocage.
 *
 * `validated_at` GOUVERNE LA PAYABILITÉ, et c'est le premier poste de litige :
 * un enseignant qui a fait cours et dont la séance n'est pas validée n'est pas
 * payé, et personne ne le voit.
 */
export function Configuration() {
  const [archive] = useState<OwnerPayrollArchive>("toutes");

  const params = useMemo(() => ({ archive }), [archive]);
  const { data, isLoading, error } = useOwnerPayroll(params);

  const construireRapport = (): OwnerReportContent => {
    const c = data!.configuration;
    const s = data!.seances;
    return {
      filename: "configuration-paie",
      blocks: [
        { kind: "heading", text: "Configuration des enseignants", level: 1 },
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Enseignants", String(c.enseignants)],
            ["Avec configuration de paie", String(c.avecConfiguration)],
            ["SANS configuration", String(c.sansConfiguration)],
            ["Tarifs d'ECUE", String(c.tarifsEcue)],
            ["Dont nominatifs", String(c.tarifsNominatifs)],
            ["Dont génériques", String(c.tarifsGeneriques)],
            ["Tarifs expirés", String(c.tarifsExpires)],
          ],
        },
        { kind: "heading", text: "Validation des séances", level: 1 },
        {
          kind: "keyValues",
          columns: 2,
          items: [
            ["Séances enregistrées", String(s.total)],
            ["Validées", String(s.validees)],
            ["Horodatées", String(s.horodatees)],
            ["Valorisables", String(s.valorisables)],
            [
              "Engagement non décaissé",
              s.engagementNonPaye === null ? "Non mesuré" : formatFcfa(s.engagementNonPaye),
            ],
          ],
        },
        ...(s.raisonNonValorisable
          ? [{ kind: "note" as const, text: s.raisonNonValorisable }]
          : []),
      ],
    };
  };

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
        {tx("screens.owner.remuneration.configuration.chargementDeLaConfiguration")}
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

  const c = data.configuration;
  const s = data.seances;

  return (
    <div className="space-y-6">
      <OwnerPageHeader
        title={tx("screens.owner.remuneration.configuration.configurationValidationDesSeances")}
        question={tx("screens.owner.remuneration.configuration.pourquoiUnEnseignantNEstIl")}
        precision={tx("screens.owner.remuneration.configuration.troisVerrousSePosentDansCet")}
        pdf={data ? construireRapport : undefined}
      />

      {/* Le blocage en tête : c'est la seule chose de cet onglet sur laquelle on
          agit, et la raison est écrite plutôt que déduite d'un zéro. */}
      {s.raisonNonValorisable && (
        <Card style={{ borderColor: VIZ_STATUS.critical }}>
          <CardContent className="p-4 text-sm">
            <strong>{tx("screens.owner.remuneration.configuration.rienNEstPayableEnL")}</strong> {s.raisonNonValorisable}
          </CardContent>
        </Card>
      )}

      {c.sansConfiguration > 0 && (
        <Card style={{ borderColor: VIZ_STATUS.warning }}>
          <CardContent className="p-4 text-sm">
            <strong>
              {txn("screens.owner.remuneration.configuration.enseignantSSansConfigurationDePaie", { sansConfiguration: c.sansConfiguration })}
            </strong>{" "}{tx("screens.owner.remuneration.configuration.leurBulletinNePeutPasEtre")}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings className="h-4 w-4" />
            {tx("screens.owner.remuneration.configuration.configurationDesEnseignants")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["Enseignants", c.enseignants, "", false],
                [tx("screens.owner.remuneration.configuration.avecConfiguration"), c.avecConfiguration, "", false],
                ["Sans configuration", c.sansConfiguration, "bulletin incalculable", true],
                [
                  "Tarifs d'ECUE",
                  c.tarifsEcue,
                  tx("screens.owner.remuneration.configuration.nominatifSGeneriqueS", { tarifsNominatifs: c.tarifsNominatifs, tarifsGeneriques: c.tarifsGeneriques }),
                  false,
                ],
              ] as Array<[string, number, string, boolean]>
            ).map(([label, valeur, hint, alerte]) => (
              <div key={label} className="rounded-md border p-3">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">
                  {label}
                </div>
                <div
                  className="mt-1 text-xl font-semibold tabular-nums"
                  style={alerte && valeur > 0 ? { color: VIZ_STATUS.warning } : undefined}
                >
                  {valeur}
                </div>
                {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
              </div>
            ))}
          </div>

          {/*
            Un tarif générique convient tant qu'un enseignant ne négocie pas le
            sien. Le jour où il le fait, l'absence de nominatif se règle en
            litige — et ce fait ne se lit nulle part ailleurs.
          */}
          {c.tarifsNominatifs === 0 && c.tarifsGeneriques > 0 && (
            <p className="mt-4 text-sm text-muted-foreground">
              {txn("screens.owner.remuneration.configuration.lesTarifsSontTous", { tarifsGeneriques: c.tarifsGeneriques })} <strong>{tx("screens.owner.remuneration.configuration.generiques")}</strong> {tx("screens.owner.remuneration.configuration.aucunNEstAttacheAUn")}
            </p>
          )}
          {c.tarifsExpires > 0 && (
            <p className="mt-2 text-sm" style={{ color: VIZ_STATUS.warning }}>
              {txn("screens.owner.remuneration.configuration.tarifSExpireSLesSeances", { tarifsExpires: c.tarifsExpires })}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4" />
            {tx("screens.common.validationDesSeances")}
          </CardTitle>
          <p className="text-xs font-normal text-muted-foreground">
            {tx("screens.owner.remuneration.configuration.uneSeanceNonValideeNEst")}
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                [tx("screens.common.seances"), s.total, tx("screens.owner.remuneration.configuration.enregistrees"), false],
                [tx("screens.common.validees"), s.validees, tx("screens.owner.remuneration.configuration.payablesSurLePrincipe"), s.validees === 0],
                [tx("screens.owner.remuneration.configuration.horodatees"), s.horodatees, tx("screens.owner.remuneration.configuration.dureeCalculable"), false],
                [tx("screens.owner.remuneration.configuration.valorisables"), s.valorisables, tx("screens.owner.remuneration.configuration.tarifResolu"), s.valorisables === 0],
              ] as Array<[string, number, string, boolean]>
            ).map(([label, valeur, hint, alerte]) => (
              <div key={label} className="rounded-md border p-3">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">
                  {label}
                </div>
                <div
                  className="mt-1 text-xl font-semibold tabular-nums"
                  style={
                    alerte && s.total > 0 ? { color: VIZ_STATUS.critical } : undefined
                  }
                >
                  {valeur}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-md border p-3">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              {tx("screens.owner.remuneration.configuration.engagementPrisEtNonDecaisse")}
            </div>
            {/* « non mesuré » et non 0 FCFA : une séance sans tarif résoluble n'a
                pas un coût nul, elle n'a pas de coût connu. */}
            <div className="mt-1 text-2xl font-semibold tabular-nums">
              {s.engagementNonPaye === null ? (
                <span className="text-sm italic text-muted-foreground">{tx("screens.common.nonMesure")}</span>
              ) : (
                formatFcfa(s.engagementNonPaye)
              )}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {tx("screens.owner.remuneration.configuration.seancesValideesValoriseesAuTarifEn")}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
