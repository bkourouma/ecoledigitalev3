"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button, Input, Badge, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ecoledigitale/ui";
import { Plus, Filter, Search, Calendar, Clock, FileText, Users, Settings, Trash2, Eye } from "lucide-react";
import { useState } from "react";
import { useAssignments, useDeleteAssignment, type Assignment } from "@/lib/hooks/use-evaluations";
import { useCourses } from "@/lib/hooks/use-courses";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

export default function EvaluationsPage() {
  const [filters, setFilters] = useState({
    type: "",
    status: "",
    course_id: "",
    search: "",
  });

  const { data, isLoading, error } = useAssignments({
    page: 1,
    limit: 20,
    ...filters,
  });

  const { data: coursesData } = useCourses({});
  const deleteAssignmentMutation = useDeleteAssignment();

  const assignments = data?.assignments || [];
  const courses = coursesData?.data || [];

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value === "all" ? "" : value }));
  };

  const handleDelete = async (assignment: Assignment) => {
    if (!confirm(tx("screens.academic.evaluations.page.etesVousSurDeVouloirSupprimer", { assignmentTitle: assignment.title }))) {
      return;
    }

    try {
      await deleteAssignmentMutation.mutateAsync(assignment.id);
    } catch (error) {
      alert(tx("screens.common.erreurLorsDeLaSuppression", { error: String(error) }));
    }
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      draft: "secondary",
      published: "default",
      archived: "outline"
    } as const;

    const labels = {
      draft: tx("screens.common.brouillon"),
      published: tx("screens.common.publie"),
      archived: tx("screens.common.archive")
    };

    return (
      <Badge variant={variants[status as keyof typeof variants] || "secondary"}>
        {labels[status as keyof typeof labels] || status}
      </Badge>
    );
  };

  const getTypeBadge = (type: string) => {
    const variants = {
      evaluation: "default",
      homework: "secondary"
    } as const;

    const labels = {
      evaluation: tx("screens.common.evaluation"),
      homework: tx("screens.common.devoir")
    };

    return (
      <Badge variant={variants[type as keyof typeof variants] || "default"}>
        {labels[type as keyof typeof labels] || type}
      </Badge>
    );
  };

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">{tx("screens.academic.evaluations.page.evaluationsEtDevoirs")}</h2>
        </div>
        <Card>
          <CardContent className="p-6">
            <p className="text-red-600">{txn("screens.common.erreurLorsDuChargement", { error: String(error) })}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
        <div>
          <h2 className="font-bold whitespace-nowrap text-2xl leading-tight md:text-3xl">{tx("screens.academic.evaluations.page.evaluationsEtDevoirs")}</h2>
          <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
            {tx("screens.academic.evaluations.page.gerezVosEvaluationsEnLigneEt")}
          </p>
        </div>
        <Link href="/academic/evaluations/create">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            {tx("screens.common.nouvelleEvaluation")}
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-4 w-4" />
            {tx("screens.common.filtres")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">{tx("screens.common.recherche")}</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={tx("screens.academic.evaluations.page.titreOuDescription")}
                  value={filters.search}
                  onChange={(e) => handleFilterChange("search", e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">{tx("screens.common.type2")}</label>
              <Select value={filters.type || "all"} onValueChange={(value) => handleFilterChange("type", value)}>
                <SelectTrigger>
                  <SelectValue placeholder={tx("screens.common.tousLesTypes")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tx("screens.common.tousLesTypes")}</SelectItem>
                  <SelectItem value="evaluation">{tx("screens.common.evaluations")}</SelectItem>
                  <SelectItem value="homework">{tx("screens.common.devoirs")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">{tx("screens.common.statut")}</label>
              <Select value={filters.status || "all"} onValueChange={(value) => handleFilterChange("status", value)}>
                <SelectTrigger>
                  <SelectValue placeholder={tx("screens.common.tousLesStatuts")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tx("screens.common.tousLesStatuts")}</SelectItem>
                  <SelectItem value="draft">{tx("screens.common.brouillon")}</SelectItem>
                  <SelectItem value="published">{tx("screens.common.publie")}</SelectItem>
                  <SelectItem value="archived">{tx("screens.common.archive")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">{tx("screens.common.cours")}</label>
              <Select value={filters.course_id || "all"} onValueChange={(value) => handleFilterChange("course_id", value)}>
                <SelectTrigger>
                  <SelectValue placeholder={tx("screens.common.tousLesCours")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tx("screens.common.tousLesCours")}</SelectItem>
                  {courses.map((course: any) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name} ({course.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Assignments List */}
      <div className="grid gap-4">
        {isLoading ? (
          <Card>
            <CardContent className="p-6">
              <p>{tx("screens.common.chargement2")}</p>
            </CardContent>
          </Card>
        ) : assignments.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">{tx("screens.common.aucuneEvaluationTrouvee")}</h3>
              <p className="text-muted-foreground mb-4">
                {tx("screens.academic.evaluations.page.commencezParCreerVotrePremiereEvaluation")}
              </p>
              <Link href="/academic/evaluations/create">
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  {tx("screens.common.creerUneEvaluation")}
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          assignments.map((assignment) => (
            <Card key={assignment.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{assignment.title}</CardTitle>
                      {getTypeBadge(assignment.type)}
                      {getStatusBadge(assignment.status)}
                    </div>
                    <CardDescription>
                      {assignment.description || tx("screens.common.aucuneDescription")}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href={`/academic/evaluations/${assignment.id}`}>
                      <Button variant="outline" size="sm">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => handleDelete(assignment)}
                      disabled={deleteAssignmentMutation.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span>{assignment.course_title} ({assignment.course_code})</span>
                  </div>
                  
                  {assignment.type === 'evaluation' && assignment.duration_minutes && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span>{txn("screens.common.minutes", { duration_minutes: assignment.duration_minutes })}</span>
                    </div>
                  )}
                  
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {tx("screens.common.echeance")} {formatDistanceToNow(new Date(assignment.ends_at), { 
                        addSuffix: true, 
                        locale: fr 
                      })}
                    </span>
                  </div>
                </div>

                {assignment.type === 'evaluation' && (
                  <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
                    <span>{txn("screens.common.tentatives", { max_attempts: assignment.max_attempts })}</span>
                    <span>{txn("screens.common.questionsMelangees2", { value: assignment.shuffle_questions ? tx("screens.common.oui") : tx("screens.common.non") })}</span>
                    <span>{tx("screens.common.resultats")} {
                      assignment.show_results_mode === 'immediate' ? tx("screens.common.immediat") :
                      assignment.show_results_mode === 'after_end' ? tx("screens.common.apresLaFin") :
                      tx("screens.common.apresCorrection")
                    }</span>
                  </div>
                )}

                {assignment.type === 'homework' && (
                  <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
                    <span>{txn("screens.common.tailleMaxMb", { max_file_size_mb: assignment.max_file_size_mb })}</span>
                    <span>{txn("screens.common.retardAutorise", { value: assignment.late_submission_allowed ? tx("screens.common.oui") : tx("screens.common.non") })}</span>
                    {assignment.late_submission_allowed && assignment.late_penalty_percent > 0 && (
                      <span>{txn("screens.common.penalite", { late_penalty_percent: assignment.late_penalty_percent })}</span>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Pagination */}
      {data && data.total > data.limit && (
        <Card>
          <CardContent className="p-4">
            <div className="flex justify-between items-center">
              <p className="text-sm text-muted-foreground">
                {txn("screens.common.affichageDeSurEvaluations", { assignmentsLength: assignments.length, data: data.total })}
              </p>
              {/* TODO: Add pagination controls */}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
