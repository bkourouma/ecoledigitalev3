"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useRouter, useParams } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button } from "@ecoledigitale/ui";
import { ArrowLeft, Loader2, AlertCircle } from "lucide-react";
import { useClass, useUpdateClass } from "@/lib/hooks/use-classes";
import { ClassForm } from "@/components/academic/ClassForm";
import { UpdateClass } from "@/lib/hooks/use-classes";

export default function EditClassPage() {
  const router = useRouter();
  const params = useParams();
  const classId = params.id as string;
  const { data: classData, isLoading, error } = useClass(classId, true);
  const updateClassMutation = useUpdateClass();

  const handleSubmit = async (data: any) => {
    try {
      const cleanData: UpdateClass = {
        ...data,
        programmeId: data.programmeId || undefined,
        classroomId: data.classroomId || undefined,
      };
      await updateClassMutation.mutateAsync({
        id: classId,
        data: cleanData,
      });
      router.push("/annee-academique/ajouter-classe");
    } catch (error) {
      console.error("Error updating class:", error);
    }
  };

  const handleCancel = () => {
    router.push("/annee-academique/ajouter-classe");
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <div className="flex items-center justify-center py-16">
          <div className="text-center space-y-4">
            <div className="bg-gradient-to-br from-violet-100 to-indigo-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto">
              <Loader2 className="h-8 w-8 animate-spin text-violet-600" />
            </div>
            <p className="text-gray-600 text-lg">{tx("screens.anneeAcademique.ajouterClasse.pId.edit.page.chargementDesInformationsDeLaClasse")}</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !classData?.data) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="h-8 w-8 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-medium">{tx("screens.common.classeIntrouvable")}</h3>
                <p className="text-muted-foreground">
                  {tx("screens.common.laClasseDemandeeNExistePas")}
                </p>
              </div>
              <Button onClick={() => router.push("/annee-academique/ajouter-classe")}>
                {tx("screens.common.retourALaListe")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const classItem = classData.data;

  return (
    <div className="container mx-auto px-6 py-8 max-w-4xl">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/annee-academique/ajouter-classe")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div>
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.common.modifierLaClasse")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {txn("screens.anneeAcademique.ajouterClasse.pId.edit.page.modifiezLesInformationsDe", { classItemName: classItem.name })}
          </p>
        </div>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>{tx("screens.common.informationsDeLaClasse")}</CardTitle>
          <CardDescription>
            {tx("screens.anneeAcademique.ajouterClasse.pId.edit.page.modifiezLesInformationsDeLaClasse")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ClassForm
            classItem={classItem}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            isLoading={updateClassMutation.isPending}
            isEdit={true}
          />
        </CardContent>
      </Card>
    </div>
  );
}

