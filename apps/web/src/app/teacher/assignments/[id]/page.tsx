"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button, Badge } from "@ecoledigitale/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Edit, Settings, Users, BarChart3, Plus, FileText, Clock, Calendar, Eye, CheckCircle } from "lucide-react";
import React from "react";
import { useParams } from "next/navigation";
import { useAssignment, useQuestions, useSubmissions } from "@/lib/hooks/use-evaluations";
import Link from "next/link";
import AssignmentDownloadUnified from "@/components/assignments/AssignmentDownloadUnified";
import { formatDistanceToNow, format } from "date-fns";
import { fr } from "date-fns/locale";

export default function TeacherAssignmentDetailPage() {
  const params = useParams();
  const assignmentId = params.id as string;

  const { data: assignment, isLoading, error } = useAssignment(assignmentId);
  const { data: questionsData } = useQuestions(assignmentId, {
    enabled: assignment?.type === 'evaluation'
  });
  const { data: submissionsData } = useSubmissions(assignmentId, { limit: 10 });

  const questions = questionsData?.questions || [];
  const submissions = submissionsData?.submissions || [];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Link href="/teacher/assignments">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
          </Link>
          <div>
            <h2 className="whitespace-nowrap font-bold text-2xl leading-tight md:text-3xl">{tx("screens.common.chargement2")}</h2>
          </div>
        </div>
      </div>
    );
  }

  if (error || !assignment) {
    return (
      <div className="space-y-6">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Link href="/teacher/assignments">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
          </Link>
          <div>
            <h2 className="whitespace-nowrap font-bold text-red-600 text-2xl leading-tight md:text-3xl">{tx("screens.common.erreur")}</h2>
            <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
              {tx("screens.teacher.assignments.pId.page.impossibleDeChargerLesDetailsDu")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'evaluation':
        return <Badge variant="default">{tx("screens.common.evaluation")}</Badge>;
      case 'homework':
        return <Badge variant="secondary">{tx("screens.common.devoir")}</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <Badge variant="outline">{tx("screens.common.brouillon")}</Badge>;
      case 'published':
        return <Badge variant="default">{tx("screens.common.publie")}</Badge>;
      case 'archived':
        return <Badge variant="secondary">{tx("screens.common.archive")}</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const isEvaluation = assignment.type === 'evaluation';
  const isHomework = assignment.type === 'homework';

  // Calculate statistics
  const totalSubmissions = submissions.length;
  const gradedSubmissions = submissions.filter(s => s.status === 'graded').length;
  const pendingSubmissions = submissions.filter(s => s.status === 'submitted').length;
  const averageScore = submissions.length > 0 
    ? submissions.reduce((acc, s) => acc + (s.final_score || 0), 0) / submissions.length 
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:gap-3">
        <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
          <Link href="/teacher/assignments">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h2 className="whitespace-nowrap font-bold leading-tight text-2xl md:text-3xl">{assignment.title}</h2>
              {getTypeBadge(assignment.type)}
              {getStatusBadge(assignment.status)}
            </div>
            <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
              {assignment.course_title} ({assignment.course_code})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/academic/evaluations/${assignmentId}`}>
            <Button variant="outline">
              <Eye className="h-4 w-4 mr-2" />
              {tx("screens.teacher.assignments.pId.page.vueAdmin")}
            </Button>
          </Link>
          <Link href={`/academic/evaluations/${assignmentId}/edit`}>
            <Button variant="outline">
              <Edit className="h-4 w-4 mr-2" />
              {tx("screens.common.modifier")}
            </Button>
          </Link>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{tx("screens.teacher.assignments.pId.page.totalSoumissions")}</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalSubmissions}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{tx("screens.common.corrigees")}</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{gradedSubmissions}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{tx("screens.common.enAttente")}</CardTitle>
            <Clock className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{pendingSubmissions}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{tx("screens.teacher.assignments.pId.page.noteMoyenne")}</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{averageScore.toFixed(1)}/20</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">{tx("screens.common.apercu")}</TabsTrigger>
          {isEvaluation && <TabsTrigger value="questions">{txn("screens.common.questions2", { questionsLength: questions.length })}</TabsTrigger>}
          <TabsTrigger value="submissions">{txn("screens.teacher.assignments.pId.page.soumissions", { totalSubmissions })}</TabsTrigger>
          <TabsTrigger value="grading">{tx("screens.common.correction")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{tx("screens.common.description")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {assignment.description || tx("screens.common.aucuneDescriptionFournie")}
              </p>
            </CardContent>
          </Card>

          {isHomework && assignment.subject_content && (
            <Card>
              <CardHeader>
                <CardTitle>{tx("screens.common.consignes")}</CardTitle>
                <CardDescription>{tx("screens.teacher.assignments.pId.page.texteAfficheAuxEtudiantsEnComplement")}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground whitespace-pre-wrap">{assignment.subject_content}</p>
              </CardContent>
            </Card>
          )}

          {isHomework && assignment.subject_document_url && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 shrink-0" />
                  {tx("screens.teacher.assignments.pId.page.sujetJointPdf")}
                </CardTitle>
                <CardDescription>
                  {tx("screens.teacher.assignments.pId.page.documentDuDevoirMemeFichierQue")}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col sm:flex-row sm:items-center gap-4">
                <AssignmentDownloadUnified
                  assignmentId={assignment.id}
                  fileUrl={assignment.subject_document_url}
                  fileName={`${assignment.title.replace(/[^\w\s.-]/g, "").trim().slice(0, 80) || "sujet"}.pdf`}
                  showFileName
                  variant="default"
                  size="sm"
                />
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>{tx("screens.common.informationsGenerales")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-sm font-medium">{tx("screens.common.dateDeFin")}</p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(assignment.ends_at), "PPP 'à' HH:mm", { locale: fr })}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium">{tx("screens.teacher.assignments.pId.page.cree")}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDistanceToNow(new Date(assignment.created_at), { 
                      addSuffix: true, 
                      locale: fr 
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium">{tx("screens.common.derniereModification")}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDistanceToNow(new Date(assignment.updated_at), { 
                      addSuffix: true, 
                      locale: fr 
                    })}
                  </p>
                </div>
              </CardContent>
            </Card>

            {isEvaluation && (
              <Card>
                <CardHeader>
                  <CardTitle>{tx("screens.common.parametresDeLEvaluation")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <p className="text-sm font-medium">{tx("screens.common.duree")}</p>
                    <p className="text-sm text-muted-foreground">
                      {txn("screens.common.minutes", { duration_minutes: assignment.duration_minutes })}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">{tx("screens.common.tentativesAutorisees")}</p>
                    <p className="text-sm text-muted-foreground">{assignment.max_attempts}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">{tx("screens.common.questionsMelangees")}</p>
                    <p className="text-sm text-muted-foreground">
                      {assignment.shuffle_questions ? tx("screens.common.oui") : tx("screens.common.non")}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">{tx("screens.common.affichageDesResultats")}</p>
                    <p className="text-sm text-muted-foreground">
                      {assignment.show_results_mode === 'immediate' ? tx("screens.common.immediat") :
                       assignment.show_results_mode === 'after_end' ? tx("screens.common.apresLaFin") :
                       tx("screens.common.apresCorrection")}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {isHomework && (
              <Card>
                <CardHeader>
                  <CardTitle>{tx("screens.common.parametresDuDevoir")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <p className="text-sm font-medium">{tx("screens.teacher.assignments.pId.page.tailleMaxDesFichiers")}</p>
                    <p className="text-sm text-muted-foreground">
                      {assignment.max_file_size_mb} MB
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">{tx("screens.teacher.assignments.pId.page.soumissionTardive")}</p>
                    <p className="text-sm text-muted-foreground">
                      {assignment.late_submission_allowed ? tx("screens.teacher.assignments.pId.page.autorisee") : tx("screens.teacher.assignments.pId.page.nonAutorisee")}
                    </p>
                  </div>
                  {assignment.late_submission_allowed && (
                    <div>
                      <p className="text-sm font-medium">{tx("screens.teacher.assignments.pId.page.penaliteDeRetard")}</p>
                      <p className="text-sm text-muted-foreground">
                        {assignment.late_penalty_percent}%
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {isEvaluation && (
          <TabsContent value="questions" className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-medium">{txn("screens.common.questions2", { questionsLength: questions.length })}</h3>
                <p className="text-sm text-muted-foreground">
                  {tx("screens.common.gerezLesQuestionsDeVotreEvaluation")}
                </p>
              </div>
              <Link href={`/teacher/assignments/${assignmentId}/questions/create`}>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  {tx("screens.common.ajouterUneQuestion")}
                </Button>
              </Link>
            </div>

            <div className="space-y-4">
              {questions.length === 0 ? (
                <Card>
                  <CardContent className="text-center py-8">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-medium mb-2">{tx("screens.common.aucuneQuestion")}</h3>
                    <p className="text-muted-foreground mb-4">
                      {tx("screens.common.commencezParAjouterDesQuestionsA")}
                    </p>
                    <Link href={`/teacher/assignments/${assignmentId}/questions/create`}>
                      <Button>
                        <Plus className="h-4 w-4 mr-2" />
                        {tx("screens.common.ajouterUneQuestion")}
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ) : (
                questions.map((question, index) => (
                  <Card key={question.id}>
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-base">
                            {txn("screens.teacher.assignments.pId.page.questionPoint", { value: index + 1, points: question.points, value2: question.points > 1 ? 's' : '' })}
                          </CardTitle>
                          <Badge variant="outline" className="mt-1">
                            {question.type === 'single_choice' ? tx("screens.common.choixUnique") :
                             question.type === 'multiple_choice' ? tx("screens.common.choixMultiples") :
                             question.type === 'true_false' ? tx("screens.common.vraiFaux") :
                             question.type === 'short_text' ? tx("screens.common.reponseCourte") :
                             tx("screens.common.texteATrous")}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm">{question.question_text}</p>
                      {(question.type === 'single_choice' || question.type === 'multiple_choice') && (
                        <div className="mt-3 space-y-1">
                          {question.options?.map((option, optionIndex) => (
                            <div key={optionIndex} className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">
                                {String.fromCharCode(65 + optionIndex)}.
                              </span>
                              <span className="text-sm">{option}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>
        )}

        <TabsContent value="submissions" className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-medium">{txn("screens.teacher.assignments.pId.page.soumissions", { totalSubmissions })}</h3>
              <p className="text-sm text-muted-foreground">
                {tx("screens.teacher.assignments.pId.page.consultezLesSoumissionsDeVosEtudiants")}
              </p>
            </div>
            <Link href={`/academic/evaluations/${assignmentId}/grading`}>
              <Button>
                <Settings className="h-4 w-4 mr-2" />
                {tx("screens.teacher.assignments.pId.page.gererLesCorrections")}
              </Button>
            </Link>
          </div>

          <div className="space-y-4">
            {submissions.length === 0 ? (
              <Card>
                <CardContent className="text-center py-8">
                  <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">{tx("screens.common.aucuneSoumission")}</h3>
                  <p className="text-muted-foreground">
                    {tx("screens.teacher.assignments.pId.page.lesSoumissionsDesEtudiantsApparaitrontIci")}
                  </p>
                </CardContent>
              </Card>
            ) : (
              submissions.slice(0, 5).map((submission) => (
                <Card key={submission.id}>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-medium">{submission.student_name}</h4>
                        <p className="text-sm text-muted-foreground">
                          {submission.student_email}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {tx("screens.common.soumis")} {formatDistanceToNow(new Date(submission.submitted_at || submission.created_at), { 
                            addSuffix: true, 
                            locale: fr 
                          })}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge variant={
                          submission.status === 'graded' ? 'default' :
                          submission.status === 'submitted' ? 'secondary' :
                          'outline'
                        }>
                          {submission.status === 'graded' ? tx("screens.common.corrige") :
                           submission.status === 'submitted' ? tx("screens.common.soumis") :
                           submission.status}
                        </Badge>
                        {submission.final_score !== null && (
                          <p className="text-sm font-medium mt-1">
                            {submission.final_score}/20
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
            
            {submissions.length > 5 && (
              <div className="text-center">
                <Link href={`/academic/evaluations/${assignmentId}/grading`}>
                  <Button variant="outline">
                    {txn("screens.teacher.assignments.pId.page.voirToutesLesSoumissions", { totalSubmissions })}
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="grading" className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-medium">{tx("screens.common.correction")}</h3>
              <p className="text-sm text-muted-foreground">
                {tx("screens.teacher.assignments.pId.page.corrigezLesSoumissionsDeVosEtudiants")}
              </p>
            </div>
            <Link href={`/academic/evaluations/${assignmentId}/grading`}>
              <Button>
                <Settings className="h-4 w-4 mr-2" />
                {tx("screens.common.interfaceDeCorrection")}
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{tx("screens.teacher.assignments.pId.page.soumissionsEnAttente")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-orange-600">{pendingSubmissions}</div>
                <p className="text-sm text-muted-foreground">{tx("screens.common.aCorriger")}</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{tx("screens.teacher.assignments.pId.page.soumissionsCorrigees")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-green-600">{gradedSubmissions}</div>
                <p className="text-sm text-muted-foreground">{tx("screens.common.terminees")}</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{tx("screens.common.noteMoyenne")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{averageScore.toFixed(1)}</div>
                <p className="text-sm text-muted-foreground">{tx("screens.teacher.assignments.pId.page.sur20")}</p>
              </CardContent>
            </Card>
          </div>

          {pendingSubmissions > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{tx("screens.common.actionsRapides2")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <Link href={`/academic/evaluations/${assignmentId}/grading`}>
                    <Button>
                      {tx("screens.teacher.assignments.pId.page.commencerLaCorrection")}
                    </Button>
                  </Link>
                  {isEvaluation && (
                    <Button variant="outline">
                      {tx("screens.common.correctionAutomatique")}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
