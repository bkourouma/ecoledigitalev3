"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@ecoledigitale/ui";
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Loader2,
  AlertCircle,
  Lock,
  UserRound,
  Users,
  Banknote,
  PencilLine,
} from "lucide-react";
import { useSeanceDetail, BLOCKER_LABELS } from "@/lib/hooks/use-professional-remuneration";
import { STATUT_LABELS, STATUT_STYLES, fmtDate, fmtHeures } from "../_shared";

/**
 * Fiche d'une séance — Module Professionnel (feature 031).
 *
 * Le tableau de validation ne porte que ce qui sert à décider : date, volume,
 * enseignant, statut, payabilité. Tout le reste — filière, cohorte, semestre,
 * répartition des pointages, traçabilité, paiement rattaché — vit ici. Une
 * colonne de plus dans la liste rendait chaque ligne illisible ; une page dédiée
 * ne coûte rien tant qu'on ne l'ouvre pas.
 */

const PRESENCE_LABELS: Record<string, string> = {
  get present() { return tx("screens.common.presents2"); },
  get absent() { return tx("screens.common.absents2"); },
  get retard() { return tx("screens.common.retards"); },
  get excuse() { return tx("screens.common.absencesJustifiees"); },
};

function Champ({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-sm">{children}</span>
    </div>
  );
}

function fmtMontant(v: number, devise = "XOF") {
  return `${Math.round(v).toLocaleString(formatLocale())} ${devise}`;
}

function fmtHorodatage(v: string | null) {
  if (!v) return "—";
  const d = new Date(v);
  return isNaN(d.getTime()) ? v : d.toLocaleString(formatLocale());
}

