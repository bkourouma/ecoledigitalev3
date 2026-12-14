"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useRouter, useParams } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button } from "@ecoledigitale/ui";
import { ArrowLeft, Loader2, AlertCircle } from "lucide-react";
import { useCourse, useUpdateCourse } from "@/lib/hooks/use-courses";
import { CourseForm } from "@/components/academic/CourseForm";
import { UpdateCourse } from "@/lib/hooks/use-courses";

export default function EditCoursePage() {
  const router = useRouter();
  const params = useParams();
  const courseId = params.id as string;
  const { data: course, isLoading, error } = useCourse(courseId);
  const updateCourseMutation = useUpdateCourse();

  const handleSubmit = async (data: UpdateCourse) => {
    try {
      // Clean up optional fields
      const cleanData = {
        ...data,
        programmeId: data.programmeId === "no-programme" ? undefined : data.programmeId,
      };
      await updateCourseMutation.mutateAsync({
        id: courseId,
        data: cleanData,
      });
      router.push("/academic/courses");
    } catch (error) {
      console.error("Error updating course:", error);
    }
  };

  const handleCancel = () => {
    router.push("/academic/courses");
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <div className="flex items-center justify-center py-16">
          <div className="text-center space-y-4">
            <div className="bg-gradient-to-br from-blue-100 to-purple-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
            <p className="text-gray-600 text-lg">{tx("screens.academic.courses.pId.edit.page.chargementDesInformationsDuCours")}</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="h-8 w-8 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-medium">{tx("screens.academic.courses.pId.edit.page.coursIntrouvable")}</h3>
                <p className="text-muted-foreground">
                  {tx("screens.academic.courses.pId.edit.page.leCoursDemandeNExistePas")}
                </p>
              </div>
              <Button onClick={() => router.push("/academic/courses")}>
                {tx("screens.common.retourALaListe")}
              </Button>
            </div>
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
          onClick={() => router.push("/academic/courses")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div>
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.common.modifierLeCours")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {txn("screens.academic.courses.pId.edit.page.modifiezLesInformationsDe", { courseName: course.name })}
          </p>
        </div>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>{tx("screens.common.informationsDuCours")}</CardTitle>
          <CardDescription>
            {tx("screens.common.modifiezLesInformationsDuCours")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CourseForm
            course={course}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            isLoading={updateCourseMutation.isPending}
          />
        </CardContent>
      </Card>
    </div>
  );
}
