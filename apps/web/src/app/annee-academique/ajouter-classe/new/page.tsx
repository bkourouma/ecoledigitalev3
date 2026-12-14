"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button } from "@ecoledigitale/ui";
import { ArrowLeft } from "lucide-react";
import { useCreateClass } from "@/lib/hooks/use-classes";
import { CreateClass } from "@/lib/hooks/use-classes";
import { ClassForm } from "@/components/academic/ClassForm";
import { useActiveAcademicYear } from "@/lib/hooks/use-academic-years";

export default function NewClassPage() {
  const router = useRouter();
  const createClassMutation = useCreateClass();
  const { data: activeYearData } = useActiveAcademicYear();

  const handleSubmit = async (data: any) => {
    if (!activeYearData?.data) {
      alert(tx("screens.common.aucuneAnneeAcademiqueActiveTrouvee"));
      return;
    }

    try {
      const classData: CreateClass = {
        ...data,
        academicYearId: activeYearData.data.id,
      };
      await createClassMutation.mutateAsync(classData);
      router.push("/annee-academique/ajouter-classe");
    } catch (error) {
      console.error("Error creating class:", error);
    }
  };

  const handleCancel = () => {
    router.push("/annee-academique/ajouter-classe");
  };

  const activeYear = activeYearData?.data;

  if (!activeYear) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader>
            <CardTitle className="text-orange-800">{tx("screens.common.aucuneAnneeAcademiqueActive2")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-orange-700 mb-4">
              {tx("screens.common.vousDevezDAbordCreerEt")}
            </p>
            <Button
              onClick={() => router.push('/annee-academique/demarrer')}
              className="bg-orange-600 hover:bg-orange-700"
            >
              {tx("screens.common.demarrerUneAnneeAcademique")}
            </Button>
          </CardContent>
        </Card>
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
          onClick={() => router.push("/annee-academique/ajouter-classe")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div>
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.common.nouvelleClasse")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {txn("screens.anneeAcademique.ajouterClasse.new.page.creezUneNouvelleClassePourL", { activeYearName: activeYear.name })}
          </p>
        </div>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>{tx("screens.common.informationsDeLaClasse")}</CardTitle>
          <CardDescription>
            {tx("screens.anneeAcademique.ajouterClasse.new.page.remplissezLesInformationsPourCreerUne")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ClassForm
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            isLoading={createClassMutation.isPending}
          />
        </CardContent>
      </Card>
    </div>
  );
}

