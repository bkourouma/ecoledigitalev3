"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useState } from "react";
import { useRouter } from "next/navigation";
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
  Badge,
  Alert,
  AlertTitle,
  AlertDescription
} from "@ecoledigitale/ui";
import DatePickerFr from "@/components/DatePickerFr";
import { FormMessage } from "@/components/ui/form-message";
import {
  ArrowLeft,
  Save,
  Loader2,
  Plus,
  X,
  Mail,
  AlertTriangle,
  Send,
} from "lucide-react";
import { CreateTeacher, ContractType } from "@ecoledigitale/contracts";
import { useCreateTeacher, useSendTeacherCredentials } from "@/lib/hooks/use-teachers";

/** Même logique que la création parent (`/academic/parents/new`) */
const generatePassword = (): string => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
  let password = "";
  for (let i = 0; i < 12; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

// Form schema based on CreateTeacher but with additional validation
const teacherFormSchema = z.object({
  firstName: z.string().min(1, tx("screens.common.lePrenomEstRequis")).max(100, tx("screens.common.lePrenomNePeutPasDepasser")),
  lastName: z.string().min(1, tx("screens.common.leNomEstRequis")).max(100, tx("screens.common.leNomNePeutPasDepasser")),
  email: z.string().email("Email invalide"),
  phone: z.string().max(20, tx("screens.common.leNumeroDeTelephoneNePeut")).optional().or(z.literal("")),
  employeeNumber: z.string().max(20, tx("screens.common.leNumeroDEmployeNePeut")).optional().or(z.literal("")),
  contractType: z.enum(["permanent", "temporary", "freelance"] as const),
  hireDate: z.string().optional().or(z.literal("")),
  bio: z.string().optional().or(z.literal("")),
  specialties: z.array(z.string()).default([]),
  qualifications: z.array(z.string()).default([]),
});

type TeacherFormData = z.infer<typeof teacherFormSchema>;

type SubmitResult = {
  teacherId: string;
  email: string;
  emailSent: boolean;
  emailError?: string | null;
};

export default function NewTeacherPage() {
  const router = useRouter();
  const createTeacher = useCreateTeacher();
  const sendCredentials = useSendTeacherCredentials();
  const [newSpecialty, setNewSpecialty] = useState("");
  const [newQualification, setNewQualification] = useState("");

  // Les identifiants partent automatiquement avec le modèle d'email par défaut
  // de l'établissement : il n'y a plus de section pour le personnaliser ici.
  // Seul le compte rendu d'envoi subsiste, pour ne pas rater un échec SMTP.
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  // Erreur de création affichée dans la page (et non dans une alerte du navigateur).
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    watch,
    reset
  } = useForm<TeacherFormData>({
    resolver: zodResolver(teacherFormSchema),
    defaultValues: {
      specialties: [],
      qualifications: [],
      contractType: "permanent"
    }
  });

  const specialties = watch("specialties");
  const qualifications = watch("qualifications");

  const addSpecialty = () => {
    if (newSpecialty.trim() && !specialties.includes(newSpecialty.trim())) {
      setValue("specialties", [...specialties, newSpecialty.trim()]);
      setNewSpecialty("");
    }
  };

  const removeSpecialty = (index: number) => {
    setValue("specialties", specialties.filter((_, i) => i !== index));
  };

  const addQualification = () => {
    if (newQualification.trim() && !qualifications.includes(newQualification.trim())) {
      setValue("qualifications", [...qualifications, newQualification.trim()]);
      setNewQualification("");
    }
  };

  const removeQualification = (index: number) => {
    setValue("qualifications", qualifications.filter((_, i) => i !== index));
  };

  const onSubmit = async (data: TeacherFormData) => {
    setSubmitResult(null);
    setFormError(null);
    try {
      const teacherData: CreateTeacher = {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email.trim(),
        password: generatePassword(),
        phone: data.phone || undefined,
        employeeNumber: data.employeeNumber || undefined,
        contractType: data.contractType,
        hireDate: data.hireDate || undefined, // Send as string (YYYY-MM-DD format)
        bio: data.bio || undefined,
        specialties: data.specialties.length > 0 ? data.specialties : undefined,
        qualifications: data.qualifications.length > 0 ? data.qualifications : undefined,
        // Envoi systématique, avec le modèle par défaut de l'établissement.
        sendCredentialsEmail: true,
      };

      const created = await createTeacher.mutateAsync(teacherData);

      // L'enseignant est créé : un échec d'envoi ne doit pas ressembler à un
      // échec de création, on garde l'utilisateur sur la page pour réessayer.
      if (created.emailError) {
        setSubmitResult({
          teacherId: created.id,
          email: data.email.trim(),
          emailSent: false,
          emailError: created.emailError,
        });
        return;
      }

      router.push("/academic/teachers");
    } catch (error: any) {
      console.error("Error creating teacher:", error);
      setFormError(error?.message || tx("screens.academic.teachers.new.page.erreurLorsDeLaCreationDe"));
    }
  };

  const retrySendCredentials = async () => {
    if (!submitResult) return;
    try {
      await sendCredentials.mutateAsync({ teacherId: submitResult.teacherId });
      setSubmitResult({ ...submitResult, emailSent: true, emailError: null });
    } catch (error: any) {
      setSubmitResult({
        ...submitResult,
        emailSent: false,
        emailError: error?.message || tx("screens.common.echecDeLEnvoi"),
      });
    }
  };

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
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.common.nouvelEnseignant")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {tx("screens.academic.teachers.new.page.ajoutezUnNouvelEnseignantOuVacataire")}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle>{tx("screens.common.informationsPersonnelles")}</CardTitle>
            <CardDescription>
              {tx("screens.common.informationsDeBaseSurLEnseignant")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">{tx("screens.common.prenom")}</Label>
                <Input
                  id="firstName"
                  {...register("firstName")}
                  placeholder={tx("screens.common.prenomDeLEnseignant")}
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
                <Label htmlFor="email">{tx("screens.common.email")}</Label>
                <Input
                  id="email"
                  type="email"
                  {...register("email")}
                  placeholder="email@exemple.com"
                />
                {errors.email && (
                  <p className="text-sm text-red-600">{errors.email.message}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {tx("screens.academic.teachers.new.page.unMotDePasseDeConnexion")}
                </p>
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
              <Label htmlFor="employeeNumber">{tx("screens.common.numeroDEmploye")}</Label>
              <Input
                id="employeeNumber"
                {...register("employeeNumber")}
                placeholder="EMP001"
              />
              {errors.employeeNumber && (
                <p className="text-sm text-red-600">{errors.employeeNumber.message}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Employment Information */}
        <Card>
          <CardHeader>
            <CardTitle>{tx("screens.common.informationsDEmploi")}</CardTitle>
            <CardDescription>
              {tx("screens.common.detailsDuContratEtDeL")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="contractType">{tx("screens.common.typeDeContrat")}</Label>
                <Select
                  value={watch("contractType")}
                  onValueChange={(value: ContractType) => setValue("contractType", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={tx("screens.common.selectionnerUnType")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="permanent">{tx("screens.common.cdiPermanent")}</SelectItem>
                    <SelectItem value="temporary">{tx("screens.common.cddTemporaire")}</SelectItem>
                    <SelectItem value="freelance">{tx("screens.common.vacataire")}</SelectItem>
                  </SelectContent>
                </Select>
                {errors.contractType && (
                  <p className="text-sm text-red-600">{errors.contractType.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="hireDate">{tx("screens.common.dateDEmbauche")}</Label>
                <DatePickerFr
                  id="hireDate"
                  value={watch("hireDate")}
                  onChange={(iso) => setValue("hireDate", iso)}
                />
                {errors.hireDate && (
                  <p className="text-sm text-red-600">{errors.hireDate.message}</p>
                )}
              </div>

            </div>
          </CardContent>
        </Card>

        {/* Academic Profile */}
        <Card>
          <CardHeader>
            <CardTitle>{tx("screens.common.profilAcademique")}</CardTitle>
            <CardDescription>
              {tx("screens.common.specialitesQualificationsEtInformationsAcade")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Specialties */}
            <div className="space-y-2">
              <Label>{tx("screens.common.specialites")}</Label>
              <div className="flex gap-2">
                <Input
                  value={newSpecialty}
                  onChange={(e) => setNewSpecialty(e.target.value)}
                  placeholder={tx("screens.common.ajouterUneSpecialiteExMathematiquesInformati")}
                  onKeyPress={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSpecialty();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addSpecialty}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {specialties.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {specialties.map((specialty, index) => (
                    <Badge key={index} variant="secondary" className="flex items-center gap-1">
                      {specialty}
                      <button
                        type="button"
                        onClick={() => removeSpecialty(index)}
                        className="ml-1 hover:text-red-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* Qualifications */}
            <div className="space-y-2">
              <Label>{tx("screens.common.qualifications")}</Label>
              <div className="flex gap-2">
                <Input
                  value={newQualification}
                  onChange={(e) => setNewQualification(e.target.value)}
                  placeholder={tx("screens.common.ajouterUneQualificationExMasterEn")}
                  onKeyPress={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addQualification();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addQualification}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {qualifications.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {qualifications.map((qualification, index) => (
                    <Badge key={index} variant="outline" className="flex items-center gap-1">
                      {qualification}
                      <button
                        type="button"
                        onClick={() => removeQualification(index)}
                        className="ml-1 hover:text-red-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* Bio */}
            <div className="space-y-2">
              <Label htmlFor="bio">{tx("screens.common.biographiePresentation")}</Label>
              <Textarea
                id="bio"
                {...register("bio")}
                placeholder={tx("screens.common.decrivezLExperienceLesCompetencesEt")}
                rows={4}
              />
              {errors.bio && (
                <p className="text-sm text-red-600">{errors.bio.message}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Compte rendu de l'envoi des identifiants (aucune saisie ici : l'email
            part automatiquement avec le modèle par défaut de l'établissement). */}
        {submitResult && (
          <div className="space-y-4">
            {!submitResult.emailSent && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>{tx("screens.academic.teachers.new.page.enseignantCreeMaisLEmailN")}</AlertTitle>
                <AlertDescription className="space-y-3">
                  <p className="text-sm">{submitResult.emailError}</p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={retrySendCredentials}
                      disabled={sendCredentials.isPending}
                    >
                      {sendCredentials.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4 mr-2" />
                      )}
                      {tx("screens.academic.teachers.new.page.reessayerLEnvoi")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => router.push("/academic/teachers")}
                    >
                      {tx("screens.academic.teachers.new.page.continuerSansEnvoyer")}
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {submitResult.emailSent && (
              <Alert>
                <Mail className="h-4 w-4" />
                <AlertTitle>{txn("screens.academic.teachers.new.page.identifiantsEnvoyesA", { email: submitResult.email })}</AlertTitle>
                <AlertDescription>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => router.push("/academic/teachers")}
                  >
                    {tx("screens.common.retourALaListe")}
                  </Button>
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <FormMessage message={formError} />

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
            disabled={isSubmitting || createTeacher.isPending}
            className="bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white"
          >
            {isSubmitting || createTeacher.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {tx("screens.common.creation")}
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                {tx("screens.academic.teachers.new.page.creerLEnseignant")}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
