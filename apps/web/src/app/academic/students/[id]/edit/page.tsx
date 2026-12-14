"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle, 
  Button,
  Input,
  Label,
  Textarea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ecoledigitale/ui";
import DatePickerFr from "@/components/DatePickerFr";
import { ArrowLeft, Save, Loader2, X } from "lucide-react";
import { UpdateStudentProfile, StudentStatus } from "@ecoledigitale/contracts";
import { useStudent, useUpdateStudent } from "@/lib/hooks/use-students";

// Form schema for updating student
const studentUpdateFormSchema = z.object({
  firstName: z.string().min(1, tx("screens.common.lePrenomEstRequis")).max(100, tx("screens.common.lePrenomNePeutPasDepasser")),
  lastName: z.string().min(1, tx("screens.common.leNomEstRequis")).max(100, tx("screens.common.leNomNePeutPasDepasser")),
  email: z.string().email("Email invalide").optional().or(z.literal("")),
  phone: z.string().max(20, tx("screens.common.leNumeroDeTelephoneNePeut")).optional().or(z.literal("")),
  studentNumber: z.string().min(1, tx("screens.academic.students.pId.edit.page.leNumeroEtudiantEstRequis")).max(50, tx("screens.academic.students.pId.edit.page.leNumeroEtudiantNePeutPas")),
  // Matricule saisi par la scolarité, distinct du numéro séquentiel ci-dessus.
  studentMatricule: z
    .string()
    .min(1, tx("screens.common.leMatriculeEstRequis"))
    .max(50, tx("screens.common.leMatriculeNePeutPasDepasser"))
    .transform((val) => val.trim()),
  status: z.enum(["active", "graduated", "suspended", "dropped", "transfer"] as const),
  dateOfBirth: z.string().optional().or(z.literal("")),
  placeOfBirth: z.string().optional().or(z.literal("")),
  nationality: z.string().optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  emergencyPhone: z.string().optional().or(z.literal("")),
  // errorMap plutôt que required_error : couvre d'un seul message la valeur
  // absente ET la valeur vide (`""`), qui produisait sinon le message brut de Zod
  // « Invalid enum value. Expected 'masculin' | 'feminin', received '' ».
  gender: z.enum(["masculin", "feminin"], {
    errorMap: () => ({ message: tx("screens.common.leSexeEstRequis") }),
  }),
});

/**
 * Ne retient que les deux valeurs valides. Toute autre entrée (`null` en base
 * pour les fiches anciennes, `undefined`, chaîne vide) renvoie `undefined` :
 * le champ reste sur son libellé d'invite et la scolarité doit choisir, plutôt
 * que de se voir attribuer « masculin » par défaut.
 */
const normalizeGender = (value: unknown): "masculin" | "feminin" | undefined =>
  value === "masculin" || value === "feminin" ? value : undefined;

type StudentUpdateFormData = z.infer<typeof studentUpdateFormSchema>;
type StudentUpdatePayload = UpdateStudentProfile & {
  firstName?: string;
  lastName?: string;
  email?: string;
};

