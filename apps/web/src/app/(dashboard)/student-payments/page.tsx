"use client";

import { tx } from "@/platform/i18n/tx";
import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

const MotionDiv = dynamic(
  () => import("framer-motion").then((mod) => mod.motion.div),
  { ssr: false }
);
import { Alert, AlertDescription } from "@ecoledigitale/ui";
import { AlertTriangle, Loader2 } from "lucide-react";
import { ProfessionalPaymentsTracking } from "./components/ProfessionalPaymentsTracking";
import { useCurrentStudent } from "@/lib/hooks/use-student-data";
import { isStudentProfileMissingError } from "@/lib/student-profile-errors";

/**
 * Mes paiements — espace étudiant.
 *
 * L'écran ne fait plus qu'UNE chose : la traçabilité des règlements du Module
 * Professionnel, en regard de ce que l'administration voit sur
 * `/admin/finances/student-payments`. Ni frais scolaires, ni échéancier, ni
 * formulaire de paiement, ni reçus : les versements sont saisis par la
 * scolarité, l'étudiant les consulte.
 */
export default function StudentPaymentsPage() {
  const { data: session, status: sessionStatus } = useSession();
  const router = useRouter();

  // Le profil étudiant n'alimente pas l'écran (l'API travaille sur l'utilisateur
  // authentifié), mais son absence est LA cause d'un écran vide : autant la
  // nommer plutôt que d'afficher « aucune inscription ».
  const {
    isLoading: isLoadingStudent,
    error: currentStudentError,
  } = useCurrentStudent();

  if (sessionStatus === "loading" || isLoadingStudent) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
          <p className="text-muted-foreground">{tx("screens.gDashboard.studentPayments.page.chargementDeVosPaiements")}</p>
        </div>
      </div>
    );
  }

  if (!session) {
    router.push("/login");
    return null;
  }

  if (currentStudentError) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            {isStudentProfileMissingError(currentStudentError)
              ? tx("screens.common.ceCompteNEstPasEncore")
              : currentStudentError instanceof Error
                ? currentStudentError.message
                : tx("screens.gDashboard.studentPayments.page.impossibleDeChargerLeProfilEtudiant")}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <MotionDiv
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h1 className="font-bold text-foreground whitespace-nowrap text-2xl leading-tight md:text-3xl">{tx("screens.common.mesPaiements")}</h1>
        <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
          {tx("screens.gDashboard.studentPayments.page.suiviDeVosReglementsDuModule")}
        </p>
      </MotionDiv>

      <MotionDiv
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.6 }}
      >
        <ProfessionalPaymentsTracking />
      </MotionDiv>
    </div>
  );
}
