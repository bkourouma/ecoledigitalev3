"use client";

import { tx } from "@/platform/i18n/tx";
import { useParams, useRouter } from "next/navigation";
import { Button, Card, CardContent } from "@ecoledigitale/ui";
import { ArrowLeft, Loader2 } from "lucide-react";
import { FiliereForm } from "@/components/academic/FiliereForm";
import { useFiliere, useUpdateFiliere } from "@/lib/hooks/use-filieres";

export default function EditFilierePage() {
  const router = useRouter();
  const params = useParams();
  const id = (params?.id as string) ?? "";

  const { data: filiere, isLoading, error } = useFiliere(id);
  const updateMutation = useUpdateFiliere();

  async function handleSubmit(data: { name: string; domaine: string | null }) {
    await updateMutation.mutateAsync({ id, data });
    router.push("/academic/programmes");
  }

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <Card className="shadow-lg">
          <CardContent className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-pink-600" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !filiere) {
    return (
      <div className="max-w-2xl mx-auto p-6 space-y-4">
        <h3 className="text-lg font-medium">{tx("screens.academic.programmes.pId.edit.page.filiereIntrouvable")}</h3>
        <p className="text-muted-foreground">
          {tx("screens.academic.programmes.pId.edit.page.laFiliereDemandeeNExistePas")}
        </p>
        <Button onClick={() => router.push("/academic/programmes")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retourAuxFilieres")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Button variant="outline" onClick={() => router.push("/academic/programmes")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div>
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-pink-600 to-orange-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.common.modifierLaFiliere")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">{filiere.name}</p>
        </div>
      </div>

      <FiliereForm
        filiere={filiere}
        onSubmit={handleSubmit}
        onCancel={() => router.push("/academic/programmes")}
        isLoading={updateMutation.isPending}
      />
    </div>
  );
}
