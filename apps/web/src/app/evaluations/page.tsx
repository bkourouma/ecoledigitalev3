"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button, Badge, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ecoledigitale/ui";
import { Clock, Calendar, FileText, Play, CheckCircle, AlertCircle, Search, Filter } from "lucide-react";
import { useState } from "react";
import { useStudentAssignments, type Assignment } from "@/lib/hooks/use-evaluations";
import Link from "next/link";
import { formatDistanceToNow, format, isAfter, isBefore } from "date-fns";
import { fr } from "date-fns/locale";

export default function StudentEvaluationsPage() {
  const [filters, setFilters] = useState({
    type: "",
    status: "",
    search: "",
  });

  const { data, isLoading, error } = useStudentAssignments({
    page: 1,
    limit: 20,
    ...filters,
  });

  const assignments = data?.assignments || [];

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value === "all" ? "" : value }));
  };

  const getAssignmentStatus = (assignment: Assignment) => {
    const now = new Date();
    const startsAt = assignment.starts_at ? new Date(assignment.starts_at) : null;
    const endsAt = new Date(assignment.ends_at);

    if (assignment.status !== 'published') {
      return { status: 'unavailable', label: tx("screens.common.nonDisponible"), color: 'secondary' };
    }

    if (startsAt && isBefore(now, startsAt)) {
      return { status: 'upcoming', label: tx("screens.common.aVenir"), color: 'outline' };
    }

    if (isAfter(now, endsAt)) {
      return { status: 'expired', label: tx("screens.common.expire"), color: 'destructive' };
    }

    return { status: 'available', label: tx("screens.common.disponible"), color: 'default' };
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

  const getStatusBadge = (assignment: Assignment) => {
    const { status, label, color } = getAssignmentStatus(assignment);
    return (
      <Badge variant={color as any}>
        {label}
      </Badge>
    );
  };

  const canTakeAssignment = (assignment: Assignment) => {
    const { status } = getAssignmentStatus(assignment);
    return status === 'available';
  };

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">{tx("screens.evaluations.page.mesEvaluations")}</h2>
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
          <h2 className="font-bold whitespace-nowrap text-2xl leading-tight md:text-3xl">{tx("screens.evaluations.page.mesEvaluations")}</h2>
          <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
            {tx("screens.evaluations.page.consultezEtRealisezVosEvaluationsEt")}
          </p>
        </div>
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">{tx("screens.common.recherche")}</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={tx("screens.evaluations.page.titreOuCours")}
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
                  <SelectItem value="available">{tx("screens.common.disponible")}</SelectItem>
                  <SelectItem value="upcoming">{tx("screens.common.aVenir")}</SelectItem>
                  <SelectItem value="expired">{tx("screens.common.expire")}</SelectItem>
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
              <p className="text-muted-foreground">
                {tx("screens.evaluations.page.aucuneEvaluationNEstDisponiblePour")}
              </p>
            </CardContent>
          </Card>
        ) : (
          assignments.map((assignment) => {
            const canTake = canTakeAssignment(assignment);
            const { status } = getAssignmentStatus(assignment);
            
            return (
              <Card key={assignment.id} className={`hover:shadow-md transition-shadow ${!canTake ? 'opacity-75' : ''}`}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-lg">{assignment.title}</CardTitle>
                        {getTypeBadge(assignment.type)}
                        {getStatusBadge(assignment)}
                      </div>
                      <CardDescription>
                        {assignment.description || tx("screens.common.aucuneDescription")}
                      </CardDescription>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <FileText className="h-4 w-4" />
                        <span>{assignment.course_title} ({assignment.course_code})</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {canTake ? (
                        <Link href={`/evaluations/${assignment.id}`}>
                          <Button>
                            <Play className="h-4 w-4 mr-2" />
                            {assignment.type === 'evaluation' ? tx("screens.common.commencer") : tx("screens.evaluations.page.voirLeSujet")}
                          </Button>
                        </Link>
                      ) : (
                        <Button disabled>
                          {status === 'upcoming' ? tx("screens.evaluations.page.pasEncoreDisponible") :
                           status === 'expired' ? tx("screens.common.expire") :
                           tx("screens.common.nonDisponible")}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{tx("screens.common.echeance2")}</p>
                        <p className="text-muted-foreground">
                          {format(new Date(assignment.ends_at), "PPP à HH:mm", { locale: fr })}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(assignment.ends_at), { addSuffix: true, locale: fr })}
                        </p>
                      </div>
                    </div>
                    
                    {assignment.type === 'evaluation' && assignment.duration_minutes && (
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{tx("screens.common.duree")}</p>
                          <p className="text-muted-foreground">{txn("screens.common.minutes", { duration_minutes: assignment.duration_minutes })}</p>
                        </div>
                      </div>
                    )}

                    {assignment.starts_at && (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{tx("screens.common.debut")}</p>
                          <p className="text-muted-foreground">
                            {format(new Date(assignment.starts_at), "PPP à HH:mm", { locale: fr })}
                          </p>
                        </div>
                      </div>
                    )}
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
                      <span>{tx("screens.evaluations.page.formatPdf")}</span>
                      <span>{txn("screens.common.tailleMaxMb", { max_file_size_mb: assignment.max_file_size_mb })}</span>
                      <span>{txn("screens.common.retardAutorise", { value: assignment.late_submission_allowed ? tx("screens.common.oui") : tx("screens.common.non") })}</span>
                      {assignment.late_submission_allowed && assignment.late_penalty_percent > 0 && (
                        <span>{txn("screens.common.penalite", { late_penalty_percent: assignment.late_penalty_percent })}</span>
                      )}
                    </div>
                  )}

                  {/* Progress indicator for submitted assignments */}
                  {/* TODO: Add submission status when we have the data */}
                </CardContent>
              </Card>
            );
          })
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
