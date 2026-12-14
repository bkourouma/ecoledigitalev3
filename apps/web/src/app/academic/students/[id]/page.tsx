"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useParams, useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@ecoledigitale/ui";
import {
  ArrowLeft,
  Calendar,
  Edit,
  FileText,
  GraduationCap,
  MapPin,
  Phone,
  User,
} from "lucide-react";
import { useStudent, useResetStudentPassword } from "@/lib/hooks/use-students";
import { ResetPasswordAction } from "@/components/academic/ResetPasswordAction";
import { ProvenanceEtudiantCard } from "@/components/prospection/ProvenanceEtudiantCard";
import { createApiHeaders } from "@/lib/api-utils";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export default function StudentDetailPage() {
  const router = useRouter();
  const params = useParams();
  const studentId = params.id as string;
  const { data: student, isLoading, error } = useStudent(studentId);
  const resetPassword = useResetStudentPassword();

  const textOrFallback = (value?: string | null) =>
    value && String(value).trim().length > 0 ? value : "—";

  const formatDateOrFallback = (value?: string | Date | null) => {
    if (!value) return "—";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleDateString(formatLocale());
  };

  const genderLabel = (value?: string | null) => {
    if (value === "masculin") return tx("screens.common.masculin");
    if (value === "feminin") return tx("screens.common.feminin");
    return "—";
  };

  const openDiploma = async (url: string) => {
    try {
      const headers = createApiHeaders();
      delete (headers as any)["Content-Type"];
      delete (headers as any)["content-type"];
      const res = await fetch(`${API_BASE_URL}${url}`, { headers });
      if (!res.ok) throw new Error(tx("screens.common.erreurHttp", { status: res.status }));
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, "_blank");
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch (e) {
      alert(tx("screens.academic.students.pId.page.impossibleDOuvrirLeFichierDu"));
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-6 py-8">
        <div className="flex items-center justify-center py-8">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="container mx-auto px-6 py-8">
        <Card>
          <CardContent className="pt-6">
            <p className="text-red-600">
              {error ? tx("screens.common.erreur5", { message: error.message }) : tx("screens.common.etudiantNonTrouve")}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const diplomaUrl = (student as any).lastDiploma as string | undefined;
  // Numéro d'ordre figé de l'étudiant, affiché sur 4 chiffres (`0076`).
  const rawSequenceNumber = (student as any).sequenceNumber as number | null | undefined;
  const sequenceNumber =
    rawSequenceNumber == null ? null : String(rawSequenceNumber).padStart(4, "0");

  return (
    <div className="container mx-auto max-w-4xl px-6 py-8">
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Button variant="outline" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {tx("screens.common.retour")}
          </Button>
          <div>
            <h1 className="whitespace-nowrap bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text font-bold text-transparent leading-tight text-2xl md:text-3xl">
              {textOrFallback(student.user?.firstName)} {textOrFallback(student.user?.lastName)}
            </h1>
            <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
              {(student as any).studentMatricule && (
                <>{txn("screens.academic.students.pId.page.matriculeDesps", { studentMatricule: (student as any).studentMatricule })} </>
              )}
              {/* Numéro d'ordre figé de l'étudiant, sur 4 chiffres — même valeur
                  que sur les cartes de la liste. Remplace l'ancien n° séquentiel
                  d'établissement (10076), qui est réécrit à chaque listing. */}
              {txn("screens.academic.students.pId.page.matriculeIpam", { value: sequenceNumber ?? "—" })}
            </p>
          </div>
        </div>
        <Button
          onClick={() => router.push(`/academic/students/${studentId}/edit`)}
          className="bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700"
        >
          <Edit className="mr-2 h-4 w-4" />
          {tx("screens.common.modifier")}
        </Button>
      </div>

      {/* Le mot de passe genere a la creation part par e-mail. Si l'envoi
          echoue, c'est le seul moyen de rendre le compte utilisable. */}
      <ResetPasswordAction
        className="mb-6"
        personLabel={`${student.user?.firstName ?? ""} ${student.user?.lastName ?? ""}`.trim() || tx("screens.common.cetEtudiant")}
        onReset={async () => (await resetPassword.mutateAsync(studentId)).initialPassword}
      />

      <div className="space-y-6">
        {/* Informations personnelles */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              {tx("screens.common.informationsPersonnelles")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.prenom2")}</p>
                <p>{textOrFallback(student.user?.firstName)}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.nom2")}</p>
                <p>{textOrFallback(student.user?.lastName)}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Email</p>
                <p>{textOrFallback(student.user?.email)}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.sexe2")}</p>
                <p>{genderLabel(student.gender)}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.nationalite")}</p>
                <p>{textOrFallback(student.nationality)}</p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
                  <Phone className="h-4 w-4" />
                  {tx("screens.common.telephone")}
                </p>
                <p className="font-mono text-xs">{textOrFallback(student.phone)}</p>
              </div>
            </div>
            <div>
              <p className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
                <Calendar className="h-4 w-4" />
                {tx("screens.common.dateDeNaissance")}
              </p>
              <p>{formatDateOrFallback(student.dateOfBirth)}</p>
            </div>
          </CardContent>
        </Card>

        {/* Informations complémentaires */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5" />
              {tx("screens.common.informationsComplementaires")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  {tx("screens.common.lieuDeNaissance")}
                </p>
                <p>{textOrFallback(student.placeOfBirth)}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.academic.students.pId.page.residence")}</p>
                <p>{textOrFallback(student.residence)}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.academic.students.pId.page.dateDObtentionDuBac")}</p>
                <p>{formatDateOrFallback((student as any).bacObtentionDate)}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.academic.students.pId.page.serieDuBac")}</p>
                <p>{textOrFallback((student as any).bacSeries)}</p>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">{tx("screens.academic.students.pId.page.dernierDiplomeObtenu")}</p>
              {diplomaUrl ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-1"
                  onClick={() => openDiploma(diplomaUrl)}
                >
                  <FileText className="mr-2 h-4 w-4" />
                  {tx("screens.academic.students.pId.page.voirLeFichier")}
                </Button>
              ) : (
                <p>—</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* D'où vient l'étudiant. Tous les canaux sont suivis ici ; l'écran
            Prospection ne retient que ceux amenés par un commercial. */}
        <ProvenanceEtudiantCard studentId={studentId} />
      </div>
    </div>
  );
}
