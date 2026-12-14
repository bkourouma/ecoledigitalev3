"use client";

import { tx } from "@/platform/i18n/tx";
import { useParams, useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent, Button, Badge } from "@ecoledigitale/ui";
import { useTeacher } from "@/lib/hooks/use-teachers";
import { useTeacherAssignments } from "@/lib/hooks/use-teacher-assignments";
import { ArrowLeft, Calendar, User, BookOpen } from "lucide-react";

export default function TeacherAssignmentsPage() {
  const params = useParams();
  const router = useRouter();
  const teacherId = params.id as string;

  const { data: teacher, isLoading: loadingTeacher } = useTeacher(teacherId);
  const { data: assignmentsData, isLoading: loadingAssignments } = useTeacherAssignments({ teacherId, page: 1, limit: 50 });

  const assignments = assignmentsData?.data || [];

  return (
    <div className="container mx-auto px-6 py-8 max-w-5xl space-y-6">
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
        <Button variant="outline" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" /> {tx("screens.common.retour")}
        </Button>
        <div className="text-right">
          <h2 className="font-bold whitespace-nowrap text-2xl leading-tight md:text-3xl">{tx("screens.academic.teachers.pId.assignments.page.affectations")}</h2>
          {teacher && (
            <p className="text-muted-foreground flex items-center justify-end gap-2 whitespace-nowrap text-sm md:text-base">
              <User className="h-4 w-4" /> {teacher.firstName} {teacher.lastName}
            </p>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{tx("screens.academic.teachers.pId.assignments.page.listeDesAffectations")}</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingAssignments ? (
            <p className="text-sm text-muted-foreground">{tx("screens.common.chargement2")}</p>
          ) : assignments.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tx("screens.academic.teachers.pId.assignments.page.aucuneAffectationPourCetEnseignant")}</p>
          ) : (
            <div className="space-y-3">
              {assignments.map((a: any) => (
                <div key={a.id} className="border rounded p-3 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm">
                      <BookOpen className="h-4 w-4" />
                      <span>{tx("screens.common.cours2")}</span>
                      <code>{a.course_id}</code>
                      <span className="ml-2">{tx("screens.common.classe3")}</span>
                      <code>{a.class_id}</code>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>{a.datebut} → {a.datefin}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={a.contract_type === "vacataire" ? "outline" : "secondary"}>{a.contract_type}</Badge>
                    {a.status && <Badge variant="default">{a.status}</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

