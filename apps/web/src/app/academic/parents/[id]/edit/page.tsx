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
} from "@ecoledigitale/ui";
import { ArrowLeft, Save, Loader2, X } from "lucide-react";
import { useParent, useUpdateParent, UpdateParentData } from "@/lib/hooks/use-parents";

// Form schema for updating parent
const parentUpdateFormSchema = z.object({
  firstName: z.string().min(1, tx("screens.common.lePrenomEstRequis")).max(100, tx("screens.common.lePrenomNePeutPasDepasser")),
  lastName: z.string().min(1, tx("screens.common.leNomEstRequis")).max(100, tx("screens.common.leNomNePeutPasDepasser")),
  email: z.string().email("Email invalide").min(1, tx("screens.common.lEmailEstRequis")),
  phone: z.string().max(20, tx("screens.common.leNumeroDeTelephoneNePeut")).optional().or(z.literal("")),
});

type ParentUpdateFormData = z.infer<typeof parentUpdateFormSchema>;

export default function EditParentPage() {
  const router = useRouter();
  const params = useParams();
  const parentId = params.id as string;
  
  const { data: parent, isLoading: isLoadingParent, error } = useParent(parentId);
  const updateParent = useUpdateParent();
  

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset
  } = useForm<ParentUpdateFormData>({
    resolver: zodResolver(parentUpdateFormSchema),
  });

  // Populate form when parent data is loaded
  useEffect(() => {
    if (parent) {
      reset({
        firstName: parent.firstName || "",
        lastName: parent.lastName || "",
        email: parent.email || "",
        phone: parent.phone || "",
      });
    }
  }, [parent, reset]);

  const onSubmit = async (data: ParentUpdateFormData) => {
    try {
      const updateData: UpdateParentData = {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone || undefined,
      };

      await updateParent.mutateAsync({ id: parentId, data: updateData });
      router.push("/academic/parents");
    } catch (error) {
      console.error("Error updating parent:", error);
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
                <h3 className="text-lg font-medium">{tx("screens.common.parentIntrouvable")}</h3>
                <p className="text-muted-foreground">
                  {tx("screens.academic.parents.pId.edit.page.leParentDemandeNExistePas")}
                </p>
              </div>
              <Button onClick={() => router.push("/academic/parents")}>
                {tx("screens.common.retourALaListe")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoadingParent) {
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
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-rose-600 to-pink-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.academic.parents.pId.edit.page.modifierLeParent")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {txn("screens.common.modifiezLesInformationsDe", { firstName: parent?.firstName, lastName: parent?.lastName })}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle>{tx("screens.common.informationsPersonnelles")}</CardTitle>
            <CardDescription>
              {tx("screens.common.informationsDeBaseSurLeParent")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">{tx("screens.common.prenom")}</Label>
                <Input
                  id="firstName"
                  {...register("firstName")}
                  placeholder={tx("screens.academic.parents.pId.edit.page.prenomDuParent")}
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
            className="bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white"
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
