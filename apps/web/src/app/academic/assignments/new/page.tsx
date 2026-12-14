"use client";

import { tx } from "@/platform/i18n/tx";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button } from "@ecoledigitale/ui";
import { ArrowLeft } from "lucide-react";
import { useCreateTeacherAssignment } from "@/lib/hooks/use-teacher-assignments";
import { CreateAssignmentInput } from "@/lib/hooks/use-teacher-assignments";
import { TeacherAssignmentForm } from "@/components/academic/TeacherAssignmentForm";

export default function NewTeacherAssignmentPage() {
  const router = useRouter();
  const createAssignmentMutation = useCreateTeacherAssignment();

  const handleSubmit = async (data: CreateAssignmentInput) => {
    try {
      await createAssignmentMutation.mutateAsync(data);
      // Wait a bit for the cache to update before redirecting
      await new Promise(resolve => setTimeout(resolve, 500));
      router.push("/academic/assignments");
    } catch (error) {
      console.error("Error creating assignment:", error);
    }
  };

  const handleCancel = () => {
    router.push("/academic/assignments");
  };

  return (
    <div className="container mx-auto px-6 py-8 max-w-4xl">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/academic/assignments")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div>
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-red-600 to-rose-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.common.nouvelleAffectation")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {tx("screens.academic.assignments.new.page.creezUneNouvelleAffectationDeCours")}
          </p>
        </div>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>{tx("screens.common.informationsDeLAffectation")}</CardTitle>
          <CardDescription>
            {tx("screens.academic.assignments.new.page.remplissezLesInformationsPourCreerUne")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TeacherAssignmentForm
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            isLoading={createAssignmentMutation.isPending}
          />
        </CardContent>
      </Card>
    </div>
  );
}

