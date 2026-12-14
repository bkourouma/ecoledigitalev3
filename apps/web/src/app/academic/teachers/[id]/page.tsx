"use client";

import { tx } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useRouter, useParams } from "next/navigation";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle, 
  Button,
  Badge,

} from "@ecoledigitale/ui";
import { Separator } from "@/components/ui/separator";
import { 
  ArrowLeft, 
  Edit, 
  Mail, 
  Phone, 
  Calendar, 
  Euro, 
  User, 
  Award, 
  BookOpen,
  Loader2,
  AlertCircle
} from "lucide-react";
import { useTeacher, useResetTeacherPassword } from "@/lib/hooks/use-teachers";
import { ResetPasswordAction } from "@/components/academic/ResetPasswordAction";
import { ContractType, TeacherStatus } from "@ecoledigitale/contracts";
import { formatAmountFCFA } from "@/lib/utils";

const statusConfig: Record<TeacherStatus, { 
  label: string; 
  variant: "default" | "secondary" | "success" | "warning" | "destructive";
}> = {
  active: { get label() { return tx("screens.common.actif"); }, variant: "success" },
  inactive: { get label() { return tx("screens.common.inactif"); }, variant: "secondary" },
  suspended: { get label() { return tx("screens.common.suspendu"); }, variant: "destructive" },
};

const contractConfig: Record<ContractType, { 
  label: string; 
  variant: "default" | "secondary" | "outline";
}> = {
  permanent: { label: "CDI", variant: "default" },
  temporary: { label: "CDD", variant: "secondary" },
  freelance: { get label() { return tx("screens.common.vacataire"); }, variant: "outline" },
};

export default function TeacherDetailPage() {
  const router = useRouter();
  const params = useParams();
  const teacherId = params.id as string;
  
  const { data: teacher, isLoading, error } = useTeacher(teacherId);
  const resetPassword = useResetTeacherPassword();

  if (error) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="h-8 w-8 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-medium">{tx("screens.common.enseignantIntrouvable")}</h3>
                <p className="text-muted-foreground">
                  {tx("screens.academic.teachers.pId.page.lEnseignantDemandeNExistePas")}
                </p>
              </div>
              <Button onClick={() => router.push("/academic/teachers")}>
                {tx("screens.common.retourALaListe")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </div>
    );
  }

  if (!teacher) {
    return null;
  }

  const statusInfo = statusConfig[teacher.status];
  const contractInfo = contractConfig[teacher.contractType];

  return (
    <div className="container mx-auto px-6 py-8 max-w-4xl">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.back()}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            {tx("screens.common.retour")}
          </Button>
          <div>
            <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent leading-tight text-2xl md:text-3xl">
              {teacher.firstName} {teacher.lastName}
            </h1>
            <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
              {tx("screens.academic.teachers.pId.page.profilEnseignant")}
            </p>
          </div>
        </div>
        <Button
          onClick={() => router.push(`/academic/teachers/${teacher.id}/edit`)}
          className="bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white"
        >
          <Edit className="h-4 w-4 mr-2" />
          {tx("screens.common.modifier")}
        </Button>
      </div>

      {/* Le mot de passe genere a la creation part par e-mail. Si l'envoi
          echoue, c'est le seul moyen de rendre le compte utilisable. */}
      <ResetPasswordAction
        className="mb-6"
        personLabel={`${teacher.firstName} ${teacher.lastName}`}
        onReset={async () => (await resetPassword.mutateAsync(teacher.id)).initialPassword}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Information */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personal Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                {tx("screens.common.informationsPersonnelles")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.nomComplet")}</p>
                  <p className="text-lg font-semibold">{teacher.firstName} {teacher.lastName}</p>
                </div>
                {teacher.employeeNumber && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.numeroDEmploye")}</p>
                    <p className="text-lg">{teacher.employeeNumber}</p>
                  </div>
                )}
              </div>

              {(teacher.email || teacher.phone) && (
                <>
                  <Separator />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {teacher.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">Email</p>
                          <p className="text-sm">{teacher.email}</p>
                        </div>
                      </div>
                    )}
                    {teacher.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.telephone")}</p>
                          <p className="text-sm">{teacher.phone}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Academic Profile */}
          {(teacher.specialties?.length || teacher.qualifications?.length || teacher.bio) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5" />
                  {tx("screens.common.profilAcademique")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {teacher.specialties && teacher.specialties.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-2">{tx("screens.common.specialites")}</p>
                    <div className="flex flex-wrap gap-2">
                      {teacher.specialties.map((specialty, index) => (
                        <Badge key={index} variant="secondary">
                          {specialty}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {teacher.qualifications && teacher.qualifications.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-2">{tx("screens.common.qualifications")}</p>
                    <div className="flex flex-wrap gap-2">
                      {teacher.qualifications.map((qualification, index) => (
                        <Badge key={index} variant="outline">
                          {qualification}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {teacher.bio && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-2">{tx("screens.common.biographie")}</p>
                    <p className="text-sm leading-relaxed">{teacher.bio}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Courses Taught - Placeholder for future implementation */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                {tx("screens.academic.teachers.pId.page.coursEnseignes")}
              </CardTitle>
              <CardDescription>
                {tx("screens.academic.teachers.pId.page.listeDesCoursActuellementAssignesA")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  {tx("screens.academic.teachers.pId.page.laGestionDesAffectationsDeCours")}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Status Card */}
          <Card>
            <CardHeader>
              <CardTitle>{tx("screens.common.statut")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-2">
                <Badge variant={statusInfo.variant} className="w-fit">
                  {statusInfo.label}
                </Badge>
                <Badge variant={contractInfo.variant} className="w-fit">
                  {contractInfo.label}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Employment Details */}
          <Card>
            <CardHeader>
              <CardTitle>{tx("screens.academic.teachers.pId.page.detailsDEmploi")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {teacher.hireDate && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.dateDEmbauche")}</p>
                    <p className="text-sm">
                      {new Date(teacher.hireDate).toLocaleDateString(formatLocale())}
                    </p>
                  </div>
                </div>
              )}

              {teacher.hourlyRate && (
                <div className="flex items-center gap-2">
                  <Euro className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.tauxHoraire")}</p>
                    <p className="text-sm">{formatAmountFCFA(teacher.hourlyRate)}/heure</p>
                  </div>
                </div>
              )}

              <Separator />
              
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.creeLe")}</p>
                <p className="text-sm">
                  {new Date(teacher.createdAt).toLocaleDateString(formatLocale())}
                </p>
              </div>
              
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.derniereModification")}</p>
                <p className="text-sm">
                  {new Date(teacher.updatedAt).toLocaleDateString(formatLocale())}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