export default function EditStudentPage() {
  const router = useRouter();
  const params = useParams();
  const studentId = params.id as string;
  
  const { data: student, isLoading: isLoadingStudent, error } = useStudent(studentId);
  const updateStudent = useUpdateStudent();
  const formatDateForInput = (value?: string | Date | null) => {
    if (!value) return "";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "";
    return parsed.toISOString().slice(0, 10);
  };

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    watch,
    reset
  } = useForm<StudentUpdateFormData>({
    resolver: zodResolver(studentUpdateFormSchema),
    defaultValues: {
      status: "active"
    }
  });



  // Populate form when student data is loaded
  useEffect(() => {
    if (student && student.user) {
      reset({
        firstName: student.user.firstName,
        lastName: student.user.lastName,
        email: student.user.email || "",
        phone: student.phone || "",
        studentNumber: student.studentNumber,
        studentMatricule: (student as any).studentMatricule || "",
        status: student.status,
        dateOfBirth: formatDateForInput(student.dateOfBirth),
        placeOfBirth: student.placeOfBirth || "",
        nationality: student.nationality || "",
        address: student.address || "",
        emergencyPhone: student.emergencyPhone || "",
        gender: normalizeGender(student.gender),
      });
    }
  }, [student, reset]);



  const onSubmit = async (data: StudentUpdateFormData) => {
    try {
      const updateData: StudentUpdatePayload = {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email || undefined,
        phone: data.phone || undefined,
        studentNumber: data.studentNumber,
        studentMatricule: data.studentMatricule,
        status: data.status,
        dateOfBirth: data.dateOfBirth || undefined,
        placeOfBirth: data.placeOfBirth || undefined,
        nationality: data.nationality || undefined,
        address: data.address || undefined,
        emergencyPhone: data.emergencyPhone || undefined,
        gender: data.gender,
      };

      await updateStudent.mutateAsync({ id: studentId, data: updateData });
      router.push("/academic/students");
    } catch (error) {
      console.error("Error updating student:", error);
      // Sans cela, un conflit de matricule ou d'email échouait silencieusement.
      alert(error instanceof Error ? error.message : tx("screens.academic.students.pId.edit.page.erreurLorsDeLaMiseA"));
    }
  };

  if (error) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                <X className="h-8 w-8 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-medium">{tx("screens.academic.students.pId.edit.page.etudiantIntrouvable")}</h3>
                <p className="text-muted-foreground">
                  {tx("screens.academic.students.pId.edit.page.lEtudiantDemandeNExistePas")}
                </p>
              </div>
              <Button onClick={() => router.push("/academic/students")}>
                {tx("screens.common.retourALaListe")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoadingStudent) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-6 py-8 max-w-4xl">
      {/* Header */}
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
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-blue-600 to-green-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.academic.students.pId.edit.page.modifierLEtudiant")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {txn("screens.common.modifiezLesInformationsDe", { firstName: student?.user?.firstName, lastName: student?.user?.lastName })}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle>{tx("screens.common.informationsPersonnelles")}</CardTitle>
            <CardDescription>
              {tx("screens.common.informationsDeBaseSurLEtudiant")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">{tx("screens.common.prenom")}</Label>
                <Input
                  id="firstName"
                  {...register("firstName")}
                  placeholder={tx("screens.common.prenomDeLEtudiant")}
                />
                {errors.firstName && (
                  <p className="text-sm text-red-600">{errors.firstName.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">{tx("screens.common.nom")}</Label>
                <Input
                  id="lastName"
                  {...register("lastName")}
                  placeholder={tx("screens.common.nomDeFamille")}
                />
                {errors.lastName && (
                  <p className="text-sm text-red-600">{errors.lastName.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  {...register("email")}
                  placeholder="email@exemple.com"
                />
                {errors.email && (
                  <p className="text-sm text-red-600">{errors.email.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">{tx("screens.common.telephone")}</Label>
                <Input
                  id="phone"
                  {...register("phone")}
                  placeholder="+225 07 07 12 34 56"
                />
                {errors.phone && (
                  <p className="text-sm text-red-600">{errors.phone.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="studentMatricule">{tx("screens.academic.students.pId.edit.page.matricule")}</Label>
              <Input
                id="studentMatricule"
                {...register("studentMatricule")}
                placeholder={tx("screens.academic.students.pId.edit.page.exEd2026001")}
              />
              <p className="text-xs text-muted-foreground">
                {tx("screens.academic.students.pId.edit.page.matriculePropreALEtablissementSaisi")}
              </p>
              {errors.studentMatricule && (
                <p className="text-sm text-red-600">{errors.studentMatricule.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="studentNumber">{tx("screens.academic.students.pId.edit.page.nDEtablissement")}</Label>
                <Input
                  id="studentNumber"
                  {...register("studentNumber")}
                  placeholder="10001"
                />
                <p className="text-xs text-muted-foreground">
                  {tx("screens.academic.students.pId.edit.page.numeriqueSur5ChiffresAttribueAutomatiquement")}
                </p>
                {errors.studentNumber && (
                  <p className="text-sm text-red-600">{errors.studentNumber.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">{tx("screens.common.statut3")}</Label>
                <Select
                  value={watch("status")}
                  onValueChange={(value: StudentStatus) => setValue("status", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={tx("screens.common.selectionnerUnStatut")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">{tx("screens.common.actif")}</SelectItem>
                    <SelectItem value="graduated">{tx("screens.common.diplome")}</SelectItem>
                    <SelectItem value="suspended">{tx("screens.common.suspendu")}</SelectItem>
                    <SelectItem value="dropped">{tx("screens.common.abandonne")}</SelectItem>
                    <SelectItem value="transfer">{tx("screens.common.transfere")}</SelectItem>
                  </SelectContent>
                </Select>
                {errors.status && (
                  <p className="text-sm text-red-600">{errors.status.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="gender">{tx("screens.common.sexe")}</Label>
              <Select
                onValueChange={(value) => {
                  // Garde-fou : on n'écrit jamais une valeur hors des deux
                  // attendues dans l'état du formulaire.
                  const selected = normalizeGender(value);
                  if (selected) setValue("gender", selected, { shouldValidate: true });
                }}
                value={normalizeGender(watch("gender")) ?? ""}
              >
                <SelectTrigger>
                  <SelectValue placeholder={tx("screens.common.selectionnerLeSexe")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="masculin">{tx("screens.common.masculin")}</SelectItem>
                  <SelectItem value="feminin">{tx("screens.common.feminin")}</SelectItem>
                </SelectContent>
              </Select>
              {!normalizeGender(watch("gender")) && !errors.gender && (
                <p className="text-xs text-muted-foreground">
                  {tx("screens.academic.students.pId.edit.page.leSexeNEstPasRenseigne")}
                </p>
              )}
              {errors.gender && (
                <p className="text-sm text-red-600">{errors.gender.message}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Personal Details */}
        <Card>
          <CardHeader>
            <CardTitle>{tx("screens.academic.students.pId.edit.page.detailsPersonnels")}</CardTitle>
            <CardDescription>
              {tx("screens.academic.students.pId.edit.page.informationsDetailleesSurLEtudiant")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dateOfBirth">{tx("screens.common.dateDeNaissance")}</Label>
                <DatePickerFr
                  id="dateOfBirth"
                  value={watch("dateOfBirth")}
                  onChange={(iso) => setValue("dateOfBirth", iso)}
                />
                {errors.dateOfBirth && (
                  <p className="text-sm text-red-600">{errors.dateOfBirth.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="placeOfBirth">{tx("screens.common.lieuDeNaissance")}</Label>
                <Input
                  id="placeOfBirth"
                  {...register("placeOfBirth")}
                  placeholder={tx("screens.academic.students.pId.edit.page.parisFrance")}
                />
                {errors.placeOfBirth && (
                  <p className="text-sm text-red-600">{errors.placeOfBirth.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="nationality">{tx("screens.common.nationalite")}</Label>
                <Input
                  id="nationality"
                  {...register("nationality")}
                  placeholder={tx("screens.academic.students.pId.edit.page.francaise")}
                />
                {errors.nationality && (
                  <p className="text-sm text-red-600">{errors.nationality.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">{tx("screens.common.adresse")}</Label>
              <Textarea
                id="address"
                {...register("address")}
                placeholder={tx("screens.academic.students.pId.edit.page.adresseCompleteDeLEtudiant")}
                rows={3}
              />
              {errors.address && (
                <p className="text-sm text-red-600">{errors.address.message}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Emergency Contact */}
        <Card>
          <CardHeader>
            <CardTitle>{tx("screens.common.contactDUrgence")}</CardTitle>
            <CardDescription>
              {tx("screens.academic.students.pId.edit.page.numeroDeTelephoneDUrgence")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="emergencyPhone">{tx("screens.academic.students.pId.edit.page.telephoneDUrgence")}</Label>
              <Input
                id="emergencyPhone"
                {...register("emergencyPhone")}
                placeholder="+225 07 07 12 34 56"
              />
              {errors.emergencyPhone && (
                <p className="text-sm text-red-600">{errors.emergencyPhone.message}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex justify-end gap-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            disabled={isSubmitting}
          >
            {tx("screens.common.annuler")}
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-gradient-to-r from-blue-500 to-green-600 hover:from-blue-600 hover:to-green-700 text-white"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {tx("screens.common.miseAJour")}
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                {tx("screens.common.sauvegarder")}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
