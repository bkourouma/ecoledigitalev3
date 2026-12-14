"use client";

import { tx } from "@/platform/i18n/tx";
import { CalendarCheck } from "lucide-react";
import { useMyAttendanceHistory } from "@/lib/hooks/use-professional-student";
import { PresencesView } from "@/components/PresencesView";

/**
 * Présences & absences — espace étudiant (Module Professionnel).
 *
 * Pendant de la section « Présences & absences » du détail enfant côté parent,
 * borné à l'étudiant connecté. Les compteurs, les filtres et l'historique
 * vivent dans `PresencesView`, partagé avec l'écran équivalent de l'espace
 * parent (`/parent/presences`).
 */
export default function MesPresencesPage() {
  const query = useMyAttendanceHistory();
  const toutes: any[] = (query.data as any[]) ?? [];

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-6">
      {/* Header */}
      <div>
        <h1 className="font-bold bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent flex items-center gap-2 whitespace-nowrap text-2xl leading-tight md:text-3xl">
          <CalendarCheck className="h-7 w-7 text-emerald-500" />
          {tx("screens.common.presencesAbsences")}
        </h1>
        <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
          {tx("screens.professionnel.etudiant.presences.page.votreAssiduiteSeanceParSeanceTelle")}
        </p>
      </div>

      <PresencesView
        toutes={toutes}
        isLoading={query.isLoading}
        isError={query.isError}
        errorMessage={(query.error as Error)?.message}
      />
    </div>
  );
}