export default function SeanceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = (params?.id as string) ?? null;
  const { data: s, isLoading, isError, error } = useSeanceDetail(id);

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (isError || !s) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <Card className="border-red-500/40">
          <CardContent className="flex items-center gap-3 py-8 text-red-400">
            <AlertCircle className="h-6 w-6 shrink-0" />
            <p>{(error as Error)?.message ?? tx("screens.common.seanceIntrouvable")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const verrouillee = Boolean(
    s.paiement_statut && ["approved", "paid"].includes(s.paiement_statut)
  );
  const totalPointages = s.presences_detail.reduce((n, p) => n + p.n, 0);

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-6">
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <div>
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-2"
          >
            <ArrowLeft className="h-4 w-4" />
            {tx("screens.professionnel.admin.remuneration.seances.pId.page.retourALaValidation")}
          </button>
          <h1 className="whitespace-nowrap font-bold flex items-center gap-2 text-2xl leading-tight md:text-3xl">
            <CalendarCheck className="h-6 w-6 text-indigo-400" />
            {s.ecue_libelle ?? tx("screens.common.seance")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            <span className="font-mono text-xs">{s.ecue_code}</span>
            {s.seance_libelle && <> · {s.seance_libelle}</>} · {fmtDate(s.date)}
          </p>
        </div>

        <div className="text-right shrink-0">
          <span
            className={`inline-block rounded-md border px-3 py-1 text-sm font-medium ${STATUT_STYLES[s.statut]}`}
          >
            {STATUT_LABELS[s.statut]}
          </span>
          <div className="mt-2">
            {verrouillee ? (
              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                <Lock className="h-4 w-4" />
                {tx("screens.common.payee")}
              </span>
            ) : s.payable ? (
              <span className="inline-flex items-center gap-1 text-sm text-emerald-400 font-medium">
                <CheckCircle2 className="h-4 w-4" />
                {tx("screens.professionnel.admin.remuneration.seances.pId.page.payable")}
              </span>
            ) : (
              <span className="text-sm text-amber-400">
                {s.blockers.map((b) => BLOCKER_LABELS[b]).join(" · ")}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Rattachement pédagogique — ce qui a quitté le tableau */}
      <Card>
        <CardContent className="p-5">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            {tx("screens.professionnel.admin.remuneration.seances.pId.page.rattachement")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Champ label={tx("screens.common.filiere")}>{s.filiere_nom ?? "—"}</Champ>
            <Champ label={tx("screens.common.session")}>{s.cohorte_libelle ?? "—"}</Champ>
            <Champ label={tx("screens.common.semestre")}>{s.semestre_libelle ?? "—"}</Champ>
            <Champ label="ECUE">
              <span className="font-mono text-xs text-muted-foreground">{s.ecue_code}</span>{" "}
              {s.ecue_libelle}
            </Champ>
            <Champ label={tx("screens.common.enseignant")}>
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5 text-muted-foreground" />
                {s.enseignant_nom ?? tx("screens.common.aucun")}
              </span>
            </Champ>
            <Champ label={tx("screens.professionnel.admin.remuneration.seances.pId.page.libelleDeLaSeance")}>{s.seance_libelle ?? "—"}</Champ>
          </div>
        </CardContent>
      </Card>

      {/* Temps et volume */}
      <Card>
        <CardContent className="p-5">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            {tx("screens.professionnel.admin.remuneration.seances.pId.page.temps")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Champ label={tx("screens.common.date")}>{fmtDate(s.date)}</Champ>
            <Champ label={tx("screens.common.horaires")}>
              {s.heure_debut && s.heure_fin
                ? `${s.heure_debut.slice(0, 5)} – ${s.heure_fin.slice(0, 5)}`
                : tx("screens.professionnel.admin.remuneration.seances.pId.page.sansHoraires")}
            </Champ>
            <Champ label={tx("screens.professionnel.admin.remuneration.seances.pId.page.volumeRetenuPourLaPaie")}>
              <span className="font-medium">{fmtHeures(s.duree_heures)}</span>
            </Champ>
            <Champ label={tx("screens.professionnel.admin.remuneration.seances.pId.page.volumePlanifie")}>{fmtHeures(s.duree_planifiee)}</Champ>
          </div>

          {/* La dérogation ne se devine pas d'un volume seul : dire qui l'a
              posée et quand est ce qui la rend contrôlable. */}
          {s.duree_payee != null && (
            <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
              <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
                <PencilLine className="h-4 w-4" />
                {tx("screens.professionnel.admin.remuneration.seances.pId.page.volumeCorrigeParLaComptabilite")}
              </span>
              <p className="mt-1 text-amber-200/90">
                {txn("screens.professionnel.admin.remuneration.seances.pId.page.retenuesAuLieuDePrevuesLes", { duree_payee: fmtHeures(s.duree_payee), duree_planifiee: fmtHeures(s.duree_planifiee) })}
              </p>
              <p className="mt-1 text-xs text-amber-200/70">
                {s.duree_payee_par_nom ? tx("screens.professionnel.admin.remuneration.seances.pId.page.par", { duree_payee_par_nom: s.duree_payee_par_nom }) : tx("screens.professionnel.admin.remuneration.seances.pId.page.auteurInconnu")} ·{" "}
                {fmtHorodatage(s.duree_payee_le)}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pointages */}
      <Card>
        <CardContent className="p-5">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            {tx("screens.common.appel")}
          </h2>
          {totalPointages === 0 ? (
            <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
              {tx("screens.professionnel.admin.remuneration.seances.pId.page.aucunPointageEnregistreLAppelN")}
            </p>
          ) : (
            <div className="flex flex-wrap gap-4">
              {s.presences_detail.map((p) => (
                <div key={p.statut} className="rounded-lg border border-border px-4 py-2">
                  <div className="text-xs text-muted-foreground">
                    {PRESENCE_LABELS[p.statut] ?? p.statut}
                  </div>
                  <div className="text-xl font-bold">{p.n}</div>
                </div>
              ))}
              <div className="rounded-lg border border-border px-4 py-2 bg-muted/40">
                <div className="text-xs text-muted-foreground">{tx("screens.professionnel.admin.remuneration.seances.pId.page.totalPointe")}</div>
                <div className="text-xl font-bold">{totalPointages}</div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Traçabilité */}
      <Card>
        <CardContent className="p-5">
          <h2 className="text-sm font-semibold mb-4">{tx("screens.professionnel.admin.remuneration.seances.pId.page.tracabilite")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Champ label={tx("screens.professionnel.admin.remuneration.seances.pId.page.valideePourLaPaie")}>
              {s.validated_at ? (
                <>
                  {fmtHorodatage(s.validated_at)}
                  {s.validated_by_nom && (
                    <span className="text-muted-foreground"> {txn("screens.professionnel.admin.remuneration.seances.pId.page.par2", { validated_by_nom: s.validated_by_nom })}</span>
                  )}
                </>
              ) : (
                <span className="text-amber-400">{tx("screens.professionnel.admin.remuneration.seances.pId.page.pasEncoreValidee")}</span>
              )}
            </Champ>
            <Champ label={tx("screens.professionnel.admin.remuneration.seances.pId.page.origineDeLaSeance")}>
              {s.saisie_comptable
                ? tx("screens.professionnel.admin.remuneration.seances.pId.page.ajouteeDepuisLEcranDePaie")
                : tx("screens.professionnel.admin.remuneration.seances.pId.page.creeeDansLePlanningPedagogique")}
            </Champ>
          </div>
        </CardContent>
      </Card>

      {/* Paiement rattaché */}
      <Card>
        <CardContent className="p-5">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Banknote className="h-4 w-4 text-muted-foreground" />
            {tx("screens.common.paiement")}
          </h2>
          {s.lignes_paiement.length === 0 ? (
            <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
              {tx("screens.professionnel.admin.remuneration.seances.pId.page.cetteSeanceNEstRattacheeA")}
            </p>
          ) : (
            <div className="space-y-3">
              {s.lignes_paiement.map((l, i) => (
                <div key={i} className="rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm">
                      {l.periode ?? tx("screens.professionnel.admin.remuneration.seances.pId.page.periodeInconnue")} ·{" "}
                      <span className="text-muted-foreground">{l.statut}</span>
                    </span>
                    <span className="font-mono font-medium">
                      {fmtMontant(l.montant, l.currency)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {fmtHeures(l.heures)} × {fmtMontant(l.tarif, l.currency)}
                    {l.is_overtime && (" " + tx("screens.professionnel.admin.remuneration.seances.pId.page.heuresSupplementaires"))}
                  </p>
                  {/* Le tarif est figé au calcul : une révision ultérieure ne
                      réécrit pas un bulletin déjà produit. */}
                  <p className="text-xs text-muted-foreground mt-1">
                    {tx("screens.professionnel.admin.remuneration.seances.pId.page.tarifFigeAuMomentDuCalcul")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
