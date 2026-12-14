"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@ecoledigitale/ui";
import { Loader2, AlertCircle, CalendarClock, Layers, CalendarRange } from "lucide-react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { EmploiTempsGrid } from "@/components/professional/EmploiTempsGrid";
import { useChildEmploiTemps } from "@/lib/hooks/use-professional-emploi-temps";

/**
 * Emploi du temps d'un enfant — espace parent.
 *
 * Reprend la grille et la cascade de filtres de « Mon emploi du temps »
 * (espace étudiant, apps/web/src/app/student/schedule) : l'année scolaire
 * commande les classes, qui commandent les semestres, qui commandent
 * l'affichage.
 */

function fmtDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return isNaN(d.getTime()) ? String(value) : d.toLocaleDateString(formatLocale());
}

interface ChildEmploiTempsProps {
  childId?: string | null;
  /** Message affiché tant qu'aucun enfant n'est choisi (page multi-enfants). */
  noChildMessage?: string;
}

export function ChildEmploiTemps({ childId, noChildMessage }: ChildEmploiTempsProps) {
  const { data, isLoading, isError, error } = useChildEmploiTemps(childId);

  const [annee, setAnnee] = useState("");
  const [nomClasse, setNomClasse] = useState("");
  const [semestreId, setSemestreId] = useState("");

  // Changer d'enfant remet la cascade à zéro : les choix précédents portent sur
  // les cours d'un autre élève.
  useEffect(() => {
    setAnnee("");
    setNomClasse("");
    setSemestreId("");
  }, [childId]);

  const slots: any[] = (data as any[]) ?? [];

  // Années scolaires couvertes par l'emploi du temps de l'enfant.
  const anneeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of slots) if (s.annee_scolaire) set.add(s.annee_scolaire);
    return Array.from(set)
      .sort((a, b) => b.localeCompare(a))
      .map((value) => ({ value, label: value }));
  }, [slots]);

  // Noms de classe suivis par l'enfant sur l'année retenue.
  const nomOptions = useMemo(() => {
    if (!annee) return [] as { value: string; label: string }[];
    const set = new Set<string>();
    for (const s of slots) {
      if (s.classe_nom && s.annee_scolaire === annee) set.add(s.classe_nom);
    }
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b, "fr"))
      .map((value) => ({ value, label: value }));
  }, [slots, annee]);

  // Semestres de la classe retenue. Le libellé est générique (« Semestre 1 »)
  // mais la classe étant déjà choisie, il n'y a plus d'ambiguïté.
  const semestreOptions = useMemo(() => {
    if (!nomClasse) return [] as { value: string; label: string }[];
    const map = new Map<string, string>();
    for (const s of slots) {
      if (!s.semestre_id || s.classe_nom !== nomClasse) continue;
      if (annee && s.annee_scolaire !== annee) continue;
      map.set(s.semestre_id, s.semestre_libelle ?? "Semestre");
    }
    return Array.from(map, ([value, label]) => ({ value, label })).sort((a, b) =>
      a.label.localeCompare(b.label, "fr")
    );
  }, [slots, nomClasse, annee]);

  const visibleSlots = useMemo(
    () =>
      semestreId
        ? slots.filter((s) => s.semestre_id === semestreId && s.classe_nom === nomClasse)
        : [],
    [slots, semestreId, nomClasse]
  );

  // Intervalle de période couvert par les créneaux affichés.
  const period = useMemo(() => {
    const debuts = visibleSlots.map((s) => s.date_debut).filter(Boolean).sort();
    const fins = visibleSlots.map((s) => s.date_fin).filter(Boolean).sort();
    return {
      debut: debuts[0] ?? null,
      fin: fins.length ? fins[fins.length - 1] : null,
    };
  }, [visibleSlots]);

  if (!childId) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center text-center py-16 gap-3">
          <div className="rounded-full bg-indigo-50 p-4">
            <CalendarClock className="h-8 w-8 text-indigo-500" />
          </div>
          <h3 className="text-lg font-semibold">{tx("screens.common.choisissezUnEnfant")}</h3>
          <p className="text-muted-foreground max-w-md">
            {noChildMessage ?? tx("screens.parent.components.childEmploiTemps.selectionnezUnEnfantPourAfficherSon")}
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (isError) {
    return (
      <Card className="border-red-200">
        <CardContent className="flex items-center gap-3 py-8 text-red-700">
          <AlertCircle className="h-6 w-6 shrink-0" />
          <p>
            {(error as Error)?.message ??
              tx("screens.parent.components.childEmploiTemps.impossibleDeChargerLEmploiDu")}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Rien à choisir tant qu'aucun créneau n'est planifié. */}
      {anneeOptions.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:max-w-2xl">
          {/* L'année ouvre la cascade : elle occupe sa propre ligne. */}
          <div className="sm:col-span-2">
            <label className="text-sm font-medium">{tx("screens.common.anneeScolaire")}</label>
            <div className="mt-1.5">
              <SearchableSelect
                value={annee}
                onChange={(v) => {
                  setAnnee(v);
                  // Classes et semestres dépendent de l'année : les choix
                  // précédents n'ont plus de sens.
                  setNomClasse("");
                  setSemestreId("");
                }}
                icon={<CalendarRange className="h-4 w-4 text-gray-400" />}
                placeholder={tx("screens.common.choisirUneAnnee")}
                searchPlaceholder={tx("screens.common.rechercherUneAnnee")}
                options={anneeOptions}
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">{tx("screens.common.nomDeClasse")}</label>
            <div className="mt-1.5">
              <SearchableSelect
                value={nomClasse}
                onChange={(v) => {
                  setNomClasse(v);
                  // Les semestres dépendent de la classe : le choix précédent
                  // n'a plus de sens.
                  setSemestreId("");
                }}
                icon={<Layers className="h-4 w-4 text-gray-400" />}
                disabled={!annee}
                placeholder={tx("screens.common.choisirUneClasse")}
                searchPlaceholder={tx("screens.common.rechercherUnNomDeClasse")}
                options={nomOptions}
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">{tx("screens.common.semestre")}</label>
            <div className="mt-1.5">
              <SearchableSelect
                value={semestreId}
                onChange={setSemestreId}
                icon={<CalendarRange className="h-4 w-4 text-gray-400" />}
                disabled={!nomClasse}
                placeholder={tx("screens.common.choisirUnSemestre")}
                searchPlaceholder={tx("screens.common.rechercherUnSemestre")}
                options={semestreOptions}
              />
            </div>
          </div>
        </div>
      )}

      {slots.length > 0 && (!annee || !nomClasse || !semestreId) ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center text-center py-16 gap-3">
            <div className="rounded-full bg-indigo-50 p-4">
              <CalendarRange className="h-8 w-8 text-indigo-500" />
            </div>
            <h3 className="text-lg font-semibold">
              {!annee
                ? tx("screens.common.choisissezUneAnneeScolaire")
                : !nomClasse
                  ? tx("screens.common.choisissezUneClasse")
                  : tx("screens.common.choisissezUnSemestre")}
            </h3>
            <p className="text-muted-foreground max-w-md">
              {!annee
                ? tx("screens.parent.components.childEmploiTemps.selectionnezUneAnneeScolaireCiDessus")
                : !nomClasse
                  ? tx("screens.parent.components.childEmploiTemps.selectionnezUneClasseCiDessusPuis")
                  : tx("screens.common.selectionnezUnSemestreCiDessusPour")}
            </p>
          </CardContent>
        </Card>
      ) : slots.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center text-center py-16 gap-3">
            <div className="rounded-full bg-indigo-50 p-4">
              <CalendarClock className="h-8 w-8 text-indigo-500" />
            </div>
            <h3 className="text-lg font-semibold">{tx("screens.common.aucunCoursPlanifie")}</h3>
            <p className="text-muted-foreground max-w-md">
              {tx("screens.parent.components.childEmploiTemps.aucunCreneauNEstEncoreProgramme")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {(period.debut || period.fin) && (
            <div className="flex items-center gap-2 text-sm">
              <CalendarRange className="h-4 w-4 text-indigo-500" />
              <span className="text-muted-foreground">{tx("screens.common.periode2")}</span>
              <span className="font-medium text-foreground">
                {txn("screens.common.duAu", { debut: fmtDate(period.debut), fin: fmtDate(period.fin) })}
              </span>
            </div>
          )}
          <Card className="shadow-lg overflow-hidden">
            <CardContent className="p-0">
              <EmploiTempsGrid slots={visibleSlots} showTeacher showFiliere />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
